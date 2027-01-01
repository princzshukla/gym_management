import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Bot,
  CheckCircle2,
  CreditCard,
  Dumbbell,
  MessageCircle,
  QrCode,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { db } from "@/lib/db";
import { gyms } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatINR, initials } from "@/lib/utils";

const features = [
  {
    icon: Bot,
    title: "WhatsApp bot for owners",
    text: "Type `paid Rahul` or `report` on WhatsApp and your books update instantly — from your own gym number.",
  },
  {
    icon: QrCode,
    title: "Branded QR join pages",
    text: "One standee at the counter. Members scan, see your gym's colours and plans, and register themselves.",
  },
  {
    icon: MessageCircle,
    title: "Automatic expiry reminders",
    text: "Reminders go out before a membership expires, deduped so no member is ever messaged twice.",
  },
  {
    icon: CreditCard,
    title: "Payments straight to your account",
    text: "Razorpay links use your own keys, so renewal money lands in your bank — not in someone else's.",
  },
  {
    icon: Users,
    title: "Members, plans & dues in one place",
    text: "Search, renew, mark paid and see who's expiring this week from a dashboard built for the counter.",
  },
  {
    icon: ShieldCheck,
    title: "Isolated by design",
    text: "Every record is scoped to your gym on the server. No other gym can see your members or revenue.",
  },
];

const plans = [
  {
    name: "Starter",
    price: 999,
    tagline: "For new and single-counter gyms",
    features: ["Up to 150 members", "QR join page & dashboard", "WhatsApp bot commands", "Expiry reminders"],
  },
  {
    name: "Growth",
    price: 1499,
    tagline: "Most popular with growing gyms",
    features: [
      "Unlimited members",
      "Branded QR standee & colours",
      "Razorpay payment links",
      "Priority WhatsApp support",
    ],
    popular: true,
  },
  {
    name: "Pro",
    price: 2499,
    tagline: "For multi-branch studios",
    features: ["Everything in Growth", "Multiple staff logins", "Custom domain", "Onboarding assistance"],
  },
];

const steps = [
  { n: "01", title: "Create your gym", text: "You get a branded URL, dashboard and WhatsApp number in minutes." },
  { n: "02", title: "Members scan & join", text: "Standee QR opens your join page with plans and expiry dates." },
  { n: "03", title: "Reminders run themselves", text: "Expiring members get a polite WhatsApp nudge with a pay link." },
  { n: "04", title: "You collect, we track", text: "Mark paid on the dashboard or text the bot — reports stay current." },
];

export const instant = false;

export default async function LandingPage() {
  const demoGyms = await db.select().from(gyms).where(eq(gyms.status, "active")).limit(6);

  return (
    <div className="flex flex-1 flex-col">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-zinc-200/70 bg-[#f5f4f0]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-zinc-900 text-white shadow-sm">
              <Dumbbell className="size-5" />
            </span>
            <span className="text-lg font-semibold tracking-tight">GymFlow</span>
          </Link>
          <nav className="hidden items-center gap-7 text-sm text-zinc-600 md:flex">
            <a href="#features" className="hover:text-zinc-900">Features</a>
            <a href="#how" className="hover:text-zinc-900">How it works</a>
            <a href="#pricing" className="hover:text-zinc-900">Pricing</a>
            <a href="#demo" className="hover:text-zinc-900">Live demo</a>
          </nav>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/admin/login">Super admin</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/login">
                Owner login <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="bg-grid absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_top,black,transparent_72%)]" />
        <div className="absolute -top-32 left-1/2 h-96 w-[42rem] -translate-x-1/2 rounded-full bg-orange-400/20 blur-3xl" />
        <div className="relative mx-auto grid w-full max-w-6xl items-center gap-12 px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:pb-24 lg:pt-20">
          <div>
            <Badge variant="brand" className="mb-5 px-3 py-1 text-xs">
              <Sparkles className="size-3.5" /> Built for Indian gyms
            </Badge>
            <h1 className="text-4xl font-semibold leading-[1.08] tracking-tight text-zinc-950 sm:text-5xl lg:text-6xl">
              Run your gym
              <br />
              from <span className="relative whitespace-nowrap text-orange-600">WhatsApp<svg className="absolute -bottom-2 left-0 h-3 w-full text-orange-300" viewBox="0 0 200 12" preserveAspectRatio="none" fill="none"><path d="M2 9C40 3 100 2 198 7" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></svg></span>.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-zinc-600">
              Memberships, QR join pages, expiry reminders and payments — all on autopilot. Your members
              talk to <em>your</em> gym&apos;s WhatsApp. Money lands in <em>your</em> bank.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button size="lg" asChild>
                <Link href="/login/iron-pulse">
                  Open live demo gym <ArrowRight />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/join/iron-pulse">
                  <QrCode /> See a join page
                </Link>
              </Button>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-zinc-500">
              <span className="flex items-center gap-1.5"><CheckCircle2 className="size-4 text-emerald-600" /> 60-second setup</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="size-4 text-emerald-600" /> No app for members</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="size-4 text-emerald-600" /> Starts at ₹999/mo</span>
            </div>
          </div>

          {/* Product mock */}
          <div className="relative mx-auto w-full max-w-md lg:max-w-none">
            <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-tr from-orange-200/60 via-amber-100/50 to-transparent blur-xl" />
            <div className="relative rounded-[1.75rem] border border-zinc-200 bg-white p-4 shadow-2xl shadow-zinc-900/10 sm:p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="grid size-9 place-items-center rounded-xl bg-orange-500 text-sm font-bold text-white">IP</span>
                  <div>
                    <p className="text-sm font-semibold leading-tight">Iron Pulse Fitness</p>
                    <p className="text-xs text-zinc-500">Andheri West, Mumbai</p>
                  </div>
                </div>
                <Badge variant="success">● Live</Badge>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2.5">
                {[
                  { label: "Active members", value: "148", tint: "bg-orange-50 text-orange-700" },
                  { label: "Collected", value: "₹84.6k", tint: "bg-emerald-50 text-emerald-700" },
                  { label: "Expiring soon", value: "12", tint: "bg-amber-50 text-amber-700" },
                ].map((s) => (
                  <div key={s.label} className={`rounded-xl p-3 ${s.tint}`}>
                    <p className="text-[11px] font-medium opacity-80">{s.label}</p>
                    <p className="mt-1 text-xl font-semibold tracking-tight">{s.value}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 rounded-xl border border-zinc-100 p-3.5">
                <div className="flex items-center justify-between text-xs text-zinc-500">
                  <span>Revenue · last 6 months</span>
                  <span className="font-medium text-emerald-600">+18.4%</span>
                </div>
                <div className="mt-3 flex h-24 items-end gap-2">
                  {[38, 52, 45, 64, 58, 80].map((h, i) => (
                    <div key={i} className="flex-1 rounded-t-md bg-orange-500/85" style={{ height: `${h}%` }} />
                  ))}
                </div>
              </div>
              <div className="mt-3 space-y-2">
                <div className="flex items-start gap-2.5">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-700"><MessageCircle className="size-3.5" /></span>
                  <div className="rounded-2xl rounded-tl-sm bg-zinc-100 px-3 py-2 text-[13px] text-zinc-800">
                    <span className="font-semibold">Rahul Sharma</span>
                    <br />
                    paid Priya Kulkarni
                  </div>
                </div>
                <div className="flex items-start justify-end gap-2.5">
                  <div className="rounded-2xl rounded-tr-sm bg-emerald-600 px-3 py-2 text-[13px] text-white">
                    ✅ Payment recorded · Priya Kulkarni
                    <br />
                    Quarterly — ₹3,200 · New expiry: 27 Mar 2027
                  </div>
                </div>
              </div>
            </div>
            <div className="animate-float-slow absolute -left-4 top-24 hidden rounded-2xl border border-zinc-200 bg-white px-3.5 py-2.5 shadow-lg sm:block">
              <p className="flex items-center gap-2 text-xs font-medium text-zinc-700"><Zap className="size-3.5 text-orange-500" /> Reminder sent · 12 members</p>
            </div>
            <div className="animate-float-slow absolute -right-3 bottom-20 hidden rounded-2xl border border-zinc-200 bg-white px-3.5 py-2.5 shadow-lg [animation-delay:1.5s] sm:block">
              <p className="flex items-center gap-2 text-xs font-medium text-zinc-700"><BarChart3 className="size-3.5 text-emerald-600" /> ₹84,600 collected this month</p>
            </div>
          </div>
        </div>
      </section>

      {/* Stats strip */}
      <section className="border-y border-zinc-200/80 bg-white">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-6 px-4 py-8 sm:px-6 md:grid-cols-4">
          {[
            { k: "0", label: "apps for members to install" },
            { k: "2.36%", label: "Razorpay fee, paid by the gym" },
            { k: "₹0.12", label: "per WhatsApp reminder" },
            { k: "1", label: "dashboard for everything" },
          ].map((s) => (
            <div key={s.label}>
              <p className="text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">{s.k}</p>
              <p className="mt-1 text-sm text-zinc-500">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6">
        <div className="max-w-2xl">
          <Badge variant="outline" className="mb-3">Everything you need</Badge>
          <h2 className="text-3xl font-semibold tracking-tight text-zinc-950 sm:text-4xl">
            The front desk, the reminders and the books — in one place.
          </h2>
          <p className="mt-4 text-lg text-zinc-600">
            Built for gym owners who would rather coach than chase renewals.
          </p>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="group rounded-2xl border border-zinc-200/80 bg-white p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-zinc-900/5">
              <span className="grid size-10 place-items-center rounded-xl bg-zinc-900 text-white transition-colors group-hover:bg-orange-500">
                <f.icon className="size-5" />
              </span>
              <h3 className="mt-4 font-semibold tracking-tight text-zinc-900">{f.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="border-y border-zinc-200/80 bg-white">
        <div className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6">
          <div className="max-w-2xl">
            <Badge variant="outline" className="mb-3">How it works</Badge>
            <h2 className="text-3xl font-semibold tracking-tight text-zinc-950 sm:text-4xl">
              Live in an afternoon.
            </h2>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-4">
            {steps.map((s) => (
              <div key={s.n} className="rounded-2xl border border-zinc-200/80 bg-[#faf9f6] p-5">
                <p className="font-mono text-sm font-semibold text-orange-600">{s.n}</p>
                <h3 className="mt-3 font-semibold tracking-tight text-zinc-900">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <Badge variant="outline" className="mb-3">Simple pricing</Badge>
          <h2 className="text-3xl font-semibold tracking-tight text-zinc-950 sm:text-4xl">
            One monthly fee. No cut of your revenue.
          </h2>
          <p className="mt-4 text-lg text-zinc-600">
            WhatsApp message charges and Razorpay fees are billed directly by Meta and Razorpay to your
            account — we never mark them up.
          </p>
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {plans.map((p) => (
            <div
              key={p.name}
              className={`relative flex flex-col rounded-2xl border bg-white p-6 ${
                p.popular
                  ? "border-zinc-900 shadow-xl shadow-zinc-900/10 md:-translate-y-2"
                  : "border-zinc-200/80"
              }`}
            >
              {p.popular ? (
                <Badge className="absolute -top-3 left-6 bg-zinc-900 text-white">Most popular</Badge>
              ) : null}
              <p className="font-semibold tracking-tight text-zinc-900">{p.name}</p>
              <p className="mt-1 text-sm text-zinc-500">{p.tagline}</p>
              <p className="mt-5 flex items-baseline gap-1">
                <span className="text-4xl font-semibold tracking-tight text-zinc-950">{formatINR(p.price * 100)}</span>
                <span className="text-sm text-zinc-500">/month</span>
              </p>
              <ul className="mt-6 flex-1 space-y-2.5 text-sm text-zinc-700">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                    {f}
                  </li>
                ))}
              </ul>
              <Button variant={p.popular ? "default" : "outline"} className="mt-6 w-full" asChild>
                <Link href="/admin/login">Get started</Link>
              </Button>
            </div>
          ))}
        </div>
      </section>

      {/* Demo gyms */}
      <section id="demo" className="border-t border-zinc-200/80 bg-white">
        <div className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <Badge variant="outline" className="mb-3">Live demo</Badge>
              <h2 className="text-3xl font-semibold tracking-tight text-zinc-950 sm:text-4xl">
                Peek inside a real gym workspace.
              </h2>
              <p className="mt-3 max-w-xl text-zinc-600">
                Each demo gym has its own members, plans, branding and dashboard. Owner PINs are shown on
                the login screen.
              </p>
            </div>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {demoGyms.map((g) => (
              <div key={g.id} className="flex flex-col rounded-2xl border border-zinc-200/80 bg-[#faf9f6] p-5">
                <div className="flex items-center gap-3">
                  <span
                    className="grid size-11 place-items-center rounded-xl text-sm font-bold text-white"
                    style={{ backgroundColor: g.brandColor }}
                  >
                    {initials(g.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold tracking-tight text-zinc-900">{g.name}</p>
                    <p className="truncate text-xs text-zinc-500">{g.tagline ?? "Neighbourhood fitness studio"}</p>
                  </div>
                </div>
                <div className="mt-5 flex gap-2">
                  <Button size="sm" variant="outline" className="flex-1" asChild>
                    <Link href={`/join/${g.slug}`}>Join page</Link>
                  </Button>
                  <Button size="sm" className="flex-1" asChild>
                    <Link href={`/login/${g.slug}`}>Owner login</Link>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-zinc-950 px-6 py-14 text-center text-white sm:px-12">
          <div className="absolute -left-20 -top-20 size-64 rounded-full bg-orange-500/30 blur-3xl" />
          <div className="absolute -bottom-24 -right-16 size-72 rounded-full bg-amber-400/20 blur-3xl" />
          <div className="relative">
            <h2 className="mx-auto max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
              Your gym&apos;s next renewal could already be done.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-zinc-300">
              Try the demo workspace, then create your own gym from the super-admin panel in under a minute.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Button size="lg" className="bg-orange-500 text-white hover:bg-orange-400" asChild>
                <Link href="/login/iron-pulse">Open demo dashboard</Link>
              </Button>
              <Button size="lg" variant="outline" className="border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white" asChild>
                <Link href="/admin/login">Super admin panel</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-zinc-200/80 bg-white">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-zinc-500 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <span className="grid size-7 place-items-center rounded-lg bg-zinc-900 text-white"><Dumbbell className="size-3.5" /></span>
            <span className="font-medium text-zinc-700">GymFlow</span>
          </div>
          <p>One codebase. Every gym isolated. Made for Indian gyms.</p>
        </div>
      </footer>
    </div>
  );
}
