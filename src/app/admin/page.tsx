import { and, count, desc, eq, gte, sum } from "drizzle-orm";
import { db } from "@/lib/db";
import { auditLogs, gyms, members, payments } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth";
import { monthKey, todayStr } from "@/lib/utils";
import { AdminView } from "./admin-view";

export const metadata = { title: "Super admin" };

export const instant = false;

export default async function AdminPage() {
  const admin = await requireAdmin();

  const today = todayStr();
  const now = new Date();
  const monthStart = new Date(`${monthKey(now)}-01T00:00:00+05:30`);

  const [allGyms, memberCounts, activeCounts, revRows, audits] = await Promise.all([
    db.select().from(gyms).orderBy(desc(gyms.createdAt)),
    db.select({ gymId: members.gymId, c: count() }).from(members).groupBy(members.gymId),
    db
      .select({ gymId: members.gymId, c: count() })
      .from(members)
      .where(gte(members.expiryDate, today))
      .groupBy(members.gymId),
    db
      .select({ gymId: payments.gymId, s: sum(payments.amount) })
      .from(payments)
      .where(and(eq(payments.status, "paid"), gte(payments.paidAt, monthStart)))
      .groupBy(payments.gymId),
    db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(12),
  ]);

  const memberMap = new Map(memberCounts.map((r) => [r.gymId, Number(r.c)]));
  const activeMap = new Map(activeCounts.map((r) => [r.gymId, Number(r.c)]));
  const revMap = new Map(revRows.map((r) => [r.gymId, Number(r.s ?? 0)]));

  const gymRows = allGyms.map((g) => ({
    id: g.id,
    name: g.name,
    slug: g.slug,
    ownerName: g.ownerName,
    ownerPhone: g.ownerPhone,
    brandColor: g.brandColor,
    status: g.status,
    monthlyFee: g.monthlyFee,
    subscriptionRenewsAt: g.subscriptionRenewsAt,
    notifyDaysBefore: g.notifyDaysBefore,
    memberCount: memberMap.get(g.id) ?? 0,
    activeCount: activeMap.get(g.id) ?? 0,
    revenueMonth: revMap.get(g.id) ?? 0,
    whatsappConnected: Boolean(g.metaPhoneNumberId && g.metaAccessToken),
    razorpayConnected: Boolean(g.razorpayKeyId && g.razorpayKeySecret),
  }));

  const totals = {
    gyms: gymRows.length,
    activeGyms: gymRows.filter((g) => g.status === "active").length,
    suspendedGyms: gymRows.filter((g) => g.status === "suspended").length,
    activeMembers: gymRows.reduce((acc, g) => acc + g.activeCount, 0),
    mrr: gymRows.filter((g) => g.status === "active").reduce((acc, g) => acc + g.monthlyFee, 0),
    gymRevenueMonth: gymRows.reduce((acc, g) => acc + g.revenueMonth, 0),
  };

  return (
    <AdminView
      adminEmail={admin.email}
      gyms={gymRows}
      totals={totals}
      audit={audits.map((a) => ({
        id: a.id,
        actorType: a.actorType,
        actor: a.actor,
        action: a.action,
        detail: a.detail,
        createdAt: a.createdAt.toISOString(),
      }))}
    />
  );
}
