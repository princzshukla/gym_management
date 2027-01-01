"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  Building2,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  IndianRupee,
  Loader2,
  LogOut,
  MessageCircle,
  Pencil,
  Plus,
  Power,
  PowerOff,
  Search,
  ShieldCheck,
  TrendingUp,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, Input, Label } from "@/components/ui/input";
import { addDays, cn, formatDate, formatINR, initials, prettyPhone, relativeTime, slugify, todayStr } from "@/lib/utils";
import { adminLogout, createGymAction, toggleGymStatusAction, updateGymAction } from "./actions";

type GymRow = {
  id: string;
  name: string;
  slug: string;
  ownerName: string;
  ownerPhone: string;
  brandColor: string;
  status: "active" | "suspended";
  monthlyFee: number;
  subscriptionRenewsAt: string | null;
  notifyDaysBefore: number;
  memberCount: number;
  activeCount: number;
  revenueMonth: number;
  whatsappConnected: boolean;
  razorpayConnected: boolean;
};

type AuditRow = {
  id: string;
  actorType: string;
  actor: string;
  action: string;
  detail: string | null;
  createdAt: string;
};

const SWATCHES = ["#f97316", "#ef4444", "#e11d48", "#d946ef", "#8b5cf6", "#6366f1", "#0ea5e9", "#14b8a6", "#10b981", "#f59e0b"];

const ACTION_LABEL: Record<string, string> = {
  "gym.created": "Gym created",
  "gym.updated": "Gym updated",
  "gym.activated": "Gym activated",
  "gym.suspended": "Gym suspended",
};

export function AdminView({
  adminEmail,
  gyms,
  totals,
  audit,
}: {
  adminEmail: string;
  gyms: GymRow[];
  totals: {
    gyms: number;
    activeGyms: number;
    suspendedGyms: number;
    activeMembers: number;
    mrr: number;
    gymRevenueMonth: number;
  };
  audit: AuditRow[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "suspended">("all");
  const [addOpen, setAddOpen] = useState(false);
  const [editGym, setEditGym] = useState<GymRow | null>(null);
  const [suspendGym, setSuspendGym] = useState<GymRow | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return gyms.filter((g) => {
      if (filter !== "all" && g.status !== filter) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.slug.includes(q) ||
        g.ownerName.toLowerCase().includes(q) ||
        g.ownerPhone.includes(q.replace(/\D/g, ""))
      );
    });
  }, [gyms, query, filter]);

  const stats = [
    {
      label: "Active gyms",
      value: `${totals.activeGyms}`,
      sub: `${totals.gyms} total · ${totals.suspendedGyms} suspended`,
      icon: Building2,
      tint: "bg-indigo-50 text-indigo-600",
    },
    {
      label: "Active members",
      value: totals.activeMembers.toLocaleString("en-IN"),
      sub: "Across every gym",
      icon: Users,
      tint: "bg-sky-50 text-sky-600",
    },
    {
      label: "Your MRR",
      value: formatINR(totals.mrr, { compact: true }),
      sub: "Monthly fees from active gyms",
      icon: TrendingUp,
      tint: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Gym collections",
      value: formatINR(totals.gymRevenueMonth, { compact: true }),
      sub: "Collected by gyms this month",
      icon: IndianRupee,
      tint: "bg-amber-50 text-amber-600",
    },
  ];

  return (
    <div className="min-h-dvh bg-[#f5f4f0]">
      {/* Top bar */}
      <header className="sticky top-0 z-40 border-b border-zinc-800 bg-zinc-950 text-white">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-xl bg-white/10 text-white">
              <ShieldCheck className="size-5" />
            </span>
            <div className="leading-tight">
              <p className="text-sm font-semibold tracking-tight">GymFlow</p>
              <p className="text-[11px] text-zinc-400">Super admin</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-zinc-300 sm:inline">
              {adminEmail}
            </span>
            <Link href="/" className="rounded-lg px-2.5 py-1.5 text-xs text-zinc-400 transition-colors hover:bg-white/10 hover:text-white">
              View site
            </Link>
            <form action={adminLogout}>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <LogOut className="size-3.5" /> Sign out
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-7 sm:px-6">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-indigo-600">Control room</p>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 sm:text-[28px]">Platform overview</h1>
            <p className="mt-1 max-w-2xl text-sm text-zinc-500">
              Every gym is one row in <span className="font-mono text-xs">gyms</span>. Add a gym and its isolated
              workspace, join page, bot and reminders go live instantly.
            </p>
          </div>
          <Button variant="brand" onClick={() => setAddOpen(true)}>
            <Plus /> Add gym
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((s) => (
            <Card key={s.label}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <p className="text-[13px] font-medium text-zinc-500">{s.label}</p>
                  <span className={cn("grid size-9 place-items-center rounded-xl", s.tint)}>
                    <s.icon className="size-[18px]" />
                  </span>
                </div>
                <p className="mt-3 text-[30px] font-semibold leading-none tracking-tight text-zinc-950">{s.value}</p>
                <p className="mt-2.5 text-xs text-zinc-500">{s.sub}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-4">
            {/* Toolbar */}
            <div className="flex flex-col gap-3 rounded-2xl border border-zinc-200/80 bg-white p-3 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
                <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search gyms or owners…" className="pl-9" aria-label="Search gyms" />
              </div>
              <div className="flex gap-1 rounded-xl bg-zinc-100 p-1">
                {(
                  [
                    { k: "all", l: `All ${totals.gyms}` },
                    { k: "active", l: `Active ${totals.activeGyms}` },
                    { k: "suspended", l: `Suspended ${totals.suspendedGyms}` },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.k}
                    type="button"
                    onClick={() => setFilter(f.k)}
                    className={cn(
                      "rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all",
                      filter === f.k ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-800",
                    )}
                  >
                    {f.l}
                  </button>
                ))}
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="flex flex-col items-center rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-14 text-center">
                <Building2 className="size-6 text-zinc-300" />
                <p className="mt-3 font-medium text-zinc-800">{gyms.length === 0 ? "No gyms yet" : "No gyms match"}</p>
                <p className="mt-1 max-w-sm text-sm text-zinc-500">
                  {gyms.length === 0
                    ? "Create your first gym — it takes under a minute and comes with starter plans."
                    : "Try another search or switch the filter."}
                </p>
                {gyms.length === 0 ? (
                  <Button variant="brand" className="mt-5" onClick={() => setAddOpen(true)}>
                    <Plus /> Add your first gym
                  </Button>
                ) : null}
              </div>
            ) : (
              <>
                {/* Desktop table */}
                <div className="hidden overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] lg:block">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[900px] text-sm">
                      <thead className="bg-zinc-50/80 text-left text-xs text-zinc-500">
                        <tr>
                          <th className="px-5 py-3 font-medium">Gym</th>
                          <th className="px-4 py-3 font-medium">Owner</th>
                          <th className="px-4 py-3 font-medium">Members</th>
                          <th className="px-4 py-3 font-medium">Collected (mo)</th>
                          <th className="px-4 py-3 font-medium">Fee</th>
                          <th className="px-4 py-3 font-medium">Integrations</th>
                          <th className="px-4 py-3 font-medium">Status</th>
                          <th className="px-5 py-3 text-right font-medium">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.map((g) => (
                          <tr key={g.id} className="border-t border-zinc-100 transition-colors hover:bg-zinc-50/60">
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-3">
                                <span className="grid size-9 shrink-0 place-items-center rounded-xl text-xs font-bold text-white" style={{ backgroundColor: g.brandColor }}>
                                  {initials(g.name)}
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate font-medium text-zinc-900">{g.name}</p>
                                  <p className="truncate font-mono text-[11px] text-zinc-500">/{g.slug}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              <p className="text-zinc-800">{g.ownerName}</p>
                              <p className="text-xs text-zinc-500">{prettyPhone(g.ownerPhone)}</p>
                            </td>
                            <td className="px-4 py-3.5">
                              <p className="font-medium text-zinc-900">{g.activeCount}</p>
                              <p className="text-xs text-zinc-500">{g.memberCount} total</p>
                            </td>
                            <td className="px-4 py-3.5 font-medium text-zinc-900">{formatINR(g.revenueMonth, { compact: true })}</td>
                            <td className="px-4 py-3.5">
                              <p className="text-zinc-800">{formatINR(g.monthlyFee)}</p>
                              <p className="text-xs text-zinc-500">renews {g.subscriptionRenewsAt ? formatDate(g.subscriptionRenewsAt) : "—"}</p>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex gap-1.5">
                                <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold", g.whatsappConnected ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-zinc-200 bg-zinc-50 text-zinc-400")}>
                                  <MessageCircle className="size-2.5" /> WA
                                </span>
                                <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold", g.razorpayConnected ? "border-sky-200 bg-sky-50 text-sky-700" : "border-zinc-200 bg-zinc-50 text-zinc-400")}>
                                  <CreditCard className="size-2.5" /> RZP
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              <Badge variant={g.status === "active" ? "success" : "danger"}>{g.status === "active" ? "● Active" : "Suspended"}</Badge>
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex items-center justify-end gap-1">
                                <Button size="icon-sm" variant="ghost" asChild title="Open owner login">
                                  <Link href={`/login/${g.slug}`} target="_blank">
                                    <ExternalLink />
                                  </Link>
                                </Button>
                                <Button size="icon-sm" variant="ghost" onClick={() => setEditGym(g)} title="Edit gym" aria-label={`Edit ${g.name}`}>
                                  <Pencil />
                                </Button>
                                {g.status === "active" ? (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                    onClick={() => setSuspendGym(g)}
                                  >
                                    <PowerOff /> Suspend
                                  </Button>
                                ) : (
                                  <ToggleButton gymId={g.id} action="activate" onDone={() => router.refresh()} />
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Mobile cards */}
                <div className="space-y-3 lg:hidden">
                  {filtered.map((g) => (
                    <div key={g.id} className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="grid size-10 shrink-0 place-items-center rounded-xl text-xs font-bold text-white" style={{ backgroundColor: g.brandColor }}>
                            {initials(g.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-zinc-900">{g.name}</p>
                            <p className="truncate font-mono text-[11px] text-zinc-500">/{g.slug}</p>
                          </div>
                        </div>
                        <Badge variant={g.status === "active" ? "success" : "danger"}>{g.status === "active" ? "● Active" : "Suspended"}</Badge>
                      </div>
                      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-xl bg-zinc-50 p-2">
                          <p className="text-[10px] text-zinc-500">Active members</p>
                          <p className="text-sm font-semibold text-zinc-900">{g.activeCount}</p>
                        </div>
                        <div className="rounded-xl bg-zinc-50 p-2">
                          <p className="text-[10px] text-zinc-500">Collected (mo)</p>
                          <p className="text-sm font-semibold text-zinc-900">{formatINR(g.revenueMonth, { compact: true })}</p>
                        </div>
                        <div className="rounded-xl bg-zinc-50 p-2">
                          <p className="text-[10px] text-zinc-500">Your fee</p>
                          <p className="text-sm font-semibold text-zinc-900">{formatINR(g.monthlyFee)}</p>
                        </div>
                      </div>
                      <p className="mt-2.5 text-xs text-zinc-500">
                        {g.ownerName} · {prettyPhone(g.ownerPhone)}
                      </p>
                      <div className="mt-3 grid grid-cols-3 gap-2">
                        <Button size="sm" variant="outline" asChild>
                          <Link href={`/login/${g.slug}`} target="_blank">
                            <ExternalLink /> Open
                          </Link>
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setEditGym(g)}>
                          <Pencil /> Edit
                        </Button>
                        {g.status === "active" ? (
                          <Button size="sm" variant="destructive" onClick={() => setSuspendGym(g)}>
                            <PowerOff /> Suspend
                          </Button>
                        ) : (
                          <ToggleButton gymId={g.id} action="activate" onDone={() => router.refresh()} />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Audit feed */}
          <Card className="h-fit">
            <CardHeader>
              <div>
                <CardTitle>Recent activity</CardTitle>
                <CardDescription>Audit trail of admin actions</CardDescription>
              </div>
              <Activity className="size-5 text-zinc-400" />
            </CardHeader>
            <CardContent className="space-y-1 pt-3">
              {audit.length === 0 ? (
                <p className="py-6 text-center text-xs text-zinc-500">No activity recorded yet.</p>
              ) : (
                audit.map((a) => (
                  <div key={a.id} className="flex gap-3 rounded-xl px-2 py-2.5">
                    <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-zinc-100 text-zinc-500">
                      {a.action === "gym.created" ? <Plus className="size-3.5" /> : a.action === "gym.suspended" ? <PowerOff className="size-3.5" /> : a.action === "gym.activated" ? <Power className="size-3.5" /> : <Pencil className="size-3.5" />}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium leading-tight text-zinc-900">{ACTION_LABEL[a.action] ?? a.action}</p>
                      {a.detail ? <p className="mt-0.5 truncate text-xs text-zinc-500">{a.detail}</p> : null}
                      <p className="mt-0.5 text-[11px] text-zinc-400">
                        {a.actorType === "admin" ? "Super admin" : a.actorType} · {relativeTime(a.createdAt)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </main>

      {/* Dialogs */}
      <GymDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        onSaved={() => {
          setAddOpen(false);
          router.refresh();
        }}
      />
      <GymDialog
        open={Boolean(editGym)}
        onOpenChange={(v) => !v && setEditGym(null)}
        gym={editGym}
        onSaved={() => {
          setEditGym(null);
          router.refresh();
        }}
      />

      <Dialog open={Boolean(suspendGym)} onOpenChange={(v) => !v && setSuspendGym(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Suspend {suspendGym?.name}?</DialogTitle>
            <DialogDescription>
              Their dashboard login, join page, automatic reminders and WhatsApp bot commands will pause
              immediately. All data stays intact and is restored the moment you reactivate them.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSuspendGym(null)}>
              Keep active
            </Button>
            {suspendGym ? (
              <SuspendConfirm gymId={suspendGym.id} name={suspendGym.name} onDone={() => { setSuspendGym(null); router.refresh(); }} />
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SuspendConfirm({ gymId, name, onDone }: { gymId: string; name: string; onDone: () => void }) {
  const [pending, startTransition] = useTransition();
  function run() {
    startTransition(async () => {
      const res = await toggleGymStatusAction(gymId);
      if (res.ok) toast.success(res.message ?? `${name} updated`);
      else toast.error(res.error);
      onDone();
    });
  }
  return (
    <Button variant="destructive" onClick={run} disabled={pending}>
      {pending ? <Loader2 className="animate-spin" /> : <PowerOff />}
      {pending ? "Suspending…" : "Suspend gym"}
    </Button>
  );
}

function ToggleButton({ gymId, onDone }: { gymId: string; action: "activate"; onDone: () => void }) {
  const [pending, startTransition] = useTransition();
  function run() {
    startTransition(async () => {
      const res = await toggleGymStatusAction(gymId);
      if (res.ok) toast.success(res.message ?? "Gym reactivated");
      else toast.error(res.error);
      onDone();
    });
  }
  return (
    <Button size="sm" variant="success" onClick={run} disabled={pending}>
      {pending ? <Loader2 className="animate-spin" /> : <Power />}
      {pending ? "Saving…" : "Activate"}
    </Button>
  );
}

/* --------------------------- Add / Edit gym --------------------------- */

function GymDialog({
  open,
  onOpenChange,
  gym,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  gym?: GymRow | null;
  onSaved: () => void;
}) {
  const isEdit = Boolean(gym);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [ownerName, setOwnerName] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [pin, setPin] = useState("");
  const [brandColor, setBrandColor] = useState(SWATCHES[0]);
  const [tagline, setTagline] = useState("");
  const [monthlyFee, setMonthlyFee] = useState("1499");
  const [notifyDays, setNotifyDays] = useState("3");
  const [renewsAt, setRenewsAt] = useState(addDays(todayStr(), 30));
  const [metaId, setMetaId] = useState("");
  const [metaPhone, setMetaPhone] = useState("");
  const [metaToken, setMetaToken] = useState("");
  const [rzpKeyId, setRzpKeyId] = useState("");
  const [rzpKeySecret, setRzpKeySecret] = useState("");
  const [error, setError] = useState("");
  const [created, setCreated] = useState<{ slug: string; pin: string; name: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const [lastKey, setLastKey] = useState("");
  const router = useRouter();

  const targetKey = `${open}-${gym?.id ?? "new"}`;
  if (targetKey !== lastKey) {
    setLastKey(targetKey);
    setName(gym?.name ?? "");
    setSlug(gym?.slug ?? "");
    setSlugTouched(Boolean(gym));
    setOwnerName(gym?.ownerName ?? "");
    setOwnerPhone(gym ? gym.ownerPhone.replace(/^91(?=\d{10}$)/, "") : "");
    setPin("");
    setBrandColor(gym?.brandColor ?? SWATCHES[0]);
    setTagline("");
    setMonthlyFee(gym ? String(gym.monthlyFee / 100) : "1499");
    setNotifyDays(String(gym?.notifyDaysBefore ?? 3));
    setRenewsAt(gym?.subscriptionRenewsAt ?? addDays(todayStr(), 30));
    setMetaId("");
    setMetaPhone("");
    setMetaToken("");
    setRzpKeyId("");
    setRzpKeySecret("");
    setError("");
    setCreated(null);
  }

  const appUrl = typeof window !== "undefined" ? window.location.origin : "";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    startTransition(async () => {
      if (isEdit && gym) {
        const res = await updateGymAction(gym.id, {
          name,
          slug,
          ownerName,
          ownerPhone,
          brandColor,
          monthlyFeeRupees: Number(monthlyFee) || 0,
          notifyDaysBefore: Number(notifyDays) || 3,
          subscriptionRenewsAt: renewsAt,
          newPin: pin || undefined,
        });
        if (res.ok) {
          toast.success(res.message ?? "Gym updated");
          onSaved();
        } else setError(res.error);
      } else {
        const res = await createGymAction({
          name,
          slug,
          ownerName,
          ownerPhone,
          pin,
          brandColor,
          tagline,
          monthlyFeeRupees: Number(monthlyFee) || 0,
          notifyDaysBefore: Number(notifyDays) || 3,
          subscriptionRenewsAt: renewsAt,
          metaPhoneNumberId: metaId,
          metaPhoneNumber: metaPhone,
          metaAccessToken: metaToken,
          razorpayKeyId: rzpKeyId,
          razorpayKeySecret: rzpKeySecret,
        });
        if (res.ok) {
          toast.success(res.message ?? "Gym created", { duration: 5000 });
          setCreated({ slug: res.data?.slug ?? slug, pin, name });
          // Keep the dialog open to show the credentials summary; refresh data behind it.
          router.refresh();
        } else setError(res.error);
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v);
        if (!v) setCreated(null);
      }}
    >
      <DialogContent className="max-w-2xl">
        {created ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CheckCircle2 className="size-5 text-emerald-600" /> {created.name} is live!
              </DialogTitle>
              <DialogDescription>
                Share these with the gym owner. The starter plans (Monthly, Quarterly, Annual) are already on
                their join page — they can edit or add more in Settings.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-sm">
                <p className="text-xs font-medium text-zinc-500">Owner login link</p>
                <p className="mt-1 break-all font-mono text-[13px] text-zinc-900">
                  {appUrl}/login/{created.slug}
                </p>
                <p className="mt-3 text-xs font-medium text-zinc-500">Public join page</p>
                <p className="mt-1 break-all font-mono text-[13px] text-zinc-900">
                  {appUrl}/join/{created.slug}
                </p>
                <p className="mt-3 text-xs font-medium text-zinc-500">Owner PIN</p>
                <p className="mt-1 font-mono text-lg font-semibold tracking-[0.3em] text-zinc-900">{created.pin}</p>
              </div>
              <p className="text-xs text-zinc-500">
                The owner should change this PIN from Settings → Security after their first login.
              </p>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  navigator.clipboard.writeText(`${appUrl}/login/${created.slug}`);
                  toast.success("Login link copied");
                }}
              >
                <Copy /> Copy login link
              </Button>
              <Button
                variant="default"
                onClick={() => {
                  setCreated(null);
                  onOpenChange(false);
                }}
              >
                Done
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{isEdit ? `Edit ${gym?.name}` : "Add a new gym"}</DialogTitle>
              <DialogDescription>
                {isEdit
                  ? "Update the gym's details, fee or reset their owner PIN."
                  : "Creates an isolated workspace with its own dashboard, join page, bot and reminders."}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={submit} className="space-y-5">
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">Gym basics</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Gym name" htmlFor="g-name">
                    <Input
                      id="g-name"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (!slugTouched && !isEdit) setSlug(slugify(e.target.value));
                      }}
                      placeholder="e.g. Iron Pulse Fitness"
                      required
                    />
                  </Field>
                  <Field label="Gym code (used in URLs)" htmlFor="g-slug">
                    <Input
                      id="g-slug"
                      value={slug}
                      onChange={(e) => {
                        setSlug(slugify(e.target.value));
                        setSlugTouched(true);
                      }}
                      placeholder="iron-pulse"
                      required
                    />
                  </Field>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-xl bg-zinc-50 px-3.5 py-2.5 text-xs">
                  <span className="text-zinc-500">Public URL preview</span>
                  <span className="truncate font-mono text-zinc-800">/join/{slug || "your-gym"}</span>
                </div>
                {!isEdit ? (
                  <Field label="Tagline (optional)" htmlFor="g-tagline">
                    <Input id="g-tagline" value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="e.g. Train hard. Stay consistent." />
                  </Field>
                ) : null}
                <div className="space-y-2">
                  <Label>Brand colour</Label>
                  <div className="flex flex-wrap gap-2">
                    {SWATCHES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setBrandColor(c)}
                        aria-label={`Use colour ${c}`}
                        className={cn(
                          "size-8 rounded-full border-2 border-white shadow ring-offset-2 transition-transform hover:scale-110",
                          brandColor.toLowerCase() === c.toLowerCase() && "ring-2 ring-zinc-900",
                        )}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-3 border-t border-zinc-100 pt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">Owner &amp; plan</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Owner name" htmlFor="g-owner">
                    <Input id="g-owner" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder="e.g. Rahul Sharma" required />
                  </Field>
                  <Field label="Owner WhatsApp number" htmlFor="g-owner-phone">
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-zinc-400">+91</span>
                      <Input id="g-owner-phone" value={ownerPhone} onChange={(e) => setOwnerPhone(e.target.value)} placeholder="98765 43210" inputMode="numeric" maxLength={13} className="pl-11" required />
                    </div>
                  </Field>
                  <Field label={isEdit ? "Reset owner PIN (leave blank to keep)" : "Owner PIN (4–6 digits)"} htmlFor="g-pin">
                    <Input
                      id="g-pin"
                      value={pin}
                      onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                      placeholder={isEdit ? "••••" : "e.g. 4821"}
                      inputMode="numeric"
                      maxLength={6}
                      required={!isEdit}
                      autoComplete="off"
                    />
                  </Field>
                  <Field label="Your monthly fee (₹)" htmlFor="g-fee">
                    <Input id="g-fee" type="number" min={0} step="1" value={monthlyFee} onChange={(e) => setMonthlyFee(e.target.value)} required />
                  </Field>
                  <Field label="Remind before expiry (days)" htmlFor="g-notify">
                    <Input id="g-notify" type="number" min={1} max={30} value={notifyDays} onChange={(e) => setNotifyDays(e.target.value)} required />
                  </Field>
                  <Field label="Subscription renews on" htmlFor="g-renew">
                    <Input id="g-renew" type="date" value={renewsAt} onChange={(e) => setRenewsAt(e.target.value)} />
                  </Field>
                </div>
              </div>

              {!isEdit ? (
                <div className="space-y-3 border-t border-zinc-100 pt-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">Integrations (optional)</p>
                    <p className="mt-1 text-xs text-zinc-500">Leave blank to start in simulation mode — the owner can add these later in Settings.</p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Meta phone number ID" htmlFor="g-meta-id">
                      <Input id="g-meta-id" value={metaId} onChange={(e) => setMetaId(e.target.value)} placeholder="123456789012345" inputMode="numeric" />
                    </Field>
                    <Field label="WhatsApp business number" htmlFor="g-meta-phone">
                      <Input id="g-meta-phone" value={metaPhone} onChange={(e) => setMetaPhone(e.target.value)} placeholder="98765 43210" inputMode="numeric" maxLength={13} />
                    </Field>
                    <Field label="Meta access token" htmlFor="g-meta-token" className="sm:col-span-2">
                      <Input id="g-meta-token" type="password" value={metaToken} onChange={(e) => setMetaToken(e.target.value)} placeholder="Permanent token — stored encrypted" autoComplete="new-password" />
                    </Field>
                    <Field label="Razorpay Key ID" htmlFor="g-rzp-id">
                      <Input id="g-rzp-id" value={rzpKeyId} onChange={(e) => setRzpKeyId(e.target.value)} placeholder="rzp_live_xxxxxxxxxx" autoComplete="off" />
                    </Field>
                    <Field label="Razorpay Key Secret" htmlFor="g-rzp-secret">
                      <Input id="g-rzp-secret" type="password" value={rzpKeySecret} onChange={(e) => setRzpKeySecret(e.target.value)} placeholder="Stored encrypted" autoComplete="new-password" />
                    </Field>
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
                <Button type="submit" variant="brand" disabled={pending}>
                  {pending ? <Loader2 className="animate-spin" /> : isEdit ? <CheckCircle2 /> : <Plus />}
                  {pending ? "Saving…" : isEdit ? "Save changes" : "Create gym"}
                </Button>
              </DialogFooter>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
