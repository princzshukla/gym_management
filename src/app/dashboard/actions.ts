"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { auditLogs, gyms } from "@/lib/db/schema";
import {
  clearOwnerSession,
  createOwnerSession,
  requireActiveOwnerGym,
  requireOwnerGym,
} from "@/lib/auth";
import { encryptSecret, maskSecret, decryptSecret } from "@/lib/crypto";
import { hashPin, isValidPin, verifyPin } from "@/lib/pin";
import {
  createMember,
  createPendingPayment,
  createPlan,
  deleteMember,
  getMember,
  getPlans,
  markPaymentPaid,
  recordPayment,
  updateMember,
  updatePlan,
} from "@/lib/tenant";
import { createPaymentLink, razorpayIsLive } from "@/lib/razorpay";
import { runExpiryReminders } from "@/lib/reminders";
import { logBotMessage, sendWhatsAppText } from "@/lib/whatsapp";
import {
  memberSchema,
  memberUpdateSchema,
  paymentSchema,
  planSchema,
  settingsSchema,
} from "@/lib/validation";
import { formatDate, formatINR, normalizePhone } from "@/lib/utils";
import type { ActionResult, FormState } from "@/lib/types";

function revalidateDashboard() {
  for (const path of [
    "/dashboard",
    "/dashboard/members",
    "/dashboard/payments",
    "/dashboard/reminders",
    "/dashboard/bot",
    "/dashboard/settings",
  ]) {
    revalidatePath(path);
  }
}

async function audit(
  gymId: string,
  actor: string,
  action: string,
  detail?: string,
) {
  await db.insert(auditLogs).values({ actorType: "owner", actor, gymId, action, detail: detail ?? null });
}

export async function logout() {
  await clearOwnerSession();
  redirect("/login");
}

/* ----------------------------- Members ----------------------------- */

export async function addMemberAction(input: {
  name: string;
  phone: string;
  planId: string;
  notes?: string;
}): Promise<ActionResult> {
  const gym = await requireActiveOwnerGym();
  const parsed = memberSchema.safeParse({ ...input, joinDate: "" });
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { ok: false, error: first?.message ?? "Check the form and try again." };
  }
  try {
    const member = await createMember(gym.id, {
      name: parsed.data.name,
      phone: parsed.data.phone,
      planId: parsed.data.planId,
      notes: parsed.data.notes || undefined,
    });
    await audit(gym.id, gym.ownerName, "member.created", `${member.name} (${member.phone})`);
    revalidateDashboard();
    return {
      ok: true,
      message: `${member.name} added · valid till ${formatDate(member.expiryDate)}`,
    };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

export async function updateMemberAction(
  memberId: string,
  input: { name: string; phone: string; expiryDate: string; notes?: string },
): Promise<ActionResult> {
  const gym = await requireActiveOwnerGym();
  const parsed = memberUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the member details." };
  }
  try {
    const updated = await updateMember(gym.id, memberId, parsed.data);
    if (!updated) return { ok: false, error: "Member not found in your gym." };
    await audit(gym.id, gym.ownerName, "member.updated", `${updated.name} (${updated.phone})`);
    revalidateDashboard();
    return { ok: true, message: "Member updated." };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

export async function deleteMemberAction(memberId: string): Promise<ActionResult> {
  const gym = await requireActiveOwnerGym();
  try {
    const deleted = await deleteMember(gym.id, memberId);
    if (!deleted) return { ok: false, error: "Member not found in your gym." };
    await audit(gym.id, gym.ownerName, "member.deleted", memberId);
    revalidateDashboard();
    return { ok: true, message: "Member removed." };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

/* ---------------------------- Payments ---------------------------- */

export async function recordPaymentAction(input: {
  memberId: string;
  planId: string;
  amountRupees: number;
  method: "cash" | "upi" | "razorpay";
  notes?: string;
}): Promise<ActionResult> {
  const gym = await requireActiveOwnerGym();
  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the payment details." };
  }
  try {
    const result = await recordPayment(gym.id, {
      memberId: parsed.data.memberId,
      planId: parsed.data.planId,
      amount: Math.round(parsed.data.amountRupees * 100),
      method: parsed.data.method,
      notes: parsed.data.notes || undefined,
      source: "dashboard",
    });
    await audit(
      gym.id,
      gym.ownerName,
      "payment.recorded",
      `${formatINR(result.payment.amount)} from ${result.member.name}`,
    );
    revalidateDashboard();
    return {
      ok: true,
      message: `${formatINR(result.payment.amount)} recorded for ${result.member.name} · new expiry ${formatDate(result.member.expiryDate)}`,
    };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

export async function sendPaymentLinkAction(input: {
  memberId: string;
  planId: string;
}): Promise<ActionResult<{ paymentId: string; url: string; mode: "live" | "simulated"; whatsapp: string }>> {
  const gym = await requireActiveOwnerGym();
  try {
    const member = await getMember(gym.id, input.memberId);
    if (!member) return { ok: false, error: "Member not found in your gym." };
    const allPlans = await getPlans(gym.id);
    const plan = allPlans.find((p) => p.id === input.planId);
    if (!plan) return { ok: false, error: "Choose a valid plan." };

    const paymentId = randomUUID();
    const appUrl = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
    const link = await createPaymentLink(gym, {
      amountPaise: plan.price,
      description: `${plan.name} membership — ${member.name}`,
      memberName: member.name,
      memberPhone: member.phone,
      referenceId: paymentId,
      callbackUrl: `${appUrl}/pay/return?payment_id=${paymentId}`,
    });
    if (!link.ok) return { ok: false, error: `Could not create payment link: ${link.error}` };

    await createPendingPayment(gym.id, {
      id: paymentId,
      memberId: member.id,
      planId: plan.id,
      amount: plan.price,
      razorpayPaymentLinkId: link.linkId,
      razorpayLinkUrl: link.url,
      mode: link.mode,
    });

    const waMessage = [
      `Hi ${member.name.split(" ")[0]} 👋`,
      "",
      `Your *${gym.name}* membership renewal is ready: ${plan.name} — ${formatINR(plan.price)}.`,
      `Pay securely here: ${link.url}`,
    ].join("\n");
    const wa = await sendWhatsAppText(gym, member.phone, waMessage);
    await logBotMessage(gym.id, {
      direction: "out",
      toNumber: member.phone,
      body: waMessage,
      command: "payment_link",
      metaMessageId: wa.messageId ?? null,
    });

    await audit(gym.id, gym.ownerName, "payment_link.created", `${member.name} · ${formatINR(plan.price)}`);
    revalidateDashboard();
    return {
      ok: true,
      message:
        link.mode === "live"
          ? "Razorpay link created and sent on WhatsApp."
          : "Demo checkout link created (no Razorpay keys connected).",
      data: { paymentId, url: link.url, mode: link.mode, whatsapp: wa.status },
    };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

export async function markPendingPaidAction(paymentId: string): Promise<ActionResult> {
  const gym = await requireActiveOwnerGym();
  try {
    const result = await markPaymentPaid(gym.id, paymentId, `manual_${Date.now().toString(36)}`);
    if (!result.changed) return { ok: false, error: "This payment is not pending (or was not found)." };
    await audit(gym.id, gym.ownerName, "payment.marked_paid", paymentId);
    revalidateDashboard();
    return { ok: true, message: "Payment marked as paid and membership extended." };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

/* ---------------------------- Reminders ---------------------------- */

export async function sendReminderNowAction(memberId?: string): Promise<ActionResult<string>> {
  const gym = await requireActiveOwnerGym();
  try {
    const summary = await runExpiryReminders([gym], { memberId });
    revalidateDashboard();
    if (summary.due === 0) {
      return { ok: true, message: "No members are due for a reminder right now." };
    }
    const parts: string[] = [];
    if (summary.sent) parts.push(`${summary.sent} sent via WhatsApp`);
    if (summary.simulated) parts.push(`${summary.simulated} simulated (no live WhatsApp)`);
    if (summary.skipped) parts.push(`${summary.skipped} already reminded`);
    if (summary.failed) parts.push(`${summary.failed} failed`);
    return { ok: true, message: `Reminders: ${parts.join(" · ") || "nothing to send"}.` };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

/* ------------------------------ Plans ------------------------------ */

export async function createPlanAction(input: {
  name: string;
  durationMonths: number;
  priceRupees: number;
  description?: string;
}): Promise<ActionResult> {
  const gym = await requireActiveOwnerGym();
  const parsed = planSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the plan." };
  try {
    await createPlan(gym.id, {
      name: parsed.data.name,
      durationMonths: parsed.data.durationMonths,
      price: Math.round(parsed.data.priceRupees * 100),
      description: parsed.data.description || undefined,
    });
    revalidateDashboard();
    return { ok: true, message: `Plan "${parsed.data.name}" created.` };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

export async function updatePlanAction(
  planId: string,
  input: { name: string; durationMonths: number; priceRupees: number; description?: string; isActive: boolean },
): Promise<ActionResult> {
  const gym = await requireActiveOwnerGym();
  const parsed = planSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the plan." };
  try {
    const updated = await updatePlan(gym.id, planId, {
      name: parsed.data.name,
      durationMonths: parsed.data.durationMonths,
      price: Math.round(parsed.data.priceRupees * 100),
      description: parsed.data.description || undefined,
      isActive: Boolean(parsed.data.isActive),
    });
    if (!updated) return { ok: false, error: "Plan not found in your gym." };
    revalidateDashboard();
    return { ok: true, message: "Plan updated." };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

/* --------------------------- Form actions --------------------------- */

export async function updateSettingsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const gym = await requireActiveOwnerGym();
  const parsed = settingsSchema.safeParse({
    name: formData.get("name"),
    tagline: formData.get("tagline"),
    address: formData.get("address"),
    brandColor: formData.get("brandColor"),
    ownerName: formData.get("ownerName"),
    ownerPhone: formData.get("ownerPhone"),
    notifyDaysBefore: formData.get("notifyDaysBefore"),
    upiId: formData.get("upiId"),
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form." };
  const d = parsed.data;
  await db
    .update(gyms)
    .set({
      name: d.name,
      tagline: d.tagline || null,
      address: d.address || null,
      brandColor: d.brandColor,
      ownerName: d.ownerName,
      ownerPhone: normalizePhone(d.ownerPhone),
      notifyDaysBefore: d.notifyDaysBefore,
      upiId: d.upiId || null,
      updatedAt: new Date(),
    })
    .where(eq(gyms.id, gym.id));
  await audit(gym.id, gym.ownerName, "settings.updated");
  revalidateDashboard();
  return { ok: true, message: "Profile saved." };
}

export async function changePinAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const gym = await requireOwnerGym();
  if (gym.status !== "active") return { ok: false, error: "Account is suspended." };
  const currentPin = String(formData.get("currentPin") ?? "").trim();
  const newPin = String(formData.get("newPin") ?? "").trim();
  const confirmPin = String(formData.get("confirmPin") ?? "").trim();

  if (!verifyPin(currentPin, gym.pinHash)) return { ok: false, error: "Current PIN is incorrect." };
  if (!isValidPin(newPin)) return { ok: false, error: "New PIN must be 4 to 6 digits." };
  if (newPin !== confirmPin) return { ok: false, error: "New PIN and confirmation do not match." };
  if (newPin === currentPin) return { ok: false, error: "Choose a PIN different from your current one." };

  const [updated] = await db
    .update(gyms)
    .set({
      pinHash: hashPin(newPin),
      tokenVersion: sql`${gyms.tokenVersion} + 1`,
      updatedAt: new Date(),
    })
    .where(and(eq(gyms.id, gym.id), eq(gyms.status, "active")))
    .returning({ tokenVersion: gyms.tokenVersion });
  if (!updated) return { ok: false, error: "Account is suspended." };
  // Invalidate every other session and re-issue one for this browser.
  await createOwnerSession({ id: gym.id, tokenVersion: updated.tokenVersion });
  await audit(gym.id, gym.ownerName, "pin.changed");
  revalidateDashboard();
  return { ok: true, message: "PIN updated. Other signed-in devices were logged out." };
}

export async function updateWhatsAppAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const gym = await requireActiveOwnerGym();
  const phoneNumberId = String(formData.get("metaPhoneNumberId") ?? "").trim();
  const phoneNumber = String(formData.get("metaPhoneNumber") ?? "").trim();
  const accessToken = String(formData.get("metaAccessToken") ?? "").trim();

  if (phoneNumberId && !/^\d{6,32}$/.test(phoneNumberId)) {
    return { ok: false, error: "Meta phone number ID should be numeric (from the Meta developer dashboard)." };
  }
  if (phoneNumberId) {
    const [clash] = await db
      .select({ id: gyms.id })
      .from(gyms)
      .where(eq(gyms.metaPhoneNumberId, phoneNumberId))
      .limit(1);
    if (clash && clash.id !== gym.id) {
      return { ok: false, error: "That Meta phone number ID is already connected to another gym." };
    }
  }

  await db
    .update(gyms)
    .set({
      metaPhoneNumberId: phoneNumberId || null,
      metaPhoneNumber: phoneNumber ? normalizePhone(phoneNumber) : null,
      ...(accessToken ? { metaAccessToken: encryptSecret(accessToken) } : {}),
      updatedAt: new Date(),
    })
    .where(eq(gyms.id, gym.id));
  await audit(gym.id, gym.ownerName, "whatsapp.updated");
  revalidateDashboard();
  return {
    ok: true,
    message: accessToken ? "WhatsApp settings saved. Token stored encrypted." : "WhatsApp settings saved.",
  };
}

export async function disconnectWhatsAppAction(): Promise<ActionResult> {
  const gym = await requireActiveOwnerGym();
  await db
    .update(gyms)
    .set({
      metaPhoneNumberId: null,
      metaPhoneNumber: null,
      metaAccessToken: null,
      updatedAt: new Date(),
    })
    .where(eq(gyms.id, gym.id));
  await audit(gym.id, gym.ownerName, "whatsapp.disconnected");
  revalidateDashboard();
  return { ok: true, message: "WhatsApp disconnected. Messages will be simulated." };
}

export async function updateRazorpayAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const gym = await requireActiveOwnerGym();
  const keyId = String(formData.get("razorpayKeyId") ?? "").trim();
  const keySecret = String(formData.get("razorpayKeySecret") ?? "").trim();
  const webhookSecret = String(formData.get("razorpayWebhookSecret") ?? "").trim();

  if (keyId && !keyId.startsWith("rzp_")) {
    return { ok: false, error: "Razorpay Key ID should start with rzp_." };
  }
  await db
    .update(gyms)
    .set({
      razorpayKeyId: keyId || null,
      ...(keySecret ? { razorpayKeySecret: encryptSecret(keySecret) } : {}),
      ...(webhookSecret ? { razorpayWebhookSecret: encryptSecret(webhookSecret) } : {}),
      updatedAt: new Date(),
    })
    .where(eq(gyms.id, gym.id));
  await audit(gym.id, gym.ownerName, "razorpay.updated");
  revalidateDashboard();
  return { ok: true, message: "Razorpay settings saved. Secrets stored encrypted." };
}

export async function disconnectRazorpayAction(): Promise<ActionResult> {
  const gym = await requireActiveOwnerGym();
  await db
    .update(gyms)
    .set({
      razorpayKeyId: null,
      razorpayKeySecret: null,
      razorpayWebhookSecret: null,
      updatedAt: new Date(),
    })
    .where(eq(gyms.id, gym.id));
  await audit(gym.id, gym.ownerName, "razorpay.disconnected");
  revalidateDashboard();
  return { ok: true, message: "Razorpay disconnected. Payment links will use demo checkout." };
}

/** Helper for settings view: never send raw secrets to the browser. */
export async function getConnectionSummary() {
  const gym = await requireOwnerGym();
  return {
    whatsapp: {
      connected: Boolean(gym.metaPhoneNumberId && decryptSecret(gym.metaAccessToken)),
      phoneNumberId: gym.metaPhoneNumberId ?? "",
      phoneNumber: gym.metaPhoneNumber ?? "",
      tokenMask: maskSecret(decryptSecret(gym.metaAccessToken)),
      liveMode: (process.env.WHATSAPP_MODE ?? "auto") !== "simulate",
    },
    razorpay: {
      configured: Boolean(gym.razorpayKeyId && decryptSecret(gym.razorpayKeySecret)),
      keyId: gym.razorpayKeyId ?? "",
      keySecretMask: maskSecret(decryptSecret(gym.razorpayKeySecret)),
      webhookSecretMask: maskSecret(decryptSecret(gym.razorpayWebhookSecret)),
      liveMode: razorpayIsLive(gym),
    },
  };
}
