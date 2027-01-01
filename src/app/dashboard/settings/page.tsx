import { requireOwnerGym } from "@/lib/auth";
import { getPlans } from "@/lib/tenant";
import { getConnectionSummary } from "../actions";
import { PageHeader } from "@/components/page-header";
import { SettingsView } from "./settings-view";

export const metadata = { title: "Settings" };

export const instant = false;

export default async function SettingsPage() {
  const gym = await requireOwnerGym();
  const [plans, connections] = await Promise.all([
    getPlans(gym.id, true),
    getConnectionSummary(),
  ]);

  return (
    <div>
      <PageHeader
        eyebrow={gym.name}
        title="Settings"
        description="Branding, plans, WhatsApp & Razorpay connections, and your login PIN."
      />
      <SettingsView
        appUrl={(process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "")}
        gym={{
          name: gym.name,
          slug: gym.slug,
          tagline: gym.tagline ?? "",
          address: gym.address ?? "",
          brandColor: gym.brandColor,
          ownerName: gym.ownerName,
          ownerPhone: gym.ownerPhone,
          notifyDaysBefore: gym.notifyDaysBefore,
          upiId: gym.upiId ?? "",
          monthlyFee: gym.monthlyFee,
          subscriptionRenewsAt: gym.subscriptionRenewsAt,
        }}
        connections={connections}
        plans={plans.map((p) => ({
          id: p.id,
          name: p.name,
          durationMonths: p.durationMonths,
          price: p.price,
          description: p.description ?? "",
          isActive: p.isActive,
        }))}
      />
    </div>
  );
}
