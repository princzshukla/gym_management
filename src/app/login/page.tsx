import Link from "next/link";
import { eq } from "drizzle-orm";
import { ArrowRight, Dumbbell, Search } from "lucide-react";
import { db } from "@/lib/db";
import { gyms } from "@/lib/db/schema";
import { Badge } from "@/components/ui/badge";
import { GymFinder } from "./gym-finder";

export const metadata = { title: "Owner login" };
export const instant = false;

export default async function LoginGatewayPage() {
  const activeGyms = await db
    .select({ name: gyms.name, slug: gyms.slug, brandColor: gyms.brandColor, tagline: gyms.tagline })
    .from(gyms)
    .where(eq(gyms.status, "active"))
    .limit(12);

  return (
    <div className="flex flex-1 flex-col bg-[#f5f4f0]">
      <header className="border-b border-zinc-200/70 bg-white/70 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-zinc-900 text-white">
              <Dumbbell className="size-5" />
            </span>
            <span className="text-lg font-semibold tracking-tight">GymFlow</span>
          </Link>
          <Badge variant="outline">Owner portal</Badge>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-xl text-center">
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-950 sm:text-4xl">
            Welcome back, coach.
          </h1>
          <p className="mt-3 text-zinc-600">
            Enter your gym code to open your PIN pad. Your workspace is private to your gym.
          </p>
        </div>

        <div className="mx-auto mt-8 max-w-md">
          <GymFinder gyms={activeGyms} />
        </div>

        <div className="mx-auto mt-10 grid max-w-3xl gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {activeGyms.map((g) => (
            <Link
              key={g.slug}
              href={`/login/${g.slug}`}
              className="group flex items-center gap-3 rounded-2xl border border-zinc-200/80 bg-white p-3.5 transition-all hover:-translate-y-0.5 hover:shadow-md"
            >
              <span
                className="grid size-10 shrink-0 place-items-center rounded-xl text-xs font-bold text-white"
                style={{ backgroundColor: g.brandColor }}
              >
                {g.name.slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-zinc-900">{g.name}</p>
                <p className="truncate text-xs text-zinc-500">/login/{g.slug}</p>
              </div>
              <ArrowRight className="size-4 text-zinc-300 transition-transform group-hover:translate-x-0.5 group-hover:text-zinc-600" />
            </Link>
          ))}
        </div>

        {activeGyms.length === 0 ? (
          <div className="mx-auto mt-10 flex max-w-md flex-col items-center rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center">
            <Search className="size-6 text-zinc-400" />
            <p className="mt-3 font-medium text-zinc-800">No gyms yet</p>
            <p className="mt-1 text-sm text-zinc-500">
              A super admin can create the first gym from the admin panel.
            </p>
          </div>
        ) : null}
      </main>
    </div>
  );
}
