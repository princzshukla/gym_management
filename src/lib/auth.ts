import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { db } from "./db";
import { adminLoginAttempts, gyms, type Gym } from "./db/schema";
import { safeEqual } from "./crypto";

const SESSION_COOKIE = "gf_session";
const ADMIN_COOKIE = "gf_admin";
const OWNER_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const ADMIN_TTL_MS = 12 * 60 * 60 * 1000;

function authSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET must be configured in production.");
    }
    return "dev-insecure-auth-secret-change-me";
  }
  if (process.env.NODE_ENV === "production" && secret.length < 32) {
    throw new Error("AUTH_SECRET must contain at least 32 characters in production.");
  }
  return secret;
}

type OwnerToken = { typ: "owner"; gid: string; ver: number; exp: number };
type AdminToken = { typ: "admin"; email: string; exp: number };
type Token = OwnerToken | AdminToken;

function signToken(payload: Token): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", authSecret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function verifyToken(raw: string | undefined): Token | null {
  if (!raw) return null;
  const [body, sig] = raw.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", authSecret()).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Token;
    if (!payload?.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

const cookieBase = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

export async function createOwnerSession(gym: Pick<Gym, "id" | "tokenVersion">) {
  const store = await cookies();
  store.set(
    SESSION_COOKIE,
    signToken({ typ: "owner", gid: gym.id, ver: gym.tokenVersion, exp: Date.now() + OWNER_TTL_MS }),
    { ...cookieBase, maxAge: OWNER_TTL_MS / 1000 },
  );
}

export async function clearOwnerSession() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

/** Load the logged-in gym from the verified session cookie (never from request input). */
export async function getOwnerGym(): Promise<Gym | null> {
  await connection();
  const store = await cookies();
  const token = verifyToken(store.get(SESSION_COOKIE)?.value);
  if (!token || token.typ !== "owner") return null;
  const [gym] = await db.select().from(gyms).where(eq(gyms.id, token.gid)).limit(1);
  if (!gym || gym.tokenVersion !== token.ver) return null;
  return gym;
}

/** Owner gym for tenant-scoped actions. Redirects to login when the session is invalid. */
export async function requireOwnerGym(): Promise<Gym> {
  const gym = await getOwnerGym();
  if (!gym) redirect("/login");
  return gym;
}

/** Active owner gym for mutating actions — throws when suspended. */
export async function requireActiveOwnerGym(): Promise<Gym> {
  const gym = await requireOwnerGym();
  if (gym.status !== "active") {
    throw new Error("This gym account is suspended. Please contact GymFlow support.");
  }
  return gym;
}

export async function createAdminSession(email: string) {
  const store = await cookies();
  store.set(
    ADMIN_COOKIE,
    signToken({ typ: "admin", email, exp: Date.now() + ADMIN_TTL_MS }),
    { ...cookieBase, maxAge: ADMIN_TTL_MS / 1000 },
  );
}

export async function clearAdminSession() {
  const store = await cookies();
  store.delete(ADMIN_COOKIE);
}

export async function getAdminSession(): Promise<{ email: string } | null> {
  await connection();
  const store = await cookies();
  const token = verifyToken(store.get(ADMIN_COOKIE)?.value);
  if (!token || token.typ !== "admin") return null;
  return { email: token.email };
}

export async function requireAdmin(): Promise<{ email: string }> {
  const admin = await getAdminSession();
  if (!admin) redirect("/admin/login");
  return admin;
}

export function checkAdminCredentials(email: string, password: string) {
  const expectedEmail =
    process.env.ADMIN_EMAIL ??
    (process.env.NODE_ENV === "production" ? "" : "admin@gymflow.local");
  const expectedPassword =
    process.env.ADMIN_PASSWORD ?? (process.env.NODE_ENV === "production" ? "" : "admin123");
  if (
    !expectedEmail ||
    !expectedPassword ||
    (process.env.NODE_ENV === "production" && expectedPassword.length < 12)
  ) {
    return false;
  }
  return (
    safeEqual(email.trim().toLowerCase(), expectedEmail.toLowerCase()) &&
    safeEqual(password, expectedPassword)
  );
}

function adminAttemptKey(key: string) {
  return createHash("sha256").update(key.trim().toLowerCase()).digest("hex");
}

/** Persistent admin login throttle shared by all app instances. */
export async function adminThrottle(key: string) {
  const now = Date.now();
  const [entry] = await db
    .select({ lockedUntil: adminLoginAttempts.lockedUntil })
    .from(adminLoginAttempts)
    .where(eq(adminLoginAttempts.key, adminAttemptKey(key)))
    .limit(1);
  if (entry?.lockedUntil && entry.lockedUntil.getTime() > now) {
    return { locked: true, retryInSec: Math.ceil((entry.lockedUntil.getTime() - now) / 1000) };
  }
  return { locked: false, retryInSec: 0 };
}

export async function recordAdminFailure(key: string) {
  const now = new Date();
  const windowStart = new Date(now.getTime() - 10 * 60_000);
  const lockUntil = new Date(now.getTime() + 15 * 60_000);
  const expiredWindow = sql`${adminLoginAttempts.windowStartedAt} < ${windowStart}`;
  await db
    .insert(adminLoginAttempts)
    .values({
      key: adminAttemptKey(key),
      failedAttempts: 1,
      windowStartedAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: adminLoginAttempts.key,
      set: {
        failedAttempts: sql`CASE WHEN ${expiredWindow} THEN 1 ELSE ${adminLoginAttempts.failedAttempts} + 1 END`,
        windowStartedAt: sql`CASE WHEN ${expiredWindow} THEN ${now} ELSE ${adminLoginAttempts.windowStartedAt} END`,
        lockedUntil: sql`
          CASE
            WHEN ${expiredWindow} THEN NULL
            WHEN ${adminLoginAttempts.failedAttempts} + 1 >= 8 THEN ${lockUntil}
            ELSE ${adminLoginAttempts.lockedUntil}
          END
        `,
        updatedAt: now,
      },
    });
}

export async function clearAdminFailures(key: string) {
  await db.delete(adminLoginAttempts).where(eq(adminLoginAttempts.key, adminAttemptKey(key)));
}
