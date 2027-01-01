CREATE TYPE "public"."gym_status" AS ENUM('active', 'suspended');--> statement-breakpoint
CREATE TYPE "public"."payment_method" AS ENUM('cash', 'upi', 'razorpay');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('paid', 'pending', 'failed');--> statement-breakpoint
CREATE TYPE "public"."reminder_status" AS ENUM('queued', 'sent', 'failed', 'simulated');--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_type" varchar(16) NOT NULL,
	"actor" varchar(160) NOT NULL,
	"gym_id" uuid,
	"action" varchar(64) NOT NULL,
	"detail" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bot_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"gym_id" uuid,
	"direction" varchar(8) NOT NULL,
	"from_number" varchar(24),
	"to_number" varchar(24),
	"body" text NOT NULL,
	"command" varchar(32),
	"meta_message_id" varchar(128),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "gyms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(64) NOT NULL,
	"name" varchar(120) NOT NULL,
	"tagline" varchar(160),
	"address" text,
	"owner_name" varchar(120) NOT NULL,
	"owner_phone" varchar(20) NOT NULL,
	"pin_hash" text NOT NULL,
	"brand_color" varchar(9) DEFAULT '#f97316' NOT NULL,
	"logo_url" text,
	"status" "gym_status" DEFAULT 'active' NOT NULL,
	"monthly_fee" integer DEFAULT 149900 NOT NULL,
	"subscription_renews_at" date,
	"meta_phone_number_id" varchar(64),
	"meta_phone_number" varchar(20),
	"meta_access_token" text,
	"razorpay_key_id" varchar(64),
	"razorpay_key_secret" text,
	"razorpay_webhook_secret" text,
	"upi_id" varchar(120),
	"notify_days_before" integer DEFAULT 3 NOT NULL,
	"pin_failed_attempts" integer DEFAULT 0 NOT NULL,
	"pin_locked_until" timestamp with time zone,
	"token_version" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "gyms_slug_unique" UNIQUE("slug"),
	CONSTRAINT "gyms_meta_phone_number_id_unique" UNIQUE("meta_phone_number_id")
);
--> statement-breakpoint
CREATE TABLE "members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"gym_id" uuid NOT NULL,
	"name" varchar(120) NOT NULL,
	"phone" varchar(20) NOT NULL,
	"plan_id" uuid,
	"join_date" date NOT NULL,
	"expiry_date" date NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"gym_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"plan_id" uuid,
	"amount" integer NOT NULL,
	"method" "payment_method" DEFAULT 'cash' NOT NULL,
	"status" "payment_status" DEFAULT 'paid' NOT NULL,
	"period_start" date,
	"period_end" date,
	"notes" varchar(240),
	"source" varchar(24) DEFAULT 'dashboard' NOT NULL,
	"razorpay_payment_link_id" varchar(96),
	"razorpay_payment_id" varchar(96),
	"razorpay_link_url" text,
	"paid_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"gym_id" uuid NOT NULL,
	"name" varchar(80) NOT NULL,
	"duration_months" integer NOT NULL,
	"price" integer NOT NULL,
	"description" varchar(200),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reminders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"gym_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"channel" varchar(24) DEFAULT 'whatsapp' NOT NULL,
	"kind" varchar(24) DEFAULT 'expiry' NOT NULL,
	"status" "reminder_status" DEFAULT 'queued' NOT NULL,
	"message" text NOT NULL,
	"due_date" date NOT NULL,
	"dedupe_key" varchar(160) NOT NULL,
	"provider_message_id" varchar(128),
	"error" text,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reminders_dedupe_key_unique" UNIQUE("dedupe_key")
);
--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_gym_id_gyms_id_fk" FOREIGN KEY ("gym_id") REFERENCES "public"."gyms"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bot_logs" ADD CONSTRAINT "bot_logs_gym_id_gyms_id_fk" FOREIGN KEY ("gym_id") REFERENCES "public"."gyms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members" ADD CONSTRAINT "members_gym_id_gyms_id_fk" FOREIGN KEY ("gym_id") REFERENCES "public"."gyms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members" ADD CONSTRAINT "members_plan_id_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plans"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_gym_id_gyms_id_fk" FOREIGN KEY ("gym_id") REFERENCES "public"."gyms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_plan_id_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plans"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plans" ADD CONSTRAINT "plans_gym_id_gyms_id_fk" FOREIGN KEY ("gym_id") REFERENCES "public"."gyms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_gym_id_gyms_id_fk" FOREIGN KEY ("gym_id") REFERENCES "public"."gyms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bot_logs_gym_created_idx" ON "bot_logs" USING btree ("gym_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "members_gym_phone_uq" ON "members" USING btree ("gym_id","phone");--> statement-breakpoint
CREATE INDEX "members_gym_expiry_idx" ON "members" USING btree ("gym_id","expiry_date");--> statement-breakpoint
CREATE INDEX "payments_gym_created_idx" ON "payments" USING btree ("gym_id","created_at");--> statement-breakpoint
CREATE INDEX "payments_gym_status_idx" ON "payments" USING btree ("gym_id","status");--> statement-breakpoint
CREATE INDEX "plans_gym_idx" ON "plans" USING btree ("gym_id");--> statement-breakpoint
CREATE INDEX "reminders_gym_created_idx" ON "reminders" USING btree ("gym_id","created_at");