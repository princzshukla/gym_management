import Link from "next/link";
import { notFound } from "next/navigation";
import { Dumbbell, MapPin } from "lucide-react";
import { BrandStyle } from "@/components/brand-style";
import { getGymBySlug, getPlans } from "@/lib/tenant";
import { contrastText, initials } from "@/lib/utils";
import { JoinForm } from "./join-form";

export async function generateMetadata({ params }: PageProps<"/join/[slug]">) {
  const { slug } = await params;
  const gym = await getGymBySlug(slug);
  return {
    title: gym ? `Join ${gym.name}` : "Join a gym",
    description: gym?.tagline ?? "Become a member in under a minute.",
  };
}

export const instant = false;

export default async function JoinPage({ params }: PageProps<"/join/[slug]">) {
  const { slug } = await params;
  const gym = await getGymBySlug(slug);
  if (!gym) notFound();

  const plans = gym.status === "active" ? await getPlans(gym.id) : [];
  const fg = contrastText(gym.brandColor);

  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-[#f5f4f0]">
      <BrandStyle color={gym.brandColor} />

      {/* Branded cover */}
      <div className="brand-gradient relative overflow-hidden text-white">
        <div className="absolute -right-16 -top-20 size-64 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -bottom-24 left-10 size-56 rounded-full bg-black/10 blur-2xl" />
        <div className="relative mx-auto w-full max-w-lg px-4 pb-14 pt-10 sm:px-6">
          <div className="flex items-center justify-between">
            <span
              className="inline-flex items-center gap-1.5 rounded-full bg-black/15 px-3 py-1 text-xs font-medium"
              style={{ color: fg }}
            >
              <Dumbbell className="size-3.5" /> Member check-in
            </span>
            <span className="text-xs font-medium text-white/70">Powered by GymFlow</span>
          </div>
          <div className="mt-8 flex items-center gap-4">
            <span
              className="grid size-16 shrink-0 place-items-center rounded-2xl bg-white/20 text-xl font-bold backdrop-blur"
              style={{ color: fg }}
            >
              {initials(gym.name)}
            </span>
            <div className="min-w-0">
              <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">{gym.name}</h1>
              {gym.tagline ? <p className="mt-1 text-sm text-white/85">{gym.tagline}</p> : null}
            </div>
          </div>
          {gym.address ? (
            <p className="mt-4 inline-flex items-center gap-1.5 text-sm text-white/80">
              <MapPin className="size-4" /> {gym.address}
            </p>
          ) : null}
        </div>
      </div>

      <main className="mx-auto -mt-8 w-full max-w-lg flex-1 px-4 pb-12 sm:px-6">
        {gym.status !== "active" ? (
          <div className="rounded-3xl border border-zinc-200 bg-white p-8 text-center shadow-xl shadow-zinc-900/5">
            <h2 className="text-xl font-semibold tracking-tight">Registrations are paused</h2>
            <p className="mt-2 text-sm text-zinc-600">
              {gym.name} is not accepting online registrations right now. Please speak to the front desk.
            </p>
          </div>
        ) : plans.length === 0 ? (
          <div className="rounded-3xl border border-zinc-200 bg-white p-8 text-center shadow-xl shadow-zinc-900/5">
            <h2 className="text-xl font-semibold tracking-tight">Plans coming soon</h2>
            <p className="mt-2 text-sm text-zinc-600">
              {gym.name} hasn&apos;t published membership plans yet. Please check back shortly.
            </p>
          </div>
        ) : (
          <JoinForm
            slug={gym.slug}
            gymName={gym.name}
            plans={plans.map((p) => ({
              id: p.id,
              name: p.name,
              durationMonths: p.durationMonths,
              price: p.price,
              description: p.description,
            }))}
          />
        )}

        <p className="mt-6 text-center text-xs text-zinc-500">
          Already a member?{" "}
          <Link href={`/login/${gym.slug}`} className="font-medium text-zinc-700 underline-offset-4 hover:underline">
            Owner login
          </Link>
        </p>
      </main>
    </div>
  );
}
