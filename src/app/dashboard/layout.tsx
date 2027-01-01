import { redirect } from "next/navigation";
import { getOwnerGym } from "@/lib/auth";
import { BrandStyle } from "@/components/brand-style";
import { logout } from "./actions";
import { MobileBottomNav, MobileTopBar, Sidebar, SuspendedScreen } from "./shell";

export const instant = false;

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const gym = await getOwnerGym();
  if (!gym) redirect("/login");

  const summary = {
    name: gym.name,
    slug: gym.slug,
    brandColor: gym.brandColor,
    ownerName: gym.ownerName,
    ownerPhone: gym.ownerPhone,
  };

  if (gym.status !== "active") {
    return <SuspendedScreen gym={summary} logoutAction={logout} />;
  }

  return (
    <div className="min-h-dvh bg-[#f5f4f0] lg:grid lg:grid-cols-[256px_minmax(0,1fr)]">
      <BrandStyle color={gym.brandColor} />
      <Sidebar gym={summary} logoutAction={logout} />
      <div className="flex min-w-0 flex-col">
        <MobileTopBar gym={summary} logoutAction={logout} />
        <main className="flex-1 px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8">{children}</main>
      </div>
      <MobileBottomNav />
    </div>
  );
}
