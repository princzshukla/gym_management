import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, ShieldCheck } from "lucide-react";
import { BrandStyle } from "@/components/brand-style";
import { Badge } from "@/components/ui/badge";
import { getGymBySlug } from "@/lib/tenant";
import { initials } from "@/lib/utils";
import { PinPad } from "./pin-pad";

const DEMO_PINS: Record<string, string> = {
  "iron-pulse": "1234",
  "flex-zone": "5678",
  "core-fit": "9012",
};

export async function generateMetadata({ params }: PageProps<"/login/[slug]">) {
  const { slug } = await params;
  const gym = await getGymBySlug(slug);
  return { title: gym ? `${gym.name} · Owner login` : "Owner login" };
}

export const instant = false;

export default async function GymLoginPage({ params }: PageProps<"/login/[slug]">) {
  const { slug } = await params;
  const gym = await getGymBySlug(slug);
  if (!gym) notFound();

  const demoMode =
    process.env.SHOW_DEMO_PINS === "true" ||
    (process.env.NODE_ENV !== "production" && process.env.DEMO_MODE === "true");
  const demoPin = demoMode ? DEMO_PINS[gym.slug] : undefined;
  const suspended = gym.status !== "active";

  return (
    <div className="relative flex min-h-dvh flex-1 flex-col overflow-hidden bg-zinc-950 text-white">
      <BrandStyle color={gym.brandColor} />
      <div className="brand-gradient absolute -left-32 -top-40 size-[28rem] rounded-full opacity-30 blur-3xl" />
      <div className="absolute -bottom-40 -right-32 size-[26rem] rounded-full bg-white/5 blur-3xl" />

      <header className="relative z-10 mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4 sm:px-6">
        <Link href="/login" className="inline-flex items-center gap-1.5 text-sm text-zinc-400 transition-colors hover:text-white">
          <ArrowLeft className="size-4" /> All gyms
        </Link>
        <Link href="/" className="text-sm font-medium text-zinc-400 transition-colors hover:text-white">
          GymFlow
        </Link>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 pb-12">
        <div className="w-full rounded-3xl border border-white/10 bg-white p-6 text-zinc-900 shadow-2xl shadow-black/40 sm:p-7">
          <div className="flex flex-col items-center text-center">
            <span
              className="grid size-14 place-items-center rounded-2xl text-lg font-bold text-white shadow-lg"
              style={{ backgroundColor: gym.brandColor }}
            >
              {initials(gym.name)}
            </span>
            <h1 className="mt-4 text-2xl font-semibold tracking-tight">{gym.name}</h1>
            {gym.tagline ? <p className="mt-1 text-sm text-zinc-500">{gym.tagline}</p> : null}
            {gym.address ? (
              <p className="mt-2 inline-flex items-center gap-1 text-xs text-zinc-500">
                <MapPin className="size-3.5" /> {gym.address}
              </p>
            ) : null}
          </div>

          {suspended ? (
            <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-center text-sm text-rose-700">
              This gym&apos;s workspace is currently <strong>suspended</strong>. Reminders and dashboard
              access are paused. Please contact GymFlow support.
            </div>
          ) : (
            <>
              <div className="my-6 flex items-center gap-3">
                <span className="h-px flex-1 bg-zinc-200" />
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500">
                  <ShieldCheck className="size-3.5" /> Owner PIN
                </span>
                <span className="h-px flex-1 bg-zinc-200" />
              </div>
              <PinPad slug={gym.slug} demoPin={demoPin} />
            </>
          )}
        </div>

        <div className="mt-5 flex items-center gap-2 text-xs text-zinc-500">
          <Badge variant="outline" className="border-white/10 bg-white/5 text-zinc-300">
            {gym.slug}.gymflow
          </Badge>
          <Link href={`/join/${gym.slug}`} className="underline-offset-4 hover:text-zinc-300 hover:underline">
            New member? Join here
          </Link>
        </div>
      </main>
    </div>
  );
}
