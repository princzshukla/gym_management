"use client";

import { useState } from "react";
import {
  BarChart3,
  Bot,
  CheckCircle2,
  CircleDollarSign,
  FlaskConical,
  HelpCircle,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  Sparkles,
  WifiOff,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn, formatDateTime, prettyPhone, relativeTime } from "@/lib/utils";

type BotLogItem = {
  id: string;
  direction: string;
  fromNumber: string | null;
  toNumber: string | null;
  body: string;
  command: string | null;
  createdAt: string;
};

const COMMANDS = [
  {
    icon: CircleDollarSign,
    cmd: "paid <name or last 4 digits>",
    example: "paid Priya",
    description: "Records a renewal for the matching member using their plan price and extends their expiry.",
    sample: "✅ Payment recorded · Priya Kulkarni\nQuarterly — ₹3,200 (cash)\nNew expiry: 27 Mar 2027",
  },
  {
    icon: BarChart3,
    cmd: "report",
    example: "report",
    description: "Replies with active members, expiring count, today's collection and pending payments.",
    sample: "📊 Iron Pulse Fitness — Report\nActive: 148 / 156\nCollected today: ₹6,700",
  },
  {
    icon: HelpCircle,
    cmd: "help",
    example: "help",
    description: "Shows the list of commands the bot understands.",
    sample: "🤖 GymFlow Bot — owner commands:\n• paid <name>\n• report\n• help",
  },
];

export function BotView({
  connected,
  liveMode,
  phoneNumberId,
  metaPhoneNumber,
  ownerPhone,
  logs,
}: {
  connected: boolean;
  liveMode: boolean;
  phoneNumberId: string;
  metaPhoneNumber: string;
  ownerPhone: string;
  logs: BotLogItem[];
}) {
  const [filter, setFilter] = useState<"all" | "in" | "out">("all");
  const live = connected && liveMode;
  const filtered = logs.filter((l) => filter === "all" || l.direction === filter);

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-5">
        {/* Connection banner */}
        <div
          className={cn(
            "flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5",
            live ? "border-emerald-200 bg-emerald-50/60" : "border-amber-200 bg-amber-50/60",
          )}
        >
          <div className="flex items-start gap-3.5">
            <span
              className={cn(
                "grid size-10 shrink-0 place-items-center rounded-xl",
                live ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700",
              )}
            >
              {live ? <MessageCircle className="size-5" /> : <FlaskConical className="size-5" />}
            </span>
            <div>
              <p className="font-semibold tracking-tight text-zinc-900">
                {live ? "Bot is live on WhatsApp" : connected ? "WhatsApp connected · sending paused in demo mode" : "Simulation mode"}
              </p>
              <p className="mt-0.5 max-w-xl text-sm leading-relaxed text-zinc-600">
                {live
                  ? "Incoming webhooks are matched to your gym by phone_number_id, then checked against your owner number."
                  : "No live WhatsApp number is connected yet. Incoming commands can be tested by posting to the webhook; replies are logged here as simulated messages."}
              </p>
            </div>
          </div>
          <Badge variant={live ? "success" : "warning"} className="w-fit shrink-0">
            {live ? <CheckCircle2 className="size-3.5" /> : <WifiOff className="size-3.5" />}
            {live ? "Live" : "Simulated"}
          </Badge>
        </div>

        {/* Activity feed */}
        <Card>
          <CardHeader className="items-center">
            <div>
              <CardTitle>Conversation log</CardTitle>
              <CardDescription>Latest {logs.length} incoming commands and bot replies</CardDescription>
            </div>
            <div className="flex gap-1 rounded-xl bg-zinc-100 p-1">
              {(
                [
                  { k: "all", l: "All" },
                  { k: "in", l: "You" },
                  { k: "out", l: "Bot" },
                ] as const
              ).map((f) => (
                <button
                  key={f.k}
                  type="button"
                  onClick={() => setFilter(f.k)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs font-medium transition-all",
                    filter === f.k ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-800",
                  )}
                >
                  {f.l}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="pt-3">
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center rounded-2xl border border-dashed border-zinc-200 py-12 text-center">
                <span className="grid size-12 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                  <Bot className="size-6" />
                </span>
                <p className="mt-3 text-sm font-medium text-zinc-800">No messages yet</p>
                <p className="mt-1 max-w-xs text-xs leading-relaxed text-zinc-500">
                  Once your WhatsApp number is connected, message it with <span className="font-mono">report</span> or{" "}
                  <span className="font-mono">paid Priya</span> and the conversation appears here.
                </p>
              </div>
            ) : (
              <div className="max-h-[560px] space-y-3 overflow-y-auto pr-1 scroll-slim">
                {filtered.map((log) => {
                  const inbound = log.direction === "in";
                  return (
                    <div key={log.id} className={cn("flex", inbound ? "justify-end" : "justify-start")}>
                      <div className="max-w-[85%] sm:max-w-[70%]">
                        <div
                          className={cn(
                            "whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-sm",
                            inbound
                              ? "rounded-tr-sm bg-emerald-600 text-white"
                              : "rounded-tl-sm border border-zinc-200 bg-white text-zinc-800",
                          )}
                        >
                          {log.body}
                        </div>
                        <p
                          className={cn(
                            "mt-1 flex items-center gap-1.5 text-[11px] text-zinc-400",
                            inbound ? "justify-end" : "justify-start",
                          )}
                          title={formatDateTime(log.createdAt)}
                        >
                          {inbound ? "Owner" : "Bot"}
                          {log.command === "reminder" ? " · reminder" : ""}
                          {log.command === "payment_link" ? " · payment link" : ""}
                          {log.command === "unauthorized" ? " · ignored (not owner)" : ""}
                          {" · "}
                          {relativeTime(log.createdAt)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Side column */}
      <div className="space-y-5">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Bot commands</CardTitle>
              <CardDescription>What you can text the bot</CardDescription>
            </div>
            <Sparkles className="size-5 brand-text" />
          </CardHeader>
          <CardContent className="space-y-3 pt-3">
            {COMMANDS.map((c) => (
              <div key={c.cmd} className="rounded-2xl border border-zinc-100 bg-zinc-50/60 p-3.5">
                <div className="flex items-center gap-2">
                  <span className="grid size-7 place-items-center rounded-lg bg-white text-zinc-700 shadow-sm">
                    <c.icon className="size-4" />
                  </span>
                  <code className="text-[13px] font-semibold text-zinc-900">{c.cmd}</code>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-zinc-600">{c.description}</p>
                <div className="mt-3 rounded-xl bg-white p-2.5 shadow-sm">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-400">You send</p>
                  <p className="mt-0.5 rounded-lg rounded-tr-sm bg-emerald-600 px-2.5 py-1.5 text-xs text-white">{c.example}</p>
                  <p className="mt-2 text-[10px] font-semibold uppercase tracking-wide text-zinc-400">Bot replies</p>
                  <p className="mt-0.5 whitespace-pre-line rounded-lg rounded-tl-sm bg-zinc-100 px-2.5 py-1.5 text-[11px] leading-relaxed text-zinc-700">
                    {c.sample}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Security & routing</CardTitle>
              <CardDescription>How your gym stays isolated</CardDescription>
            </div>
            <ShieldCheck className="size-5 text-emerald-600" />
          </CardHeader>
          <CardContent className="space-y-3 pt-3 text-sm">
            <div className="flex items-start gap-2.5">
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-zinc-100 text-zinc-600">
                <Smartphone className="size-3.5" />
              </span>
              <div>
                <p className="text-xs font-medium text-zinc-500">Owner number (only this number is accepted)</p>
                <p className="font-medium text-zinc-900">{prettyPhone(ownerPhone)}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-zinc-100 text-zinc-600">
                <MessageCircle className="size-3.5" />
              </span>
              <div>
                <p className="text-xs font-medium text-zinc-500">Meta phone number ID</p>
                <p className="font-mono text-xs text-zinc-800">{phoneNumberId || "Not connected"}</p>
                {metaPhoneNumber ? <p className="text-xs text-zinc-500">{prettyPhone(metaPhoneNumber)}</p> : null}
              </div>
            </div>
            <p className="rounded-xl bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-500">
              Incoming Meta webhooks are routed to your gym using the <span className="font-mono">phone_number_id</span>{" "}
              from Meta&apos;s payload — never from the message text. Commands from any other number are ignored.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
