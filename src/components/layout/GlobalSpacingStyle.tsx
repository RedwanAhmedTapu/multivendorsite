// components/layout/GlobalSpacingStyle.tsx
//
// Emits the GLOBAL level of the published spacing grid (`layout.grid`) as a
// `:root` <style> block so `var(--fm-grid-*)` resolves on every storefront
// page — product pages, cart, footer chrome — not just the homepage.
//
// Cascade note: this tag sits in <head> (app/layout.tsx). The homepage's
// LayoutProvider emits a second, layout-resolved grid (global + the active
// layout's `layoutOverrides.*.home.grid`) deeper in the body; at equal
// `:root` specificity the later tag wins for that page render, and it is
// removed on client-side navigation so other pages fall back to these
// global values. With no published theme / no grid this renders nothing.

import type { StorefrontThemeConfig } from "@/lib/storefront-theme/model";
import { gridCssVars, resolveLayoutGrid } from "@/lib/storefront-home/spacing";

export default function GlobalSpacingStyle({
  theme,
}: {
  theme: StorefrontThemeConfig | null | undefined;
}) {
  const css = gridCssVars(resolveLayoutGrid(theme, null));
  if (!css) return null;
  return <style id="fm-spacing-grid" dangerouslySetInnerHTML={{ __html: css }} />;
}
