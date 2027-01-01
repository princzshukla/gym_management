"use client";

import { useState } from "react";
import {
  BellRing,
  CheckCircle2,
  ChevronDown,
  Clock3,
  FlaskConical,
  MessageCircle,
  Send,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SendRemindersButton } from "@/components/send-reminders-button";
import {
  cn,
  formatDate,
  formatDateTime,
  formatINR,
  initials,
  memberStatus,
  prettyPhone,
  relativeTime,
} from "@/lib/utils";

type ReminderItem = {
  id: string;
  memberId: string;
  memberName: string;
  memberPhone: string;
  kind: string;
  status: "queued" | "sent" | "failed" | "simulated";
  message: string;
  dueDate: string;
  error: string | null;
  sentAt: string | null;
  createdAt: string;
};

type DueMember = {
  id: string;
  name: string;
  phone: string;
  expiryDate: string;
  planName: string | null;
  planPrice: number | null;
};

const STATUS_META: Record<string, { label: string; variant: "success" | "sky" | "danger" | "warning"; icon: typeof CheckCircle2 }> = {
  sent: { label: "Sent", variant: "success", icon: CheckCircle2 },
  simulated: { label: "Simulated", variant: "sky", icon: FlaskConical },
  failed: { label: "Failed", variant: "danger", icon: XCircle },
  queued: { label: "Queued", variant: "warning", icon: Clock3 },
};

export function RemindersView({
  whatsappLive,
  notifyDaysBefore,
  reminders,
  due,
}: {
  whatsappLive: boolean;
  notifyDaysBefore: number;
  reminders: ReminderItem[];
  due: DueMember[];
}) {
  const [expanded, setExpanded] = useState<string | null>(null);

  return (
    <div className="space-y-5">
      {/* Mode banner */}
      <div
        className={cn(
          "flex flex-col gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5",
          whatsappLive ? "border-emerald-200 bg-emerald-50/60" : "border-amber-200 bg-amber-50/60",
        )}
      >
        <div className="flex items-start gap-3.5">
          <span
            className={cn(
              "grid size-10 shrink-0 place-items-center rounded-xl",
              whatsappLive ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700",
            )}
          >
            {whatsappLive ? <MessageCircle className="size-5" /> : <FlaskConical className="size-5" />}
          </span>
          <div>
            <p className="font-semibold tracking-tight text-zinc-900">
              {whatsappLive ? "WhatsApp is connected" : "Simulation mode"}
            </p>
            <p className="mt-0.5 max-w-xl text-sm leading-relaxed text-zinc-600">
              {whatsappLive
                ? "Reminders are delivered from your gym's own WhatsApp number via Meta's Cloud API."
                : "No live WhatsApp number is connected yet, so reminders are simulated — you'll see exactly what would be sent, logged here and in Bot activity. Connect WhatsApp in Settings to go live."}
            </p>
          </div>
        </div>
        <SendRemindersButton dueCount={due.length} />
      </div>

      {/* Due now */}
      <Card>
        <CardHeader className="items-center">
          <div>
            <CardTitle>Due for a reminder</CardTitle>
            <CardDescription>
              Expiring within {notifyDaysBefore} day{notifyDaysBefore === 1 ? "" : "s"}
            </CardDescription>
          </div>
          <Badge variant={due.length > 0 ? "warning" : "success"}>{due.length} member{due.length === 1 ? "" : "s"}</Badge>
        </CardHeader>
        <CardContent className="pt-3">
          {due.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-zinc-200 py-10 text-center">
              <span className="grid size-11 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="size-5" />
              </span>
              <p className="mt-3 text-sm font-medium text-zinc-800">No one is expiring soon</p>
              <p className="mt-1 text-xs text-zinc-500">
                We&apos;ll surface members here {notifyDaysBefore} day{notifyDaysBefore === 1 ? "" : "s"} before their expiry.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {due.map((m) => {
                const st = memberStatus(m.expiryDate, notifyDaysBefore);
                return (
                  <div
                    key={m.id}
                    className="flex flex-col gap-3 rounded-2xl border border-zinc-100 bg-zinc-50/60 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full brand-tint-strong text-xs font-semibold brand-text">
                        {initials(m.name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-zinc-900">{m.name}</p>
                        <p className="truncate text-xs text-zinc-500">
                          {prettyPhone(m.phone)} · {m.planName ?? "No plan"}
                          {m.planPrice ? ` · ${formatINR(m.planPrice)}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 sm:justify-end sm:pl-0">
                      <Badge variant="warning">{st.label}</Badge>
                      <Badge variant="outline">Expires {formatDate(m.expiryDate)}</Badge>
                      <SendRemindersButton memberId={m.id} size="sm" variant="outline" label="Remind" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* History */}
      <Card>
        <CardHeader className="items-center">
          <div>
            <CardTitle>Reminder history</CardTitle>
            <CardDescription>Every message the bot has tried to send</CardDescription>
          </div>
          <span className="grid size-9 place-items-center rounded-xl brand-tint brand-text">
            <BellRing className="size-[18px]" />
          </span>
        </CardHeader>
        <CardContent className="px-2 pt-2 sm:px-5">
          {reminders.length === 0 ? (
            <div className="flex flex-col items-center px-4 py-10 text-center">
              <span className="grid size-11 place-items-center rounded-full bg-zinc-100 text-zinc-500">
                <Send className="size-5" />
              </span>
              <p className="mt-3 text-sm font-medium text-zinc-700">Nothing sent yet</p>
              <p className="mt-1 text-xs text-zinc-500">Hit “Send reminders” above to notify everyone who&apos;s expiring soon.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="text-left text-xs text-zinc-500">
                  <tr>
                    <th className="px-3 pb-2 font-medium">Member</th>
                    <th className="px-3 pb-2 font-medium">Status</th>
                    <th className="px-3 pb-2 font-medium">Due date</th>
                    <th className="px-3 pb-2 font-medium">Sent</th>
                    <th className="px-3 pb-2 text-right font-medium">Message</th>
                  </tr>
                </thead>
                <tbody>
                  {reminders.map((r) => {
                    const meta = STATUS_META[r.status] ?? STATUS_META.queued;
                    const open = expanded === r.id;
                    return (
                      <tr key={r.id} className="border-t border-zinc-100 align-top">
                        <td className="px-3 py-3">
                          <p className="font-medium text-zinc-900">{r.memberName}</p>
                          <p className="text-xs text-zinc-500">{prettyPhone(r.memberPhone)}</p>
                        </td>
                        <td className="px-3 py-3">
                          <Badge variant={meta.variant}>
                            <meta.icon className="size-3" /> {meta.label}
                          </Badge>
                          {r.error ? <p className="mt-1 max-w-[180px] text-[11px] text-rose-600">{r.error}</p> : null}
                        </td>
                        <td className="px-3 py-3 text-zinc-600">{formatDate(r.dueDate)}</td>
                        <td className="px-3 py-3 text-xs text-zinc-500" title={r.sentAt ? formatDateTime(r.sentAt) : undefined}>
                          {r.sentAt ? relativeTime(r.sentAt) : "—"}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setExpanded(open ? null : r.id)}
                            className="inline-flex items-center gap-1 text-xs font-medium brand-text hover:underline"
                          >
                            {open ? "Hide" : "View"}
                            <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
                          </button>
                          {open ? (
                            <div className="mt-2 ml-auto max-w-sm whitespace-pre-line rounded-2xl rounded-tr-sm bg-zinc-100 p-3 text-left text-xs leading-relaxed text-zinc-700">
                              {r.message || "(empty message)"}
                            </div>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
