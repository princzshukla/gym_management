import Link from "next/link";
import { BadgeCheck, Clock3, Home, XCircle } from "lucide-react";
import { BrandStyle } from "@/components/brand-style";
import { Button } from "@/components/ui/button";
import { getPaymentPublic } from "@/lib/tenant";
import { formatDate, formatINR } from "@/lib/utils";

export const metadata = { title: "Payment status" };

export const instant = false;

export default async function PaymentReturnPage({
  searchParams,
}: PageProps<"/pay/return">) {
  const sp = await searchParams;
  const paymentId = typeof sp.payment_id === "string" ? sp.payment_id : "";
  const payment = paymentId ? await getPaymentPublic(paymentId) : null;

  return (
    <div className="flex min-h-dvh flex-1 flex-col items-center justify-center bg-[#f5f4f0] px-4 py-10">
      {payment ? <BrandStyle color={payment.brandColor} /> : null}
      <div className="w-full max-w-sm rounded-3xl border border-zinc-200 bg-white p-7 text-center shadow-xl shadow-zinc-900/5">
        {!payment ? (
          <>
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-zinc-100 text-zinc-500">
              <XCircle className="size-8" />
            </span>
            <h1 className="mt-4 text-xl font-semibold tracking-tight">Payment not found</h1>
            <p className="mt-2 text-sm text-zinc-500">
              We couldn&apos;t find this payment. Please contact your gym&apos;s front desk.
            </p>
            <Button variant="outline" className="mt-6 w-full" asChild>
              <Link href="/">
                <Home /> Back to GymFlow
              </Link>
            </Button>
          </>
        ) : payment.status === "paid" ? (
          <>
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-emerald-100 text-emerald-700">
              <BadgeCheck className="size-8" />
            </span>
            <h1 className="mt-4 text-2xl font-semibold tracking-tight">Payment received 🎉</h1>
            <p className="mt-1 text-sm text-zinc-500">
              {formatINR(payment.amount)} paid to {payment.gymName}
            </p>
            <div className="mt-5 space-y-2 rounded-2xl bg-zinc-50 p-4 text-left text-sm">
              <div className="flex justify-between">
                <span className="text-zinc-500">Member</span>
                <span className="font-medium">{payment.memberName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Plan</span>
                <span className="font-medium">{payment.planName ?? "Renewal"}</span>
              </div>
              {payment.periodEnd ? (
                <div className="flex justify-between">
                  <span className="text-zinc-500">Valid till</span>
                  <span className="font-medium">{formatDate(payment.periodEnd)}</span>
                </div>
              ) : null}
            </div>
            <Button variant="brand" className="mt-6 w-full" asChild>
              <Link href={`/join/${payment.gymSlug}`}>
                {payment.gymName} · Join / renew
              </Link>
            </Button>
          </>
        ) : (
          <>
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-amber-100 text-amber-700">
              <Clock3 className="size-8" />
            </span>
            <h1 className="mt-4 text-xl font-semibold tracking-tight">Confirming your payment…</h1>
            <p className="mt-2 text-sm leading-relaxed text-zinc-500">
              Razorpay hasn&apos;t confirmed this payment yet. Your membership extends automatically as soon
              as the confirmation webhook arrives — this usually takes a few seconds.
            </p>
            <Button variant="outline" className="mt-6 w-full" asChild>
              <Link href={`/pay/return?payment_id=${payment.id}`}>Refresh status</Link>
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
