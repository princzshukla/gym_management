"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Download,
  IndianRupee,
  Loader2,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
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
import { Field, Input, Textarea } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  addMemberAction,
  deleteMemberAction,
  recordPaymentAction,
  updateMemberAction,
} from "@/app/dashboard/actions";
import {
  addMonths,
  cn,
  formatDate,
  formatINR,
  initials,
  memberStatus,
  prettyPhone,
  todayStr,
} from "@/lib/utils";

export type MemberItem = {
  id: string;
  name: string;
  phone: string;
  planId: string | null;
  planName: string | null;
  joinDate: string;
  expiryDate: string;
  notes: string | null;
};

export type PlanItem = {
  id: string;
  name: string;
  durationMonths: number;
  price: number;
  description: string | null;
  isActive: boolean;
};

type StatusFilter = "all" | "active" | "expiring" | "expired";

const AVATAR_TINTS = [
  "bg-orange-100 text-orange-700",
  "bg-sky-100 text-sky-700",
  "bg-emerald-100 text-emerald-700",
  "bg-violet-100 text-violet-700",
  "bg-rose-100 text-rose-700",
  "bg-amber-100 text-amber-700",
];

function tintFor(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash + name.charCodeAt(i)) % AVATAR_TINTS.length;
  return AVATAR_TINTS[hash];
}

function localPhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
}

export function MembersView({
  gymSlug,
  notifyDaysBefore,
  members,
  plans,
  initialQuery,
  initialStatus,
  initiallyAddOpen,
}: {
  gymSlug: string;
  notifyDaysBefore: number;
  members: MemberItem[];
  plans: PlanItem[];
  initialQuery: string;
  initialStatus: StatusFilter;
  initiallyAddOpen: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [status, setStatus] = useState<StatusFilter>(initialStatus);
  const [addOpen, setAddOpen] = useState(initiallyAddOpen && plans.some((p) => p.isActive));
  const [editTarget, setEditTarget] = useState<MemberItem | null>(null);
  const [renewTarget, setRenewTarget] = useState<MemberItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MemberItem | null>(null);

  const activePlans = plans.filter((p) => p.isActive);

  const withStatus = useMemo(
    () =>
      members.map((m) => ({
        ...m,
        st: memberStatus(m.expiryDate, notifyDaysBefore),
      })),
    [members, notifyDaysBefore],
  );

  const counts = useMemo(
    () => ({
      all: withStatus.length,
      active: withStatus.filter((m) => m.st.key === "active").length,
      expiring: withStatus.filter((m) => m.st.key === "expiring").length,
      expired: withStatus.filter((m) => m.st.key === "expired").length,
    }),
    [withStatus],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, "");
    return withStatus.filter((m) => {
      if (status !== "all" && m.st.key !== status) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        (qDigits.length > 0 && m.phone.includes(qDigits)) ||
        (m.planName ?? "").toLowerCase().includes(q)
      );
    });
  }, [withStatus, query, status]);

  function exportCsv() {
    const header = ["Name", "Phone", "Plan", "Joined", "Expires", "Status"];
    const rows = filtered.map((m) => [
      m.name,
      prettyPhone(m.phone),
      m.planName ?? "",
      m.joinDate,
      m.expiryDate,
      m.st.key,
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${gymSlug}-members-${todayStr()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filtered.length} member${filtered.length === 1 ? "" : "s"}`);
  }

  const filterChips: { key: StatusFilter; label: string; count: number }[] = [
    { key: "all", label: "All", count: counts.all },
    { key: "active", label: "Active", count: counts.active },
    { key: "expiring", label: "Expiring soon", count: counts.expiring },
    { key: "expired", label: "Expired", count: counts.expired },
  ];

  return (
    <>
      {/* Header actions */}
      <div className="mb-4 flex flex-wrap items-center justify-end gap-2">
        <Button variant="outline" size="sm" onClick={exportCsv} disabled={filtered.length === 0}>
          <Download /> Export CSV
        </Button>
        <Button variant="brand" size="sm" onClick={() => setAddOpen(true)} disabled={activePlans.length === 0}>
          <UserPlus /> Add member
        </Button>
      </div>

      {/* Toolbar */}
      <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-zinc-200/80 bg-white p-3 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, phone or plan…"
            className="pl-9"
            aria-label="Search members"
          />
        </div>
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
          {filterChips.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setStatus(c.key)}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                status === c.key
                  ? "bg-zinc-900 text-white"
                  : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200",
              )}
            >
              {c.label}
              <span
                className={cn(
                  "rounded-full px-1.5 text-[10px] font-semibold",
                  status === c.key ? "bg-white/20 text-white" : "bg-white text-zinc-500",
                )}
              >
                {c.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-14 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-zinc-100 text-zinc-500">
            <Users className="size-6" />
          </span>
          <p className="mt-3 font-medium text-zinc-800">
            {members.length === 0 ? "No members yet" : "No members match your filters"}
          </p>
          <p className="mt-1 max-w-sm text-sm text-zinc-500">
            {members.length === 0
              ? "Add your first member, or share your branded QR join page so members can register themselves."
              : "Try a different search term or clear the status filter."}
          </p>
          {members.length === 0 ? (
            <Button variant="brand" className="mt-5" onClick={() => setAddOpen(true)} disabled={activePlans.length === 0}>
              <UserPlus /> Add your first member
            </Button>
          ) : (
            <Button
              variant="outline"
              className="mt-5"
              onClick={() => {
                setQuery("");
                setStatus("all");
              }}
            >
              Clear filters
            </Button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead className="bg-zinc-50/80 text-left text-xs text-zinc-500">
                  <tr>
                    <th className="px-5 py-3 font-medium">Member</th>
                    <th className="px-4 py-3 font-medium">Plan</th>
                    <th className="px-4 py-3 font-medium">Joined</th>
                    <th className="px-4 py-3 font-medium">Expiry</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((m) => (
                    <tr key={m.id} className="border-t border-zinc-100 transition-colors hover:bg-zinc-50/60">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className={cn("grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold", tintFor(m.name))}>
                            {initials(m.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-zinc-900">{m.name}</p>
                            <p className="truncate text-xs text-zinc-500">{prettyPhone(m.phone)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-zinc-800">{m.planName ?? "—"}</p>
                      </td>
                      <td className="px-4 py-3.5 text-zinc-600">{formatDate(m.joinDate)}</td>
                      <td className="px-4 py-3.5 text-zinc-800">{formatDate(m.expiryDate)}</td>
                      <td className="px-4 py-3.5">
                        <Badge variant={m.st.key === "expired" ? "danger" : m.st.key === "expiring" ? "warning" : "success"}>
                          {m.st.label}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button size="sm" variant="brand" onClick={() => setRenewTarget(m)}>
                            <IndianRupee /> Renew
                          </Button>
                          <Button size="icon-sm" variant="ghost" onClick={() => setEditTarget(m)} title="Edit member" aria-label={`Edit ${m.name}`}>
                            <Pencil />
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            className="text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                            onClick={() => setDeleteTarget(m)}
                            title="Delete member"
                            aria-label={`Delete ${m.name}`}
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {filtered.map((m) => (
              <div key={m.id} className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                <div className="flex items-start gap-3">
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-full text-xs font-semibold", tintFor(m.name))}>
                    {initials(m.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate font-semibold text-zinc-900">{m.name}</p>
                      <Badge variant={m.st.key === "expired" ? "danger" : m.st.key === "expiring" ? "warning" : "success"}>
                        {m.st.label}
                      </Badge>
                    </div>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-zinc-500">
                      <Phone className="size-3" /> {prettyPhone(m.phone)}
                    </p>
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-zinc-600">
                      {m.planName ?? "No plan"} <span className="text-zinc-300">·</span>
                      <CalendarDays className="size-3" /> {formatDate(m.expiryDate)}
                    </p>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-[1fr_auto_auto] gap-2">
                  <Button size="sm" variant="brand" onClick={() => setRenewTarget(m)}>
                    <IndianRupee /> Renew
                  </Button>
                  <Button size="icon" variant="outline" onClick={() => setEditTarget(m)} aria-label={`Edit ${m.name}`}>
                    <Pencil />
                  </Button>
                  <Button
                    size="icon"
                    variant="outline"
                    className="text-zinc-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                    onClick={() => setDeleteTarget(m)}
                    aria-label={`Delete ${m.name}`}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-zinc-500">
            Showing {filtered.length} of {members.length} member{members.length === 1 ? "" : "s"}
          </p>
        </>
      )}

      {/* Dialogs */}
      <AddMemberDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        plans={activePlans}
        onSaved={() => router.refresh()}
      />
      <EditMemberDialog
        member={editTarget}
        onClose={() => setEditTarget(null)}
        onSaved={() => router.refresh()}
      />
      <RenewDialog
        member={renewTarget}
        plans={plans}
        onClose={() => setRenewTarget(null)}
        onSaved={() => router.refresh()}
      />
      <DeleteMemberDialog
        member={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDeleted={() => router.refresh()}
      />
    </>
  );
}

/* --------------------------- Add member --------------------------- */

function AddMemberDialog({
  open,
  onOpenChange,
  plans,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plans: PlanItem[];
  onSaved: () => void;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [planId, setPlanId] = useState(plans[0]?.id ?? "");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function reset() {
    setName("");
    setPhone("");
    setPlanId(plans[0]?.id ?? "");
    setNotes("");
    setError("");
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    startTransition(async () => {
      const res = await addMemberAction({ name, phone, planId, notes });
      if (res.ok) {
        toast.success(res.message ?? "Member added");
        reset();
        onOpenChange(false);
        onSaved();
      } else {
        setError(res.error);
      }
    });
  }

  const chosen = plans.find((p) => p.id === planId);

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v);
        if (!v) reset();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a new member</DialogTitle>
          <DialogDescription>
            Their expiry date is calculated automatically from the plan you choose.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Full name" htmlFor="add-name">
            <Input id="add-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Priya Kulkarni" autoFocus required />
          </Field>
          <Field label="WhatsApp number" htmlFor="add-phone">
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-zinc-400">+91</span>
              <Input
                id="add-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="98765 43210"
                inputMode="numeric"
                maxLength={13}
                className="pl-11"
                required
              />
            </div>
          </Field>
          <Field label="Membership plan" htmlFor="add-plan">
            <Select value={planId} onValueChange={setPlanId}>
              <SelectTrigger id="add-plan">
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
          {chosen ? (
            <div className="flex items-center justify-between rounded-xl brand-tint px-3.5 py-2.5 text-sm">
              <span className="text-zinc-600">Joining today · valid for {chosen.durationMonths} month{chosen.durationMonths === 1 ? "" : "s"}</span>
              <span className="font-semibold text-zinc-900">{formatINR(chosen.price)}</span>
            </div>
          ) : null}
          <Field label="Notes (optional)" htmlFor="add-notes">
            <Textarea id="add-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Injury, goal, referral…" className="min-h-16" />
          </Field>
          {error ? (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700" role="alert">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" variant="brand" disabled={pending || !planId}>
              {pending ? <Loader2 className="animate-spin" /> : <Plus />}
              {pending ? "Adding…" : "Add member"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* --------------------------- Edit member --------------------------- */

function EditMemberDialog({
  member,
  onClose,
  onSaved,
}: {
  member: MemberItem | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  return (
    <Dialog open={Boolean(member)} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        {member ? <EditMemberForm key={member.id} member={member} onClose={onClose} onSaved={onSaved} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function EditMemberForm({
  member,
  onClose,
  onSaved,
}: {
  member: MemberItem;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(member.name);
  const [phone, setPhone] = useState(localPhone(member.phone));
  const [expiryDate, setExpiryDate] = useState(member.expiryDate);
  const [notes, setNotes] = useState(member.notes ?? "");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    startTransition(async () => {
      const res = await updateMemberAction(member.id, { name, phone, expiryDate, notes });
      if (res.ok) {
        toast.success(res.message ?? "Member updated");
        onClose();
        onSaved();
      } else setError(res.error);
    });
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Edit {member.name}</DialogTitle>
        <DialogDescription>
          {member.planName ? `Current plan: ${member.planName}. ` : ""}Use Renew to extend a membership with a payment.
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Full name" htmlFor="edit-name">
          <Input id="edit-name" value={name} onChange={(e) => setName(e.target.value)} required />
        </Field>
        <Field label="WhatsApp number" htmlFor="edit-phone">
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-zinc-400">+91</span>
            <Input id="edit-phone" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="numeric" maxLength={13} className="pl-11" required />
          </div>
        </Field>
        <Field label="Membership expiry" htmlFor="edit-expiry" hint="Change this only to correct a mistake — renewals update it automatically.">
          <Input id="edit-expiry" type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} required />
        </Field>
        <Field label="Notes" htmlFor="edit-notes">
          <Textarea id="edit-notes" value={notes} onChange={(e) => setNotes(e.target.value)} className="min-h-16" />
        </Field>
        {error ? (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700" role="alert">
            {error}
          </p>
        ) : null}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" variant="brand" disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : null}
            {pending ? "Saving…" : "Save changes"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}

/* ----------------------------- Renew ----------------------------- */

function RenewDialog({
  member,
  plans,
  onClose,
  onSaved,
}: {
  member: MemberItem | null;
  plans: PlanItem[];
  onClose: () => void;
  onSaved: () => void;
}) {
  return (
    <Dialog open={Boolean(member)} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        {member ? <RenewForm key={member.id} member={member} plans={plans} onClose={onClose} onSaved={onSaved} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function RenewForm({
  member,
  plans,
  onClose,
  onSaved,
}: {
  member: MemberItem;
  plans: PlanItem[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const activePlans = plans.filter((p) => p.isActive || p.id === member.planId);
  const defaultPlanId =
    activePlans.find((p) => p.id === member.planId)?.id ?? activePlans[0]?.id ?? "";
  const [planId, setPlanId] = useState(defaultPlanId);
  const initialPlan = activePlans.find((p) => p.id === defaultPlanId);
  const [amount, setAmount] = useState(initialPlan ? String(initialPlan.price / 100) : "");
  const [method, setMethod] = useState<"cash" | "upi" | "razorpay">("cash");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const plan = activePlans.find((p) => p.id === planId);
  const today = todayStr();
  const start = member.expiryDate >= today ? member.expiryDate : today;
  const newExpiry = plan ? addMonths(start, plan.durationMonths) : null;
  const amountNumber = Number(amount);

  function onPlanChange(id: string) {
    setPlanId(id);
    const p = activePlans.find((x) => x.id === id);
    if (p) setAmount(String(p.price / 100));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    startTransition(async () => {
      const res = await recordPaymentAction({
        memberId: member.id,
        planId,
        amountRupees: amountNumber,
        method,
        notes,
      });
      if (res.ok) {
        toast.success(res.message ?? "Payment recorded", { duration: 5000 });
        onClose();
        onSaved();
      } else setError(res.error);
    });
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Renew {member.name}</DialogTitle>
        <DialogDescription>
          Record a payment and extend their membership in one step.
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="space-y-4">
        <div className="flex items-center justify-between rounded-xl bg-zinc-50 px-3.5 py-3 text-sm">
          <div>
            <p className="font-medium text-zinc-800">{member.name}</p>
            <p className="text-xs text-zinc-500">
              {member.planName ?? "No plan"} · currently expires {formatDate(member.expiryDate)}
            </p>
          </div>
        </div>

        <Field label="Plan" htmlFor="renew-plan">
          <Select value={planId} onValueChange={onPlanChange}>
            <SelectTrigger id="renew-plan">
              <SelectValue placeholder="Choose a plan" />
            </SelectTrigger>
            <SelectContent>
              {activePlans.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name} · {p.durationMonths} mo · {formatINR(p.price)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount collected (₹)" htmlFor="renew-amount">
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-zinc-400">₹</span>
              <Input
                id="renew-amount"
                type="number"
                min={1}
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="pl-8"
                required
              />
            </div>
          </Field>
          <Field label="Payment method">
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-zinc-100 p-1">
              {(
                [
                  { k: "cash", l: "Cash" },
                  { k: "upi", l: "UPI" },
                  { k: "razorpay", l: "Razorpay" },
                ] as const
              ).map((m) => (
                <button
                  key={m.k}
                  type="button"
                  onClick={() => setMethod(m.k)}
                  className={cn(
                    "rounded-lg px-2 py-1.5 text-xs font-medium transition-all",
                    method === m.k ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-800",
                  )}
                >
                  {m.l}
                </button>
              ))}
            </div>
          </Field>
        </div>

        {plan && newExpiry ? (
          <div className="rounded-xl brand-tint px-4 py-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-600">New expiry date</span>
              <span className="font-semibold text-zinc-900">{formatDate(newExpiry)}</span>
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              {member.expiryDate >= today
                ? `Extends from current expiry ${formatDate(member.expiryDate)} by ${plan.durationMonths} month${plan.durationMonths === 1 ? "" : "s"}.`
                : `Membership lapsed — renews from today for ${plan.durationMonths} month${plan.durationMonths === 1 ? "" : "s"}.`}
            </p>
          </div>
        ) : null}

        <Field label="Notes (optional)" htmlFor="renew-notes">
          <Input id="renew-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. paid via UPI ref 483920" />
        </Field>

        {error ? (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700" role="alert">
            {error}
          </p>
        ) : null}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" variant="brand" disabled={pending || !planId || !amountNumber || amountNumber <= 0}>
            {pending ? <Loader2 className="animate-spin" /> : <IndianRupee />}
            {pending ? "Recording…" : `Record ${formatINR(Math.round((amountNumber || 0) * 100))}`}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}

/* ----------------------------- Delete ----------------------------- */

function DeleteMemberDialog({
  member,
  onClose,
  onDeleted,
}: {
  member: MemberItem | null;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [pending, startTransition] = useTransition();

  function confirm() {
    if (!member) return;
    startTransition(async () => {
      const res = await deleteMemberAction(member.id);
      if (res.ok) {
        toast.success(res.message ?? "Member removed");
        onClose();
        onDeleted();
      } else toast.error(res.error);
    });
  }

  return (
    <Dialog open={Boolean(member)} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Remove {member?.name}?</DialogTitle>
          <DialogDescription>
            This permanently deletes the member along with their payment history and reminders for your gym.
            This action cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
            Keep member
          </Button>
          <Button type="button" variant="destructive" onClick={confirm} disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : <Trash2 />}
            {pending ? "Removing…" : "Delete permanently"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
