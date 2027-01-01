import { describe, expect, test } from "bun:test";
import { canUseDemoCheckout } from "../../src/lib/payment-mode.ts";

describe("demo checkout authorization", () => {
  test("allows payments explicitly created for simulated checkout", () => {
    expect(
      canUseDemoCheckout({
        source: "razorpay-simulated",
        razorpayPaymentLinkId: "plink_sim_12345678",
      }),
    ).toBe(true);
  });

  test("recognizes legacy seeded simulated links", () => {
    expect(
      canUseDemoCheckout({
        source: "razorpay-link",
        razorpayPaymentLinkId: "plink_sim_12345678",
      }),
    ).toBe(true);
  });

  test("does not allow live Razorpay links through the simulator", () => {
    expect(
      canUseDemoCheckout({
        source: "razorpay-link",
        razorpayPaymentLinkId: "plink_live_12345678",
      }),
    ).toBe(false);
  });

  test("does not trust a simulated-looking link ID from another source", () => {
    expect(
      canUseDemoCheckout({
        source: "dashboard",
        razorpayPaymentLinkId: "plink_sim_12345678",
      }),
    ).toBe(false);
  });
});
