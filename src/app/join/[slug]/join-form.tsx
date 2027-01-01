"use client";

import { useActionState, useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Check,
  CreditCard,
  Loader2,
  Phone,
  Sparkles,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { formatDate, formatINR } from "@/lib/utils";
import { joinGym, type JoinState } from "./actions";

type PlanOption = {
  id: string;
  name: string;
  durationMonths: number;
  price: number;
  description: string | null;
};

const AVATARS: Record<string, string> = {
  Monthly: "from-sky-500 to-blue-600",
  Quarterly: "from-orange-500 to-amber-500",
  "Half-Yearly": "from-violet-500 to-purple-600",
  Annual: "from-emerald-500 to-teal-600",
};

export function JoinForm({
  slug,
  gymName,
  plans,
}: {
  slug: string;
  gymName: string;
  plans: PlanOption[];
}) {
  const [state, formAction, pending] = useActionState<JoinState, FormData>(joinGym, null);
  const [selected, setSelected] = useState(plans[1]?.id ?? plans[0]?.id ?? "");

  if (state?.ok) {
    const m = state.member;
    return (
      <div className="overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-xl shadow-zinc-900/5">
        <div className="brand-gradient px-6 py-7 text-center text-white">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-white/20 backdrop-blur">
            <BadgeCheck className="size-8" />
          </span>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight">
            You&apos;re in, {m.name.split(" ")[0]}! 🎉
          </h2>
          <p className="mt-1 text-sm text-white/85">Welcome to {gymName}</p>
        </div>
        <div className="space-y-3 p-6">
          <div className="flex items-center justify-between rounded-2xl bg-zinc-50 px-4 py-3">
            <span className="flex items-center gap-2 text-sm text-zinc-500">
              <Sparkles className="size-4" /> Plan
            </span>
            <span className="text-sm font-semibold text-zinc-900">{m.planName}</span>
          </div>
          <div className="flex items-center justify-between rounded-2xl bg-zinc-50 px-4 py-3">
            <span className="flex items-center gap-2 text-sm text-zinc-500">
              <CreditCard className="size-4" /> Amount
            </span>
            <span className="text-sm font-semibold text-zinc-900">{formatINR(m.planPrice)}</span>
          </div>
          <div className="flex items-center justify-between rounded-2xl bg-zinc-50 px-4 py-3">
            <span className="flex items-center gap-2 text-sm text-zinc-500">
              <CalendarDays className="size-4" /> Valid till
            </span>
            <span className="text-sm font-semibold text-zinc-900">{formatDate(m.expiryDate)}</span>
          </div>
          <p className="pt-2 text-center text-xs leading-relaxed text-zinc-500">
            Show this screen at the front desk to collect your membership card. We&apos;ll send you a
            WhatsApp reminder before your membership expires.
          </p>
          <Button
            variant="outline"
            className="mt-2 w-full"
            onClick={() => window.location.reload()}
            type="button"
          >
            Register another member
          </Button>
        </div>
      </div>
    );
  }

  const fieldErrors = state && !state.ok ? state.fieldErrors : undefined;

  return (
    <form
      action={formAction}
      className="overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-xl shadow-zinc-900/5"
    >
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="planId" value={selected} />

      <div className="space-y-5 p-5 sm:p-6">
        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight text-zinc-900">Choose your plan</h2>
            <span className="text-xs text-zinc-500">Step 1 of 2</span>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2.5">
            {plans.map((p) => {
              const active = selected === p.id;
              const perMonth = Math.round(p.price / p.durationMonths);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelected(p.id)}
                  aria-pressed={active}
                  className={`group relative flex w-full min-w-0 items-center gap-2.5 rounded-2xl border p-3 text-left transition-all sm:gap-3.5 sm:p-3.5 ${
                    active
                      ? "brand-border brand-tint shadow-sm"
                      : "border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50"
                  }`}
                >
                  <span
                    className={`grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-xs font-bold text-white ${
                      AVATARS[p.name] ?? "from-zinc-600 to-zinc-800"
                    }`}
                  >
                    {p.durationMonths}
                    <span className="sr-only"> months</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex min-w-0 flex-wrap items-center gap-x-2">
                      <span className="truncate font-semibold text-zinc-900">{p.name}</span>
                      <span className="shrink-0 text-xs text-zinc-500">
                        · {p.durationMonths} {p.durationMonths === 1 ? "month" : "months"}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-zinc-500">
                      {p.description || `${formatINR(perMonth)}/month effective`}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-base font-semibold tracking-tight text-zinc-900">
                      {formatINR(p.price)}
                    </span>
                    <span className="block text-[11px] text-zinc-400">{formatINR(perMonth)}/mo</span>
                  </span>
                  <span
                    className={`grid size-5 shrink-0 place-items-center rounded-full border transition-colors ${
                      active ? "border-transparent bg-[var(--brand)] text-[var(--brand-foreground)]" : "border-zinc-300 bg-white"
                    }`}
                  >
                    {active ? <Check className="size-3" strokeWidth={3} /> : null}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight text-zinc-900">Your details</h2>
            <span className="text-xs text-zinc-500">Step 2 of 2</span>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="join-name">Full name</Label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
              <Input id="join-name" name="name" placeholder="e.g. Priya Kulkarni" className="pl-10" autoComplete="name" required />
            </div>
            {fieldErrors?.name ? <p className="text-xs font-medium text-rose-600">{fieldErrors.name}</p> : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="join-phone">WhatsApp number</Label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
              <span className="pointer-events-none absolute left-9 top-1/2 -translate-y-1/2 text-sm text-zinc-400">+91</span>
              <Input
                id="join-phone"
                name="phone"
                inputMode="numeric"
                placeholder="98765 43210"
                className="pl-[4.4rem]"
                autoComplete="tel-national"
                maxLength={13}
                required
              />
            </div>
            {fieldErrors?.phone ? <p className="text-xs font-medium text-rose-600">{fieldErrors.phone}</p> : null}
            <p className="text-xs text-zinc-500">We&apos;ll send expiry reminders here on WhatsApp.</p>
          </div>
        </div>

        {state && !state.ok && !fieldErrors ? (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700" role="alert">
            {state.error}
          </p>
        ) : null}
      </div>

      <div className="border-t border-zinc-100 bg-zinc-50/70 p-5 sm:p-6">
        <Button type="submit" variant="brand" size="lg" className="h-12 w-full text-[15px]" disabled={pending || !selected}>
          {pending ? (
            <>
              <Loader2 className="animate-spin" /> Registering…
            </>
          ) : (
            <>
              Join {gymName} <ArrowRight />
            </>
          )}
        </Button>
        <p className="mt-2.5 text-center text-[11px] text-zinc-500">
          By joining you agree to pay the gym directly at the front desk.
        </p>
      </div>
    </form>
  );
}
