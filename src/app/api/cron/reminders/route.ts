import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { gyms } from "@/lib/db/schema";
import { runExpiryReminders } from "@/lib/reminders";

async function handle(req: NextRequest) {
  const secret = process.env.CRON_SECRET ?? "";
  const auth = req.headers.get("authorization") ?? "";
  const querySecret = req.nextUrl.searchParams.get("secret") ?? "";
  const provided = auth.startsWith("Bearer ") ? auth.slice(7) : querySecret;

  if (!secret || provided !== secret) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const activeGyms = await db.select().from(gyms).where(eq(gyms.status, "active"));
  const summary = await runExpiryReminders(activeGyms);
  return NextResponse.json({ ok: true, gyms: activeGyms.length, ...summary });
}

export async function GET(req: NextRequest) {
  return handle(req);
}

export async function POST(req: NextRequest) {
  return handle(req);
}
