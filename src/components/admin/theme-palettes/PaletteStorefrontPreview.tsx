"use client";

// components/admin/theme-palettes/PaletteStorefrontPreview.tsx
//
// Realistic storefront preview for the Global Color Palette page. Reuses the
// exact /storefront-preview iframe + ThemePreviewRail / StorefrontPreviewModal
// stack from the theme editors: the canvas renders the real homepage (header,
// hero, categories, product sections, footer) with live data, and the selected
// palette's resolved tokens are streamed over the same postMessage protocol so
// every themed surface reflects the palette before it is applied.

import { useMemo, useState } from "react";
import ThemePreviewRail from "@/components/admin/theme-manager/ThemePreviewRail";
import StorefrontPreviewModal from "@/components/admin/theme-manager/StorefrontPreviewModal";
import { getDefaultStorefrontThemeConfig } from "@/lib/storefront-theme/defaults";
import type { ResolvedPaletteTokens } from "@/lib/palette/tokens";

export function PaletteStorefrontPreview({ tokens }: { tokens: ResolvedPaletteTokens }) {
  const [open, setOpen] = useState(false);
  // The palette page has no layout draft — the default config lets the canvas
  // render today's live homepage structure (it resolves the published layout
  // and legacy section list itself) with only the colors overridden.
  const draft = useMemo(() => getDefaultStorefrontThemeConfig(), []);

  return (
    <>
      <ThemePreviewRail
        draft={draft}
        paletteTokens={tokens}
        badge="Palette — not applied"
        title="Storefront preview"
        onOpenFull={() => setOpen(true)}
      />
      <StorefrontPreviewModal
        open={open}
        onClose={() => setOpen(false)}
        draft={draft}
        paletteTokens={tokens}
        badge="Palette — not live"
      />
    </>
  );
}
