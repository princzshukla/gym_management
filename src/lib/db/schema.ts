import {
  boolean,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const gymStatusEnum = pgEnum("gym_status", ["active", "suspended"]);
export const paymentStatusEnum = pgEnum("payment_status", ["paid", "pending", "failed"]);
export const paymentMethodEnum = pgEnum("payment_method", ["cash", "upi", "razorpay"]);
export const reminderStatusEnum = pgEnum("reminder_status", [
  "queued",
  "sent",
  "failed",
  "simulated",
]);

/** One row per gym (tenant). Every tenant-owned table carries gym_id. */
export const gyms = pgTable("gyms", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: varchar("slug", { length: 64 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  tagline: varchar("tagline", { length: 160 }),
  address: text("address"),
  ownerName: varchar("owner_name", { length: 120 }).notNull(),
  ownerPhone: varchar("owner_phone", { length: 20 }).notNull(),
  pinHash: text("pin_hash").notNull(),

  // Branding
  brandColor: varchar("brand_color", { length: 9 }).notNull().default("#f97316"),
  logoUrl: text("logo_url"),

  // Subscription (what the gym pays the platform)
  status: gymStatusEnum("status").notNull().default("active"),
  monthlyFee: integer("monthly_fee").notNull().default(149900), // paise
  subscriptionRenewsAt: date("subscription_renews_at", { mode: "string" }),

  // WhatsApp (per-gym Meta credentials, secrets encrypted at rest)
  metaPhoneNumberId: varchar("meta_phone_number_id", { length: 64 }).unique(),
  metaPhoneNumber: varchar("meta_phone_number", { length: 20 }),
  metaAccessToken: text("meta_access_token"),

  // Payments (per-gym Razorpay credentials, secrets encrypted at rest)
  razorpayKeyId: varchar("razorpay_key_id", { length: 64 }),
  razorpayKeySecret: text("razorpay_key_secret"),
  razorpayWebhookSecret: text("razorpay_webhook_secret"),
  upiId: varchar("upi_id", { length: 120 }),

  // Config
  notifyDaysBefore: integer("notify_days_before").notNull().default(3),

  // Auth hardening
  pinFailedAttempts: integer("pin_failed_attempts").notNull().default(0),
  pinLockedUntil: timestamp("pin_locked_until", { withTimezone: true }),
  tokenVersion: integer("token_version").notNull().default(0),

  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Membership plans belonging to a gym. */
export const plans = pgTable(
  "plans",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    gymId: uuid("gym_id")
      .notNull()
      .references(() => gyms.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 80 }).notNull(),
    durationMonths: integer("duration_months").notNull(),
    price: integer("price").notNull(), // paise
    description: varchar("description", { length: 200 }),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("plans_gym_idx").on(t.gymId)],
);

/** Members of a gym. Phone is unique per gym, not globally. */
export const members = pgTable(
  "members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    gymId: uuid("gym_id")
      .notNull()
      .references(() => gyms.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 120 }).notNull(),
    phone: varchar("phone", { length: 20 }).notNull(),
    planId: uuid("plan_id").references(() => plans.id, { onDelete: "set null" }),
    joinDate: date("join_date", { mode: "string" }).notNull(),
    expiryDate: date("expiry_date", { mode: "string" }).notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("members_gym_phone_uq").on(t.gymId, t.phone),
    index("members_gym_expiry_idx").on(t.gymId, t.expiryDate),
  ],
);

/** Payments / renewals recorded against a member. */
export const payments = pgTable(
  "payments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    gymId: uuid("gym_id")
      .notNull()
      .references(() => gyms.id, { onDelete: "cascade" }),
    memberId: uuid("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    planId: uuid("plan_id").references(() => plans.id, { onDelete: "set null" }),
    amount: integer("amount").notNull(), // paise
    method: paymentMethodEnum("method").notNull().default("cash"),
    status: paymentStatusEnum("status").notNull().default("paid"),
    periodStart: date("period_start", { mode: "string" }),
    periodEnd: date("period_end", { mode: "string" }),
    notes: varchar("notes", { length: 240 }),
    source: varchar("source", { length: 24 }).notNull().default("dashboard"),
    razorpayPaymentLinkId: varchar("razorpay_payment_link_id", { length: 96 }),
    razorpayPaymentId: varchar("razorpay_payment_id", { length: 96 }),
    razorpayLinkUrl: text("razorpay_link_url"),
    botMessageId: varchar("bot_message_id", { length: 128 }),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("payments_gym_created_idx").on(t.gymId, t.createdAt),
    index("payments_gym_status_idx").on(t.gymId, t.status),
    uniqueIndex("payments_bot_message_id_uq").on(t.botMessageId),
  ],
);

/** Outgoing WhatsApp reminders, logged with a dedupe key so we never double-send. */
export const reminders = pgTable(
  "reminders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    gymId: uuid("gym_id")
      .notNull()
      .references(() => gyms.id, { onDelete: "cascade" }),
    memberId: uuid("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    channel: varchar("channel", { length: 24 }).notNull().default("whatsapp"),
    kind: varchar("kind", { length: 24 }).notNull().default("expiry"),
    status: reminderStatusEnum("status").notNull().default("queued"),
    message: text("message").notNull(),
    dueDate: date("due_date", { mode: "string" }).notNull(),
    dedupeKey: varchar("dedupe_key", { length: 160 }).notNull().unique(),
    providerMessageId: varchar("provider_message_id", { length: 128 }),
    error: text("error"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("reminders_gym_created_idx").on(t.gymId, t.createdAt)],
);

/** Incoming owner commands and outgoing bot replies. */
export const botLogs = pgTable(
  "bot_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    gymId: uuid("gym_id").references(() => gyms.id, { onDelete: "cascade" }),
    direction: varchar("direction", { length: 8 }).notNull(), // in | out
    fromNumber: varchar("from_number", { length: 24 }),
    toNumber: varchar("to_number", { length: 24 }),
    body: text("body").notNull(),
    command: varchar("command", { length: 32 }),
    metaMessageId: varchar("meta_message_id", { length: 128 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("bot_logs_gym_created_idx").on(t.gymId, t.createdAt)],
);

/** Audit trail for super-admin and sensitive owner actions. */
export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  actorType: varchar("actor_type", { length: 16 }).notNull(),
  actor: varchar("actor", { length: 160 }).notNull(),
  gymId: uuid("gym_id").references(() => gyms.id, { onDelete: "set null" }),
  action: varchar("action", { length: 64 }).notNull(),
  detail: text("detail"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Persistent admin login throttling, shared across serverless instances. */
export const adminLoginAttempts = pgTable("admin_login_attempts", {
  key: varchar("key", { length: 64 }).primaryKey(),
  failedAttempts: integer("failed_attempts").notNull().default(0),
  windowStartedAt: timestamp("window_started_at", { withTimezone: true }).notNull(),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Gym = typeof gyms.$inferSelect;
export type Plan = typeof plans.$inferSelect;
export type Member = typeof members.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type Reminder = typeof reminders.$inferSelect;
export type BotLog = typeof botLogs.$inferSelect;
