import "server-only";
import { and, asc, count, desc, eq, gte, ilike, lt, lte, or, sum } from "drizzle-orm";
import { db } from "./db";
import {
  botLogs,
  gyms,
  members,
  payments,
  plans,
  reminders,
  type Gym,
  type Plan,
} from "./db/schema";
import {
  addDays,
  addMonths,
  monthKey,
  monthLabel,
  normalizePhone,
  todayStr,
} from "./utils";
import { canUseDemoCheckout } from "./payment-mode";

export type TenantContext = { gymId: string };

export type MemberWithPlan = {
  id: string;
  name: string;
  phone: string;
  planId: string | null;
  planName: string | null;
  joinDate: string;
  expiryDate: string;
  notes: string | null;
  createdAt: Date;
};

export type PaymentRow = {
  id: string;
  memberId: string;
  memberName: string;
  memberPhone: string;
  planName: string | null;
  amount: number;
  method: "cash" | "upi" | "razorpay";
  status: "paid" | "pending" | "failed";
  source: string;
  periodStart: string | null;
  periodEnd: string | null;
  notes: string | null;
  razorpayLinkUrl: string | null;
  paidAt: Date | null;
  createdAt: Date;
};

export async function getGymBySlug(slug: string): Promise<Gym | null> {
  const [gym] = await db.select().from(gyms).where(eq(gyms.slug, slug)).limit(1);
  return gym ?? null;
}

/* ----------------------------- Plans ----------------------------- */

export async function getPlans(gymId: string, includeInactive = false): Promise<Plan[]> {
  const where = includeInactive
    ? eq(plans.gymId, gymId)
    : and(eq(plans.gymId, gymId), eq(plans.isActive, true));
  return db.select().from(plans).where(where).orderBy(asc(plans.durationMonths));
}

export async function createPlan(
  gymId: string,
  input: { name: string; durationMonths: number; price: number; description?: string },
) {
  const [plan] = await db
    .insert(plans)
    .values({
      gymId,
      name: input.name,
      durationMonths: input.durationMonths,
      price: input.price,
      description: input.description || null,
    })
    .returning();
  return plan;
}

export async function updatePlan(
  gymId: string,
  planId: string,
  input: {
    name: string;
    durationMonths: number;
    price: number;
    description?: string;
    isActive: boolean;
  },
) {
  const [plan] = await db
    .update(plans)
    .set({
      name: input.name,
      durationMonths: input.durationMonths,
      price: input.price,
      description: input.description || null,
      isActive: input.isActive,
    })
    .where(and(eq(plans.id, planId), eq(plans.gymId, gymId)))
    .returning();
  return plan ?? null;
}

/* ---------------------------- Members ---------------------------- */

export async function getMembers(gymId: string, query?: string): Promise<MemberWithPlan[]> {
  const filters = [eq(members.gymId, gymId)];
  const q = query?.trim();
  if (q) {
    const digits = q.replace(/\D/g, "");
    const matcher = `%${q}%`;
    const phoneMatcher = digits ? `%${digits}%` : matcher;
    filters.push(or(ilike(members.name, matcher), ilike(members.phone, phoneMatcher))!);
  }
  return db
    .select({
      id: members.id,
      name: members.name,
      phone: members.phone,
      planId: members.planId,
      planName: plans.name,
      joinDate: members.joinDate,
      expiryDate: members.expiryDate,
      notes: members.notes,
      createdAt: members.createdAt,
    })
    .from(members)
    .leftJoin(plans, and(eq(plans.id, members.planId), eq(plans.gymId, gymId)))
    .where(and(...filters))
    .orderBy(asc(members.expiryDate), asc(members.name))
    .limit(500);
}

export async function getMember(gymId: string, memberId: string): Promise<MemberWithPlan | null> {
  const [row] = await db
    .select({
      id: members.id,
      name: members.name,
      phone: members.phone,
      planId: members.planId,
      planName: plans.name,
      joinDate: members.joinDate,
      expiryDate: members.expiryDate,
      notes: members.notes,
      createdAt: members.createdAt,
    })
    .from(members)
    .leftJoin(plans, and(eq(plans.id, members.planId), eq(plans.gymId, gymId)))
    .where(and(eq(members.id, memberId), eq(members.gymId, gymId)))
    .limit(1);
  return row ?? null;
}

export async function createMember(
  gymId: string,
  input: {
    name: string;
    phone: string;
    planId: string;
    joinDate?: string;
    notes?: string;
    expiryOverride?: string;
  },
): Promise<MemberWithPlan> {
  const phone = normalizePhone(input.phone);
  if (phone.length < 10) throw new Error("Enter a valid 10-digit phone number.");
  const [plan] = await db
    .select()
    .from(plans)
    .where(and(eq(plans.id, input.planId), eq(plans.gymId, gymId), eq(plans.isActive, true)))
    .limit(1);
  if (!plan) throw new Error("Select a valid membership plan.");

  const joinDate = input.joinDate || todayStr();
  const expiryDate = input.expiryOverride || addMonths(joinDate, plan.durationMonths);

  try {
    const [member] = await db
      .insert(members)
      .values({
        gymId,
        name: input.name.trim(),
        phone,
        planId: plan.id,
        joinDate,
        expiryDate,
        notes: input.notes?.trim() || null,
      })
      .returning();
    return { ...member, planName: plan.name };
  } catch (error) {
    if ((error as { code?: string }).code === "23505") {
      throw new Error("A member with this phone number already exists in your gym.");
    }
    throw error;
  }
}

export async function updateMember(
  gymId: string,
  memberId: string,
  input: { name: string; phone: string; expiryDate: string; notes?: string },
) {
  const phone = normalizePhone(input.phone);
  if (phone.length < 10) throw new Error("Enter a valid 10-digit phone number.");
  try {
    const [member] = await db
      .update(members)
      .set({
        name: input.name.trim(),
        phone,
        expiryDate: input.expiryDate,
        notes: input.notes?.trim() || null,
        updatedAt: new Date(),
      })
      .where(and(eq(members.id, memberId), eq(members.gymId, gymId)))
      .returning();
    return member ?? null;
  } catch (error) {
    if ((error as { code?: string }).code === "23505") {
      throw new Error("Another member already uses this phone number.");
    }
    throw error;
  }
}

export async function deleteMember(gymId: string, memberId: string) {
  const [deleted] = await db
    .delete(members)
    .where(and(eq(members.id, memberId), eq(members.gymId, gymId)))
    .returning({ id: members.id });
  return deleted ?? null;
}

/* ---------------------------- Payments ---------------------------- */

function renewalWindow(currentExpiry: string, durationMonths: number, today = todayStr()) {
  const start = currentExpiry >= today ? currentExpiry : today;
  return { start, end: addMonths(start, durationMonths) };
}

export async function recordPayment(
  gymId: string,
  input: {
    memberId: string;
    planId: string;
    amount: number;
    method: "cash" | "upi" | "razorpay";
    notes?: string;
    source?: "dashboard" | "bot" | "razorpay";
    botMessageId?: string;
  },
) {
  return db.transaction(async (tx) => {
    const [member] = await tx
      .select()
      .from(members)
      .where(and(eq(members.id, input.memberId), eq(members.gymId, gymId)))
      .for("update")
      .limit(1);
    if (!member) throw new Error("Member not found.");

    const [plan] = await tx
      .select()
      .from(plans)
      .where(and(eq(plans.id, input.planId), eq(plans.gymId, gymId)))
      .limit(1);
    if (!plan) throw new Error("Plan not found.");

    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      throw new Error("Enter a valid amount.");
    }

    const { start, end } = renewalWindow(member.expiryDate, plan.durationMonths);
    const now = new Date();

    const [payment] = await tx
      .insert(payments)
      .values({
        gymId,
        memberId: member.id,
        planId: plan.id,
        amount: Math.round(input.amount),
        method: input.method,
        status: "paid",
        periodStart: start,
        periodEnd: end,
        notes: input.notes?.trim() || null,
        source: input.source ?? "dashboard",
        botMessageId: input.botMessageId ?? null,
        paidAt: now,
      })
      .onConflictDoNothing({ target: payments.botMessageId })
      .returning();

    if (!payment && input.botMessageId) {
      const [existingPayment] = await tx
        .select()
        .from(payments)
        .where(and(eq(payments.gymId, gymId), eq(payments.botMessageId, input.botMessageId)))
        .limit(1);
      if (existingPayment) {
        return { payment: existingPayment, member, plan, duplicate: true };
      }
    }
    if (!payment) throw new Error("Could not record this payment.");

    const [updated] = await tx
      .update(members)
      .set({ expiryDate: end, planId: plan.id, updatedAt: now })
      .where(and(eq(members.id, member.id), eq(members.gymId, gymId)))
      .returning();

    return { payment, member: updated, plan, duplicate: false };
  });
}

/** Create a pending Razorpay payment link row with its planned renewal window. */
export async function createPendingPayment(
  gymId: string,
  input: {
    id: string;
    memberId: string;
    planId: string;
    amount: number;
    razorpayPaymentLinkId: string;
    razorpayLinkUrl: string;
    mode: "live" | "simulated";
  },
) {
  return db.transaction(async (tx) => {
    const [member] = await tx
      .select()
      .from(members)
      .where(and(eq(members.id, input.memberId), eq(members.gymId, gymId)))
      .for("update")
      .limit(1);
    if (!member) throw new Error("Member not found.");
    const [plan] = await tx
      .select()
      .from(plans)
      .where(and(eq(plans.id, input.planId), eq(plans.gymId, gymId)))
      .limit(1);
    if (!plan) throw new Error("Plan not found.");

    const { start, end } = renewalWindow(member.expiryDate, plan.durationMonths);
    const [payment] = await tx
      .insert(payments)
      .values({
        id: input.id,
        gymId,
        memberId: member.id,
        planId: plan.id,
        amount: Math.round(input.amount),
        method: "razorpay",
        status: "pending",
        periodStart: start,
        periodEnd: end,
        source: input.mode === "simulated" ? "razorpay-simulated" : "razorpay-link",
        razorpayPaymentLinkId: input.razorpayPaymentLinkId,
        razorpayLinkUrl: input.razorpayLinkUrl,
      })
      .returning();
    return { payment, member, plan };
  });
}

/** Idempotently mark a pending payment as paid and extend the member's expiry. */
export async function markPaymentPaid(
  gymId: string,
  paymentId: string,
  razorpayPaymentId?: string | null,
) {
  return db.transaction(async (tx) => {
    const [payment] = await tx
      .select()
      .from(payments)
      .where(and(eq(payments.id, paymentId), eq(payments.gymId, gymId)))
      .limit(1);
    if (!payment) throw new Error("Payment not found.");
    if (payment.status === "paid") return { changed: false, payment };

    const now = new Date();
    const [updatedPayment] = await tx
      .update(payments)
      .set({
        status: "paid",
        paidAt: now,
        razorpayPaymentId: razorpayPaymentId ?? payment.razorpayPaymentId,
      })
      .where(
        and(
          eq(payments.id, payment.id),
          eq(payments.gymId, gymId),
          eq(payments.status, "pending"),
        ),
      )
      .returning();
    if (!updatedPayment) return { changed: false, payment };

    const [member] = await tx
      .select()
      .from(members)
      .where(and(eq(members.id, payment.memberId), eq(members.gymId, gymId)))
      .for("update")
      .limit(1);
    if (member && payment.periodEnd && payment.periodEnd > member.expiryDate) {
      await tx
        .update(members)
        .set({ expiryDate: payment.periodEnd, updatedAt: now })
        .where(and(eq(members.id, member.id), eq(members.gymId, gymId)));
    }
    return { changed: true, payment: updatedPayment };
  });
}

export async function findPaymentByRazorpayLink(gymId: string, linkId: string) {
  const [payment] = await db
    .select()
    .from(payments)
    .where(and(eq(payments.gymId, gymId), eq(payments.razorpayPaymentLinkId, linkId)))
    .limit(1);
  return payment ?? null;
}

export async function getPayment(gymId: string, paymentId: string) {
  const [row] = await db
    .select({
      id: payments.id,
      memberId: payments.memberId,
      memberName: members.name,
      planName: plans.name,
      amount: payments.amount,
      status: payments.status,
      method: payments.method,
      periodStart: payments.periodStart,
      periodEnd: payments.periodEnd,
      razorpayLinkUrl: payments.razorpayLinkUrl,
      paidAt: payments.paidAt,
    })
    .from(payments)
    .innerJoin(
      members,
      and(eq(members.id, payments.memberId), eq(members.gymId, gymId)),
    )
    .leftJoin(plans, and(eq(plans.id, payments.planId), eq(plans.gymId, gymId)))
    .where(and(eq(payments.id, paymentId), eq(payments.gymId, gymId)))
    .limit(1);
  return row ?? null;
}

/** Public payment lookup used by the hosted checkout return/simulate pages. */
export async function getPaymentPublic(paymentId: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(paymentId)) {
    return null;
  }

  const [row] = await db
    .select({
      id: payments.id,
      gymId: payments.gymId,
      gymName: gyms.name,
      gymSlug: gyms.slug,
      brandColor: gyms.brandColor,
      memberName: members.name,
      planName: plans.name,
      amount: payments.amount,
      status: payments.status,
      source: payments.source,
      razorpayPaymentLinkId: payments.razorpayPaymentLinkId,
      periodEnd: payments.periodEnd,
      paidAt: payments.paidAt,
    })
    .from(payments)
    .innerJoin(gyms, eq(gyms.id, payments.gymId))
    .innerJoin(members, and(eq(members.id, payments.memberId), eq(members.gymId, payments.gymId)))
    .leftJoin(plans, and(eq(plans.id, payments.planId), eq(plans.gymId, payments.gymId)))
    .where(eq(payments.id, paymentId))
    .limit(1);
  if (!row) return null;
  const { source, razorpayPaymentLinkId, ...payment } = row;
  return {
    ...payment,
    canSimulateCheckout: canUseDemoCheckout({ source, razorpayPaymentLinkId }),
  };
}

export async function getPayments(
  gymId: string,
  opts?: { status?: "paid" | "pending" | "failed"; limit?: number },
): Promise<PaymentRow[]> {
  const filters = [eq(payments.gymId, gymId)];
  if (opts?.status) filters.push(eq(payments.status, opts.status));
  return db
    .select({
      id: payments.id,
      memberId: payments.memberId,
      memberName: members.name,
      memberPhone: members.phone,
      planName: plans.name,
      amount: payments.amount,
      method: payments.method,
      status: payments.status,
      source: payments.source,
      periodStart: payments.periodStart,
      periodEnd: payments.periodEnd,
      notes: payments.notes,
      razorpayLinkUrl: payments.razorpayLinkUrl,
      paidAt: payments.paidAt,
      createdAt: payments.createdAt,
    })
    .from(payments)
    .innerJoin(members, and(eq(members.id, payments.memberId), eq(members.gymId, gymId)))
    .leftJoin(plans, and(eq(plans.id, payments.planId), eq(plans.gymId, gymId)))
    .where(and(...filters))
    .orderBy(desc(payments.createdAt))
    .limit(opts?.limit ?? 200);
}

/* --------------------------- Dashboard --------------------------- */

export async function getDashboard(gymId: string, notifyDaysBefore: number) {
  const today = todayStr();
  const windowEnd = addDays(today, notifyDaysBefore);
  const now = new Date();
  const thisMonth = monthKey(now);
  const monthStart = new Date(`${thisMonth}-01T00:00:00+05:30`);
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonthStart = new Date(`${monthKey(prevMonthDate)}-01T00:00:00+05:30`);
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

  const [
    totalRes,
    activeRes,
    expiringRes,
    expiredRes,
    monthRevRes,
    prevRevRes,
    pendingRes,
    seriesRows,
    recentPayments,
    attention,
    recentBot,
  ] = await Promise.all([
    db.select({ c: count() }).from(members).where(eq(members.gymId, gymId)),
    db
      .select({ c: count() })
      .from(members)
      .where(and(eq(members.gymId, gymId), gte(members.expiryDate, today))),
    db
      .select({ c: count() })
      .from(members)
      .where(
        and(eq(members.gymId, gymId), gte(members.expiryDate, today), lte(members.expiryDate, windowEnd)),
      ),
    db
      .select({ c: count() })
      .from(members)
      .where(and(eq(members.gymId, gymId), lte(members.expiryDate, addDays(today, -1)))),
    db
      .select({ s: sum(payments.amount) })
      .from(payments)
      .where(
        and(
          eq(payments.gymId, gymId),
          eq(payments.status, "paid"),
          gte(payments.paidAt, monthStart),
        ),
      ),
    db
      .select({ s: sum(payments.amount) })
      .from(payments)
      .where(
        and(
          eq(payments.gymId, gymId),
          eq(payments.status, "paid"),
          gte(payments.paidAt, prevMonthStart),
          lt(payments.paidAt, monthStart),
        ),
      ),
    db
      .select({ s: sum(payments.amount), c: count() })
      .from(payments)
      .where(and(eq(payments.gymId, gymId), eq(payments.status, "pending"))),
    db
      .select({ paidAt: payments.paidAt, amount: payments.amount })
      .from(payments)
      .where(
        and(
          eq(payments.gymId, gymId),
          eq(payments.status, "paid"),
          gte(payments.paidAt, sixMonthsAgo),
        ),
      ),
    getPayments(gymId, { limit: 6 }),
    db
      .select({
        id: members.id,
        name: members.name,
        phone: members.phone,
        expiryDate: members.expiryDate,
        planName: plans.name,
      })
      .from(members)
      .leftJoin(plans, and(eq(plans.id, members.planId), eq(plans.gymId, gymId)))
      .where(and(eq(members.gymId, gymId), lte(members.expiryDate, windowEnd)))
      .orderBy(asc(members.expiryDate))
      .limit(6),
    db
      .select()
      .from(botLogs)
      .where(eq(botLogs.gymId, gymId))
      .orderBy(desc(botLogs.createdAt))
      .limit(5),
  ]);

  // Build the last 6 months revenue series (including zero months).
  const buckets = new Map<string, number>();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    buckets.set(monthKey(d), 0);
  }
  for (const row of seriesRows) {
    if (!row.paidAt) continue;
    const key = monthKey(row.paidAt);
    if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + row.amount);
  }
  const series = Array.from(buckets.entries()).map(([key, value]) => ({
    key,
    month: monthLabel(key),
    revenue: Math.round(value / 100),
  }));

  const monthRevenue = Number(monthRevRes[0]?.s ?? 0);
  const prevRevenue = Number(prevRevRes[0]?.s ?? 0);

  return {
    totalMembers: Number(totalRes[0]?.c ?? 0),
    activeMembers: Number(activeRes[0]?.c ?? 0),
    expiringSoon: Number(expiringRes[0]?.c ?? 0),
    expiredMembers: Number(expiredRes[0]?.c ?? 0),
    monthRevenue,
    prevRevenue,
    pendingAmount: Number(pendingRes[0]?.s ?? 0),
    pendingCount: Number(pendingRes[0]?.c ?? 0),
    series,
    recentPayments,
    attention,
    recentBot,
  };
}

/* ------------------------- Reminders & logs ------------------------- */

export async function getMembersDueForReminder(gymId: string, notifyDaysBefore: number) {
  const today = todayStr();
  const windowEnd = addDays(today, notifyDaysBefore);
  return db
    .select({
      id: members.id,
      name: members.name,
      phone: members.phone,
      expiryDate: members.expiryDate,
      planId: members.planId,
      planName: plans.name,
      planPrice: plans.price,
    })
    .from(members)
    .leftJoin(plans, and(eq(plans.id, members.planId), eq(plans.gymId, gymId)))
    .where(
      and(
        eq(members.gymId, gymId),
        gte(members.expiryDate, today),
        lte(members.expiryDate, windowEnd),
      ),
    )
    .orderBy(asc(members.expiryDate));
}

export async function getReminders(gymId: string, limit = 100) {
  return db
    .select({
      id: reminders.id,
      memberId: reminders.memberId,
      memberName: members.name,
      memberPhone: members.phone,
      kind: reminders.kind,
      status: reminders.status,
      message: reminders.message,
      dueDate: reminders.dueDate,
      error: reminders.error,
      sentAt: reminders.sentAt,
      createdAt: reminders.createdAt,
    })
    .from(reminders)
    .innerJoin(members, and(eq(members.id, reminders.memberId), eq(members.gymId, gymId)))
    .where(eq(reminders.gymId, gymId))
    .orderBy(desc(reminders.createdAt))
    .limit(limit);
}

export async function getBotLogs(gymId: string, limit = 80) {
  return db
    .select()
    .from(botLogs)
    .where(eq(botLogs.gymId, gymId))
    .orderBy(desc(botLogs.createdAt))
    .limit(limit);
}

/** Find members inside ONE gym matching a free-text query (used by the WhatsApp bot). */
export async function findMembersForBot(gymId: string, query: string) {
  const q = query.trim();
  const digits = q.replace(/\D/g, "");
  const nameMatcher = `%${q}%`;
  if (!digits) {
    return db
      .select({
        id: members.id,
        name: members.name,
        phone: members.phone,
        planId: members.planId,
        expiryDate: members.expiryDate,
        planName: plans.name,
        planPrice: plans.price,
        planDuration: plans.durationMonths,
      })
      .from(members)
      .leftJoin(plans, and(eq(plans.id, members.planId), eq(plans.gymId, gymId)))
      .where(and(eq(members.gymId, gymId), ilike(members.name, nameMatcher)))
      .limit(6);
  }
  const phoneMatcher = `%${digits.slice(-4)}%`;
  return db
    .select({
      id: members.id,
      name: members.name,
      phone: members.phone,
      planId: members.planId,
      expiryDate: members.expiryDate,
      planName: plans.name,
      planPrice: plans.price,
      planDuration: plans.durationMonths,
    })
    .from(members)
    .leftJoin(plans, and(eq(plans.id, members.planId), eq(plans.gymId, gymId)))
    .where(
      and(
        eq(members.gymId, gymId),
        or(ilike(members.name, nameMatcher), ilike(members.phone, phoneMatcher))!,
      ),
    )
    .limit(6);
}

export async function countGymMembers(gymId: string) {
  const [row] = await db.select({ c: count() }).from(members).where(eq(members.gymId, gymId));
  return Number(row?.c ?? 0);
}
