export function canUseDemoCheckout(payment: {
  source: string;
  razorpayPaymentLinkId: string | null;
}) {
  return (
    payment.source === "razorpay-simulated" ||
    (payment.source === "razorpay-link" &&
      payment.razorpayPaymentLinkId?.startsWith("plink_sim_") === true)
  );
}
