import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { auditLogs } from "@/lib/db/schema";
import { decryptSecret } from "@/lib/crypto";
import { verifyRazorpaySignature } from "@/lib/razorpay";
import { findPaymentByRazorpayLink, getGymBySlug, markPaymentPaid } from "@/lib/tenant";

type RazorpayWebhook = {
  event?: string;
  payload?: {
    payment_link?: { entity?: { id?: string } };
    payment?: {
      entity?: { id?: string; notes?: Record<string, string>; order_id?: string };
    };
  };
};

/**
 * Per-gym Razorpay webhook: /api/webhooks/razorpay/<slug>
 * Signature is verified with THAT gym's webhook secret and lookups are gym-scoped.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const raw = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";

  const gym = await getGymBySlug(slug);
  if (!gym) return new NextResponse("Unknown gym", { status: 404 });

  const secret = decryptSecret(gym.razorpayWebhookSecret);
  if (!secret) return new NextResponse("Webhook not configured", { status: 400 });
  if (!signature || !verifyRazorpaySignature(raw, signature, secret)) {
    return new NextResponse("Invalid signature", { status: 401 });
  }

  let body: RazorpayWebhook;
  try {
    body = JSON.parse(raw) as RazorpayWebhook;
  } catch {
    return new NextResponse("Bad JSON", { status: 400 });
  }

  const event = body.event ?? "";
  const paymentEntity = body.payload?.payment?.entity;
  const linkId = body.payload?.payment_link?.entity?.id;
  const razorpayPaymentId = paymentEntity?.id ?? null;

  try {
    if (event === "payment_link.paid" && linkId) {
      const payment = await findPaymentByRazorpayLink(gym.id, linkId);
      if (payment) {
        const result = await markPaymentPaid(gym.id, payment.id, razorpayPaymentId);
        if (result.changed) {
          await db.insert(auditLogs).values({
            actorType: "razorpay",
            actor: `razorpay:${gym.slug}`,
            gymId: gym.id,
            action: "payment_link.paid",
            detail: `Payment ${payment.id} marked paid${razorpayPaymentId ? ` (${razorpayPaymentId})` : ""}`,
          });
        }
      }
    } else if (event === "payment.captured" || event === "payment_link.paid") {
      const refPaymentId = paymentEntity?.notes?.payment_id;
      if (refPaymentId && paymentEntity?.notes?.gym_id === gym.id) {
        await markPaymentPaid(gym.id, refPaymentId, razorpayPaymentId);
      }
    }
  } catch (error) {
    // Returning 500 lets Razorpay retry; markPaymentPaid is idempotent.
    return NextResponse.json({ ok: false, error: (error as Error).message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
