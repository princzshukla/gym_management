import { redirect } from "next/navigation";
import { getOwnerGym } from "@/lib/auth";
import { BrandStyle } from "@/components/brand-style";
import { logout } from "./actions";
import { DashboardFrame } from "./dashboard-frame";
import { SuspendedScreen } from "./shell";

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
    <>
      <BrandStyle color={gym.brandColor} />
      <DashboardFrame gym={summary} logoutAction={logout}>
        {children}
      </DashboardFrame>
    </>
  );
}
