"use client";

import Link from "next/link";
import NumberFlow from "@number-flow/react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  BellRing,
  IndianRupee,
  Users,
  Wallet,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn, formatINR } from "@/lib/utils";

export type DashboardStat = {
  label: string;
  value: number;
  display: "count" | "currency";
  sub: string;
  href: string;
  icon: "users" | "rupee" | "bell" | "wallet";
  tone: "sky" | "orange" | "amber" | "purple";
  prominent?: boolean;
  sparkline?: number[];
  progress?: { value: number; max: number };
};

const ICONS = {
  users: Users,
  rupee: IndianRupee,
  bell: BellRing,
  wallet: Wallet,
} satisfies Record<DashboardStat["icon"], typeof Users>;

function CountUpValue({ stat, value }: { stat: DashboardStat; value: number }) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setDisplayValue(value));
    return () => window.cancelAnimationFrame(frame);
  }, [value]);

  return (
    <NumberFlow
      value={displayValue}
      locales="en-IN"
      format={
        stat.display === "currency"
          ? {
              style: "currency",
              currency: "INR",
              notation: "compact",
              maximumFractionDigits: 1,
            }
          : undefined
      }
      animated
      respectMotionPreference
      aria-label={
        stat.display === "currency"
          ? formatINR(stat.value)
          : value.toLocaleString("en-IN")
      }
      className={cn(
        "min-w-0 tabular-nums leading-none tracking-tight text-zinc-950",
        stat.prominent ? "text-3xl font-bold sm:text-[34px]" : "text-[30px] font-semibold",
      )}
    />
  );
}

const TONES: Record<DashboardStat["tone"], { icon: string; line: string }> = {
  sky: { icon: "bg-sky-50 text-sky-700", line: "bg-sky-500" },
  orange: { icon: "bg-orange-100 text-orange-700", line: "bg-orange-500" },
  amber: { icon: "bg-amber-50 text-amber-700", line: "bg-amber-500" },
  purple: { icon: "bg-violet-50 text-violet-700", line: "bg-violet-500" },
};

function Sparkline({ values, tone }: { values: number[]; tone: DashboardStat["tone"] }) {
  if (values.length < 2 || values.every((value) => value === 0)) return null;
  const max = Math.max(...values, 1);
  const points = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * 100;
      const y = 28 - (value / max) * 24;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <svg
      viewBox="0 0 100 32"
      preserveAspectRatio="none"
      className="h-8 w-24 shrink-0"
      aria-label="Recent monthly revenue trend"
      role="img"
    >
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={tone === "orange" ? "text-orange-500" : "text-violet-500"}
      />
    </svg>
  );
}

export function StatCards({ stats }: { stats: DashboardStat[] }) {
  const reduceMotion = useReducedMotion();

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map((stat, index) => {
        const tone = TONES[stat.tone];
        const Icon = ICONS[stat.icon];
        const value = stat.display === "currency" ? stat.value / 100 : stat.value;
        const progress =
          stat.progress && stat.progress.max > 0
            ? Math.min(100, Math.round((stat.progress.value / stat.progress.max) * 100))
            : null;

        return (
          <motion.div
            key={stat.label}
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1], delay: index * 0.035 }}
            whileHover={reduceMotion ? undefined : { y: -3 }}
            className="h-full"
          >
            <Link
              href={stat.href}
              aria-label={`${stat.label}: ${stat.sub}`}
              className="group block h-full rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2"
            >
              <Card
                className={cn(
                  "h-full overflow-hidden",
                  stat.prominent
                    ? "border-orange-200 bg-gradient-to-br from-orange-50 via-white to-violet-50 shadow-[0_8px_24px_rgba(249,115,22,0.08)]"
                    : "bg-white",
                )}
              >
                <CardContent className="flex h-full flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-[13px] font-medium text-zinc-500">{stat.label}</p>
                    <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", tone.icon)}>
                      <Icon className="size-[18px]" />
                    </span>
                  </div>
                  <div className="mt-3 flex items-end justify-between gap-2">
                    <CountUpValue stat={stat} value={value} />
                    {stat.sparkline ? <Sparkline values={stat.sparkline} tone={stat.tone} /> : null}
                  </div>
                  <p className="mt-2.5 flex-1 text-xs text-zinc-500">{stat.sub}</p>
                  {progress !== null ? (
                    <div className="mt-3" aria-label={`${progress}% of members are active`}>
                      <div
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={progress}
                        aria-label="Active members"
                        className="h-1.5 overflow-hidden rounded-full bg-zinc-100"
                      >
                        <div
                          className={cn("h-full origin-left rounded-full", tone.line)}
                          style={{ transform: `scaleX(${progress / 100})` }}
                        />
                      </div>
                    </div>
                  ) : null}
                  <span className="sr-only">Open filtered view</span>
                  <ArrowUpRight className="mt-2 size-3.5 self-end text-zinc-300 transition-transform duration-200 ease-out group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-focus-visible:-translate-y-0.5 group-focus-visible:translate-x-0.5" />
                </CardContent>
              </Card>
            </Link>
          </motion.div>
        );
      })}
    </div>
  );
}
