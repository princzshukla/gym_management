import { requireOwnerGym } from "@/lib/auth";
import { getBotLogs } from "@/lib/tenant";
import { decryptSecret } from "@/lib/crypto";
import { PageHeader } from "@/components/page-header";
import { BotView } from "./bot-view";

export const metadata = { title: "Bot activity" };

export const instant = false;

export default async function BotPage() {
  const gym = await requireOwnerGym();
  const logs = await getBotLogs(gym.id, 80);
  const liveMode = (process.env.WHATSAPP_MODE ?? "auto") !== "simulate";
  const connected = Boolean(gym.metaPhoneNumberId && decryptSecret(gym.metaAccessToken));

  return (
    <div>
      <PageHeader
        eyebrow={gym.name}
        title="WhatsApp bot"
        description="Text your gym's WhatsApp number to record renewals and get instant reports. Only messages from your verified owner number are accepted."
      />
      <BotView
        connected={connected}
        liveMode={liveMode}
        phoneNumberId={gym.metaPhoneNumberId ?? ""}
        metaPhoneNumber={gym.metaPhoneNumber ?? ""}
        ownerPhone={gym.ownerPhone}
        logs={logs.map((l) => ({
          id: l.id,
          direction: l.direction,
          fromNumber: l.fromNumber,
          toNumber: l.toNumber,
          body: l.body,
          command: l.command,
          createdAt: l.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
