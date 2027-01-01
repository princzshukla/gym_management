"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BellRing,
  Dumbbell,
  ExternalLink,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
  QrCode,
  Settings,
  ShieldAlert,
  Users,
} from "lucide-react";
import { cn, initials, prettyPhone } from "@/lib/utils";
import { BrandStyle } from "@/components/brand-style";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

type GymSummary = {
  name: string;
  slug: string;
  brandColor: string;
  ownerName: string;
  ownerPhone: string;
};

const NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/members", label: "Members", icon: Users },
  { href: "/dashboard/payments", label: "Payments", icon: IndianRupee },
  { href: "/dashboard/reminders", label: "Reminders", icon: BellRing },
  { href: "/dashboard/bot", label: "Bot activity", icon: MessageCircle },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

const MOBILE_NAV = NAV.filter((n) =>
  ["/dashboard", "/dashboard/members", "/dashboard/payments", "/dashboard/reminders", "/dashboard/bot"].includes(
    n.href,
  ),
);

function isActive(pathname: string, item: (typeof NAV)[number]) {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function Sidebar({
  gym,
  logoutAction,
  collapsed,
  onToggle,
}: {
  gym: GymSummary;
  logoutAction: () => Promise<void>;
  collapsed: boolean;
  onToggle: () => void;
}) {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 hidden h-dvh flex-col overflow-y-auto bg-zinc-950 text-zinc-400 lg:flex">
      <div className={cn("flex items-center gap-3 pb-5 pt-6", collapsed ? "flex-col px-2" : "px-5")}>
        <span
          className="grid size-10 shrink-0 place-items-center rounded-xl text-sm font-bold text-white shadow-lg"
          style={{ backgroundColor: gym.brandColor }}
          title={gym.name}
        >
          {initials(gym.name)}
        </span>
        {!collapsed ? (
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold leading-tight text-white">{gym.name}</p>
            <p className="truncate font-mono text-[11px] text-zinc-500">/{gym.slug}</p>
          </div>
        ) : null}
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="grid size-8 shrink-0 place-items-center rounded-lg text-zinc-500 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
        >
          {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
        </button>
      </div>

      <nav className={cn("mt-2 flex-1 space-y-1", collapsed ? "px-2" : "px-3")}>
        {!collapsed ? (
          <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-600">Workspace</p>
        ) : null}
        {NAV.map((item) => {
          const active = isActive(pathname, item);
          return (
            <Link
              key={item.href}
              href={item.href}
              title={collapsed ? item.label : undefined}
              aria-label={item.label}
              className={cn(
                "group relative flex items-center rounded-xl py-2.5 text-sm font-medium transition-colors",
                collapsed ? "justify-center px-0" : "gap-3 px-3",
                active ? "bg-white/10 text-white" : "text-zinc-400 hover:bg-white/5 hover:text-zinc-200",
              )}
            >
              {active ? (
                <span
                  className="absolute inset-y-2 left-0 w-1 rounded-full"
                  style={{ backgroundColor: gym.brandColor }}
                />
              ) : null}
              <item.icon className={cn("size-[18px]", active ? "text-white" : "text-zinc-500 group-hover:text-zinc-300")} />
              {!collapsed ? item.label : null}
            </Link>
          );
        })}

        {!collapsed ? (
          <p className="px-3 pb-1 pt-5 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-600">Grow</p>
        ) : null}
        <Link
          href={`/standee/${gym.slug}`}
          title={collapsed ? "QR standee" : undefined}
          className={cn(
            "group flex items-center rounded-xl py-2.5 text-sm font-medium text-zinc-400 transition-colors hover:bg-white/5 hover:text-zinc-200",
            collapsed ? "justify-center px-0" : "gap-3 px-3",
          )}
        >
          <QrCode className="size-[18px] text-zinc-500 group-hover:text-zinc-300" />
          {!collapsed ? (
            <>
              QR standee
              <span className="ml-auto rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300">Print</span>
            </>
          ) : null}
        </Link>
        <a
          href={`/join/${gym.slug}`}
          target="_blank"
          rel="noreferrer"
          title={collapsed ? "Public join page" : undefined}
          className={cn(
            "group flex items-center rounded-xl py-2.5 text-sm font-medium text-zinc-400 transition-colors hover:bg-white/5 hover:text-zinc-200",
            collapsed ? "justify-center px-0" : "gap-3 px-3",
          )}
        >
          <ExternalLink className="size-[18px] text-zinc-500 group-hover:text-zinc-300" />
          {!collapsed ? "Public join page" : null}
        </a>
      </nav>

      <div className={cn("m-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3", collapsed && "mx-2 p-2")}>
        <div className={cn("flex items-center", collapsed ? "flex-col gap-2" : "gap-2.5")}>
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/10 text-xs font-semibold text-white">
            {initials(gym.ownerName)}
          </span>
          {!collapsed ? (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">{gym.ownerName}</p>
              <p className="truncate text-[11px] text-zinc-500">{prettyPhone(gym.ownerPhone)}</p>
            </div>
          ) : null}
          <form action={logoutAction}>
            <button
              type="submit"
              className="grid size-8 place-items-center rounded-lg text-zinc-500 transition-colors hover:bg-white/10 hover:text-white"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="size-4" />
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}

export function MobileTopBar({
  gym,
  logoutAction,
  onOpenMenu,
}: {
  gym: GymSummary;
  logoutAction: () => Promise<void>;
  onOpenMenu: () => void;
}) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-zinc-200/80 bg-[#f5f4f0]/90 px-4 backdrop-blur-md lg:hidden">
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open dashboard menu"
          className="grid size-9 shrink-0 place-items-center rounded-xl text-zinc-700 hover:bg-zinc-200/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500"
        >
          <Menu className="size-5" />
        </button>
        <Link href="/dashboard" className="flex min-w-0 items-center gap-2.5">
          <span
            className="grid size-8 shrink-0 place-items-center rounded-lg text-[11px] font-bold text-white"
            style={{ backgroundColor: gym.brandColor }}
          >
            {initials(gym.name)}
          </span>
          <span className="truncate text-sm font-semibold tracking-tight text-zinc-900">{gym.name}</span>
        </Link>
      </div>
      <div className="flex items-center gap-1">
        <Link
          href={`/standee/${gym.slug}`}
          className="grid size-9 place-items-center rounded-xl text-zinc-600 transition-colors hover:bg-zinc-200/60"
          aria-label="QR standee"
        >
          <QrCode className="size-[18px]" />
        </Link>
        <Link
          href="/dashboard/settings"
          className="grid size-9 place-items-center rounded-xl text-zinc-600 transition-colors hover:bg-zinc-200/60"
          aria-label="Settings"
        >
          <Settings className="size-[18px]" />
        </Link>
        <form action={logoutAction}>
          <button
            type="submit"
            className="grid size-9 place-items-center rounded-xl text-zinc-600 transition-colors hover:bg-zinc-200/60"
            aria-label="Sign out"
          >
            <LogOut className="size-[18px]" />
          </button>
        </form>
      </div>
    </header>
  );
}

export function MobileSidebarDialog({
  gym,
  logoutAction,
  open,
  onOpenChange,
}: {
  gym: GymSummary;
  logoutAction: () => Promise<void>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const pathname = usePathname();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="!left-0 !top-0 !h-dvh !max-h-dvh !w-[min(86vw,320px)] !max-w-none !translate-x-0 !translate-y-0 gap-0 overflow-y-auto rounded-none border-0 bg-zinc-950 p-0 text-zinc-300">
        <DialogTitle className="sr-only">{gym.name} navigation</DialogTitle>
        <div className="flex min-h-full flex-col">
          <div className="flex items-center gap-3 px-5 pb-5 pt-7">
            <span
              className="grid size-10 shrink-0 place-items-center rounded-xl text-sm font-bold text-white"
              style={{ backgroundColor: gym.brandColor }}
            >
              {initials(gym.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold leading-tight text-white">{gym.name}</p>
              <p className="truncate font-mono text-[11px] text-zinc-500">/{gym.slug}</p>
            </div>
          </div>
          <nav className="flex-1 space-y-1 px-3">
            <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-600">
              Workspace
            </p>
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => onOpenChange(false)}
                aria-current={isActive(pathname, item) ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium",
                  isActive(pathname, item)
                    ? "bg-white/10 text-white"
                    : "text-zinc-400 hover:bg-white/5 hover:text-zinc-200",
                )}
              >
                <item.icon className="size-[18px]" />
                {item.label}
              </Link>
            ))}
            <p className="px-3 pb-1 pt-5 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-600">
              Grow
            </p>
            <Link
              href={`/standee/${gym.slug}`}
              onClick={() => onOpenChange(false)}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
            >
              <QrCode className="size-[18px]" /> QR standee
            </Link>
            <a
              href={`/join/${gym.slug}`}
              target="_blank"
              rel="noreferrer"
              onClick={() => onOpenChange(false)}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
            >
              <ExternalLink className="size-[18px]" /> Public join page
            </a>
          </nav>
          <div className="m-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/10 text-xs font-semibold text-white">
                {initials(gym.ownerName)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-white">{gym.ownerName}</p>
                <p className="truncate text-[11px] text-zinc-500">{prettyPhone(gym.ownerPhone)}</p>
              </div>
              <form action={logoutAction}>
                <button
                  type="submit"
                  className="grid size-8 place-items-center rounded-lg text-zinc-500 hover:bg-white/10 hover:text-white"
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut className="size-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function MobileBottomNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-zinc-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
      {MOBILE_NAV.map((item) => {
        const active = isActive(pathname, item);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition-colors",
              active ? "brand-text" : "text-zinc-500",
            )}
          >
            <span
              className={cn(
                "grid h-7 w-11 place-items-center rounded-full transition-colors",
                active ? "brand-tint" : "bg-transparent",
              )}
            >
              <item.icon className="size-[18px]" />
            </span>
            {item.label.split(" ")[0]}
          </Link>
        );
      })}
    </nav>
  );
}

export function SuspendedScreen({ gym, logoutAction }: { gym: GymSummary; logoutAction: () => Promise<void> }) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col items-center justify-center bg-zinc-950 px-4 py-10 text-white">
      <BrandStyle color={gym.brandColor} />
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-white p-7 text-center text-zinc-900 shadow-2xl">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-rose-100 text-rose-600">
          <ShieldAlert className="size-7" />
        </span>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">{gym.name} is paused</h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-500">
          This workspace is currently <strong>suspended</strong>, so the dashboard, member join page and
          automatic WhatsApp reminders are paused. Your data is safe.
        </p>
        <p className="mt-3 text-sm text-zinc-500">
          Please contact GymFlow support to reactivate your subscription.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <form action={logoutAction}>
            <Button type="submit" variant="outline" className="w-full">
              <LogOut /> Sign out
            </Button>
          </form>
          <Link href="/" className="inline-flex items-center justify-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-800">
            <Dumbbell className="size-3.5" /> Back to GymFlow
          </Link>
        </div>
      </div>
    </div>
  );
}
