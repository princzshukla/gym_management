"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Delete, Loader2, LockKeyhole, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { loginWithPin, type LoginState } from "./actions";

const MAX_LEN = 6;

export function PinPad({ slug, demoPin }: { slug: string; demoPin?: string }) {
  const [pin, setPin] = useState("");
  const [state, formAction, pending] = useActionState<LoginState, FormData>(loginWithPin, null);
  const lastError = useRef<string | undefined>(undefined);

  // Clear the entered PIN whenever a new error arrives.
  useEffect(() => {
    if (state?.error && state.error !== lastError.current) {
      lastError.current = state.error;
      setPin("");
    }
  }, [state]);

  // Physical keyboard support for laptops/desktops.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (pending) return;
      if (/^[0-9]$/.test(e.key) && pin.length < MAX_LEN) {
        setPin((p) => (p.length < MAX_LEN ? p + e.key : p));
      } else if (e.key === "Backspace") {
        setPin((p) => p.slice(0, -1));
      } else if (e.key === "Escape") {
        setPin("");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pin.length, pending]);

  function press(digit: string) {
    if (pending) return;
    setPin((p) => (p.length < MAX_LEN ? p + digit : p));
  }

  const canSubmit = pin.length >= 4 && !pending;

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="pin" value={pin} />

      {/* PIN dots */}
      <div className="flex flex-col items-center">
        <div
          className={`flex h-14 items-center justify-center gap-3 rounded-2xl border bg-zinc-50 px-6 transition-colors ${
            state?.error ? "border-rose-300 bg-rose-50" : "border-zinc-200"
          }`}
          aria-label={`${pin.length} of ${MAX_LEN} digits entered`}
        >
          {pin.length === 0 ? (
            <span className="text-sm text-zinc-400">Enter your 4–6 digit PIN</span>
          ) : (
            Array.from({ length: MAX_LEN }).map((_, i) => (
              <span
                key={i}
                className={`size-3 rounded-full transition-all ${
                  i < pin.length
                    ? state?.error
                      ? "scale-110 bg-rose-500"
                      : "scale-110 bg-[var(--brand)]"
                    : "bg-zinc-300"
                } ${i >= 4 && i >= pin.length ? "opacity-30" : ""}`}
              />
            ))
          )}
        </div>
        <p className="mt-2 h-5 text-xs font-medium text-rose-600" role="alert">
          {state?.error ?? ""}
        </p>
      </div>

      {/* Keypad */}
      <div className="grid grid-cols-3 gap-2">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => press(d)}
            className="h-14 rounded-2xl border border-zinc-200 bg-white text-xl font-semibold text-zinc-800 shadow-[0_1px_1px_rgba(16,24,40,0.04)] transition-all hover:border-zinc-300 hover:bg-zinc-50 active:scale-95 disabled:opacity-50"
            disabled={pending}
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setPin("")}
          className="h-14 rounded-2xl text-xs font-semibold uppercase tracking-wide text-zinc-500 transition-colors hover:bg-zinc-100 active:scale-95"
          disabled={pending || pin.length === 0}
        >
          Clear
        </button>
        <button
          type="button"
          onClick={() => press("0")}
          className="h-14 rounded-2xl border border-zinc-200 bg-white text-xl font-semibold text-zinc-800 shadow-[0_1px_1px_rgba(16,24,40,0.04)] transition-all hover:border-zinc-300 hover:bg-zinc-50 active:scale-95 disabled:opacity-50"
          disabled={pending}
        >
          0
        </button>
        <button
          type="button"
          onClick={() => setPin((p) => p.slice(0, -1))}
          className="grid h-14 place-items-center rounded-2xl text-zinc-500 transition-colors hover:bg-zinc-100 active:scale-95 disabled:opacity-40"
          disabled={pending || pin.length === 0}
          aria-label="Delete last digit"
        >
          <Delete className="size-5" />
        </button>
      </div>

      <Button type="submit" variant="brand" size="lg" className="h-12 w-full text-[15px]" disabled={!canSubmit}>
        {pending ? (
          <>
            <Loader2 className="animate-spin" /> Checking PIN…
          </>
        ) : (
          <>
            <LockKeyhole /> Unlock dashboard
          </>
        )}
      </Button>

      {demoPin ? (
        <button
          type="button"
          onClick={() => setPin(demoPin)}
          className="mx-auto flex items-center gap-1.5 rounded-full border border-dashed border-zinc-300 px-3 py-1 text-xs text-zinc-500 transition-colors hover:border-zinc-400 hover:text-zinc-700"
        >
          <Sparkles className="size-3.5" /> Demo mode · tap to fill PIN {demoPin}
        </button>
      ) : null}
    </form>
  );
}
