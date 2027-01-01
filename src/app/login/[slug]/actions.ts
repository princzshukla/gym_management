"use server";

import { and, eq, isNull, lte, or, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { gyms } from "@/lib/db/schema";
import { createOwnerSession } from "@/lib/auth";
import { verifyPin } from "@/lib/pin";
import { getGymBySlug } from "@/lib/tenant";

export type LoginState = { error?: string } | null;

const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 5;

export async function loginWithPin(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const slug = String(formData.get("slug") ?? "").trim().toLowerCase();
  const pin = String(formData.get("pin") ?? "").trim();

  if (!slug) return { error: "Missing gym code." };
  const gym = await getGymBySlug(slug);
  if (!gym) return { error: "We couldn't find that gym." };
  if (gym.status !== "active") {
    return { error: "This gym account is currently suspended. Please contact GymFlow support." };
  }

  const now = Date.now();
  if (gym.pinLockedUntil && gym.pinLockedUntil.getTime() > now) {
    const mins = Math.ceil((gym.pinLockedUntil.getTime() - now) / 60_000);
    return { error: `Too many wrong attempts. Try again in ${mins} minute${mins === 1 ? "" : "s"}.` };
  }

  if (!/^\d{4,6}$/.test(pin) || !verifyPin(pin, gym.pinHash)) {
    const nowDate = new Date();
    const lockUntil = new Date(nowDate.getTime() + LOCK_MINUTES * 60_000);
    const [failure] = await db
      .update(gyms)
      .set({
        pinFailedAttempts: sql`
          CASE
            WHEN ${gyms.pinLockedUntil} IS NOT NULL AND ${gyms.pinLockedUntil} <= ${nowDate} THEN 1
            WHEN ${gyms.pinFailedAttempts} + 1 >= ${MAX_ATTEMPTS} THEN 0
            ELSE ${gyms.pinFailedAttempts} + 1
          END
        `,
        pinLockedUntil: sql`
          CASE
            WHEN ${gyms.pinLockedUntil} IS NOT NULL AND ${gyms.pinLockedUntil} <= ${nowDate} THEN NULL
            WHEN ${gyms.pinFailedAttempts} + 1 >= ${MAX_ATTEMPTS} THEN ${lockUntil}
            ELSE NULL
          END
        `,
        updatedAt: nowDate,
      })
      .where(
        and(
          eq(gyms.id, gym.id),
          or(isNull(gyms.pinLockedUntil), lte(gyms.pinLockedUntil, nowDate)),
        ),
      )
      .returning({
        pinFailedAttempts: gyms.pinFailedAttempts,
        pinLockedUntil: gyms.pinLockedUntil,
      });

    if (!failure) {
      const [latest] = await db
        .select({ pinLockedUntil: gyms.pinLockedUntil })
        .from(gyms)
        .where(eq(gyms.id, gym.id))
        .limit(1);
      if (latest?.pinLockedUntil && latest.pinLockedUntil.getTime() > Date.now()) {
        const mins = Math.ceil((latest.pinLockedUntil.getTime() - Date.now()) / 60_000);
        return { error: `Too many wrong attempts. Try again in ${mins} minute${mins === 1 ? "" : "s"}.` };
      }
      return { error: "Incorrect PIN. Please try again." };
    }

    if (failure.pinLockedUntil && failure.pinLockedUntil.getTime() > nowDate.getTime()) {
      return { error: `Too many wrong attempts. Locked for ${LOCK_MINUTES} minutes.` };
    }
    const left = MAX_ATTEMPTS - failure.pinFailedAttempts;
    return {
      error: `Incorrect PIN. ${left} attempt${left === 1 ? "" : "s"} left before a ${LOCK_MINUTES}-minute lock.`,
    };
  }

  await db
    .update(gyms)
    .set({ pinFailedAttempts: 0, pinLockedUntil: null })
    .where(eq(gyms.id, gym.id));

  await createOwnerSession(gym);
  redirect("/dashboard");
}
