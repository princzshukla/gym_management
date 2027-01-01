import "dotenv/config";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("E2E tests require DATABASE_URL for an isolated test database.");
const databaseHost = new URL(databaseUrl).hostname.toLowerCase();
if (!["localhost", "127.0.0.1", "::1"].includes(databaseHost)) {
  throw new Error("Refusing to run E2E tests against a remote database.");
}
const appHost = new URL(process.env.BASE_URL ?? "http://127.0.0.1:3000").hostname.toLowerCase();
if (!["localhost", "127.0.0.1", "::1"].includes(appHost)) {
  throw new Error("Refusing to run E2E tests against a remote application.");
}
if (process.env.WHATSAPP_MODE !== "simulate" || process.env.RAZORPAY_MODE !== "simulate") {
  throw new Error("E2E tests require WHATSAPP_MODE=simulate and RAZORPAY_MODE=simulate.");
}

async function createCheckoutFixture(source: "razorpay-link" | "razorpay-simulated") {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const memberId = randomUUID();
  const paymentId = randomUUID();
  const phone = `9${randomUUID().replace(/\D/g, "").padEnd(9, "0").slice(0, 9)}`;

  try {
    const { rows } = await pool.query<{ gym_id: string; plan_id: string; amount: number }>(
      `SELECT g.id AS gym_id, p.id AS plan_id, p.price AS amount
       FROM gyms g
       JOIN plans p ON p.gym_id = g.id AND p.is_active = true
       WHERE g.slug = 'iron-pulse'
       LIMIT 1`,
    );
    const fixture = rows[0];
    if (!fixture) throw new Error("The Iron Pulse demo gym must be seeded for checkout tests.");

    await pool.query(
      `INSERT INTO members (id, gym_id, name, phone, plan_id, join_date, expiry_date)
       VALUES ($1, $2, $3, $4, $5, current_date, current_date)`,
      [memberId, fixture.gym_id, `Checkout Test ${paymentId.slice(0, 8)}`, phone, fixture.plan_id],
    );
    await pool.query(
      `INSERT INTO payments (
         id, gym_id, member_id, plan_id, amount, method, status, period_start, period_end,
         source, razorpay_payment_link_id, razorpay_link_url
       )
       VALUES (
         $1, $2, $3, $4, $5, 'razorpay', 'pending', current_date,
         (current_date + interval '1 month')::date, $6, $7, $8
       )`,
      [
        paymentId,
        fixture.gym_id,
        memberId,
        fixture.plan_id,
        fixture.amount,
        source,
        `${source === "razorpay-simulated" ? "plink_sim_" : "plink_live_"}${paymentId.slice(0, 8)}`,
        `http://localhost:3000/pay/simulate/${paymentId}`,
      ],
    );
  } catch (error) {
    await pool.query("DELETE FROM members WHERE id = $1", [memberId]).catch(() => undefined);
    await pool.end();
    throw error;
  }

  return {
    memberId,
    paymentId,
    pool,
    async cleanup() {
      try {
        await pool.query("DELETE FROM members WHERE id = $1", [memberId]);
      } finally {
        await pool.end();
      }
    },
  };
}

test("landing page loads", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBeLessThan(400);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Run your gym");
});

test("health endpoint reports the database is up", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ ok: true, db: "up" });
});

test("cron endpoint rejects requests without the secret", async ({ request }) => {
  const response = await request.get("/api/cron/reminders", { maxRedirects: 0 });
  expect(response.status()).toBe(401);
});

test("cron endpoint does not accept secrets in the query string", async ({ request }) => {
  const secret = process.env.CRON_SECRET ?? "ci-cron-secret";
  const response = await request.get(`/api/cron/reminders?secret=${encodeURIComponent(secret)}`);
  expect(response.status()).toBe(401);
});

test("cron endpoint runs with the configured secret", async ({ request }) => {
  const secret = process.env.CRON_SECRET;
  test.skip(!secret, "CRON_SECRET is not configured");
  const response = await request.get("/api/cron/reminders", {
    headers: { Authorization: `Bearer ${secret}` },
  });
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ ok: true });
});

test("production WhatsApp webhook fails closed without an app secret", async ({ request }) => {
  test.skip(
    process.env.NODE_ENV !== "production" || Boolean(process.env.META_APP_SECRET),
    "This checks the production fail-closed configuration.",
  );
  const response = await request.post("/api/webhooks/whatsapp", { data: {} });
  expect(response.status()).toBe(503);
});

test("join page renders for a demo gym", async ({ page }) => {
  const response = await page.goto("/join/iron-pulse");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Iron Pulse Fitness" })).toBeVisible();
});

test("live Razorpay payments cannot be completed through the demo checkout", async ({ page }) => {
  const fixture = await createCheckoutFixture("razorpay-link");
  try {
    const response = await page.goto(`/pay/simulate/${fixture.paymentId}`);
    expect(response?.status()).toBeLessThan(500);
    await expect(page.getByRole("button", { name: /simulate success/i })).toHaveCount(0);
  } finally {
    await fixture.cleanup();
  }
});

test("simulated checkout still completes and records its payment", async ({ page }) => {
  const fixture = await createCheckoutFixture("razorpay-simulated");
  try {
    await page.goto(`/pay/simulate/${fixture.paymentId}`);
    await page.getByRole("button", { name: /simulate success/i }).click();
    await expect(page).toHaveURL(new RegExp(`/pay/return\\?payment_id=${fixture.paymentId}`));
    await expect(page.getByRole("heading", { name: /payment received/i })).toBeVisible();
    const { rows } = await fixture.pool.query<{ status: string }>(
      "SELECT status FROM payments WHERE id = $1",
      [fixture.paymentId],
    );
    expect(rows[0]?.status).toBe("paid");
  } finally {
    await fixture.cleanup();
  }
});

test("demo gym owner can unlock the dashboard with a PIN", async ({ page }) => {
  await page.goto("/login/iron-pulse");
  await page.getByRole("button", { name: /Demo mode · tap to fill PIN 1234/i }).click();
  await page.getByRole("button", { name: /Unlock dashboard/i }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText("Active members").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "6M" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "3M" }).click();
  await expect(page.getByRole("button", { name: "3M" })).toHaveAttribute("aria-pressed", "true");
});

test("super admin can sign in", async ({ page }) => {
  const email = process.env.ADMIN_EMAIL ?? "admin@gymflow.local";
  const password = process.env.ADMIN_PASSWORD ?? "admin123";
  await page.goto("/admin/login");
  await page.getByLabel("Admin email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /Enter admin panel/i }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { name: "Platform overview" })).toBeVisible();
});
