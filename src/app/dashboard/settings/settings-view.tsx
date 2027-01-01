"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  CreditCard,
  FlaskConical,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  MessageCircle,
  Palette,
  Pencil,
  Plus,
  Save,
  ShieldCheck,
  Store,
  Trash2,
  Unplug,
  Webhook,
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
import { Field, Input, Label, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CopyButton } from "@/components/copy-button";
import {
  changePinAction,
  createPlanAction,
  disconnectRazorpayAction,
  disconnectWhatsAppAction,
  updatePlanAction,
  updateRazorpayAction,
  updateSettingsAction,
  updateWhatsAppAction,
} from "@/app/dashboard/actions";
import { formatDate, formatINR, initials } from "@/lib/utils";

type GymSettings = {
  name: string;
  slug: string;
  tagline: string;
  address: string;
  brandColor: string;
  ownerName: string;
  ownerPhone: string;
  notifyDaysBefore: number;
  upiId: string;
  monthlyFee: number;
  subscriptionRenewsAt: string | null;
};

type PlanItem = {
  id: string;
  name: string;
  durationMonths: number;
  price: number;
  description: string;
  isActive: boolean;
};

type Connections = {
  whatsapp: {
    connected: boolean;
    phoneNumberId: string;
    phoneNumber: string;
    tokenMask: string;
    liveMode: boolean;
  };
  razorpay: {
    configured: boolean;
    keyId: string;
    keySecretMask: string;
    webhookSecretMask: string;
    liveMode: boolean;
  };
};

const SWATCHES = [
  "#f97316",
  "#ef4444",
  "#e11d48",
  "#d946ef",
  "#8b5cf6",
  "#6366f1",
  "#0ea5e9",
  "#14b8a6",
  "#10b981",
  "#f59e0b",
  "#78716c",
  "#18181b",
];

function localPhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
}

export function SettingsView({
  gym,
  plans,
  connections,
  appUrl,
}: {
  gym: GymSettings;
  plans: PlanItem[];
  connections: Connections;
  appUrl: string;
}) {
  return (
    <Tabs defaultValue="profile" className="space-y-1">
      <div className="no-scrollbar overflow-x-auto pb-1">
        <TabsList>
          <TabsTrigger value="profile">
            <Store /> Profile &amp; branding
          </TabsTrigger>
          <TabsTrigger value="plans">
            <Layers /> Plans
          </TabsTrigger>
          <TabsTrigger value="connections">
            <Webhook /> Connections
          </TabsTrigger>
          <TabsTrigger value="security">
            <ShieldCheck /> Security
          </TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="profile">
        <ProfileTab gym={gym} appUrl={appUrl} />
      </TabsContent>
      <TabsContent value="plans">
        <PlansTab plans={plans} />
      </TabsContent>
      <TabsContent value="connections">
        <ConnectionsTab connections={connections} slug={gym.slug} appUrl={appUrl} />
      </TabsContent>
      <TabsContent value="security">
        <SecurityTab slug={gym.slug} />
      </TabsContent>
    </Tabs>
  );
}

/* ----------------------------- Profile ----------------------------- */

function ProfileTab({ gym, appUrl }: { gym: GymSettings; appUrl: string }) {
  const router = useRouter();
  const [name, setName] = useState(gym.name);
  const [tagline, setTagline] = useState(gym.tagline);
  const [address, setAddress] = useState(gym.address);
  const [brandColor, setBrandColor] = useState(gym.brandColor);
  const [ownerName, setOwnerName] = useState(gym.ownerName);
  const [ownerPhone, setOwnerPhone] = useState(localPhone(gym.ownerPhone));
  const [notifyDays, setNotifyDays] = useState(String(gym.notifyDaysBefore));
  const [upiId, setUpiId] = useState(gym.upiId);
  const [pending, startTransition] = useTransition();

  // Live-preview the brand colour while picking. Restore if user leaves unsaved.
  useEffect(() => {
    document.documentElement.style.setProperty("--brand", brandColor);
  }, [brandColor]);
  useEffect(() => {
    return () => {
      document.documentElement.style.setProperty("--brand", gym.brandColor);
    };
  }, [gym.brandColor]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("name", name);
    fd.set("tagline", tagline);
    fd.set("address", address);
    fd.set("brandColor", brandColor);
    fd.set("ownerName", ownerName);
    fd.set("ownerPhone", ownerPhone);
    fd.set("notifyDaysBefore", notifyDays);
    fd.set("upiId", upiId);
    startTransition(async () => {
      const res = await updateSettingsAction(null, fd);
      if (res?.ok) {
        toast.success(res.message ?? "Profile saved");
        router.refresh();
      } else toast.error(res?.error ?? "Could not save profile");
    });
  }

  const joinUrl = `${appUrl}/join/${gym.slug}`;
  const loginUrl = `${appUrl}/login/${gym.slug}`;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Gym profile</CardTitle>
            <CardDescription>Shown to members on your join page, QR standee and reminders.</CardDescription>
          </div>
          <Store className="size-5 text-zinc-400" />
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Gym name" htmlFor="s-name" className="sm:col-span-2">
                <Input id="s-name" value={name} onChange={(e) => setName(e.target.value)} required />
              </Field>
              <Field label="Tagline" htmlFor="s-tagline" className="sm:col-span-2">
                <Input id="s-tagline" value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="e.g. Train hard. Stay consistent." maxLength={160} />
              </Field>
              <Field label="Address" htmlFor="s-address" className="sm:col-span-2">
                <Textarea id="s-address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Shop 4, Linking Road, Bandra West, Mumbai" className="min-h-16" />
              </Field>
            </div>

            <div className="space-y-2">
              <Label>Brand colour</Label>
              <div className="flex flex-wrap items-center gap-2">
                {SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setBrandColor(c)}
                    aria-label={`Use colour ${c}`}
                    className={`size-8 rounded-full border-2 border-white shadow ring-offset-2 transition-transform hover:scale-110 ${
                      brandColor.toLowerCase() === c.toLowerCase() ? "ring-2 ring-zinc-900" : ""
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
                <label className="relative inline-flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50">
                  <Palette className="size-3.5" /> Custom
                  <input
                    type="color"
                    value={brandColor}
                    onChange={(e) => setBrandColor(e.target.value)}
                    className="absolute inset-0 cursor-pointer opacity-0"
                    aria-label="Custom brand colour"
                  />
                  <span className="font-mono text-[11px] text-zinc-500">{brandColor}</span>
                </label>
              </div>
              <p className="text-xs text-zinc-500">Used across your dashboard, join page and QR standee. The preview updates live.</p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Owner name" htmlFor="s-owner">
                <Input id="s-owner" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} required />
              </Field>
              <Field label="Owner WhatsApp number" htmlFor="s-owner-phone" hint="Only commands from this number are accepted by the bot.">
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-zinc-400">+91</span>
                  <Input id="s-owner-phone" value={ownerPhone} onChange={(e) => setOwnerPhone(e.target.value)} inputMode="numeric" maxLength={13} className="pl-11" required />
                </div>
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Remind members before expiry" hint="Members are reminded once per expiry date.">
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    min={1}
                    max={30}
                    value={notifyDays}
                    onChange={(e) => setNotifyDays(e.target.value)}
                    className="w-24"
                    aria-label="Days before expiry to remind"
                  />
                  <span className="text-sm text-zinc-600">days before</span>
                  <div className="ml-auto flex gap-1">
                    {[1, 3, 5, 7].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setNotifyDays(String(d))}
                        className={`size-8 rounded-lg text-xs font-medium transition-colors ${
                          notifyDays === String(d) ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
              </Field>
              <Field label="UPI ID (optional)" htmlFor="s-upi" hint="Included in reminder messages so members can pay you directly.">
                <Input id="s-upi" value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="yourgym@okhdfcbank" />
              </Field>
            </div>

            <div className="flex justify-end border-t border-zinc-100 pt-4">
              <Button type="submit" variant="brand" disabled={pending}>
                {pending ? <Loader2 className="animate-spin" /> : <Save />}
                {pending ? "Saving…" : "Save profile"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-5">
        {/* Live brand preview */}
        <Card className="overflow-hidden">
          <div className="brand-gradient p-5 text-white">
            <div className="flex items-center gap-3">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/20 text-base font-bold backdrop-blur">
                {initials(name || "Gym")}
              </span>
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold tracking-tight text-white">{name || "Your gym"}</p>
                <p className="truncate text-xs text-white/80">{tagline || "Your tagline appears here"}</p>
              </div>
            </div>
            <p className="mt-4 text-xs text-white/70">This is how your join page header will look.</p>
          </div>
          <CardContent className="space-y-2.5 pt-4 text-xs text-zinc-500">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">Your public links</p>
            <div className="flex items-center justify-between gap-2 rounded-xl bg-zinc-50 px-3 py-2">
              <span className="truncate font-mono text-[11px] text-zinc-700">{joinUrl}</span>
              <CopyButton value={joinUrl} label="" className="shrink-0 px-2" />
            </div>
            <div className="flex items-center justify-between gap-2 rounded-xl bg-zinc-50 px-3 py-2">
              <span className="truncate font-mono text-[11px] text-zinc-700">{loginUrl}</span>
              <CopyButton value={loginUrl} label="" className="shrink-0 px-2" />
            </div>
          </CardContent>
        </Card>

        {/* Subscription */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Your GymFlow plan</CardTitle>
              <CardDescription>What you pay for this workspace</CardDescription>
            </div>
            <BadgeCheck className="size-5 text-emerald-600" />
          </CardHeader>
          <CardContent className="space-y-3 pt-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Monthly fee</span>
              <span className="font-semibold text-zinc-900">{formatINR(gym.monthlyFee)}/mo</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Next renewal</span>
              <span className="font-medium text-zinc-800">{gym.subscriptionRenewsAt ? formatDate(gym.subscriptionRenewsAt) : "—"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Gym code</span>
              <span className="font-mono text-xs text-zinc-800">{gym.slug}</span>
            </div>
            <p className="rounded-xl bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-500">
              WhatsApp message charges and Razorpay fees are billed to your own accounts — GymFlow never marks
              them up.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/* ------------------------------ Plans ------------------------------ */

function PlansTab({ plans }: { plans: PlanItem[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<PlanItem | null>(null);
  const [creating, setCreating] = useState(false);

  return (
    <>
      <Card>
        <CardHeader className="items-center">
          <div>
            <CardTitle>Membership plans</CardTitle>
            <CardDescription>Plans appear on your join page, QR standee and bot renewals.</CardDescription>
          </div>
          <Button variant="brand" size="sm" onClick={() => setCreating(true)}>
            <Plus /> Add plan
          </Button>
        </CardHeader>
        <CardContent className="pt-3">
          {plans.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-zinc-200 py-10 text-center">
              <Layers className="size-6 text-zinc-300" />
              <p className="mt-2 text-sm font-medium text-zinc-700">No plans yet</p>
              <p className="mt-1 text-xs text-zinc-500">Add your first plan so members can join.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {plans.map((p) => (
                <div
                  key={p.id}
                  className={`rounded-2xl border p-4 transition-colors ${
                    p.isActive ? "border-zinc-200 bg-white" : "border-dashed border-zinc-200 bg-zinc-50/70 opacity-75"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold tracking-tight text-zinc-900">{p.name}</p>
                        <Badge variant={p.isActive ? "success" : "outline"}>{p.isActive ? "Active" : "Hidden"}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-zinc-500">
                        {p.durationMonths} month{p.durationMonths === 1 ? "" : "s"} · {formatINR(Math.round(p.price / p.durationMonths))}/mo effective
                      </p>
                      {p.description ? <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">{p.description}</p> : null}
                    </div>
                    <p className="shrink-0 text-lg font-semibold tracking-tight text-zinc-900">{formatINR(p.price)}</p>
                  </div>
                  <div className="mt-3 flex justify-end">
                    <Button size="sm" variant="outline" onClick={() => setEditing(p)}>
                      <Pencil /> Edit plan
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <PlanDialog
        open={creating}
        onOpenChange={setCreating}
        plan={null}
        onSaved={() => {
          setCreating(false);
          router.refresh();
        }}
      />
      <PlanDialog
        open={Boolean(editing)}
        onOpenChange={(v) => !v && setEditing(null)}
        plan={editing}
        onSaved={() => {
          setEditing(null);
          router.refresh();
        }}
      />
    </>
  );
}

function PlanDialog({
  open,
  onOpenChange,
  plan,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: PlanItem | null;
  onSaved: () => void;
}) {
  const [name, setName] = useState("");
  const [duration, setDuration] = useState("1");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const [formKey, setFormKey] = useState(0);

  // Sync form when the target plan changes.
  const targetKey = `${open}-${plan?.id ?? "new"}`;
  const [lastKey, setLastKey] = useState("");
  if (targetKey !== lastKey) {
    setLastKey(targetKey);
    setFormKey((k) => k + 1);
    setName(plan?.name ?? "");
    setDuration(String(plan?.durationMonths ?? 1));
    setPrice(plan ? String(plan.price / 100) : "");
    setDescription(plan?.description ?? "");
    setIsActive(plan?.isActive ?? true);
    setError("");
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const input = {
      name,
      durationMonths: Number(duration),
      priceRupees: Number(price),
      description,
      isActive,
    };
    startTransition(async () => {
      const res = plan
        ? await updatePlanAction(plan.id, input)
        : await createPlanAction(input);
      if (res.ok) {
        toast.success(res.message ?? "Saved");
        onSaved();
      } else setError(res.error);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent key={formKey}>
        <DialogHeader>
          <DialogTitle>{plan ? `Edit ${plan.name}` : "Add a membership plan"}</DialogTitle>
          <DialogDescription>
            Duration decides how far a member&apos;s expiry moves forward on each renewal.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Plan name" htmlFor="p-name">
            <Input id="p-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Quarterly" required />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Duration (months)" htmlFor="p-duration">
              <Input id="p-duration" type="number" min={1} max={36} value={duration} onChange={(e) => setDuration(e.target.value)} required />
            </Field>
            <Field label="Price (₹)" htmlFor="p-price">
              <Input id="p-price" type="number" min={1} step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} required />
            </Field>
          </div>
          {Number(duration) > 0 && Number(price) > 0 ? (
            <p className="rounded-xl brand-tint px-3.5 py-2.5 text-xs text-zinc-600">
              Effective price: <strong className="text-zinc-900">{formatINR(Math.round((Number(price) * 100) / Number(duration)))}</strong> per month
            </p>
          ) : null}
          <Field label="Short description (optional)" htmlFor="p-desc">
            <Input id="p-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Best value for regulars" maxLength={160} />
          </Field>
          <div className="flex items-center justify-between rounded-xl border border-zinc-200 px-3.5 py-3">
            <div>
              <p className="text-sm font-medium text-zinc-800">Show on join page</p>
              <p className="text-xs text-zinc-500">Hidden plans stay editable but can&apos;t be chosen by new members.</p>
            </div>
            <Switch checked={isActive} onCheckedChange={setIsActive} aria-label="Plan active" />
          </div>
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
              {pending ? <Loader2 className="animate-spin" /> : <Save />}
              {pending ? "Saving…" : plan ? "Save plan" : "Create plan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* --------------------------- Connections --------------------------- */

function ConnectionsTab({
  connections,
  slug,
  appUrl,
}: {
  connections: Connections;
  slug: string;
  appUrl: string;
}) {
  const router = useRouter();
  const wa = connections.whatsapp;
  const rz = connections.razorpay;

  const [metaPhoneNumberId, setMetaPhoneNumberId] = useState(wa.phoneNumberId);
  const [metaPhoneNumber, setMetaPhoneNumber] = useState(wa.phoneNumber ? localPhone(wa.phoneNumber) : "");
  const [metaToken, setMetaToken] = useState("");
  const [waPending, startWa] = useTransition();
  const [waError, setWaError] = useState("");

  const [keyId, setKeyId] = useState(rz.keyId);
  const [keySecret, setKeySecret] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [rzPending, startRz] = useTransition();
  const [rzError, setRzError] = useState("");

  const [disconnectTarget, setDisconnectTarget] = useState<"wa" | "rz" | null>(null);

  function saveWhatsApp(e: React.FormEvent) {
    e.preventDefault();
    setWaError("");
    const fd = new FormData();
    fd.set("metaPhoneNumberId", metaPhoneNumberId);
    fd.set("metaPhoneNumber", metaPhoneNumber);
    fd.set("metaAccessToken", metaToken);
    startWa(async () => {
      const res = await updateWhatsAppAction(null, fd);
      if (res?.ok) {
        toast.success(res.message ?? "Saved");
        setMetaToken("");
        router.refresh();
      } else setWaError(res?.error ?? "Could not save WhatsApp settings");
    });
  }

  function saveRazorpay(e: React.FormEvent) {
    e.preventDefault();
    setRzError("");
    const fd = new FormData();
    fd.set("razorpayKeyId", keyId);
    fd.set("razorpayKeySecret", keySecret);
    fd.set("razorpayWebhookSecret", webhookSecret);
    startRz(async () => {
      const res = await updateRazorpayAction(null, fd);
      if (res?.ok) {
        toast.success(res.message ?? "Saved");
        setKeySecret("");
        setWebhookSecret("");
        router.refresh();
      } else setRzError(res?.error ?? "Could not save Razorpay settings");
    });
  }

  function doDisconnect() {
    const target = disconnectTarget;
    setDisconnectTarget(null);
    if (target === "wa") {
      startWa(async () => {
        const res = await disconnectWhatsAppAction();
        if (res.ok) {
          toast.success(res.message);
          router.refresh();
        } else toast.error(res.error);
      });
    } else if (target === "rz") {
      startRz(async () => {
        const res = await disconnectRazorpayAction();
        if (res.ok) {
          toast.success(res.message);
          router.refresh();
        } else toast.error(res.error);
      });
    }
  }

  const waWebhook = `${appUrl}/api/webhooks/whatsapp`;
  const rzWebhook = `${appUrl}/api/webhooks/razorpay/${slug}`;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {/* WhatsApp */}
        <Card>
          <CardHeader className="items-start">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                <MessageCircle className="size-5" />
              </span>
              <div>
                <CardTitle>WhatsApp (Meta Cloud API)</CardTitle>
                <CardDescription>Connect your gym&apos;s own WhatsApp Business number.</CardDescription>
              </div>
            </div>
            <Badge variant={wa.connected && wa.liveMode ? "success" : wa.connected ? "sky" : "warning"} className="shrink-0">
              {wa.connected && wa.liveMode ? "Live" : wa.connected ? "Demo paused" : "Simulated"}
            </Badge>
          </CardHeader>
          <CardContent className="pt-4">
            <form onSubmit={saveWhatsApp} className="space-y-4">
              <Field label="Meta phone number ID" htmlFor="wa-id" hint="Found in Meta Developer Dashboard → WhatsApp → API Setup.">
                <Input id="wa-id" value={metaPhoneNumberId} onChange={(e) => setMetaPhoneNumberId(e.target.value)} placeholder="e.g. 123456789012345" inputMode="numeric" />
              </Field>
              <Field label="Business phone number" htmlFor="wa-phone">
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-zinc-400">+91</span>
                  <Input id="wa-phone" value={metaPhoneNumber} onChange={(e) => setMetaPhoneNumber(e.target.value)} placeholder="98765 43210" inputMode="numeric" maxLength={13} className="pl-11" />
                </div>
              </Field>
              <Field
                label="Permanent access token"
                htmlFor="wa-token"
                hint={wa.connected ? `A token is saved (${wa.tokenMask}). Leave blank to keep it.` : "Stored encrypted with AES-256-GCM and never shown again."}
              >
                <Input id="wa-token" type="password" value={metaToken} onChange={(e) => setMetaToken(e.target.value)} placeholder={wa.connected ? "Leave blank to keep current token" : "Paste token from Meta"} autoComplete="new-password" />
              </Field>
              {waError ? (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700" role="alert">
                  {waError}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-4">
                {wa.connected ? (
                  <Button type="button" variant="ghost" size="sm" className="text-rose-600 hover:bg-rose-50 hover:text-rose-700" onClick={() => setDisconnectTarget("wa")} disabled={waPending}>
                    <Unplug /> Disconnect
                  </Button>
                ) : (
                  <span />
                )}
                <Button type="submit" variant="brand" disabled={waPending}>
                  {waPending ? <Loader2 className="animate-spin" /> : <Save />}
                  {waPending ? "Saving…" : "Save WhatsApp"}
                </Button>
              </div>
            </form>

            <div className="mt-4 space-y-2 rounded-2xl bg-zinc-50 p-3.5 text-xs text-zinc-600">
              <p className="flex items-center gap-1.5 font-semibold text-zinc-800"><Webhook className="size-3.5" /> Webhook callback URL</p>
              <div className="flex items-center justify-between gap-2 rounded-xl bg-white px-2.5 py-2">
                <span className="truncate font-mono text-[11px]">{waWebhook}</span>
                <CopyButton value={waWebhook} label="" className="shrink-0 px-2" />
              </div>
              <p className="leading-relaxed">
                In Meta&apos;s app dashboard, add this as the WhatsApp webhook callback URL and subscribe to the{" "}
                <span className="font-mono">messages</span> field. Set the verify token to your server&apos;s{" "}
                <span className="font-mono">META_VERIFY_TOKEN</span>.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Razorpay */}
        <Card>
          <CardHeader className="items-start">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-600">
                <CreditCard className="size-5" />
              </span>
              <div>
                <CardTitle>Razorpay payments</CardTitle>
                <CardDescription>Renewal money settles directly into your bank account.</CardDescription>
              </div>
            </div>
            <Badge variant={rz.liveMode ? "success" : rz.configured ? "sky" : "warning"} className="shrink-0">
              {rz.liveMode ? "Live" : rz.configured ? "Demo mode" : "Demo checkout"}
            </Badge>
          </CardHeader>
          <CardContent className="pt-4">
            <form onSubmit={saveRazorpay} className="space-y-4">
              <Field label="Key ID" htmlFor="rz-key">
                <Input id="rz-key" value={keyId} onChange={(e) => setKeyId(e.target.value)} placeholder="rzp_live_xxxxxxxxxx" autoComplete="off" />
              </Field>
              <Field
                label="Key secret"
                htmlFor="rz-secret"
                hint={rz.configured ? `A secret is saved (${rz.keySecretMask}). Leave blank to keep it.` : "Stored encrypted and never shown again."}
              >
                <Input id="rz-secret" type="password" value={keySecret} onChange={(e) => setKeySecret(e.target.value)} placeholder={rz.configured ? "Leave blank to keep current secret" : "Paste key secret"} autoComplete="new-password" />
              </Field>
              <Field
                label="Webhook secret"
                htmlFor="rz-wh"
                hint={rz.webhookSecretMask ? `A webhook secret is saved (${rz.webhookSecretMask}). Leave blank to keep it.` : "Create a webhook in Razorpay with the URL below and paste its secret here."}
              >
                <Input id="rz-wh" type="password" value={webhookSecret} onChange={(e) => setWebhookSecret(e.target.value)} placeholder={rz.webhookSecretMask ? "Leave blank to keep current secret" : "Paste webhook secret"} autoComplete="new-password" />
              </Field>
              {rzError ? (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700" role="alert">
                  {rzError}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-4">
                {rz.configured ? (
                  <Button type="button" variant="ghost" size="sm" className="text-rose-600 hover:bg-rose-50 hover:text-rose-700" onClick={() => setDisconnectTarget("rz")} disabled={rzPending}>
                    <Unplug /> Disconnect
                  </Button>
                ) : (
                  <span />
                )}
                <Button type="submit" variant="brand" disabled={rzPending}>
                  {rzPending ? <Loader2 className="animate-spin" /> : <Save />}
                  {rzPending ? "Saving…" : "Save Razorpay"}
                </Button>
              </div>
            </form>

            <div className="mt-4 space-y-2 rounded-2xl bg-zinc-50 p-3.5 text-xs text-zinc-600">
              <p className="flex items-center gap-1.5 font-semibold text-zinc-800"><Webhook className="size-3.5" /> Webhook URL (just for your gym)</p>
              <div className="flex items-center justify-between gap-2 rounded-xl bg-white px-2.5 py-2">
                <span className="truncate font-mono text-[11px]">{rzWebhook}</span>
                <CopyButton value={rzWebhook} label="" className="shrink-0 px-2" />
              </div>
              <p className="leading-relaxed">
                In your Razorpay dashboard → Settings → Webhooks, add this URL and subscribe to{" "}
                <span className="font-mono">payment_link.paid</span> and <span className="font-mono">payment.captured</span>.
                Each gym gets its own URL and secret so signatures are verified per tenant.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-zinc-200/80 bg-white p-4 text-sm text-zinc-600">
        <FlaskConical className="mt-0.5 size-4 shrink-0 text-amber-500" />
        <p>
          <strong className="text-zinc-800">No credentials yet?</strong> Everything still works in simulation mode:
          reminders are logged instead of sent, and payment links open a local demo checkout you can use to test the
          full renewal flow end-to-end.
        </p>
      </div>

      <Dialog open={Boolean(disconnectTarget)} onOpenChange={(v) => !v && setDisconnectTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Disconnect {disconnectTarget === "wa" ? "WhatsApp" : "Razorpay"}?</DialogTitle>
            <DialogDescription>
              {disconnectTarget === "wa"
                ? "Saved token and phone number ID will be deleted. Reminders and bot replies fall back to simulation mode."
                : "Saved keys and webhook secret will be deleted. Payment links fall back to the demo checkout."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDisconnectTarget(null)}>
              Keep connected
            </Button>
            <Button variant="destructive" onClick={doDisconnect}>
              <Trash2 /> Disconnect
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ----------------------------- Security ----------------------------- */

function SecurityTab({ slug }: { slug: string }) {
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const fd = new FormData();
    fd.set("currentPin", currentPin);
    fd.set("newPin", newPin);
    fd.set("confirmPin", confirmPin);
    startTransition(async () => {
      const res = await changePinAction(null, fd);
      if (res?.ok) {
        toast.success(res.message ?? "PIN updated", { duration: 5000 });
        setCurrentPin("");
        setNewPin("");
        setConfirmPin("");
      } else setError(res?.error ?? "Could not update PIN");
    });
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Change your owner PIN</CardTitle>
            <CardDescription>Used to unlock this dashboard at /login/{slug}.</CardDescription>
          </div>
          <KeyRound className="size-5 text-zinc-400" />
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <Field label="Current PIN" htmlFor="pin-current">
              <Input id="pin-current" type="password" inputMode="numeric" maxLength={6} value={currentPin} onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, ""))} placeholder="••••" required autoComplete="current-password" />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="New PIN (4–6 digits)" htmlFor="pin-new">
                <Input id="pin-new" type="password" inputMode="numeric" maxLength={6} value={newPin} onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ""))} placeholder="••••" required autoComplete="new-password" />
              </Field>
              <Field label="Confirm new PIN" htmlFor="pin-confirm">
                <Input id="pin-confirm" type="password" inputMode="numeric" maxLength={6} value={confirmPin} onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ""))} placeholder="••••" required autoComplete="new-password" />
              </Field>
            </div>
            {error ? (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700" role="alert">
                {error}
              </p>
            ) : null}
            <div className="flex items-center justify-between border-t border-zinc-100 pt-4">
              <p className="text-xs text-zinc-500">Changing your PIN signs out every other device.</p>
              <Button type="submit" variant="brand" disabled={pending || !currentPin || newPin.length < 4 || confirmPin.length < 4}>
                {pending ? <Loader2 className="animate-spin" /> : <Lock />}
                {pending ? "Updating…" : "Update PIN"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>How your login is protected</CardTitle>
            <CardDescription>Security by default</CardDescription>
          </div>
          <ShieldCheck className="size-5 text-emerald-600" />
        </CardHeader>
        <CardContent className="space-y-3 pt-3 text-sm text-zinc-600">
          <div className="flex gap-2.5">
            <BadgeCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            <p>PIN is hashed with scrypt and a unique salt — never stored in plain text.</p>
          </div>
          <div className="flex gap-2.5">
            <BadgeCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            <p>5 wrong attempts lock the PIN pad for 5 minutes.</p>
          </div>
          <div className="flex gap-2.5">
            <BadgeCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            <p>Sessions are signed httpOnly cookies bound to this gym&apos;s ID and token version.</p>
          </div>
          <div className="flex gap-2.5">
            <BadgeCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            <p>Every query filters by your gym ID on the server — never by an ID sent from the browser.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
