import { NextResponse, type NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { botLogs, gyms } from "@/lib/db/schema";
import { hmacHex, safeEqual } from "@/lib/crypto";
import { handleOwnerCommand, logBotMessage, normalizePhone, replyToOwner } from "@/lib/whatsapp";

/** Meta webhook verification handshake. */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const mode = sp.get("hub.mode");
  const token = sp.get("hub.verify_token");
  const challenge = sp.get("hub.challenge");
  const expected = process.env.META_VERIFY_TOKEN ?? "";

  if (mode === "subscribe" && expected && token && safeEqual(token, expected)) {
    return new NextResponse(challenge ?? "", { status: 200 });
  }
  return new NextResponse("Forbidden", { status: 403 });
}

type MetaWebhookPayload = {
  entry?: {
    changes?: {
      value?: {
        metadata?: { phone_number_id?: string; display_phone_number?: string };
        contacts?: { profile?: { name?: string }; wa_id?: string }[];
        messages?: {
          from?: string;
          id?: string;
          type?: string;
          text?: { body?: string };
          button?: { text?: string };
          interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } };
        }[];
      };
    }[];
  }[];
};

/**
 * Meta sends one webhook to the app. The gym is resolved ONLY from the
 * phone_number_id in Meta's payload, then the sender must match that gym's owner phone.
 */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  const appSecret = process.env.META_APP_SECRET ?? "";

  if (!appSecret && process.env.NODE_ENV === "production") {
    return new NextResponse("Webhook signature verification is not configured.", { status: 503 });
  }
  if (appSecret) {
    const signature = req.headers.get("x-hub-signature-256") ?? "";
    const expected = `sha256=${hmacHex(appSecret, raw)}`;
    if (!signature || !safeEqual(signature, expected)) {
      return new NextResponse("Invalid signature", { status: 401 });
    }
  }

  let payload: MetaWebhookPayload;
  try {
    payload = JSON.parse(raw) as MetaWebhookPayload;
  } catch {
    return new NextResponse("Bad JSON", { status: 400 });
  }

  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value;
      const phoneNumberId = value?.metadata?.phone_number_id;
      if (!phoneNumberId || !value?.messages?.length) continue;

      const [gym] = await db
        .select()
        .from(gyms)
        .where(eq(gyms.metaPhoneNumberId, phoneNumberId))
        .limit(1);
      if (!gym) continue;

      for (const message of value.messages) {
        const from = normalizePhone(message.from ?? "");
        const text =
          message.text?.body ??
          message.button?.text ??
          message.interactive?.button_reply?.title ??
          message.interactive?.list_reply?.title ??
          "";
        if (!text) continue;

        const isOwner = from === normalizePhone(gym.ownerPhone);
        await logBotMessage(gym.id, {
          direction: "in",
          fromNumber: from,
          body: text,
          command: isOwner ? null : "unauthorized",
          metaMessageId: message.id ?? null,
        });

        if (!isOwner) {
          // Ignore messages from anyone who isn't this gym's verified owner.
          continue;
        }
        if (gym.status !== "active") continue;

        const { reply, command } = await handleOwnerCommand(gym, from, text, message.id ?? null);
        if (message.id) {
          await db
            .update(botLogs)
            .set({ command })
            .where(and(eq(botLogs.gymId, gym.id), eq(botLogs.metaMessageId, message.id)));
        }
        await replyToOwner(gym, from, reply, message.id ?? null);
      }
    }
  }

  return NextResponse.json({ received: true });
}
