"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export default function DashboardError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    console.error("Dashboard render failed", error.digest ?? "unidentified error");
  }, [error]);

  function retryDashboard() {
    toast.message("Refreshing dashboard…");
    retry();
  }

  return (
    <div className="mx-auto flex min-h-[50vh] max-w-lg flex-col items-center justify-center px-5 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-orange-50 text-orange-700">
        <AlertTriangle className="size-6" />
      </span>
      <h1 className="mt-4 text-xl font-semibold tracking-tight text-zinc-950">We couldn’t load this page</h1>
      <p className="mt-2 text-sm leading-relaxed text-zinc-600">
        Your workspace is safe. Try again, or return to the dashboard overview.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Button variant="brand" onClick={retryDashboard}>Try again</Button>
        <Button variant="outline" onClick={() => router.push("/dashboard")}>
          Dashboard overview
        </Button>
      </div>
    </div>
  );
}
