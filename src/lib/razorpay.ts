import "server-only";
import type { Gym } from "./db/schema";
import { decryptSecret, hmacHex, safeEqual } from "./crypto";
import { normalizePhone } from "./utils";

export type RazorpayLinkResult =
  | { ok: true; mode: "live" | "simulated"; linkId: string; url: string }
  | { ok: false; error: string };

export function razorpayConfigured(gym: Pick<Gym, "razorpayKeyId" | "razorpayKeySecret">) {
  return Boolean(gym.razorpayKeyId && decryptSecret(gym.razorpayKeySecret));
}

export function razorpayIsLive(gym: Pick<Gym, "razorpayKeyId" | "razorpayKeySecret">) {
  if ((process.env.RAZORPAY_MODE ?? "auto") === "simulate") return false;
  return razorpayConfigured(gym);
}

/**
 * Create a Razorpay payment link using the GYM's own keys, so money settles
 * directly into the gym's account. Falls back to a local simulated checkout.
 */
export async function createPaymentLink(
  gym: Gym,
  input: {
    amountPaise: number;
    description: string;
    memberName: string;
    memberPhone: string;
    referenceId: string;
    callbackUrl: string;
  },
): Promise<RazorpayLinkResult> {
  if (!razorpayIsLive(gym)) {
    return {
      ok: true,
      mode: "simulated",
      linkId: `plink_sim_${input.referenceId.slice(0, 8)}`,
      url: `${process.env.APP_URL ?? "http://localhost:3000"}/pay/simulate/${input.referenceId}`,
    };
  }

  const keyId = gym.razorpayKeyId!;
  const keySecret = decryptSecret(gym.razorpayKeySecret)!;
  try {
    const res = await fetch("https://api.razorpay.com/v1/payment_links", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: Math.round(input.amountPaise),
        currency: "INR",
        description: input.description,
        customer: { name: input.memberName, contact: normalizePhone(input.memberPhone) },
        notify: { sms: true, email: false },
        reminder_enable: true,
        callback_url: input.callbackUrl,
        callback_method: "get",
        notes: { gym_id: gym.id, payment_id: input.referenceId },
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const data = (await res.json().catch(() => ({}))) as {
      id?: string;
      short_url?: string;
      error?: { description?: string };
    };
    if (!res.ok || !data.id || !data.short_url) {
      return { ok: false, error: data.error?.description ?? `Razorpay error ${res.status}` };
    }
    return { ok: true, mode: "live", linkId: data.id, url: data.short_url };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

/** Verify X-Razorpay-Signature against the gym's webhook secret. */
export function verifyRazorpaySignature(rawBody: string, signature: string, secret: string) {
  const expected = hmacHex(secret, rawBody);
  return safeEqual(expected, signature);
}
