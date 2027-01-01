import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CircleAlert,
  Clock3,
  IndianRupee,
  MessageCircle,
  PartyPopper,
  UserPlus,
  Wallet,
} from "lucide-react";
import { requireOwnerGym } from "@/lib/auth";
import { getDashboard } from "@/lib/tenant";
import {
  formatDate,
  formatINR,
  initials,
  memberStatus,
  prettyPhone,
  relativeTime,
  todayStr,
} from "@/lib/utils";
import { PageHeader } from "@/components/page-header";
import { RevenueChart } from "@/components/revenue-chart";
import { SendRemindersButton } from "@/components/send-reminders-button";
import { StatCards } from "./stat-cards";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export const metadata = { title: "Overview" };

const METHOD_STYLES: Record<string, { label: string; className: string }> = {
  cash: { label: "Cash", className: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  upi: { label: "UPI", className: "border-violet-200 bg-violet-50 text-violet-700" },
  razorpay: { label: "Razorpay", className: "border-sky-200 bg-sky-50 text-sky-700" },
};

function greeting() {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "numeric", hour12: false }).format(new Date()),
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export const instant = false;

export default async function DashboardOverviewPage() {
  const gym = await requireOwnerGym();
  const dash = await getDashboard(gym.id, gym.notifyDaysBefore);
  const today = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Asia/Kolkata",
  }).format(new Date());

  const delta =
    dash.prevRevenue > 0 ? Math.round(((dash.monthRevenue - dash.prevRevenue) / dash.prevRevenue) * 100) : null;
  const firstName = gym.ownerName.split(" ")[0];
  const todayKey = todayStr("Asia/Kolkata");

  const stats = [
    {
      label: "Active members",
      value: dash.activeMembers,
      display: "count" as const,
      sub: `${dash.totalMembers} total · ${dash.expiredMembers} expired`,
      icon: "users" as const,
      tone: "sky" as const,
      href: "/dashboard/members?status=active",
      progress: { value: dash.activeMembers, max: dash.totalMembers },
    },
    {
      label: "Collected this month",
      value: dash.monthRevenue,
      display: "currency" as const,
      sub:
        delta === null
          ? `${formatINR(dash.prevRevenue, { compact: true })} last month`
          : `${delta >= 0 ? "+" : ""}${delta}% vs last month`,
      icon: "rupee" as const,
      tone: "orange" as const,
      href: "/dashboard/payments?tab=paid&range=month",
      prominent: true,
      sparkline: dash.series.map((month) => month.revenue),
    },
    {
      label: `Expiring in ${gym.notifyDaysBefore} days`,
      value: dash.expiringSoon,
      display: "count" as const,
      sub: dash.expiringSoon > 0 ? "Due for a friendly nudge" : "No renewals due soon",
      icon: "bell" as const,
      tone: "amber" as const,
      href: "/dashboard/members?status=expiring",
    },
    {
      label: "Pending payments",
      value: dash.pendingAmount,
      display: "currency" as const,
      sub: `${dash.pendingCount} open payment link${dash.pendingCount === 1 ? "" : "s"}`,
      icon: "wallet" as const,
      tone: "purple" as const,
      href: "/dashboard/payments?tab=pending",
    },
  ];

  const attention = [...dash.attention].sort((a, b) => {
    const aExpired = a.expiryDate < todayKey;
    const bExpired = b.expiryDate < todayKey;
    if (aExpired !== bExpired) return aExpired ? -1 : 1;
    return a.expiryDate.localeCompare(b.expiryDate);
  });

  return (
    <div>
      <PageHeader
        eyebrow={today}
        title={`${greeting()}, ${firstName} 👋`}
        description={`Here's what's happening at ${gym.name} today.`}
        actions={
          <>
            <SendRemindersButton dueCount={dash.expiringSoon} variant="brand" />
            <Button variant="outline" asChild>
              <Link href="/dashboard/members?add=1">
                <UserPlus /> Add member
              </Link>
            </Button>
          </>
        }
      />

      {/* Stat cards */}
      <StatCards stats={stats} />

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Revenue chart */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Revenue</CardTitle>
              <CardDescription>Collected payments by month</CardDescription>
            </div>
            <Badge variant="outline" className="gap-1.5">
              <span className="size-2 rounded-full bg-[var(--brand)]" /> INR
            </Badge>
          </CardHeader>
          <CardContent className="pt-2">
            {dash.series.some((s) => s.revenue > 0) ? (
              <RevenueChart data={dash.series} />
            ) : (
              <div className="flex h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-200 text-center">
                <IndianRupee className="size-6 text-zinc-300" />
                <p className="mt-2 text-sm font-medium text-zinc-600">No payments yet</p>
                <p className="text-xs text-zinc-500">Record a payment and your revenue chart appears here.</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Needs attention */}
        <Card className="flex flex-col">
          <CardHeader>
            <div>
              <CardTitle>Needs attention</CardTitle>
              <CardDescription>Expiring within {gym.notifyDaysBefore} days or already expired</CardDescription>
            </div>
            <CircleAlert className="size-5 text-amber-500" />
          </CardHeader>
          <CardContent className="flex-1 space-y-1 pt-3">
            {attention.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center py-8 text-center">
                <span className="grid size-12 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                  <PartyPopper className="size-6" />
                </span>
                <p className="mt-3 text-sm font-medium text-zinc-800">Everyone&apos;s active!</p>
                <p className="mt-1 text-xs text-zinc-500">No memberships need follow-up right now.</p>
              </div>
            ) : (
              attention.map((m) => {
                const st = memberStatus(m.expiryDate, gym.notifyDaysBefore);
                return (
                  <div key={m.id} className="rounded-xl px-2 py-2 transition-colors hover:bg-zinc-50">
                    <Link
                      href={`/dashboard/members?q=${encodeURIComponent(m.name)}`}
                      className="flex min-w-0 items-center gap-3 rounded-lg py-0.5 outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-full brand-tint-strong text-xs font-semibold brand-text">
                        {initials(m.name)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-zinc-900">{m.name}</span>
                        <span className="block truncate text-[11px] text-zinc-500">
                          {m.planName ?? "No plan"} · {formatDate(m.expiryDate)}
                        </span>
                        <span
                          className={`mt-0.5 inline-flex max-w-full truncate rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                            st.key === "expired"
                              ? "bg-rose-50 text-rose-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {st.label}
                        </span>
                      </span>
                    </Link>
                    <div className="mt-1 flex justify-end">
                      <SendRemindersButton memberId={m.id} size="sm" variant="outline" label="Remind" />
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
          {attention.length > 0 ? (
            <div className="border-t border-zinc-100 px-5 py-3">
              <Link
                href="/dashboard/members"
                className="inline-flex items-center gap-1 text-xs font-semibold brand-text hover:underline"
              >
                View all members <ArrowRight className="size-3.5" />
              </Link>
            </div>
          ) : null}
        </Card>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Recent payments */}
        <Card className="lg:col-span-2">
          <CardHeader className="items-center">
            <div>
              <CardTitle>Recent payments</CardTitle>
              <CardDescription>Latest renewals recorded for {gym.name}</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/dashboard/payments">
                View all <ArrowUpRight />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="px-2 pt-2 sm:px-5">
            {dash.recentPayments.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
                <span className="grid size-11 place-items-center rounded-full bg-zinc-100 text-zinc-500">
                  <Wallet className="size-5" />
                </span>
                <p className="mt-3 text-sm font-medium text-zinc-700">No payments recorded yet</p>
                <p className="mt-1 text-xs text-zinc-500">
                  Open the Members tab and hit Renew on any member to record their first payment.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-sm">
                  <thead>
                    <tr className="text-left text-xs text-zinc-500">
                      <th className="px-3 pb-2 font-medium">Member</th>
                      <th className="px-3 pb-2 font-medium">Plan</th>
                      <th className="px-3 pb-2 font-medium">Method</th>
                      <th className="px-3 pb-2 text-right font-medium">Amount</th>
                      <th className="px-3 pb-2 text-right font-medium">When</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dash.recentPayments.map((p) => {
                      const method = METHOD_STYLES[p.method] ?? METHOD_STYLES.cash;
                      return (
                        <tr key={p.id} className="border-t border-zinc-100">
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-2.5">
                              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-zinc-100 text-[11px] font-semibold text-zinc-600">
                                {initials(p.memberName)}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate font-medium text-zinc-900">{p.memberName}</p>
                                <p className="truncate text-xs text-zinc-500">{prettyPhone(p.memberPhone)}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-zinc-600">{p.planName ?? "—"}</td>
                          <td className="px-3 py-3">
                            <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${method.className}`}>
                              {method.label}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-right font-semibold text-zinc-900">
                            {p.status === "pending" ? (
                              <Badge variant="warning">Pending · {formatINR(p.amount)}</Badge>
                            ) : (
                              formatINR(p.amount)
                            )}
                          </td>
                          <td className="px-3 py-3 text-right text-xs text-zinc-500">{relativeTime(p.createdAt)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Bot activity */}
        <Card className="flex flex-col">
          <CardHeader className="items-center">
            <div>
              <CardTitle>WhatsApp activity</CardTitle>
              <CardDescription>Latest bot messages</CardDescription>
            </div>
            <span className="grid size-9 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
              <MessageCircle className="size-[18px]" />
            </span>
          </CardHeader>
          <CardContent className="flex-1 space-y-2.5 pt-3">
            {dash.recentBot.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center py-8 text-center">
                <Clock3 className="size-6 text-zinc-300" />
                <p className="mt-2 text-sm font-medium text-zinc-700">No messages yet</p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                  Message your gym&apos;s WhatsApp number with <span className="font-mono">report</span> to see
                  activity here.
                </p>
              </div>
            ) : (
              dash.recentBot.map((log) => (
                <div key={log.id} className={log.direction === "in" ? "flex justify-end" : "flex justify-start"}>
                  <div
                    className={`max-w-[88%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                      log.direction === "in"
                        ? "rounded-tr-sm bg-emerald-600 text-white"
                        : "rounded-tl-sm bg-zinc-100 text-zinc-700"
                    }`}
                  >
                    <p className="line-clamp-3 whitespace-pre-line">{log.body}</p>
                    <p className={`mt-1 text-[10px] ${log.direction === "in" ? "text-emerald-100" : "text-zinc-400"}`}>
                      {relativeTime(log.createdAt)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
          <div className="border-t border-zinc-100 px-5 py-3">
            <Link href="/dashboard/bot" className="inline-flex items-center gap-1 text-xs font-semibold brand-text hover:underline">
              Open bot activity <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
