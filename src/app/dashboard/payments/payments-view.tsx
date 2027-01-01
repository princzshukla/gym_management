"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Check,
  Clock3,
  Copy,
  ExternalLink,
  IndianRupee,
  Link2,
  Loader2,
  Search,
  Send,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { markPendingPaidAction, sendPaymentLinkAction } from "@/app/dashboard/actions";
import {
  addMonths,
  cn,
  formatDate,
  formatDateTime,
  formatINR,
  initials,
  monthKey,
  prettyPhone,
  todayStr,
} from "@/lib/utils";

type PaymentItem = {
  id: string;
  memberId: string;
  memberName: string;
  memberPhone: string;
  planName: string | null;
  amount: number;
  method: "cash" | "upi" | "razorpay";
  status: "paid" | "pending" | "failed";
  source: string;
  periodStart: string | null;
  periodEnd: string | null;
  notes: string | null;
  razorpayLinkUrl: string | null;
  paidAt: string | null;
  createdAt: string;
};

type MemberOption = {
  id: string;
  name: string;
  phone: string;
  planId: string | null;
  expiryDate: string;
};

type PlanOption = {
  id: string;
  name: string;
  durationMonths: number;
  price: number;
};

type Tab = "all" | "paid" | "pending";

const METHOD_META: Record<string, { label: string; className: string }> = {
  cash: { label: "Cash", className: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  upi: { label: "UPI", className: "border-violet-200 bg-violet-50 text-violet-700" },
  razorpay: { label: "Razorpay", className: "border-sky-200 bg-sky-50 text-sky-700" },
};

const SOURCE_LABEL: Record<string, string> = {
  dashboard: "Dashboard",
  bot: "WhatsApp bot",
  razorpay: "Razorpay",
  "razorpay-link": "Payment link",
  "razorpay-simulated": "Demo checkout",
};

export function PaymentsView({
  payments,
  members,
  plans,
  initialTab,
  initialMonthOnly,
}: {
  payments: PaymentItem[];
  members: MemberOption[];
  plans: PlanOption[];
  initialTab: Tab;
  initialMonthOnly: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [monthOnly, setMonthOnly] = useState(initialMonthOnly);
  const [query, setQuery] = useState("");
  const [linkOpen, setLinkOpen] = useState(false);

  const summary = useMemo(() => {
    const thisMonth = monthKey(new Date());
    let monthTotal = 0;
    let pendingTotal = 0;
    let pendingCount = 0;
    for (const p of payments) {
      if (p.status === "paid" && p.paidAt && monthKey(new Date(p.paidAt)) === thisMonth) {
        monthTotal += p.amount;
      }
      if (p.status === "pending") {
        pendingTotal += p.amount;
        pendingCount += 1;
      }
    }
    return { monthTotal, pendingTotal, pendingCount, total: payments.length };
  }, [payments]);

  const counts = useMemo(
    () => ({
      all: payments.length,
      paid: payments.filter((p) => p.status === "paid").length,
      pending: payments.filter((p) => p.status === "pending").length,
    }),
    [payments],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const digits = q.replace(/\D/g, "");
    return payments.filter((p) => {
      if (tab === "paid" && p.status !== "paid") return false;
      if (tab === "pending" && p.status !== "pending") return false;
      if (monthOnly && (!p.paidAt || monthKey(new Date(p.paidAt)) !== monthKey(new Date()))) return false;
      if (!q) return true;
      return (
        p.memberName.toLowerCase().includes(q) ||
        (digits.length > 0 && p.memberPhone.includes(digits)) ||
        (p.planName ?? "").toLowerCase().includes(q) ||
        (p.notes ?? "").toLowerCase().includes(q)
      );
    });
  }, [payments, tab, query, monthOnly]);

  return (
    <>
      {/* Summary tiles */}
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-medium text-zinc-500">Collected this month</p>
            <span className="grid size-8 place-items-center rounded-lg bg-emerald-50 text-emerald-600">
              <IndianRupee className="size-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-zinc-950">{formatINR(summary.monthTotal)}</p>
        </div>
        <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-medium text-zinc-500">Pending payments</p>
            <span className="grid size-8 place-items-center rounded-lg bg-amber-50 text-amber-600">
              <Clock3 className="size-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-zinc-950">{formatINR(summary.pendingTotal)}</p>
          <p className="mt-0.5 text-xs text-zinc-500">{summary.pendingCount} awaiting payment</p>
        </div>
        <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-medium text-zinc-500">Transactions</p>
            <span className="grid size-8 place-items-center rounded-lg bg-sky-50 text-sky-600">
              <Wallet className="size-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-zinc-950">{summary.total}</p>
          <p className="mt-0.5 text-xs text-zinc-500">Latest {summary.total} payments</p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-zinc-200/80 bg-white p-3 shadow-[0_1px_2px_rgba(16,24,40,0.04)] lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-xl bg-zinc-100 p-1">
            {(
              [
                { k: "all", l: "All" },
                { k: "paid", l: "Paid" },
                { k: "pending", l: "Pending" },
              ] as const
            ).map((t) => (
              <button
                key={t.k}
                type="button"
                onClick={() => {
                  setTab(t.k);
                  setMonthOnly(false);
                }}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all",
                  tab === t.k ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-800",
                )}
              >
                {t.l}
                <span className="rounded-full bg-zinc-200/70 px-1.5 text-[10px] font-semibold text-zinc-600">
                  {counts[t.k]}
                </span>
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search payments…"
              className="pl-9"
              aria-label="Search payments"
            />
          </div>
        </div>
        <Button variant="brand" size="sm" onClick={() => setLinkOpen(true)} disabled={plans.length === 0 || members.length === 0}>
          <Link2 /> Send payment link
        </Button>
      </div>

      {monthOnly ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-orange-200 bg-orange-50/70 px-3.5 py-2.5 text-xs text-orange-900">
          <span>Showing paid transactions from this month (India time).</span>
          <button
            type="button"
            onClick={() => setMonthOnly(false)}
            className="font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
          >
            Clear month filter
          </button>
        </div>
      ) : null}

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-14 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-zinc-100 text-zinc-500">
            <Wallet className="size-6" />
          </span>
          <p className="mt-3 font-medium text-zinc-800">{payments.length === 0 ? "No payments yet" : "Nothing matches those filters"}</p>
          <p className="mt-1 max-w-sm text-sm text-zinc-500">
            {payments.length === 0
              ? "Renew a member from the Members tab, or send a Razorpay payment link to collect online."
              : "Try another search or switch the tab."}
          </p>
          {payments.length === 0 ? (
            <Button variant="brand" className="mt-5" onClick={() => setLinkOpen(true)} disabled={plans.length === 0 || members.length === 0}>
              <Link2 /> Send your first payment link
            </Button>
          ) : null}
        </div>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-sm">
                <thead className="bg-zinc-50/80 text-left text-xs text-zinc-500">
                  <tr>
                    <th className="px-5 py-3 font-medium">Member</th>
                    <th className="px-4 py-3 font-medium">Amount</th>
                    <th className="px-4 py-3 font-medium">Plan / period</th>
                    <th className="px-4 py-3 font-medium">Method</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-5 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((p) => {
                    const method = METHOD_META[p.method] ?? METHOD_META.cash;
                    return (
                      <tr key={p.id} className="border-t border-zinc-100 transition-colors hover:bg-zinc-50/60">
                        <td className="px-5 py-3.5">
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
                        <td className="px-4 py-3.5 font-semibold text-zinc-900">{formatINR(p.amount)}</td>
                        <td className="px-4 py-3.5">
                          <p className="text-zinc-800">{p.planName ?? "Renewal"}</p>
                          {p.periodStart && p.periodEnd ? (
                            <p className="text-xs text-zinc-500">
                              {formatDate(p.periodStart)} → {formatDate(p.periodEnd)}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className={cn("inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold", method.className)}>
                            {method.label}
                          </span>
                          <p className="mt-1 text-[11px] text-zinc-400">{SOURCE_LABEL[p.source] ?? p.source}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant={p.status === "paid" ? "success" : p.status === "pending" ? "warning" : "danger"}>
                            {p.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-zinc-500">{formatDateTime(p.paidAt ?? p.createdAt)}</td>
                        <td className="px-5 py-3.5">
                          {p.status === "pending" ? (
                            <div className="flex items-center justify-end gap-2">
                              {p.razorpayLinkUrl ? (
                                <Button size="sm" variant="outline" asChild>
                                  <a href={p.razorpayLinkUrl} target="_blank" rel="noreferrer">
                                    <ExternalLink /> Checkout
                                  </a>
                                </Button>
                              ) : null}
                              <MarkPaidButton paymentId={p.id} onDone={() => router.refresh()} />
                            </div>
                          ) : (
                            <span className="block text-right text-xs text-zinc-300">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {filtered.map((p) => {
              const method = METHOD_META[p.method] ?? METHOD_META.cash;
              return (
                <div key={p.id} className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-zinc-100 text-[11px] font-semibold text-zinc-600">
                        {initials(p.memberName)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-zinc-900">{p.memberName}</p>
                        <p className="truncate text-xs text-zinc-500">
                          {p.planName ?? "Renewal"} · {formatDateTime(p.paidAt ?? p.createdAt)}
                        </p>
                      </div>
                    </div>
                    <p className="shrink-0 font-semibold text-zinc-900">{formatINR(p.amount)}</p>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <span className={cn("inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold", method.className)}>
                      {method.label}
                    </span>
                    <Badge variant={p.status === "paid" ? "success" : p.status === "pending" ? "warning" : "danger"}>
                      {p.status}
                    </Badge>
                    <span className="text-[11px] text-zinc-400">{SOURCE_LABEL[p.source] ?? p.source}</span>
                  </div>
                  {p.status === "pending" ? (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      {p.razorpayLinkUrl ? (
                        <Button size="sm" variant="outline" asChild>
                          <a href={p.razorpayLinkUrl} target="_blank" rel="noreferrer">
                            <ExternalLink /> Checkout
                          </a>
                        </Button>
                      ) : (
                        <span />
                      )}
                      <MarkPaidButton paymentId={p.id} onDone={() => router.refresh()} />
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-zinc-500">
            Showing {filtered.length} of {payments.length} payment{payments.length === 1 ? "" : "s"}
          </p>
        </>
      )}

      <SendLinkDialog
        open={linkOpen}
        onOpenChange={setLinkOpen}
        members={members}
        plans={plans}
        onChanged={() => router.refresh()}
      />
    </>
  );
}

function MarkPaidButton({ paymentId, onDone }: { paymentId: string; onDone: () => void }) {
  const [pending, startTransition] = useTransition();
  function mark() {
    startTransition(async () => {
      const res = await markPendingPaidAction(paymentId);
      if (res.ok) toast.success(res.message ?? "Marked as paid");
      else toast.error(res.error);
      onDone();
    });
  }
  return (
    <Button size="sm" variant="success" onClick={mark} disabled={pending}>
      {pending ? <Loader2 className="animate-spin" /> : <Check />}
      {pending ? "Saving…" : "Mark paid"}
    </Button>
  );
}

function SendLinkDialog({
  open,
  onOpenChange,
  members,
  plans,
  onChanged,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  members: MemberOption[];
  plans: PlanOption[];
  onChanged: () => void;
}) {
  const [memberId, setMemberId] = useState("");
  const [planId, setPlanId] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ url: string; mode: "live" | "simulated"; whatsapp: string; paymentId: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();

  const member = members.find((m) => m.id === memberId);
  const plan = plans.find((p) => p.id === planId);
  const today = todayStr();
  const newExpiry =
    member && plan ? addMonths(member.expiryDate >= today ? member.expiryDate : today, plan.durationMonths) : null;

  function reset() {
    setMemberId("");
    setPlanId("");
    setError("");
    setResult(null);
    setCopied(false);
  }

  function pickMember(id: string) {
    setMemberId(id);
    const m = members.find((x) => x.id === id);
    if (m?.planId && plans.some((p) => p.id === m.planId)) setPlanId(m.planId);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    startTransition(async () => {
      const res = await sendPaymentLinkAction({ memberId, planId });
      if (res.ok && res.data) {
        setResult(res.data);
        toast.success(res.message ?? "Payment link created");
        onChanged();
      } else {
        setError(res.ok ? "Could not create link." : res.error);
      }
    });
  }

  async function copy() {
    if (!result) return;
    await navigator.clipboard.writeText(result.url);
    setCopied(true);
    toast.success("Link copied");
    setTimeout(() => setCopied(false), 1600);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v);
        if (!v) reset();
      }}
    >
      <DialogContent>
        {result ? (
          <>
            <DialogHeader>
              <DialogTitle>Payment link ready ✨</DialogTitle>
              <DialogDescription>
                {result.mode === "live"
                  ? "A Razorpay link was created with your keys and sent to the member on WhatsApp."
                  : "Demo checkout link created. Connect your Razorpay keys in Settings to collect real money."}{" "}
                {result.whatsapp === "simulated" ? "WhatsApp message was simulated." : ""}
              </DialogDescription>
            </DialogHeader>
            <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3.5">
              <p className="text-xs font-medium text-zinc-500">Payment link</p>
              <p className="mt-1 break-all font-mono text-xs text-zinc-800">{result.url}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={copy}>
                  {copied ? <Check className="text-emerald-600" /> : <Copy />} {copied ? "Copied" : "Copy link"}
                </Button>
                <Button size="sm" variant="brand" asChild>
                  <a href={result.url} target="_blank" rel="noreferrer">
                    Open checkout <ArrowUpRight />
                  </a>
                </Button>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-zinc-500">
              Once the member pays, Razorpay&apos;s webhook marks this payment paid and extends their expiry
              automatically. In demo mode, open the checkout and tap &ldquo;Pay&rdquo; to simulate it.
            </p>
            <DialogFooter>
              <Button variant="outline" onClick={reset}>
                <Send /> Send another
              </Button>
              <Button variant="default" onClick={() => onOpenChange(false)}>
                Done
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Send a payment link</DialogTitle>
              <DialogDescription>
                Creates a pending payment and sends the member a WhatsApp message with a secure checkout link.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={submit} className="space-y-4">
              <Field label="Member" htmlFor="link-member">
                <Select value={memberId} onValueChange={pickMember}>
                  <SelectTrigger id="link-member">
                    <SelectValue placeholder="Choose a member" />
                  </SelectTrigger>
                  <SelectContent>
                    {members.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name} · {prettyPhone(m.phone)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Plan" htmlFor="link-plan">
                <Select value={planId} onValueChange={setPlanId}>
                  <SelectTrigger id="link-plan">
                    <SelectValue placeholder="Choose a plan" />
                  </SelectTrigger>
                  <SelectContent>
                    {plans.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name} · {p.durationMonths} mo · {formatINR(p.price)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              {member && plan && newExpiry ? (
                <div className="rounded-xl brand-tint px-4 py-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-600">Amount</span>
                    <span className="font-semibold text-zinc-900">{formatINR(plan.price)}</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between">
                    <span className="text-zinc-600">Expiry after payment</span>
                    <span className="font-semibold text-zinc-900">{formatDate(newExpiry)}</span>
                  </div>
                </div>
              ) : null}
              {error ? (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700" role="alert">
                  {error}
                </p>
              ) : null}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
                  Cancel
                </Button>
                <Button type="submit" variant="brand" disabled={pending || !memberId || !planId}>
                  {pending ? <Loader2 className="animate-spin" /> : <Send />}
                  {pending ? "Creating…" : "Create & send link"}
                </Button>
              </DialogFooter>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
