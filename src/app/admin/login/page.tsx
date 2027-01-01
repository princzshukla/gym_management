import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { getAdminSession } from "@/lib/auth";
import { AdminLoginForm } from "./login-form";

export const metadata = { title: "Super admin login" };

export const instant = false;

export default async function AdminLoginPage() {
  const session = await getAdminSession();
  if (session) redirect("/admin");

  const demoMode =
    process.env.NODE_ENV !== "production" &&
    (process.env.ADMIN_DEMO_MODE === "true" ||
      (process.env.ADMIN_DEMO_MODE === undefined && process.env.DEMO_MODE === "true"));

  return (
    <div className="relative flex min-h-dvh flex-1 flex-col overflow-hidden bg-zinc-950 text-white">
      <div className="absolute -left-24 -top-32 size-[26rem] rounded-full bg-indigo-600/30 blur-3xl" />
      <div className="absolute -bottom-32 -right-24 size-[24rem] rounded-full bg-orange-500/20 blur-3xl" />

      <header className="relative z-10 mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-zinc-400 transition-colors hover:text-white">
          <ArrowLeft className="size-4" /> Back to site
        </Link>
        <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-zinc-300">
          GymFlow Admin
        </span>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 pb-14">
        <div className="w-full rounded-3xl border border-white/10 bg-white p-6 text-zinc-900 shadow-2xl shadow-black/40 sm:p-7">
          <div className="flex flex-col items-center text-center">
            <span className="grid size-14 place-items-center rounded-2xl bg-zinc-900 text-white shadow-lg">
              <ShieldCheck className="size-7" />
            </span>
            <h1 className="mt-4 text-2xl font-semibold tracking-tight">Super admin</h1>
            <p className="mt-1 text-sm text-zinc-500">
              Platform control room. Only for the GymFlow operator.
            </p>
          </div>
          <div className="mt-6">
            <AdminLoginForm demoMode={demoMode} />
          </div>
        </div>
      </main>
    </div>
  );
}
