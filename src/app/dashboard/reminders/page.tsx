import { requireOwnerGym } from "@/lib/auth";
import { getMembersDueForReminder, getReminders } from "@/lib/tenant";
import { decryptSecret } from "@/lib/crypto";
import { PageHeader } from "@/components/page-header";
import { RemindersView } from "./reminders-view";

export const metadata = { title: "Reminders" };

export const instant = false;

export default async function RemindersPage() {
  const gym = await requireOwnerGym();
  const [reminders, due] = await Promise.all([
    getReminders(gym.id, 100),
    getMembersDueForReminder(gym.id, gym.notifyDaysBefore),
  ]);

  const whatsappLive =
    (process.env.WHATSAPP_MODE ?? "auto") !== "simulate" &&
    Boolean(gym.metaPhoneNumberId && decryptSecret(gym.metaAccessToken));

  return (
    <div>
      <PageHeader
        eyebrow={gym.name}
        title="Reminders"
        description={`Members get a polite WhatsApp nudge ${gym.notifyDaysBefore} day${gym.notifyDaysBefore === 1 ? "" : "s"} before their membership expires. Each member is reminded once per expiry date.`}
      />
      <RemindersView
        whatsappLive={whatsappLive}
        notifyDaysBefore={gym.notifyDaysBefore}
        reminders={reminders.map((r) => ({
          id: r.id,
          memberId: r.memberId,
          memberName: r.memberName,
          memberPhone: r.memberPhone,
          kind: r.kind,
          status: r.status,
          message: r.message,
          dueDate: r.dueDate,
          error: r.error,
          sentAt: r.sentAt ? r.sentAt.toISOString() : null,
          createdAt: r.createdAt.toISOString(),
        }))}
        due={due.map((m) => ({
          id: m.id,
          name: m.name,
          phone: m.phone,
          expiryDate: m.expiryDate,
          planName: m.planName,
          planPrice: m.planPrice,
        }))}
      />
    </div>
  );
}
