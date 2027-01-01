import { requireOwnerGym } from "@/lib/auth";
import { getMembers, getPlans } from "@/lib/tenant";
import { PageHeader } from "@/components/page-header";
import { MembersView } from "./members-view";

export const metadata = { title: "Members" };

export const instant = false;

export default async function MembersPage({ searchParams }: PageProps<"/dashboard/members">) {
  const gym = await requireOwnerGym();
  const sp = await searchParams;
  const requestedStatus = typeof sp.status === "string" ? sp.status : "all";
  const initialStatus = ["all", "active", "expiring", "expired"].includes(requestedStatus)
    ? (requestedStatus as "all" | "active" | "expiring" | "expired")
    : "all";
  const [members, allPlans] = await Promise.all([getMembers(gym.id), getPlans(gym.id, true)]);

  return (
    <div>
      <PageHeader
        eyebrow={gym.name}
        title="Members"
        description="Search, renew and manage everyone who trains with you. Phone numbers are unique within your gym only."
      />
      <MembersView
        gymSlug={gym.slug}
        notifyDaysBefore={gym.notifyDaysBefore}
        members={members.map((m) => ({
          id: m.id,
          name: m.name,
          phone: m.phone,
          planId: m.planId,
          planName: m.planName,
          joinDate: m.joinDate,
          expiryDate: m.expiryDate,
          notes: m.notes,
        }))}
        plans={allPlans.map((p) => ({
          id: p.id,
          name: p.name,
          durationMonths: p.durationMonths,
          price: p.price,
          description: p.description,
          isActive: p.isActive,
        }))}
        initialQuery={typeof sp.q === "string" ? sp.q : ""}
        initialStatus={initialStatus}
        initiallyAddOpen={sp.add === "1"}
      />
    </div>
  );
}
