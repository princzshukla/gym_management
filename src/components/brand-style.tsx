import { contrastText } from "@/lib/utils";

/** Inject per-gym CSS brand variables. Colour is validated to avoid CSS injection. */
export function BrandStyle({ color }: { color: string }) {
  const safe = /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#f97316";
  return (
    <style
      dangerouslySetInnerHTML={{
        __html: `:root{--brand:${safe};--brand-foreground:${contrastText(safe)};}`,
      }}
    />
  );
}
