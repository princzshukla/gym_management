import { notFound } from "next/navigation";
import { BadgeCheck, CreditCard, Landmark, Lock, Smartphone, Wallet } from "lucide-react";
import { BrandStyle } from "@/components/brand-style";
import { Button } from "@/components/ui/button";
import { getPaymentPublic } from "@/lib/tenant";
import { formatDate, formatINR } from "@/lib/utils";
import { simulatePaySuccess } from "./actions";

export const metadata = { title: "Secure checkout (demo)" };

export const instant = false;

export default async function SimulateCheckoutPage({
  params,
}: PageProps<"/pay/simulate/[paymentId]">) {
  const { paymentId } = await params;
  const payment = await getPaymentPublic(paymentId);
  if (!payment?.canSimulateCheckout) notFound();

  const alreadyPaid = payment.status === "paid";

  return (
    <div className="flex min-h-dvh flex-1 flex-col items-center justify-center bg-zinc-950 px-4 py-10 text-zinc-900">
      <BrandStyle color={payment.brandColor} />

      <div className="w-full max-w-sm overflow-hidden rounded-3xl bg-white shadow-2xl shadow-black/50">
        <div className="brand-gradient px-5 py-5 text-white">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-white/80">{payment.gymName}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-black/15 px-2 py-0.5 font-medium">
              <Lock className="size-3" /> Secure checkout
            </span>
          </div>
          <p className="mt-4 text-sm text-white/80">Paying for {payment.memberName}</p>
          <p className="mt-1 text-4xl font-semibold tracking-tight">{formatINR(payment.amount)}</p>
          <p className="mt-1 text-sm text-white/80">
            {payment.planName ?? "Membership renewal"}
            {payment.periodEnd ? ` · valid till ${formatDate(payment.periodEnd)}` : ""}
          </p>
        </div>

        {alreadyPaid ? (
          <div className="flex flex-col items-center px-6 py-8 text-center">
            <span className="grid size-12 place-items-center rounded-full bg-emerald-100 text-emerald-700">
              <BadgeCheck className="size-7" />
            </span>
            <p className="mt-3 font-semibold">This payment is already complete</p>
            <p className="mt-1 text-sm text-zinc-500">You can close this page.</p>
          </div>
        ) : (
          <form action={simulatePaySuccess} className="space-y-4 p-5">
            <input type="hidden" name="paymentId" value={payment.id} />

            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-800">
              <strong>Demo checkout.</strong> In production this opens the gym&apos;s Razorpay link and money
              settles directly into the gym&apos;s account. No real money moves here.
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { icon: Smartphone, label: "UPI", tint: "bg-violet-50 text-violet-700 border-violet-200" },
                { icon: CreditCard, label: "Card", tint: "bg-sky-50 text-sky-700 border-sky-200" },
                { icon: Landmark, label: "Netbanking", tint: "bg-emerald-50 text-emerald-700 border-emerald-200" },
              ].map((m, i) => (
                <div
                  key={m.label}
                  className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-xs font-medium ${m.tint} ${
                    i === 0 ? "ring-2 ring-violet-300" : ""
                  }`}
                >
                  <m.icon className="size-4" />
                  {m.label}
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-zinc-200 p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-zinc-500">Amount payable</span>
                <span className="font-semibold">{formatINR(payment.amount)}</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-sm">
                <span className="text-zinc-500">Paying to</span>
                <span className="font-medium">{payment.gymName}</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-sm">
                <span className="text-zinc-500">Reference</span>
                <span className="font-mono text-xs text-zinc-500">{payment.id.slice(0, 8)}</span>
              </div>
            </div>

            <Button type="submit" variant="brand" size="lg" className="h-12 w-full text-[15px]">
              <Wallet /> Pay {formatINR(payment.amount)} (simulate success)
            </Button>
            <p className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-500">
              <Lock className="size-3" /> 256-bit encrypted · Powered by Razorpay
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
