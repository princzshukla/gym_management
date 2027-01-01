"use client";

import { useActionState, useEffect, useRef } from "react";
import { Loader2, LogIn, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { adminLogin, type AdminLoginState } from "./actions";

export function AdminLoginForm({ demoMode }: { demoMode: boolean }) {
  const [state, formAction, pending] = useActionState<AdminLoginState, FormData>(adminLogin, null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (demoMode && formRef.current) {
      const email = formRef.current.elements.namedItem("email") as HTMLInputElement | null;
      const password = formRef.current.elements.namedItem("password") as HTMLInputElement | null;
      if (email && password && !email.value && !password.value) {
        email.value = "admin@gymflow.local";
        password.value = "admin123";
      }
    }
  }, [demoMode]);

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      <Field label="Admin email" htmlFor="admin-email">
        <Input id="admin-email" name="email" type="email" placeholder="admin@gymflow.local" autoComplete="username" required />
      </Field>
      <Field label="Password" htmlFor="admin-password">
        <Input id="admin-password" name="password" type="password" placeholder="••••••••" autoComplete="current-password" required />
      </Field>
      {state?.error ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700" role="alert">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" variant="default" size="lg" className="h-12 w-full text-[15px]" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <LogIn />}
        {pending ? "Signing in…" : "Enter admin panel"}
      </Button>
      {demoMode ? (
        <p className="flex items-center justify-center gap-1.5 text-xs text-zinc-500">
          <Sparkles className="size-3.5" /> Demo credentials prefilled · admin@gymflow.local / admin123
        </p>
      ) : null}
    </form>
  );
}
