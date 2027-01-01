"use server";

import { redirect } from "next/navigation";
import { markPaymentPaid, getPaymentPublic } from "@/lib/tenant";

export async function simulatePaySuccess(formData: FormData) {
  const paymentId = String(formData.get("paymentId") ?? "");
  const payment = await getPaymentPublic(paymentId);
  if (!payment?.canSimulateCheckout) redirect("/pay/return?status=missing");
  if (payment.status === "pending") {
    await markPaymentPaid(payment.gymId, payment.id, `pay_sim_${Date.now().toString(36)}`);
  }
  redirect(`/pay/return?payment_id=${payment.id}`);
}
