import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format paise as Indian rupees, e.g. 149900 -> ₹1,499 */
export function formatINR(paise: number, opts?: { compact?: boolean; decimals?: boolean }) {
  const rupees = paise / 100;
  if (opts?.compact && rupees >= 100000) {
    return `₹${(rupees / 100000).toFixed(rupees >= 1000000 ? 1 : 2)}L`;
  }
  if (opts?.compact && rupees >= 1000) {
    return `₹${(rupees / 1000).toFixed(rupees % 1000 === 0 ? 0 : 1)}k`;
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: opts?.decimals ? 2 : 0,
    minimumFractionDigits: opts?.decimals ? 2 : 0,
  }).format(rupees);
}

/** Today's date in the gym's timezone as YYYY-MM-DD. */
export function todayStr(timeZone = "Asia/Kolkata") {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function parseDateUTC(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/** Whole days from `from` to `to` (both YYYY-MM-DD). Positive if `to` is later. */
export function daysBetween(from: string, to: string) {
  return Math.round((parseDateUTC(to) - parseDateUTC(from)) / 86_400_000);
}

export function addDays(dateStr: string, days: number) {
  const dt = new Date(parseDateUTC(dateStr) + days * 86_400_000);
  return dt.toISOString().slice(0, 10);
}

/** Add calendar months, clamping to the last day of the target month. */
export function addMonths(dateStr: string, months: number) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const targetMonth = m - 1 + months;
  const targetYear = y + Math.floor(targetMonth / 12);
  const normalizedMonth = ((targetMonth % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
  const day = Math.min(d, lastDay);
  return `${targetYear}-${String(normalizedMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function formatDate(dateStr: string | null | undefined) {
  if (!dateStr) return "—";
  const dt = new Date(parseDateUTC(dateStr.slice(0, 10)));
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

export function formatDateTime(value: Date | string | null | undefined) {
  if (!value) return "—";
  const dt = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(dt);
}

export function relativeTime(value: Date | string) {
  const dt = typeof value === "string" ? new Date(value) : value;
  const diff = Date.now() - dt.getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(dt.toISOString().slice(0, 10));
}

export function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function monthKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
  })
    .format(date)
    .slice(0, 7);
}

export function monthLabel(key: string) {
  const [y, m] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, 1)),
  );
}

/** Membership status for a member given their expiry date. */
export function memberStatus(
  expiryDate: string,
  notifyDaysBefore: number,
  today = todayStr(),
): { key: "active" | "expiring" | "expired"; label: string; daysLeft: number } {
  const daysLeft = daysBetween(today, expiryDate);
  if (daysLeft < 0) {
    return { key: "expired", label: `Expired ${Math.abs(daysLeft)}d ago`, daysLeft };
  }
  if (daysLeft <= notifyDaysBefore) {
    return {
      key: "expiring",
      label: daysLeft === 0 ? "Expires today" : `Expires in ${daysLeft}d`,
      daysLeft,
    };
  }
  return { key: "active", label: `${daysLeft}d left`, daysLeft };
}

/** Pick readable text colour for a background hex colour. */
export function contrastText(hex: string) {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? "#0b0b0f" : "#ffffff";
}

export function normalizePhone(input: string) {
  const digits = input.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith("91")) return digits;
  if (digits.length === 13 && digits.startsWith("091")) return digits.slice(1);
  return digits;
}

export function prettyPhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  const local = digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
  if (local.length === 10) return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
  return `+${digits}`;
}
