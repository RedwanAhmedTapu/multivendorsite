// components/storefront-home/AppPromoSlot.tsx
//
// Registry-driven renderer for the appPromo placement slots. Isomorphic (no
// "use client"): the same component mounts inside the client chrome
// (ConfiguredHeader, Footer, Hero side panel) and the server home renderer
// (LayoutProvider). It resolves the placement for the active layout, finds
// the appPromo section that supplies the content, and renders ONLY the
// approved AppPromoSection bodies — never arbitrary markup.
//
// Each mount asks for one slot; the component shows itself only on the device
// buckets whose effective slot matches (see lib/storefront-theme/promo-slots).
// Unknown/disabled placements render nothing.

import AppPromoSection, { AppPromoCompact, AppPromoSideCard } from "./AppPromoSection";
import AppPromoChip from "./AppPromoChip";
import {
  appPromoSectionForLayout,
  promoPlacementForLayout,
  promoSlotMask,
  promoSlotsForLayout,
  type AppPromoSectionConfig,
} from "@/lib/storefront-theme/promo-slots";
import { sectionEnabled } from "@/lib/storefront-home/sections";
import { visibilityClass } from "@/lib/storefront-home/visibility";
import { normalizeHomeLayout } from "@/lib/storefront-theme/plan";
import type {
  ContainerWidth,
  HeroVariant,
  PromoSlot,
  SectionVisibility,
  StorefrontThemeConfig,
} from "@/lib/storefront-theme/model";

/** Slots rendered as an inline chip inside header/navbar/footer chrome. */
const INLINE_SLOTS: ReadonlySet<PromoSlot> = new Set([
  "topbar-left",
  "topbar-right",
  "navbar-right",
]);
/** Slots rendered as the minimal QR chip beside a logo (compactPosition). */
const CHIP_SLOTS: ReadonlySet<PromoSlot> = new Set(["navbar-left", "footer-brand"]);
/** Slots rendered as a full-width strip (AppPromoSection block). */
const STRIP_SLOTS: ReadonlySet<PromoSlot> = new Set([
  "below-topbar",
  "below-navbar",
  "above-hero",
  "below-hero",
  "footer-top",
  "footer-bottom",
]);
/** Strips that collapse to the compact single-row body on mobile. */
const COMPACT_ON_MOBILE_SLOTS: ReadonlySet<PromoSlot> = new Set(["below-topbar", "below-navbar"]);

function anyVisible(vis: SectionVisibility): boolean {
  return vis.mobile || vis.tablet || vis.desktop;
}

function HeroSidePanel({ section }: { section: AppPromoSectionConfig }) {
  return (
    <div className="h-full min-h-0">
      <AppPromoSideCard section={section} />
    </div>
  );
}

export default function AppPromoSlot({
  theme,
  layoutId,
  slot,
  containerWidth = "standard",
  heroVariant,
  heroSideWrap = false,
  className,
}: {
  theme: StorefrontThemeConfig | null | undefined;
  layoutId?: string | null;
  slot: PromoSlot;
  containerWidth?: ContainerWidth;
  /** Rendered hero variant — lets "hero-side" degrade to "above-hero". */
  heroVariant?: HeroVariant | null;
  /**
   * True when the caller wraps panel-less hero variants in a responsive
   * grid (LayoutProvider/preview for layout_1/2). Keeps "hero-side" live for
   * every variant; embedded heroes (layout_3) leave it false.
   */
  heroSideWrap?: boolean;
  className?: string;
}) {
  const layout = normalizeHomeLayout(layoutId);
  const placement = promoPlacementForLayout(theme, layout);
  const section = appPromoSectionForLayout(theme, layout);
  if (!placement || !section || placement.enabled === false) return null;
  if (!sectionEnabled(section)) return null;

  const slots = promoSlotsForLayout(theme, layout, heroVariant, { heroSideWrap });
  if (!slots) return null;

  // Buckets where this mount is the effective slot, gated by the placement's
  // per-device visibility AND the section's own visibility.
  const mask = promoSlotMask(slots, slot);
  const pv = placement.visibility;
  const sv = section.visibility;
  const effective: SectionVisibility = {
    mobile: mask.mobile && pv?.mobile !== false && sv?.mobile !== false,
    tablet: mask.tablet && pv?.tablet !== false && sv?.tablet !== false,
    desktop: mask.desktop && pv?.desktop !== false && sv?.desktop !== false,
  };
  if (!anyVisible(effective)) return null;

  const extra = className ? ` ${className}` : "";

  if (slot === "hero-side") {
    const cls = visibilityClass(effective, "block") || "block";
    return (
      <div className={`${cls}${extra}`} data-fm-promo-slot={slot}>
        <HeroSidePanel section={section} />
      </div>
    );
  }

  if (CHIP_SLOTS.has(slot)) {
    const cls = visibilityClass(effective, "flex") || "flex";
    return (
      <div className={`${cls}${extra}`} data-fm-promo-slot={slot}>
        <AppPromoChip section={section} />
      </div>
    );
  }

  if (INLINE_SLOTS.has(slot)) {
    const cls = visibilityClass(effective, "flex") || "flex";
    return (
      <div className={`${cls}${extra}`} data-fm-promo-slot={slot}>
        <AppPromoCompact section={section} />
      </div>
    );
  }

  if (STRIP_SLOTS.has(slot)) {
    const cls = visibilityClass(effective, "block") || "block";
    return (
      <div className={`${cls}${extra}`} data-fm-promo-slot={slot}>
        <AppPromoSection
          section={section}
          containerWidth={containerWidth}
          compactOnMobile={COMPACT_ON_MOBILE_SLOTS.has(slot)}
        />
      </div>
    );
  }

  // "between-sections" has no chrome mount — the sections array renders it.
  return null;
}
