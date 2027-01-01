"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import {
  MobileBottomNav,
  MobileSidebarDialog,
  MobileTopBar,
  Sidebar,
} from "./shell";

type GymSummary = {
  name: string;
  slug: string;
  brandColor: string;
  ownerName: string;
  ownerPhone: string;
};

function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      key={pathname}
      initial={reduceMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function DashboardFrame({
  gym,
  logoutAction,
  children,
}: {
  gym: GymSummary;
  logoutAction: () => Promise<void>;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div
      className={`min-h-dvh bg-[#f5f4f0] lg:grid ${
        collapsed ? "lg:grid-cols-[76px_minmax(0,1fr)]" : "lg:grid-cols-[256px_minmax(0,1fr)]"
      }`}
    >
      <Sidebar
        gym={gym}
        logoutAction={logoutAction}
        collapsed={collapsed}
        onToggle={() => setCollapsed((value) => !value)}
      />
      <div className="flex min-w-0 flex-col">
        <MobileTopBar
          gym={gym}
          logoutAction={logoutAction}
          onOpenMenu={() => setMobileMenuOpen(true)}
        />
        <main className="flex-1 px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8">
          <PageTransition>{children}</PageTransition>
        </main>
      </div>
      <MobileBottomNav />
      <MobileSidebarDialog
        gym={gym}
        logoutAction={logoutAction}
        open={mobileMenuOpen}
        onOpenChange={setMobileMenuOpen}
      />
    </div>
  );
}
