import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { ArrowLeft, Dumbbell, MessageCircle, QrCode, Sparkles } from "lucide-react";
import { BrandStyle } from "@/components/brand-style";
import { getGymBySlug, getPlans } from "@/lib/tenant";
import { formatINR, initials } from "@/lib/utils";
import { PrintButton } from "./print-button";

export async function generateMetadata({ params }: PageProps<"/standee/[slug]">) {
  const { slug } = await params;
  const gym = await getGymBySlug(slug);
  return { title: gym ? `${gym.name} · QR Standee` : "QR Standee" };
}

export const instant = false;

export default async function StandeePage({ params }: PageProps<"/standee/[slug]">) {
  const { slug } = await params;
  const gym = await getGymBySlug(slug);
  if (!gym) notFound();
  const plans = await getPlans(gym.id);

  const appUrl = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const joinUrl = `${appUrl}/join/${gym.slug}`;
  const qrDataUrl = await QRCode.toDataURL(joinUrl, {
    width: 720,
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#0b0b0f", light: "#ffffff" },
  });

  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-zinc-100 py-8 print:bg-white print:py-0">
      <BrandStyle color={gym.brandColor} />

      <div className="no-print mx-auto mb-5 flex w-full max-w-md items-center justify-between px-4">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-zinc-900"
        >
          <ArrowLeft className="size-4" /> Dashboard
        </Link>
        <PrintButton />
      </div>

      {/* Poster */}
      <div className="mx-auto w-full max-w-md px-4 print:max-w-[190mm] print:px-0">
        <div className="brand-gradient relative overflow-hidden rounded-[2rem] p-2 shadow-2xl shadow-zinc-900/20 print:rounded-none print:shadow-none">
          <div className="absolute -right-16 -top-16 size-56 rounded-full bg-white/10 blur-2xl" />
          <div className="relative rounded-[1.6rem] bg-white px-6 pb-8 pt-8 text-center sm:px-8">
            <div className="flex items-center justify-center gap-2.5">
              <span
                className="grid size-10 place-items-center rounded-xl text-sm font-bold text-white"
                style={{ backgroundColor: gym.brandColor }}
              >
                {initials(gym.name)}
              </span>
              <span className="text-sm font-semibold uppercase tracking-[0.18em] text-zinc-500">
                Member check-in
              </span>
            </div>

            <h1 className="mt-5 text-3xl font-semibold tracking-tight text-zinc-950">{gym.name}</h1>
            {gym.tagline ? <p className="mt-1.5 text-sm text-zinc-500">{gym.tagline}</p> : null}

            <div className="relative mx-auto mt-6 w-fit rounded-3xl border-4 border-zinc-950 bg-white p-3 shadow-lg">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrDataUrl} alt={`QR code to join ${gym.name}`} className="size-56 sm:size-64" />
              <span className="absolute -right-3 -top-3 grid size-10 place-items-center rounded-full bg-zinc-950 text-white shadow-md">
                <QrCode className="size-5" />
              </span>
            </div>

            <p className="mt-5 text-2xl font-semibold tracking-tight text-zinc-950">
              Scan to join in 30 seconds
            </p>
            <p className="mx-auto mt-1.5 max-w-xs text-sm leading-relaxed text-zinc-500">
              Point your phone camera at the code, pick a plan and you&apos;re in. No app to download.
            </p>

            {plans.length > 0 ? (
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {plans.slice(0, 4).map((p) => (
                  <span
                    key={p.id}
                    className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700"
                  >
                    {p.name} · {formatINR(p.price)}
                  </span>
                ))}
              </div>
            ) : null}

            <div className="mt-6 grid grid-cols-3 gap-2 border-t border-zinc-100 pt-5 text-left">
              {[
                { icon: QrCode, title: "Scan", text: "with your camera" },
                { icon: Sparkles, title: "Pick a plan", text: "choose what fits" },
                { icon: MessageCircle, title: "Get reminders", text: "on WhatsApp" },
              ].map((s) => (
                <div key={s.title} className="rounded-xl bg-zinc-50 p-2.5">
                  <s.icon className="size-4 brand-text" />
                  <p className="mt-1.5 text-xs font-semibold text-zinc-900">{s.title}</p>
                  <p className="text-[11px] leading-snug text-zinc-500">{s.text}</p>
                </div>
              ))}
            </div>

            <p className="mt-6 break-all font-mono text-[11px] text-zinc-400">{joinUrl.replace(/^https?:\/\//, "")}</p>
          </div>
        </div>

        <p className="no-print mt-4 flex items-center justify-center gap-1.5 text-center text-xs text-zinc-500">
          <Dumbbell className="size-3.5" /> Print this page and place it at your front desk.
        </p>
      </div>
    </div>
  );
}
