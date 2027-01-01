"use server";

import { getGymBySlug, createMember } from "@/lib/tenant";
import { joinSchema } from "@/lib/validation";
import { formatDate } from "@/lib/utils";

export type JoinState =
  | {
      ok: true;
      member: {
        name: string;
        planName: string;
        planPrice: number;
        expiryDate: string;
        joinDate: string;
      };
    }
  | { ok: false; error: string; fieldErrors?: Record<string, string> }
  | null;

export async function joinGym(_prev: JoinState, formData: FormData): Promise<JoinState> {
  const slug = String(formData.get("slug") ?? "").trim().toLowerCase();

  const parsed = joinSchema.safeParse({
    name: formData.get("name"),
    phone: formData.get("phone"),
    planId: formData.get("planId"),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors };
  }

  try {
    const gym = await getGymBySlug(slug);
    if (!gym) return { ok: false, error: "This gym page no longer exists." };
    if (gym.status !== "active") {
      return { ok: false, error: "This gym is not accepting new registrations right now." };
    }

    // Tenant is derived from the verified gym slug; the plan is validated against that gym.
    const member = await createMember(gym.id, {
      name: parsed.data.name,
      phone: parsed.data.phone,
      planId: parsed.data.planId,
    });

    const plan = member.planId
      ? { name: member.planName ?? "Membership", price: 0 }
      : { name: "Membership", price: 0 };

    // Re-read the plan price for the confirmation screen (scoped to this gym).
    const { getPlans } = await import("@/lib/tenant");
    const plans = await getPlans(gym.id, true);
    const chosen = plans.find((p) => p.id === member.planId) ?? plans[0];

    return {
      ok: true,
      member: {
        name: member.name,
        planName: chosen?.name ?? plan.name,
        planPrice: chosen?.price ?? plan.price,
        joinDate: member.joinDate,
        expiryDate: member.expiryDate,
      },
    };
  } catch (error) {
    return {
      ok: false,
      error: (error as Error).message || "Something went wrong. Please ask the front desk for help.",
    };
  }
}

export async function formatJoinDate(dateStr: string) {
  return formatDate(dateStr);
}
