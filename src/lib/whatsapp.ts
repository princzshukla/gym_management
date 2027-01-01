import "server-only";
import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "./db";
import { botLogs, payments, type Gym } from "./db/schema";
import { decryptSecret } from "./crypto";
import { getDashboard, getPlans, findMembersForBot, recordPayment } from "./tenant";
import { formatDate, formatINR, normalizePhone, prettyPhone, todayStr } from "./utils";

export type OutboundResult = {
  status: "sent" | "simulated" | "failed";
  messageId?: string;
  error?: string;
};

const GRAPH_VERSION = "v21.0";

export function whatsappIsLive(gym: Pick<Gym, "metaPhoneNumberId" | "metaAccessToken">) {
  if ((process.env.WHATSAPP_MODE ?? "auto") === "simulate") return false;
  return Boolean(gym.metaPhoneNumberId && decryptSecret(gym.metaAccessToken));
}

async function postToMeta(
  gym: Pick<Gym, "metaPhoneNumberId" | "metaAccessToken">,
  payload: Record<string, unknown>,
): Promise<OutboundResult> {
  const token = decryptSecret(gym.metaAccessToken);
  if (!token || !gym.metaPhoneNumberId) {
    return { status: "failed", error: "WhatsApp is not connected for this gym." };
  }
  try {
    const res = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${gym.metaPhoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ messaging_product: "whatsapp", ...payload }),
        signal: AbortSignal.timeout(15_000),
      },
    );
    const data = (await res.json().catch(() => ({}))) as {
      messages?: { id: string }[];
      error?: { message?: string };
    };
    if (!res.ok) {
      return { status: "failed", error: data.error?.message ?? `Meta API error ${res.status}` };
    }
    return { status: "sent", messageId: data.messages?.[0]?.id };
  } catch (error) {
    return { status: "failed", error: (error as Error).message };
  }
}

export async function sendWhatsAppText(
  gym: Pick<Gym, "metaPhoneNumberId" | "metaAccessToken">,
  to: string,
  body: string,
): Promise<OutboundResult> {
  const phone = normalizePhone(to);
  if (!whatsappIsLive(gym)) {
    return { status: "simulated", messageId: `sim_${Date.now().toString(36)}` };
  }
  return postToMeta(gym, { to: phone, type: "text", text: { preview_url: false, body } });
}

/** Send an approved utility template (used for proactive reminders outside 24h window). */
export async function sendWhatsAppTemplate(
  gym: Pick<Gym, "metaPhoneNumberId" | "metaAccessToken">,
  to: string,
  templateName: string,
  bodyParams: string[],
  languageCode = "en",
): Promise<OutboundResult> {
  const phone = normalizePhone(to);
  if (!whatsappIsLive(gym)) {
    return { status: "simulated", messageId: `sim_${Date.now().toString(36)}` };
  }
  return postToMeta(gym, {
    to: phone,
    type: "template",
    template: {
      name: templateName,
      language: { code: languageCode },
      components: [
        {
          type: "body",
          parameters: bodyParams.map((text) => ({ type: "text", text })),
        },
      ],
    },
  });
}

export async function logBotMessage(
  gymId: string | null,
  input: {
    direction: "in" | "out";
    fromNumber?: string | null;
    toNumber?: string | null;
    body: string;
    command?: string | null;
    metaMessageId?: string | null;
  },
) {
  await db.insert(botLogs).values({
    gymId,
    direction: input.direction,
    fromNumber: input.fromNumber ?? null,
    toNumber: input.toNumber ?? null,
    body: input.body,
    command: input.command ?? null,
    metaMessageId: input.metaMessageId ?? null,
  });
}

const HELP_TEXT = [
  "🤖 *GymFlow Bot* — owner commands:",
  "",
  "• *paid <name or last 4 digits>* — record a renewal (e.g. paid Rahul)",
  "• *report* — today's collection & membership snapshot",
  "• *help* — show this message",
].join("\n");

async function buildReport(gym: Gym) {
  const dash = await getDashboard(gym.id, gym.notifyDaysBefore);
  const startOfDay = new Date(`${todayStr()}T00:00:00+05:30`);
  const [todayRes] = await db
    .select({ s: sql<number>`coalesce(sum(${payments.amount}), 0)` })
    .from(payments)
    .where(
      and(eq(payments.gymId, gym.id), eq(payments.status, "paid"), gte(payments.paidAt, startOfDay)),
    );
  const todayCollection = Number(todayRes?.s ?? 0);

  return [
    `📊 *${gym.name} — Report*`,
    "",
    `👥 Active members: ${dash.activeMembers} / ${dash.totalMembers}`,
    `⏳ Expiring in ${gym.notifyDaysBefore} days: ${dash.expiringSoon}`,
    `❌ Expired: ${dash.expiredMembers}`,
    "",
    `💰 Collected today: ${formatINR(todayCollection)}`,
    `📅 Collected this month: ${formatINR(dash.monthRevenue)}`,
    `🧾 Pending payments: ${dash.pendingCount} (${formatINR(dash.pendingAmount)})`,
  ].join("\n");
}

/**
 * Handle one inbound WhatsApp text from a verified gym owner.
 * The gym is resolved by phone_number_id, never from the message body.
 */
export async function handleOwnerCommand(
  gym: Gym,
  fromPhone: string,
  text: string,
  metaMessageId?: string | null,
) {
  const trimmed = text.trim();
  const lower = trimmed.toLowerCase();
  let reply = "";
  let command = "unknown";

  try {
    if (lower === "help" || lower === "hi" || lower === "hello" || lower === "menu") {
      command = "help";
      reply = HELP_TEXT;
    } else if (lower === "report" || lower === "today" || lower === "stats") {
      command = "report";
      reply = await buildReport(gym);
    } else if (lower.startsWith("paid")) {
      command = "paid";
      const query = trimmed.slice(4).trim();
      if (!query) {
        reply = "Usage: *paid <member name or last 4 digits>*\nExample: paid Rahul";
      } else {
        const matches = await findMembersForBot(gym.id, query);
        const exact = matches.find((m) => m.name.toLowerCase() === query.toLowerCase());
        const target = exact ?? (matches.length === 1 ? matches[0] : null);

        if (!target && matches.length === 0) {
          reply = `❌ No member found for "${query}" in ${gym.name}.`;
        } else if (!target) {
          const options = matches
            .map((m) => `• ${m.name} (…${m.phone.slice(-4)})`)
            .join("\n");
          reply = `Found multiple members matching "${query}":\n${options}\n\nSend *paid <last 4 digits>* to pick one.`;
        } else if (!target.planId) {
          reply = `⚠️ ${target.name} has no membership plan assigned. Please set a plan in the dashboard.`;
        } else {
          const allPlans = await getPlans(gym.id, true);
          const plan = allPlans.find((p) => p.id === target.planId);
          if (!plan) {
            reply = `⚠️ No active plans configured for ${gym.name}.`;
          } else {
            const result = await recordPayment(gym.id, {
              memberId: target.id,
              planId: plan.id,
              amount: plan.price,
              method: "cash",
              source: "bot",
              botMessageId: metaMessageId ?? undefined,
            });
            reply = result.duplicate
              ? "✅ This WhatsApp command was already processed. No second payment was created."
              : [
                  `✅ *Payment recorded*`,
                  ``,
                  `👤 ${result.member.name}`,
                  `💳 ${plan.name} — ${formatINR(result.payment.amount)} (cash)`,
                  `📅 New expiry: ${formatDate(result.member.expiryDate)}`,
                ].join("\n");
          }
        }
      }
    } else {
      reply = `I didn't understand that. 🤔\n\n${HELP_TEXT}`;
    }
  } catch (error) {
    command = "error";
    reply = `⚠️ Something went wrong: ${(error as Error).message}`;
  }

  return { reply, command };
}

export async function replyToOwner(gym: Gym, ownerPhone: string, body: string, metaMessageId?: string | null) {
  const result = await sendWhatsAppText(gym, ownerPhone, body);
  await logBotMessage(gym.id, {
    direction: "out",
    toNumber: prettyPhone(ownerPhone),
    body,
    metaMessageId: result.messageId ?? metaMessageId ?? null,
  });
  return result;
}

export { normalizePhone };
