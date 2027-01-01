import "dotenv/config";
import { expect, test } from "@playwright/test";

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
