import { requireOwnerGym } from "@/lib/auth";
import { getMembers, getPayments, getPlans } from "@/lib/tenant";
import { PageHeader } from "@/components/page-header";
import { PaymentsView } from "./payments-view";

export const metadata = { title: "Payments" };

export const instant = false;

export default async function PaymentsPage({ searchParams }: PageProps<"/dashboard/payments">) {
  const gym = await requireOwnerGym();
  const sp = await searchParams;
  const requestedTab = typeof sp.tab === "string" ? sp.tab : "all";
  const initialTab = ["all", "paid", "pending"].includes(requestedTab)
    ? (requestedTab as "all" | "paid" | "pending")
    : "all";
  const initialMonthOnly = sp.range === "month";
  const [rows, members, plans] = await Promise.all([
    getPayments(gym.id, { limit: 200 }),
    getMembers(gym.id),
    getPlans(gym.id),
  ]);

  return (
    <div>
      <PageHeader
        eyebrow={gym.name}
        title="Payments"
        description="Every renewal recorded at the desk, over WhatsApp, or through your Razorpay links. Money always settles to your own account."
      />
      <PaymentsView
        initialTab={initialTab}
        initialMonthOnly={initialMonthOnly}
        payments={rows.map((p) => ({
          id: p.id,
          memberId: p.memberId,
          memberName: p.memberName,
          memberPhone: p.memberPhone,
          planName: p.planName,
          amount: p.amount,
          method: p.method,
          status: p.status,
          source: p.source,
          periodStart: p.periodStart,
          periodEnd: p.periodEnd,
          notes: p.notes,
          razorpayLinkUrl: p.razorpayLinkUrl,
          paidAt: p.paidAt ? p.paidAt.toISOString() : null,
          createdAt: p.createdAt.toISOString(),
        }))}
        members={members.map((m) => ({
          id: m.id,
          name: m.name,
          phone: m.phone,
          planId: m.planId,
          expiryDate: m.expiryDate,
        }))}
        plans={plans.map((p) => ({
          id: p.id,
          name: p.name,
          durationMonths: p.durationMonths,
          price: p.price,
        }))}
      />
    </div>
  );
}
