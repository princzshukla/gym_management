import "dotenv/config";

import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { db } from "../src/lib/db";
import { auditLogs, botLogs, gyms, members, payments, plans, reminders } from "../src/lib/db/schema";
import { hashPin } from "../src/lib/pin";
import { addDays, addMonths, formatDate, formatINR, todayStr } from "../src/lib/utils";

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, list: T[]): T {
  return list[Math.floor(rng() * list.length)];
}

function weighted<T extends string>(rng: () => number, entries: [T, number][]): T {
  const total = entries.reduce((acc, [, w]) => acc + w, 0);
  let roll = rng() * total;
  for (const [value, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return value;
  }
  return entries[entries.length - 1][0];
}

const today = todayStr();
const now = new Date();
const appUrl = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");

const FIRST_NAMES = [
  "Aarav", "Priya", "Rohan", "Ananya", "Vikram", "Sneha", "Karan", "Meera", "Arjun", "Diya",
  "Siddharth", "Neha", "Aditya", "Kavya", "Rahul", "Pooja", "Manish", "Isha", "Nikhil", "Tanvi",
  "Yash", "Riya", "Dev", "Anjali", "Sahil", "Shreya", "Aman", "Nisha", "Pranav", "Simran",
  "Varun", "Aditi", "Kunal", "Sakshi", "Harsh", "Payal", "Rachit", "Swati", "Gaurav", "Mitali",
  "Tushar", "Bhavna", "Om", "Trisha", "Rehan", "Sanya",
];

const LAST_NAMES = [
  "Sharma", "Kulkarni", "Patel", "Iyer", "Singh", "Reddy", "Mehta", "Joshi", "Gupta", "Nair",
  "Desai", "Chopra", "Kapoor", "Menon", "Verma", "Rao", "Bhat", "Malhotra", "Saxena", "Pillai",
  "Agarwal", "Thakur", "Yadav", "Mishra", "Shetty",
];

type GymSeed = {
  slug: string;
  name: string;
  tagline: string;
  address: string;
  ownerName: string;
  ownerPhone: string;
  pin: string;
  brandColor: string;
  upiId: string;
  monthlyFee: number;
  memberCount: number;
  seed: number;
  plans: { name: string; durationMonths: number; price: number; description: string; weight: number }[];
};

const GYMS: GymSeed[] = [
  {
    slug: "iron-pulse",
    name: "Iron Pulse Fitness",
    tagline: "Strength · Conditioning · Community",
    address: "2nd Floor, Linking Road, Bandra West, Mumbai",
    ownerName: "Rahul Sharma",
    ownerPhone: "919876543210",
    pin: "1234",
    brandColor: "#f97316",
    upiId: "ironpulse@okaxis",
    monthlyFee: 149900,
    memberCount: 32,
    seed: 101,
    plans: [
      { name: "Monthly", durationMonths: 1, price: 120000, description: "Flexible month-to-month membership", weight: 35 },
      { name: "Quarterly", durationMonths: 3, price: 320000, description: "Most popular — save ₹400", weight: 35 },
      { name: "Half-Yearly", durationMonths: 6, price: 580000, description: "Serious lifters' choice", weight: 15 },
      { name: "Annual", durationMonths: 12, price: 1000000, description: "Best value — 2 months free", weight: 15 },
    ],
  },
  {
    slug: "flex-zone",
    name: "Flex Zone Gym",
    tagline: "Yoga · Pilates · Functional fitness",
    address: "100 Feet Road, Indiranagar, Bengaluru",
    ownerName: "Priya Nair",
    ownerPhone: "919812345678",
    pin: "5678",
    brandColor: "#8b5cf6",
    upiId: "flexzone@okicici",
    monthlyFee: 149900,
    memberCount: 18,
    seed: 202,
    plans: [
      { name: "Monthly", durationMonths: 1, price: 150000, description: "Unlimited group classes", weight: 40 },
      { name: "Quarterly", durationMonths: 3, price: 400000, description: "Save ₹500 over monthly", weight: 35 },
      { name: "Annual", durationMonths: 12, price: 1200000, description: "Two months free", weight: 25 },
    ],
  },
  {
    slug: "core-fit",
    name: "Core Fit Studio",
    tagline: "Small-group strength coaching",
    address: "C-24, Sector 18, Noida",
    ownerName: "Amit Verma",
    ownerPhone: "919900112233",
    pin: "9012",
    brandColor: "#0ea5e9",
    upiId: "corefit@okhdfcbank",
    monthlyFee: 99900,
    memberCount: 11,
    seed: 303,
    plans: [
      { name: "Monthly", durationMonths: 1, price: 180000, description: "Coach-led small batches", weight: 55 },
      { name: "Quarterly", durationMonths: 3, price: 480000, description: "Save ₹600", weight: 45 },
    ],
  },
];

async function main() {
  const safe = process.argv.includes("--safe") || process.env.SEED_SAFE === "1";
  const dbUrl = process.env.DATABASE_URL ?? "";
  const isLocalDb =
    dbUrl === "" || /^postgres(ql)?:\/\/[^@]*@?(127\.0\.0\.1|localhost)[:/]/.test(dbUrl);

  if (!safe && !isLocalDb && process.env.ALLOW_DESTRUCTIVE_REMOTE_SEED !== "1") {
    throw new Error(
      "Refusing to truncate a non-local database. Use `bun run db:seed:demo` for safe demo seeding, " +
        "or set ALLOW_DESTRUCTIVE_REMOTE_SEED=1 if you really intend to wipe it.",
    );
  }

  if (!safe) {
    console.log("Resetting tables…");
    await db.execute(
      sql`TRUNCATE TABLE audit_logs, bot_logs, reminders, payments, members, plans, gyms CASCADE`,
    );
  } else {
    console.log("Safe demo seed mode: existing demo gyms will be kept.");
  }

  const seededGyms: typeof GYMS = [];

  for (const g of GYMS) {
    if (safe) {
      const existing = await db
        .select({ id: gyms.id })
        .from(gyms)
        .where(eq(gyms.slug, g.slug))
        .limit(1);
      if (existing.length > 0) {
        console.log(`  - ${g.name} already exists — skipped`);
        continue;
      }
    }

    const rng = mulberry32(g.seed);
    const [gym] = await db
      .insert(gyms)
      .values({
        slug: g.slug,
        name: g.name,
        tagline: g.tagline,
        address: g.address,
        ownerName: g.ownerName,
        ownerPhone: g.ownerPhone,
        pinHash: hashPin(g.pin),
        brandColor: g.brandColor,
        monthlyFee: g.monthlyFee,
        subscriptionRenewsAt: addDays(today, 8 + Math.floor(rng() * 20)),
        notifyDaysBefore: 3,
        upiId: g.upiId,
      })
      .returning();

    const planRows = await db
      .insert(plans)
      .values(
        g.plans.map((p) => ({
          gymId: gym.id,
          name: p.name,
          durationMonths: p.durationMonths,
          price: p.price,
          description: p.description,
        })),
      )
      .returning();

    const weightedPlans = planRows.map((p, i) => ({ plan: p, weight: g.plans[i].weight }));
    const usedNames = new Set<string>();
    const usedPhones = new Set<string>();
    const createdMembers: { id: string; name: string; phone: string; planId: string; expiryDate: string; planName: string; price: number; duration: number }[] = [];

    for (let i = 0; i < g.memberCount; i++) {
      // Unique name + phone within this gym.
      let name = "";
      do {
        name = `${pick(rng, FIRST_NAMES)} ${pick(rng, LAST_NAMES)}`;
      } while (usedNames.has(name));
      usedNames.add(name);

      let phone = "";
      do {
        phone = `91${pick(rng, ["98", "97", "99", "96", "95", "93", "90", "91"])}${String(Math.floor(rng() * 1e8)).padStart(8, "0")}`;
      } while (usedPhones.has(phone));
      usedPhones.add(phone);

      // Pick plan by weight.
      const plansWeighted = weightedPlans.map((w) => [w.plan.id, w.weight] as [string, number]);
      const planId = weighted(rng, plansWeighted);
      const plan = planRows.find((p) => p.id === planId)!;

      // Expiry distribution: ~15% expired, ~15% expiring within 3 days, rest active.
      const roll = rng();
      let expiryOffset: number;
      if (roll < 0.15) expiryOffset = -Math.floor(1 + rng() * 22);
      else if (roll < 0.3) expiryOffset = Math.floor(rng() * 4); // 0..3 days left
      else expiryOffset = 4 + Math.floor(rng() * 200);
      const expiryDate = addDays(today, expiryOffset);
      const joinDate = addMonths(expiryDate, -plan.durationMonths);

      const [member] = await db
        .insert(members)
        .values({
          gymId: gym.id,
          name,
          phone,
          planId: plan.id,
          joinDate,
          expiryDate,
          notes: rng() < 0.18 ? pick(rng, ["Prefers morning batch", "Referred by a friend", "Knee injury — light weights", "Goal: fat loss", "Wants a diet plan"]) : null,
        })
        .returning();

      createdMembers.push({
        id: member.id,
        name: member.name,
        phone: member.phone,
        planId: plan.id,
        expiryDate,
        planName: plan.name,
        price: plan.price,
        duration: plan.durationMonths,
      });

      // Payments: 1–3 historical payments across the last 6 months.
      const paymentCount = 1 + Math.floor(rng() * 3);
      for (let k = 0; k < paymentCount; k++) {
        const monthsAgo = Math.floor(rng() * 6); // 0 = current month
        const base = new Date(now.getFullYear(), now.getMonth() - monthsAgo, 1);
        const maxDay = monthsAgo === 0 ? Math.max(1, Math.min(now.getDate(), 28)) : 28;
        const day = 1 + Math.floor(rng() * maxDay);
        const paidAt = new Date(base.getFullYear(), base.getMonth(), day, 10 + Math.floor(rng() * 10), Math.floor(rng() * 60));
        // Never create payments in the future (e.g. current month day > today).
        if (paidAt.getTime() > now.getTime()) paidAt.setDate(now.getDate());
        const method = weighted(rng, [
          ["upi", 45],
          ["cash", 35],
          ["razorpay", 20],
        ]);
        const periodStart = paidAt.toISOString().slice(0, 10);
        const periodEnd = addMonths(periodStart, plan.durationMonths);
        await db.insert(payments).values({
          gymId: gym.id,
          memberId: member.id,
          planId: plan.id,
          amount: plan.price,
          method,
          status: "paid",
          periodStart,
          periodEnd,
          source: method === "razorpay" ? "razorpay" : rng() < 0.35 ? "bot" : "dashboard",
          paidAt,
        });
      }
    }

    // A couple of pending payment links for the demo flow.
    const pendingCount = g.slug === "core-fit" ? 1 : 2;
    const pendingMembers = createdMembers.filter((m) => m.expiryDate >= today && m.expiryDate <= addDays(today, 12)).slice(0, pendingCount);
    for (const m of pendingMembers) {
      const id = randomUUID();
      const start = m.expiryDate >= today ? m.expiryDate : today;
      await db.insert(payments).values({
        id,
        gymId: gym.id,
        memberId: m.id,
        planId: m.planId,
        amount: m.price,
        method: "razorpay",
        status: "pending",
        periodStart: start,
        periodEnd: addMonths(start, m.duration),
        source: "razorpay-simulated",
        razorpayPaymentLinkId: `plink_sim_${id.slice(0, 8)}`,
        razorpayLinkUrl: `${appUrl}/pay/simulate/${id}`,
      });
    }

    // Simulated reminders for members expiring within 3 days.
    const dueMembers = createdMembers.filter((m) => m.expiryDate >= today && m.expiryDate <= addDays(today, 3));
    for (const m of dueMembers) {
      const message = [
        `Hi ${m.name.split(" ")[0]} 👋`,
        "",
        `Your *${gym.name}* membership expires on *${formatDate(m.expiryDate)}*.`,
        `Renew your ${m.planName} plan (${formatINR(m.price)}) to keep going strong! 💪`,
        `Pay via UPI: ${g.upiId}`,
        "",
        "See you at the gym!",
      ].join("\n");
      await db
        .insert(reminders)
        .values({
          gymId: gym.id,
          memberId: m.id,
          kind: "expiry",
          status: "simulated",
          message,
          dueDate: m.expiryDate,
          dedupeKey: `${gym.id}:${m.id}:${m.expiryDate}`,
          providerMessageId: `sim_${randomUUID().slice(0, 10)}`,
          sentAt: new Date(Date.now() - 60 * 60 * 1000),
        });
      await db.insert(botLogs).values({
        gymId: gym.id,
        direction: "out",
        toNumber: m.phone,
        body: message,
        command: "reminder",
        createdAt: new Date(Date.now() - 60 * 60 * 1000),
      });
    }

    // Sample bot conversation for the activity feed.
    const chatMembers = createdMembers.slice(0, 2);
    for (const m of chatMembers) {
      const firstName = m.name.split(" ")[0];
      const newExpiry = addMonths(m.expiryDate >= today ? m.expiryDate : today, m.duration);
      await db.insert(botLogs).values([
        {
          gymId: gym.id,
          direction: "in",
          fromNumber: g.ownerPhone,
          body: `paid ${firstName}`,
          command: "paid",
          createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
        },
        {
          gymId: gym.id,
          direction: "out",
          toNumber: g.ownerPhone,
          body: `✅ *Payment recorded*\n\n👤 ${m.name}\n💳 ${m.planName} — ${formatINR(m.price)} (cash)\n📅 New expiry: ${formatDate(newExpiry)}`,
          command: "paid",
          createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000 + 4000),
        },
      ]);
    }
    await db.insert(botLogs).values([
      {
        gymId: gym.id,
        direction: "in",
        fromNumber: g.ownerPhone,
        body: "report",
        command: "report",
        createdAt: new Date(Date.now() - 25 * 60 * 1000),
      },
      {
        gymId: gym.id,
        direction: "out",
        toNumber: g.ownerPhone,
        body: `📊 *${gym.name} — Report*\n\n👥 Active members: ${createdMembers.filter((m) => m.expiryDate >= today).length} / ${createdMembers.length}\n⏳ Expiring in 3 days: ${dueMembers.length}\n💰 Send "paid <name>" to record a renewal.`,
        command: "report",
        createdAt: new Date(Date.now() - 25 * 60 * 1000 + 3000),
      },
    ]);

    seededGyms.push(g);
    console.log(`  ✓ ${gym.name} — ${createdMembers.length} members, ${planRows.length} plans (PIN ${g.pin})`);
  }

  if (seededGyms.length > 0) {
    await db.insert(auditLogs).values(
      seededGyms.map((g) => ({
        actorType: "admin",
        actor: process.env.ADMIN_EMAIL ?? "admin@gymflow.local",
        action: "gym.created",
        detail: `${g.name} (/${g.slug}) · seeded demo`,
      })),
    );
  }

  console.log("\nSeed complete ✅");
  console.log(`  Demo gyms: ${GYMS.map((g) => `${g.slug} (PIN ${g.pin})`).join(", ")}`);
  console.log(`  Super admin: ${process.env.ADMIN_EMAIL ?? "admin@gymflow.local"} / ${process.env.ADMIN_PASSWORD ?? "admin123"}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
