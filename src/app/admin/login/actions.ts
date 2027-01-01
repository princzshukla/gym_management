"use server";

import { redirect } from "next/navigation";
import {
  adminThrottle,
  checkAdminCredentials,
  clearAdminFailures,
  createAdminSession,
  recordAdminFailure,
} from "@/lib/auth";

export type AdminLoginState = { error?: string } | null;

export async function adminLogin(_prev: AdminLoginState, formData: FormData): Promise<AdminLoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const key = email || "unknown";

  const throttle = await adminThrottle(key);
  if (throttle.locked) {
    return { error: `Too many attempts. Try again in ${Math.ceil(throttle.retryInSec / 60)} minutes.` };
  }
  if (!email || !password) return { error: "Enter your email and password." };

  if (!checkAdminCredentials(email, password)) {
    await recordAdminFailure(key);
    return { error: "Invalid email or password." };
  }

  await clearAdminFailures(key);
  await createAdminSession(email);
  redirect("/admin");
}
