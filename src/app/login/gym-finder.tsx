"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { slugify } from "@/lib/utils";

export function GymFinder({
  gyms,
}: {
  gyms: { name: string; slug: string }[];
}) {
  const router = useRouter();
  const [value, setValue] = useState("");

  function go(e: React.FormEvent) {
    e.preventDefault();
    const raw = value.trim();
    if (!raw) return;
    const exact = gyms.find(
      (g) => g.slug === raw.toLowerCase() || g.name.toLowerCase() === raw.toLowerCase(),
    );
    const slug = exact ? exact.slug : slugify(raw);
    if (slug) router.push(`/login/${slug}`);
  }

  return (
    <form onSubmit={go} className="flex gap-2 rounded-2xl border border-zinc-200 bg-white p-2 shadow-sm">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
        <Input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Find your gym by name or code…"
          className="border-0 pl-9 shadow-none focus-visible:ring-0"
          aria-label="Gym name or code"
        />
      </div>
      <Button type="submit" variant="brand">
        Continue <ArrowRight />
      </Button>
    </form>
  );
}
