"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { auditLogs, gyms, plans } from "@/lib/db/schema";
import { clearAdminSession, requireAdmin } from "@/lib/auth";
import { encryptSecret } from "@/lib/crypto";
import { hashPin, isValidPin } from "@/lib/pin";
import { gymSchema } from "@/lib/validation";
import { normalizePhone, todayStr, addMonths } from "@/lib/utils";
import type { ActionResult } from "@/lib/types";

const RESERVED_SLUGS = new Set([
  "admin",
  "api",
  "dashboard",
  "login",
  "join",
  "standee",
  "pay",
  "r",
  "app",
  "www",
  "gymflow",
  "support",
]);

const DEFAULT_PLANS = [
  { name: "Monthly", durationMonths: 1, price: 120000, description: "Flexible month-to-month membership" },
  { name: "Quarterly", durationMonths: 3, price: 320000, description: "Most popular — save with 3 months" },
  { name: "Annual", durationMonths: 12, price: 1000000, description: "Best value for regulars" },
];

export async function adminLogout() {
  await clearAdminSession();
  redirect("/admin/login");
}

export type GymInput = {
  name: string;
  slug: string;
  ownerName: string;
  ownerPhone: string;
  pin: string;
  brandColor: string;
  tagline?: string;
  monthlyFeeRupees: number;
  notifyDaysBefore: number;
  subscriptionRenewsAt?: string;
  metaPhoneNumberId?: string;
  metaPhoneNumber?: string;
  metaAccessToken?: string;
  razorpayKeyId?: string;
  razorpayKeySecret?: string;
  razorpayWebhookSecret?: string;
  upiId?: string;
};

function validateGymInput(input: GymInput) {
  const parsed = gymSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Check the form." };
  }
  const d = parsed.data;
  if (RESERVED_SLUGS.has(d.slug)) {
    return { ok: false as const, error: `"${d.slug}" is a reserved word — pick another gym code.` };
  }
  return { ok: true as const, data: d };
}

/** Create a new tenant. One row in `gyms` = a fully isolated gym workspace. */
export async function createGymAction(input: GymInput): Promise<ActionResult<{ slug: string }>> {
  const admin = await requireAdmin();
  const v = validateGymInput(input);
  if (!v.ok) return { ok: false, error: v.error };
  const d = v.data;

  const [slugClash] = await db.select({ id: gyms.id }).from(gyms).where(eq(gyms.slug, d.slug)).limit(1);
  if (slugClash) return { ok: false, error: `Gym code "${d.slug}" is already taken.` };

  if (d.metaPhoneNumberId) {
    const [metaClash] = await db
      .select({ id: gyms.id })
      .from(gyms)
      .where(eq(gyms.metaPhoneNumberId, d.metaPhoneNumberId))
      .limit(1);
    if (metaClash) return { ok: false, error: "That Meta phone number ID is already connected to another gym." };
  }

  try {
    const gym = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(gyms)
        .values({
          name: d.name,
          slug: d.slug,
          tagline: d.tagline || null,
          ownerName: d.ownerName,
          ownerPhone: normalizePhone(d.ownerPhone),
          pinHash: hashPin(d.pin),
          brandColor: d.brandColor,
          monthlyFee: Math.round(d.monthlyFeeRupees * 100),
          notifyDaysBefore: d.notifyDaysBefore,
          subscriptionRenewsAt: d.subscriptionRenewsAt || addMonths(todayStr(), 1),
          metaPhoneNumberId: d.metaPhoneNumberId || null,
          metaPhoneNumber: d.metaPhoneNumber ? normalizePhone(d.metaPhoneNumber) : null,
          metaAccessToken: encryptSecret(d.metaAccessToken),
          razorpayKeyId: d.razorpayKeyId || null,
          razorpayKeySecret: encryptSecret(d.razorpayKeySecret),
          razorpayWebhookSecret: encryptSecret(d.razorpayWebhookSecret),
          upiId: d.upiId || null,
        })
        .returning();

      await tx.insert(plans).values(
        DEFAULT_PLANS.map((p) => ({
          gymId: created.id,
          name: p.name,
          durationMonths: p.durationMonths,
          price: p.price,
          description: p.description,
        })),
      );
      return created;
    });

    await db.insert(auditLogs).values({
      actorType: "admin",
      actor: admin.email,
      gymId: gym.id,
      action: "gym.created",
      detail: `${gym.name} (/${gym.slug}) · owner ${gym.ownerPhone}`,
    });

    revalidatePath("/admin");
    return { ok: true, message: `${gym.name} created and live at /login/${gym.slug}`, data: { slug: gym.slug } };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

export async function updateGymAction(
  gymId: string,
  input: {
    name: string;
    slug: string;
    ownerName: string;
    ownerPhone: string;
    brandColor: string;
    monthlyFeeRupees: number;
    notifyDaysBefore: number;
    subscriptionRenewsAt?: string;
    newPin?: string;
  },
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const slug = input.slug.trim().toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length < 3) {
    return { ok: false, error: "Gym code must be lowercase letters, numbers and hyphens (min 3)." };
  }
  if (RESERVED_SLUGS.has(slug)) return { ok: false, error: `"${slug}" is a reserved word.` };
  if (input.name.trim().length < 2) return { ok: false, error: "Gym name is required." };
  if (input.ownerName.trim().length < 2) return { ok: false, error: "Owner name is required." };
  if (input.newPin && !isValidPin(input.newPin)) return { ok: false, error: "PIN must be 4–6 digits." };
  const [clash] = await db.select({ id: gyms.id }).from(gyms).where(eq(gyms.slug, slug)).limit(1);
  if (clash && clash.id !== gymId) return { ok: false, error: `Gym code "${slug}" is already taken.` };

  try {
    const [updated] = await db
      .update(gyms)
      .set({
        name: input.name.trim(),
        slug,
        ownerName: input.ownerName.trim(),
        ownerPhone: normalizePhone(input.ownerPhone),
        brandColor: input.brandColor,
        monthlyFee: Math.round(input.monthlyFeeRupees * 100),
        notifyDaysBefore: input.notifyDaysBefore,
        ...(input.subscriptionRenewsAt ? { subscriptionRenewsAt: input.subscriptionRenewsAt } : {}),
        ...(input.newPin
          ? { pinHash: hashPin(input.newPin), tokenVersion: (await getTokenVersion(gymId)) + 1 }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(gyms.id, gymId))
      .returning();
    if (!updated) return { ok: false, error: "Gym not found." };

    await db.insert(auditLogs).values({
      actorType: "admin",
      actor: admin.email,
      gymId,
      action: "gym.updated",
      detail: `${updated.name} (/${updated.slug})${input.newPin ? " · PIN reset" : ""}`,
    });
    revalidatePath("/admin");
    return { ok: true, message: `${updated.name} updated${input.newPin ? " · new PIN active" : ""}` };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

async function getTokenVersion(gymId: string) {
  const [row] = await db.select({ v: gyms.tokenVersion }).from(gyms).where(eq(gyms.id, gymId)).limit(1);
  return row?.v ?? 0;
}

/** Active ⇄ Suspended. Suspension pauses login, join page, reminders and bot commands. */
export async function toggleGymStatusAction(gymId: string): Promise<ActionResult<{ status: "active" | "suspended" }>> {
  const admin = await requireAdmin();
  const [gym] = await db.select().from(gyms).where(eq(gyms.id, gymId)).limit(1);
  if (!gym) return { ok: false, error: "Gym not found." };
  const next = gym.status === "active" ? "suspended" : "active";
  await db.update(gyms).set({ status: next, updatedAt: new Date() }).where(eq(gyms.id, gymId));
  await db.insert(auditLogs).values({
    actorType: "admin",
    actor: admin.email,
    gymId,
    action: next === "active" ? "gym.activated" : "gym.suspended",
    detail: `${gym.name} (/${gym.slug})`,
  });
  revalidatePath("/admin");
  return {
    ok: true,
    message:
      next === "active"
        ? `${gym.name} reactivated — dashboard, join page and reminders are live.`
        : `${gym.name} suspended — reminders, bot and dashboard are paused.`,
    data: { status: next },
  };
}
