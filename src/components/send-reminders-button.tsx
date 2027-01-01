"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { BellRing, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { sendReminderNowAction } from "@/app/dashboard/actions";

export function SendRemindersButton({
  dueCount,
  size = "default",
  variant = "brand",
  memberId,
  label,
}: {
  dueCount?: number;
  size?: "sm" | "default" | "lg";
  variant?: "brand" | "outline" | "default";
  memberId?: string;
  label?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function run() {
    startTransition(async () => {
      const res = await sendReminderNowAction(memberId);
      if (res.ok) toast.success(res.message);
      else toast.error(res.error);
      router.refresh();
    });
  }

  const text =
    label ?? (typeof dueCount === "number" ? (dueCount > 0 ? `Send ${dueCount} reminder${dueCount === 1 ? "" : "s"}` : "Send reminders") : "Send reminder");

  return (
    <Button variant={variant} size={size} onClick={run} disabled={pending}>
      {pending ? <Loader2 className="animate-spin" /> : <BellRing />}
      {pending ? "Sending…" : text}
    </Button>
  );
}
