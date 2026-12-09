// lib/storefront-theme/promo-slots.ts
//
// Pure resolution rules for the appPromo placement slots. Zod-free: shared by
// the server renderer (LayoutProvider), the client chrome (ConfiguredHeader,
// Footer, Hero) and the admin editor.
//
// One appPromo section supplies the content for every slot; the placement
// only decides WHERE it renders. Resolution order per layout:
//   layoutOverrides[layout].home.promoPlacement → pages.home.promoPlacement
// Device buckets mirror visibility.ts: mobile <768px, tablet 768–1023px,
// desktop ≥1024px. Slots that cannot render inline on small screens
// (topbar/navbar/hero-side) fall back to a compact strip below the navbar
// unless the admin overrides the bucket explicitly.

import type {
  HeroVariant,
  HomeSection,
  PromoPlacement,
  PromoSlot,
  SectionVisibility,
  StorefrontThemeConfig,
} from "./model";
import { normalizeHomeLayout } from "./plan";
import { PROMO_SLOTS } from "./registry";
import { VISIBLE_EVERYWHERE } from "@/lib/storefront-home/visibility";

export type AppPromoSectionConfig = Extract<HomeSection, { type: "appPromo" }>;

export const PROMO_BUCKETS = ["mobile", "tablet", "desktop"] as const;
export type PromoBucket = (typeof PROMO_BUCKETS)[number];
export type PromoSlotsByBucket = Record<PromoBucket, PromoSlot>;

/** Where cramped slots land on small screens unless overridden. */
export const PROMO_SMALL_SCREEN_FALLBACK: PromoSlot = "below-navbar";

/** Slots that only make sense on desktop-width chrome. */
const DESKTOP_ONLY_SLOTS: ReadonlySet<PromoSlot> = new Set([
  "topbar-left",
  "topbar-right",
  "navbar-right",
]);

/** compactPosition → the chrome slot it pins the promo to. */
const COMPACT_POSITION_SLOTS = { navbar: "navbar-left", footer: "footer-brand" } as const;

/** Hero variants with a real side panel that can host the promo. */
export const HERO_SIDE_PANEL_VARIANTS: readonly HeroVariant[] = ["slider-panel", "split-promo"];

export function promoSupportsHeroSide(variant: HeroVariant | null | undefined): boolean {
  return typeof variant === "string" && (HERO_SIDE_PANEL_VARIANTS as readonly string[]).includes(variant);
}

function isPromoSlot(value: unknown): value is PromoSlot {
  return typeof value === "string" && (PROMO_SLOTS as readonly string[]).includes(value);
}

/**
 * The placement for a layout: the per-layout home override wins, else the
 * global pages.home value. Unknown slot values (hand-edited payloads) are
 * treated as "no placement" so nothing unexpected renders.
 */
export function promoPlacementForLayout(
  config: StorefrontThemeConfig | null | undefined,
  layoutId: string | null | undefined,
): PromoPlacement | null {
  if (!config) return null;
  const layout = normalizeHomeLayout(layoutId);
  const placement =
    config.layoutOverrides?.[layout]?.home?.promoPlacement ?? config.pages?.home?.promoPlacement ?? null;
  if (!placement || typeof placement !== "object") return null;
  if (!isPromoSlot(placement.slot)) return null;
  return placement;
}

/**
 * The appPromo section that feeds every slot: the layout override's list
 * first, then the global sections. Null when the draft has no app promo yet —
 * every slot then renders nothing (the admin adds one via "Add app promo").
 */
export function appPromoSectionForLayout(
  config: StorefrontThemeConfig | null | undefined,
  layoutId: string | null | undefined,
): AppPromoSectionConfig | null {
  if (!config) return null;
  const layout = normalizeHomeLayout(layoutId);
  const override = config.layoutOverrides?.[layout]?.home?.sections;
  const fromOverride = override?.find((s): s is AppPromoSectionConfig => s.type === "appPromo");
  if (fromOverride) return fromOverride;
  return config.pages?.home?.sections?.find((s): s is AppPromoSectionConfig => s.type === "appPromo") ?? null;
}

/** Effective slot for one device bucket (mobile/tablet/desktop). */
export function promoSlotForBucket(placement: PromoPlacement, bucket: PromoBucket): PromoSlot {
  const override =
    bucket === "mobile" ? placement.responsive?.mobile : bucket === "tablet" ? placement.responsive?.tablet : undefined;
  if (isPromoSlot(override)) return override;
  // compactPosition (layouts 1/3) pins the promo to a logo-adjacent chip on
  // every bucket; the chip is small enough for 280px chrome.
  const compact = placement.compactPosition ? COMPACT_POSITION_SLOTS[placement.compactPosition] : null;
  if (compact) return compact;
  const slot = placement.slot;
  if (slot === "between-sections") return "between-sections";
  if (DESKTOP_ONLY_SLOTS.has(slot) && bucket !== "desktop") return PROMO_SMALL_SCREEN_FALLBACK;
  return slot;
}

/**
 * Effective slot per bucket. When `heroVariant` is supplied, a "hero-side"
 * slot on a hero without a side panel degrades to "above-hero" — pass the
 * rendered hero's variant (or null when no hero renders) for correct masks.
 */
export function promoSlotsForLayout(
  config: StorefrontThemeConfig | null | undefined,
  layoutId: string | null | undefined,
  heroVariant?: HeroVariant | null,
  opts?: { heroSideWrap?: boolean },
): PromoSlotsByBucket | null {
  const placement = promoPlacementForLayout(config, layoutId);
  if (!placement) return null;
  const slots: PromoSlotsByBucket = {
    mobile: promoSlotForBucket(placement, "mobile"),
    tablet: promoSlotForBucket(placement, "tablet"),
    desktop: promoSlotForBucket(placement, "desktop"),
  };
  if (heroVariant !== undefined) {
    for (const bucket of PROMO_BUCKETS) {
      if (slots[bucket] !== "hero-side") continue;
      // No hero at all → nothing to sit beside, degrade to above-hero.
      // heroSideWrap (non-embedded heroes) lets ANY hero variant host the
      // promo via a responsive grid wrapper, so only panel-less variants
      // degrade when wrapping is unavailable (e.g. layout_3's embedded hero).
      if (heroVariant === null || (!opts?.heroSideWrap && !promoSupportsHeroSide(heroVariant))) {
        slots[bucket] = "above-hero";
      }
    }
  }
  return slots;
}

/** Buckets where `slot` is the effective slot (before visibility gating). */
export function promoSlotMask(slots: PromoSlotsByBucket, slot: PromoSlot): SectionVisibility {
  return {
    mobile: slots.mobile === slot,
    tablet: slots.tablet === slot,
    desktop: slots.desktop === slot,
  };
}

function mergeVisibility(base: SectionVisibility, extra: SectionVisibility | undefined): SectionVisibility {
  if (!extra) return base;
  return {
    mobile: base.mobile && extra.mobile !== false,
    tablet: base.tablet && extra.tablet !== false,
    desktop: base.desktop && extra.desktop !== false,
  };
}

/**
 * The appPromo section as it should render INSIDE the home sections array.
 * Returns null when the placement claims the promo for chrome slots on every
 * bucket (or disables it) — the section is then skipped in-flow to avoid a
 * duplicate. With no placement the section is returned untouched.
 */
export function promoFlowSection(
  section: AppPromoSectionConfig,
  config: StorefrontThemeConfig | null | undefined,
  layoutId: string | null | undefined,
): AppPromoSectionConfig | null {
  const placement = promoPlacementForLayout(config, layoutId);
  if (!placement) return section;
  if (placement.enabled === false) return null;
  const slots = promoSlotsForLayout(config, layoutId);
  if (!slots) return section;

  const between = promoSlotMask(slots, "between-sections");
  const allowed = mergeVisibility(between, placement.visibility);
  const current = { ...VISIBLE_EVERYWHERE, ...(section.visibility ?? {}) };
  const merged: SectionVisibility = {
    mobile: current.mobile && allowed.mobile,
    tablet: current.tablet && allowed.tablet,
    desktop: current.desktop && allowed.desktop,
  };
  if (!merged.mobile && !merged.tablet && !merged.desktop) return null;
  if (merged.mobile === current.mobile && merged.tablet === current.tablet && merged.desktop === current.desktop) {
    return section;
  }
  return { ...section, visibility: merged };
}
