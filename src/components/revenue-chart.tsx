"use client";

import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatINR } from "@/lib/utils";

export function RevenueChart({
  data,
}: {
  data: { month: string; revenue: number }[];
}) {
  const [range, setRange] = useState<3 | 6>(6);
  const visibleData = data.slice(-range);

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-xs text-zinc-500">Monthly collections · INR</p>
        <div className="inline-flex rounded-lg bg-zinc-100 p-1" aria-label="Chart range">
          {[3, 6].map((months) => (
            <button
              key={months}
              type="button"
              onClick={() => setRange(months as 3 | 6)}
              aria-pressed={range === months}
              className={`min-h-8 rounded-md px-3 text-xs font-medium ${
                range === months ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-900"
              }`}
            >
              {months}M
            </button>
          ))}
          <button
            type="button"
            disabled
            title="12 months of revenue are not available in this dashboard yet."
            aria-label="12 months (not available)"
            className="min-h-8 cursor-not-allowed rounded-md px-3 text-xs font-medium text-zinc-300"
          >
            12M
          </button>
        </div>
      </div>
      <div className="h-72 w-full sm:h-80">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={visibleData} margin={{ top: 14, right: 12, left: -10, bottom: 8 }}>
          <defs>
            <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f97316" stopOpacity={0.24} />
              <stop offset="100%" stopColor="#7c3aed" stopOpacity={0.025} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ecebe7" />
          <XAxis
            dataKey="month"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 12, fill: "#8a8d94" }}
            dy={10}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 12, fill: "#8a8d94" }}
            tickFormatter={(v: number) => (v >= 1000 ? `₹${v / 1000}k` : `₹${v}`)}
            width={58}
          />
          <Tooltip
            cursor={{ stroke: "#c4b5fd", strokeDasharray: "4 4" }}
            contentStyle={{
              borderRadius: 16,
              border: "1px solid #e9d5ff",
              boxShadow: "0 12px 32px rgba(39, 20, 66, 0.14)",
              fontSize: 13,
              padding: "10px 14px",
            }}
            formatter={(value) => [formatINR(Number(value) * 100), "Revenue"]}
            labelStyle={{ fontWeight: 600, color: "#27213a", marginBottom: 4 }}
          />
          <Area
            type="monotone"
            dataKey="revenue"
            stroke="var(--brand)"
            strokeWidth={2.5}
            fill="url(#revFill)"
            activeDot={{ r: 5, strokeWidth: 2, stroke: "#fff" }}
          />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 flex items-center justify-between border-t border-zinc-100 pt-3 text-xs text-zinc-500">
        <span>{range} months shown</span>
        <span className="text-right">12M unlocks when a longer history is available</span>
      </div>
    </div>
  );
}
