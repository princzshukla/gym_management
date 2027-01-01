import { z } from "zod";

const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date.")
  .refine((value) => {
    const parsed = new Date(value);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, "Enter a valid date.");

export const joinSchema = z.object({
  name: z.string().trim().min(2, "Please enter your full name.").max(80, "Name is too long."),
  phone: z
    .string()
    .trim()
    .regex(/^(\+?91[\s-]?)?[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number."),
  planId: z.string().uuid("Please choose a membership plan."),
});

export const memberSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  phone: z
    .string()
    .trim()
    .regex(/^(\+?91[\s-]?)?[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number."),
  planId: z.string().uuid("Choose a plan."),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
  joinDate: dateOnlySchema.optional().or(z.literal("")),
});

export const paymentSchema = z.object({
  memberId: z.string().uuid(),
  planId: z.string().uuid("Choose a plan."),
  amountRupees: z.coerce.number().finite().positive("Enter an amount greater than 0.").max(500000),
  method: z.enum(["cash", "upi", "razorpay"]),
  notes: z.string().trim().max(240).optional().or(z.literal("")),
});

export const planSchema = z.object({
  name: z.string().trim().min(2, "Plan name is required.").max(60),
  durationMonths: z.coerce.number().int().min(1, "At least 1 month.").max(36, "Max 36 months."),
  priceRupees: z.coerce.number().finite().positive("Price must be greater than 0.").max(1000000),
  description: z.string().trim().max(160).optional().or(z.literal("")),
  isActive: z.coerce.boolean().optional(),
});

export const gymSchema = z.object({
  name: z.string().trim().min(2, "Gym name is required.").max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens only.")
    .min(3, "Slug must be at least 3 characters.")
    .max(48),
  ownerName: z.string().trim().min(2, "Owner name is required.").max(100),
  ownerPhone: z
    .string()
    .trim()
    .regex(/^(\+?91[\s-]?)?[6-9]\d{9}$/, "Enter a valid owner WhatsApp number."),
  pin: z.string().regex(/^\d{4,6}$/, "PIN must be 4 to 6 digits."),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a valid colour."),
  tagline: z.string().trim().max(160).optional().or(z.literal("")),
  monthlyFeeRupees: z.coerce.number().finite().min(0).max(1000000).default(1499),
  notifyDaysBefore: z.coerce.number().int().min(1).max(30).default(3),
  subscriptionRenewsAt: dateOnlySchema.optional().or(z.literal("")),
  metaPhoneNumberId: z.string().trim().max(64).optional().or(z.literal("")),
  metaPhoneNumber: z.string().trim().max(20).optional().or(z.literal("")),
  metaAccessToken: z.string().trim().max(1200).optional().or(z.literal("")),
  razorpayKeyId: z.string().trim().max(64).optional().or(z.literal("")),
  razorpayKeySecret: z.string().trim().max(200).optional().or(z.literal("")),
  razorpayWebhookSecret: z.string().trim().max(200).optional().or(z.literal("")),
  upiId: z.string().trim().max(120).optional().or(z.literal("")),
});

export const settingsSchema = z.object({
  name: z.string().trim().min(2, "Gym name is required.").max(100),
  tagline: z.string().trim().max(160).optional().or(z.literal("")),
  address: z.string().trim().max(300).optional().or(z.literal("")),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a valid colour."),
  ownerName: z.string().trim().min(2, "Owner name is required.").max(100),
  ownerPhone: z
    .string()
    .trim()
    .regex(/^(\+?91[\s-]?)?[6-9]\d{9}$/, "Enter a valid owner WhatsApp number."),
  notifyDaysBefore: z.coerce.number().int().min(1, "Minimum 1 day.").max(30, "Maximum 30 days."),
  upiId: z.string().trim().max(120).optional().or(z.literal("")),
});

export const memberUpdateSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  phone: z
    .string()
    .trim()
    .regex(/^(\+?91[\s-]?)?[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number."),
  expiryDate: dateOnlySchema,
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const gymUpdateSchema = z.object({
  name: z.string().trim().min(2, "Gym name is required.").max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens only.")
    .min(3, "Slug must be at least 3 characters.")
    .max(48),
  ownerName: z.string().trim().min(2, "Owner name is required.").max(100),
  ownerPhone: z
    .string()
    .trim()
    .regex(/^(\+?91[\s-]?)?[6-9]\d{9}$/, "Enter a valid owner WhatsApp number."),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a valid colour."),
  monthlyFeeRupees: z.coerce.number().finite().min(0).max(1000000),
  notifyDaysBefore: z.coerce.number().int().min(1).max(30),
  subscriptionRenewsAt: dateOnlySchema.optional().or(z.literal("")),
  newPin: z.string().regex(/^\d{4,6}$/, "PIN must be 4 to 6 digits.").optional().or(z.literal("")),
});
