"use server";

import { eq } from "drizzle-orm";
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
    const attempts = gym.pinFailedAttempts + 1;
    const locked = attempts >= MAX_ATTEMPTS;
    await db
      .update(gyms)
      .set({
        pinFailedAttempts: locked ? 0 : attempts,
        pinLockedUntil: locked ? new Date(now + LOCK_MINUTES * 60_000) : null,
        updatedAt: new Date(),
      })
      .where(eq(gyms.id, gym.id));

    if (locked) {
      return { error: `Too many wrong attempts. Locked for ${LOCK_MINUTES} minutes.` };
    }
    const left = MAX_ATTEMPTS - attempts;
    return { error: `Incorrect PIN. ${left} attempt${left === 1 ? "" : "s"} left before a 5-minute lock.` };
  }

  await db
    .update(gyms)
    .set({ pinFailedAttempts: 0, pinLockedUntil: null })
    .where(eq(gyms.id, gym.id));

  await createOwnerSession(gym);
  redirect("/dashboard");
}
