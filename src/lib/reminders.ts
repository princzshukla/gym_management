import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "./db";
import { reminders, type Gym } from "./db/schema";
import { getMembersDueForReminder } from "./tenant";
import { logBotMessage, sendWhatsAppTemplate, sendWhatsAppText, whatsappIsLive } from "./whatsapp";
import { formatDate, formatINR, prettyPhone } from "./utils";

export type ReminderRunSummary = {
  due: number;
  sent: number;
  simulated: number;
  failed: number;
  skipped: number;
};

function buildReminderText(
  gym: Pick<Gym, "name" | "upiId">,
  member: { name: string; expiryDate: string; planName: string | null; planPrice: number | null },
) {
  const lines = [
    `Hi ${member.name.split(" ")[0]} 👋`,
    "",
    `Your *${gym.name}* membership expires on *${formatDate(member.expiryDate)}*.`,
  ];
  if (member.planName && member.planPrice) {
    lines.push(`Renew your ${member.planName} plan (${formatINR(member.planPrice)}) to keep going strong! 💪`);
  }
  if (gym.upiId) lines.push(`Pay via UPI: ${gym.upiId}`);
  lines.push("", "See you at the gym!");
  return lines.join("\n");
}

/**
 * Send expiry reminders for one gym (or all active gyms when gym is omitted).
 * Deduped by member + expiry date so nobody gets spammed twice.
 */
export async function runExpiryReminders(
  gymsToRun: Gym[],
  opts?: { memberId?: string },
): Promise<ReminderRunSummary> {
  const summary: ReminderRunSummary = { due: 0, sent: 0, simulated: 0, failed: 0, skipped: 0 };
  const templateName = process.env.WHATSAPP_REMINDER_TEMPLATE ?? "";

  for (const gym of gymsToRun) {
    if (gym.status !== "active") continue;
    const due = await getMembersDueForReminder(gym.id, gym.notifyDaysBefore);
    for (const member of due) {
      if (opts?.memberId && member.id !== opts.memberId) continue;
      summary.due += 1;

      const dedupeKey = `${gym.id}:${member.id}:${member.expiryDate}`;
      const inserted = await db
        .insert(reminders)
        .values({
          gymId: gym.id,
          memberId: member.id,
          kind: "expiry",
          status: "queued",
          message: "",
          dueDate: member.expiryDate,
          dedupeKey,
        })
        .onConflictDoNothing({ target: reminders.dedupeKey })
        .returning({ id: reminders.id });

      let reminderId = inserted[0]?.id;
      if (!reminderId) {
        const retryableStatuses = whatsappIsLive(gym) ? ["failed", "simulated"] as const : ["failed"] as const;
        const [retry] = await db
          .update(reminders)
          .set({
            status: "queued",
            message: "",
            providerMessageId: null,
            error: null,
            sentAt: null,
            createdAt: new Date(),
          })
          .where(and(eq(reminders.dedupeKey, dedupeKey), inArray(reminders.status, [...retryableStatuses])))
          .returning({ id: reminders.id });
        reminderId = retry?.id;
      }
      if (!reminderId) {
        summary.skipped += 1;
        continue;
      }

      const message = buildReminderText(gym, member);
      let result;
      if (templateName && (process.env.WHATSAPP_MODE ?? "auto") !== "simulate" && gym.metaPhoneNumberId) {
        result = await sendWhatsAppTemplate(gym, member.phone, templateName, [
          member.name.split(" ")[0],
          gym.name,
          formatDate(member.expiryDate),
        ]);
      } else {
        result = await sendWhatsAppText(gym, member.phone, message);
      }

      const status = result.status === "sent" ? "sent" : result.status === "simulated" ? "simulated" : "failed";
      if (status === "sent") summary.sent += 1;
      else if (status === "simulated") summary.simulated += 1;
      else summary.failed += 1;

      await db
        .update(reminders)
        .set({
          message,
          status,
          providerMessageId: result.messageId ?? null,
          error: result.error ?? null,
          sentAt: status === "failed" ? null : new Date(),
        })
        .where(and(eq(reminders.id, reminderId), eq(reminders.gymId, gym.id)));

      await logBotMessage(gym.id, {
        direction: "out",
        toNumber: prettyPhone(member.phone),
        body: message,
        command: "reminder",
        metaMessageId: result.messageId ?? null,
      });
    }
  }
  return summary;
}
