// lib/storefront-home/hero.ts
//
// Pure rules for the config-driven homepage hero (Phase 2, Step B). Zod-free:
// imported by the server renderer, the admin editor and node tests.
//
// Fallback contract: a config with no `hero` section returns a null plan and
// the homepage keeps rendering today's <HeroSlider /> untouched. Banner data
// itself is NOT part of the config — the variants only change presentation.
// An invalid variant / height / interval falls back to today's value instead
// of crashing.

import type { HeroHeight, HeroVariant, HomeLayout, HomeSection, SectionVisibility, StorefrontThemeConfig } from "@/lib/storefront-theme/model";
import { HERO_HEIGHTS, HERO_VARIANTS, HOME_LAYOUTS, SECTION_REGISTRY } from "@/lib/storefront-theme/registry";
import { normalizeItemId } from "@/lib/storefront-theme/ids";
import { VISIBLE_EVERYWHERE } from "./visibility";

export type HeroSection = Extract<HomeSection, { type: "hero" }>;

export const DEFAULT_HERO_VARIANT: HeroVariant = "slider-panel";
export const DEFAULT_HERO_HEIGHT: HeroHeight = "standard";
export const DEFAULT_HERO_INTERVAL_MS = 5000;
export const HERO_SECTION_ID = "home-hero";

export function defaultHeroVariantForLayout(layoutType?: string | null): HeroVariant {
  if (layoutType === "layout_1") return "rounded-banner";
  if (layoutType === "layout_3") return "split-promo";
  return "slider-panel";
}

export function isHeroVariant(value: unknown): value is HeroVariant {
  return typeof value === "string" && (HERO_VARIANTS as readonly string[]).includes(value);
}

export function isHeroHeight(value: unknown): value is HeroHeight {
  return typeof value === "string" && (HERO_HEIGHTS as readonly string[]).includes(value);
}

export function resolveHeroInterval(value: unknown): number {
  return typeof value === "number" && Number.isInteger(value) && value >= 2000 && value <= 10000
    ? value
    : DEFAULT_HERO_INTERVAL_MS;
}

export function findHeroSection(
  config: StorefrontThemeConfig | null | undefined,
  layoutType?: string | null,
): HeroSection | null {
  if (!config) return null;
  if (typeof layoutType === "string" && (HOME_LAYOUTS as readonly string[]).includes(layoutType)) {
    const overrideSections = config.layoutOverrides?.[layoutType as HomeLayout]?.home?.sections;
    if (Array.isArray(overrideSections)) {
      const hit = overrideSections.find((section) => section.type === "hero") as HeroSection | undefined;
      if (hit) return hit;
    }
  }
  const sections = config.pages?.home?.sections;
  if (!Array.isArray(sections)) return null;
  return (sections.find((section) => section.type === "hero") as HeroSection | undefined) ?? null;
}

export interface ConfiguredHero {
  variant: HeroVariant;
  autoplay: boolean;
  intervalMs: number;
  arrows: boolean;
  dots: boolean;
  height: HeroHeight;
  visibility: SectionVisibility;
}

/** null → today's hero; "hidden" → the published config switched it off. */
export type HeroPlan =
  | { mode: "configured"; hero: ConfiguredHero }
  | { mode: "hidden" }
  | null;

export function resolveHeroPlan(
  config: StorefrontThemeConfig | null | undefined,
  layoutType?: string | null,
): HeroPlan {
  const section = findHeroSection(config, layoutType);
  if (!section) return null;
  const hero = heroFromSection(section);
  return hero ? { mode: "configured", hero } : { mode: "hidden" };
}

/** The section itself → its render settings; null when switched off / invisible. */
export function heroFromSection(section: HeroSection): ConfiguredHero | null {
  const visibility = { ...VISIBLE_EVERYWHERE, ...(section.visibility ?? {}) };
  if (section.enabled === false || !(visibility.mobile || visibility.tablet || visibility.desktop)) {
    return null;
  }

  const settings = section.settings ?? { autoplay: true, intervalMs: DEFAULT_HERO_INTERVAL_MS };
  return {
    variant: isHeroVariant(section.variant) ? section.variant : DEFAULT_HERO_VARIANT,
    autoplay: settings.autoplay !== false,
    intervalMs: resolveHeroInterval(settings.intervalMs),
    arrows: settings.arrows !== false,
    dots: settings.dots !== false,
    height: isHeroHeight(settings.height) ? settings.height : DEFAULT_HERO_HEIGHT,
    visibility,
  };
}

// ── editor transforms (pure, return new arrays) ────────────────────────────

export function createHeroSection(existing: HeroSection[] = [], layoutType?: string | null): HeroSection {
  const taken = new Set(existing.map((section) => section.id));
  return {
    id: normalizeItemId(HERO_SECTION_ID, taken),
    type: "hero",
    variant: layoutType ? defaultHeroVariantForLayout(layoutType) : DEFAULT_HERO_VARIANT,
    enabled: true,
    visibility: { ...VISIBLE_EVERYWHERE },
    settings: {
      autoplay: true,
      intervalMs: DEFAULT_HERO_INTERVAL_MS,
      arrows: true,
      dots: true,
      height: layoutType === "layout_3" ? "compact" : DEFAULT_HERO_HEIGHT,
    },
  };
}

/** Append the default hero section unless one already exists (identity kept). */
export function withHeroSection(config: StorefrontThemeConfig, layoutType?: string | null): StorefrontThemeConfig {
  if (findHeroSection(config)) return config;
  const sections = config.pages.home.sections;
  const existing = sections.filter((section): section is HeroSection => section.type === "hero");
  const footerIndex = sections.findIndex((section) => section.type === "footer");
  const next = [...sections];
  next.splice(footerIndex < 0 ? next.length : footerIndex, 0, createHeroSection(existing, layoutType));
  return {
    ...config,
    pages: {
      ...config.pages,
      home: { ...config.pages.home, sections: next },
    },
  };
}

/** Remove every hero section → the storefront shows today's hero again. */
export function withoutHeroSections(config: StorefrontThemeConfig): StorefrontThemeConfig {
  const sections = config.pages.home.sections;
  const kept = sections.filter((section) => section.type !== "hero");
  if (kept.length === sections.length) return config;
  return { ...config, pages: { ...config.pages, home: { ...config.pages.home, sections: kept } } };
}

// ── publish summary (plain words) ──────────────────────────────────────────

export const HERO_HEIGHT_LABEL: Record<HeroHeight, string> = {
  compact: "Compact",
  standard: "Standard",
  tall: "Tall",
};

function devicesLabel(visibility: SectionVisibility): string {
  const shown = [
    visibility.mobile ? "mobile" : null,
    visibility.tablet ? "tablet" : null,
    visibility.desktop ? "desktop" : null,
  ].filter(Boolean) as string[];
  return shown.length === 3 ? "all devices" : shown.length === 0 ? "no devices" : shown.join(", ");
}

/** Human lines naming exactly what a publish would change about the hero. */
export function describeHeroForPublish(config: StorefrontThemeConfig): string[] {
  const section = findHeroSection(config);
  if (!section) return ["Hero: today's slider — no custom hero saved"];

  if (section.enabled === false) return ["Hero: hidden (turned off)"];

  const visibility = { ...VISIBLE_EVERYWHERE, ...(section.visibility ?? {}) };
  const settings = section.settings ?? { autoplay: true, intervalMs: DEFAULT_HERO_INTERVAL_MS };
  const variant = isHeroVariant(section.variant) ? section.variant : DEFAULT_HERO_VARIANT;
  const height = isHeroHeight(settings.height) ? settings.height : DEFAULT_HERO_HEIGHT;
  const controls = [settings.arrows === false ? null : "arrows", settings.dots === false ? null : "dots"]
    .filter(Boolean) as string[];
  const autoplay = settings.autoplay === false
    ? "autoplay off"
    : `autoplay every ${Math.round(resolveHeroInterval(settings.intervalMs) / 1000)}s`;

  return [
    `Hero: ${SECTION_REGISTRY.hero.variants[variant].label} · ${HERO_HEIGHT_LABEL[height]} height`,
    `Hero behaviour: ${autoplay}${controls.length ? ` · ${controls.join(", ")}` : " · no arrows or dots"}`,
    `Hero devices: ${devicesLabel(visibility)}`,
  ];
}
