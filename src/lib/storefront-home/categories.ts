// lib/storefront-home/categories.ts
//
// Pure rules for the config-driven homepage category strip (Phase 2, Step C).
// Zod-free: imported by the server renderer, the admin editor and node tests.
//
// Fallback contract: a config with no `categoryStrip` section returns a null
// plan and the homepage keeps rendering today's <CategorySection /> untouched.
// Category data itself is NOT duplicated in the config — the section only
// chooses presentation (variant), source (top-level tree, or the live
// `featured` tag), a cap and two data-driven flags.
//
// `showProductCount` / `hideEmpty` read the additive `productCount` field on
// the public category endpoints. When an older backend omits it, counts simply
// never render and nothing is hidden — invalid/missing data never crashes.

import type {
  CategorySource,
  CategoryStripVariant,
  HomeSection,
  SectionVisibility,
  StorefrontThemeConfig,
} from "@/lib/storefront-theme/model";
import { CATEGORY_SOURCES, CATEGORY_STRIP_VARIANTS, SECTION_REGISTRY } from "@/lib/storefront-theme/registry";
import { normalizeItemId } from "@/lib/storefront-theme/ids";
import { VISIBLE_EVERYWHERE } from "./visibility";

export type CategoryStripSection = Extract<HomeSection, { type: "categoryStrip" }>;

export const DEFAULT_CATEGORY_VARIANT: CategoryStripVariant = "circles";
export const DEFAULT_CATEGORY_SOURCE: CategorySource = "top-level";
export const DEFAULT_CATEGORY_MAX_ITEMS = 8;
export const CATEGORY_MIN_ITEMS = 4;
/** Editor-facing cap; the schema itself allows 4–48. */
export const CATEGORY_MAX_ITEMS = 12;
export const CATEGORY_STRIP_SECTION_ID = "home-categories";

export function isCategoryStripVariant(value: unknown): value is CategoryStripVariant {
  return typeof value === "string" && (CATEGORY_STRIP_VARIANTS as readonly string[]).includes(value);
}

export function isCategorySource(value: unknown): value is CategorySource {
  return typeof value === "string" && (CATEGORY_SOURCES as readonly string[]).includes(value);
}

/** Clamp into the editor range; anything unusable falls back to the default. */
export function resolveCategoryMaxItems(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value)) return DEFAULT_CATEGORY_MAX_ITEMS;
  return Math.min(CATEGORY_MAX_ITEMS, Math.max(CATEGORY_MIN_ITEMS, value));
}

export function findCategoryStripSection(config: StorefrontThemeConfig | null | undefined): CategoryStripSection | null {
  const sections = config?.pages?.home?.sections;
  if (!Array.isArray(sections)) return null;
  return (sections.find((section) => section.type === "categoryStrip") as CategoryStripSection | undefined) ?? null;
}

export interface StorefrontCategory {
  id: string;
  name: string;
  slug?: string | null;
  image?: string | null;
  parentId?: string | null;
  /** Publicly visible products in this category (own + descendants when the API provides it). */
  productCount?: number;
  children?: StorefrontCategory[];
}

export interface ConfiguredCategoryStrip {
  variant: CategoryStripVariant;
  source: CategorySource;
  maxItems: number;
  showProductCount: boolean;
  hideEmpty: boolean;
  title: string | null;
  subtitle: string | null;
  visibility: SectionVisibility;
  /** Explicit selection (ids, in display order); empty/omitted = source order. */
  categoryIds: string[];
}

/**
 * null → render today's circles; "hidden" → the published config switched the
 * section off; "configured" → render the config-driven strip.
 */
export type CategoryPlan =
  | { mode: "configured"; strip: ConfiguredCategoryStrip }
  | { mode: "hidden" }
  | null;

export function resolveCategoryPlan(config: StorefrontThemeConfig | null | undefined): CategoryPlan {
  const section = findCategoryStripSection(config);
  if (!section) return null;
  const strip = categoryFromSection(section);
  return strip ? { mode: "configured", strip } : { mode: "hidden" };
}

/** The section itself → render settings; null when switched off / invisible. */
export function categoryFromSection(section: CategoryStripSection): ConfiguredCategoryStrip | null {
  const visibility = { ...VISIBLE_EVERYWHERE, ...(section.visibility ?? {}) };
  if (section.enabled === false || !(visibility.mobile || visibility.tablet || visibility.desktop)) {
    return null;
  }

  const settings = section.settings ?? { title: null, subtitle: null, maxItems: DEFAULT_CATEGORY_MAX_ITEMS };
  return {
    variant: isCategoryStripVariant(section.variant) ? section.variant : DEFAULT_CATEGORY_VARIANT,
    source: isCategorySource(settings.source) ? settings.source : DEFAULT_CATEGORY_SOURCE,
    maxItems: resolveCategoryMaxItems(settings.maxItems),
    showProductCount: settings.showProductCount === true,
    hideEmpty: settings.hideEmpty === true,
    title: settings.title ?? null,
    subtitle: settings.subtitle ?? null,
    visibility,
    categoryIds: Array.isArray(settings.categoryIds)
      ? settings.categoryIds.filter((id): id is string => typeof id === "string" && id.length > 0)
      : [],
  };
}

/** Depth-first flatten so an explicit pick can reference nested categories. */
function flattenCategories(list: StorefrontCategory[]): StorefrontCategory[] {
  const out: StorefrontCategory[] = [];
  const walk = (items: StorefrontCategory[]) => {
    for (const item of items) {
      out.push(item);
      if (Array.isArray(item.children)) walk(item.children);
    }
  };
  walk(list);
  return out;
}

/**
 * Apply an explicit id pick (in the admin's order), then hide-empty and the
 * item cap. Ids that no longer exist are skipped — never an error.
 */
export function selectCategories(
  categories: StorefrontCategory[] | null | undefined,
  options: Pick<ConfiguredCategoryStrip, "maxItems" | "hideEmpty" | "categoryIds">,
): StorefrontCategory[] {
  const list = Array.isArray(categories) ? categories : [];
  const picked = options.categoryIds?.length
    ? (() => {
        const byId = new Map(flattenCategories(list).map((category) => [category.id, category]));
        return options.categoryIds
          .map((id) => byId.get(id))
          .filter((category): category is StorefrontCategory => Boolean(category));
      })()
    : list;
  const visible = options.hideEmpty
    ? picked.filter((category) => typeof category.productCount !== "number" || category.productCount > 0)
    : picked;
  return visible.slice(0, resolveCategoryMaxItems(options.maxItems));
}

// ── editor transforms (pure, return new arrays) ────────────────────────────

export function createCategoryStripSection(existing: CategoryStripSection[] = []): CategoryStripSection {
  const taken = new Set(existing.map((section) => section.id));
  return {
    id: normalizeItemId(CATEGORY_STRIP_SECTION_ID, taken),
    type: "categoryStrip",
    variant: DEFAULT_CATEGORY_VARIANT,
    enabled: true,
    visibility: { ...VISIBLE_EVERYWHERE },
    settings: {
      title: null,
      subtitle: null,
      maxItems: DEFAULT_CATEGORY_MAX_ITEMS,
      source: DEFAULT_CATEGORY_SOURCE,
      showProductCount: false,
      hideEmpty: false,
    },
  };
}

/** Append the default section unless one already exists (identity kept). */
export function withCategoryStripSection(config: StorefrontThemeConfig): StorefrontThemeConfig {
  if (findCategoryStripSection(config)) return config;
  const sections = config.pages.home.sections;
  const existing = sections.filter((section): section is CategoryStripSection => section.type === "categoryStrip");
  const footerIndex = sections.findIndex((section) => section.type === "footer");
  const next = [...sections];
  next.splice(footerIndex < 0 ? next.length : footerIndex, 0, createCategoryStripSection(existing));
  return {
    ...config,
    pages: {
      ...config.pages,
      home: { ...config.pages.home, sections: next },
    },
  };
}

/** Remove every category strip section → the storefront shows today's circles again. */
export function withoutCategoryStripSections(config: StorefrontThemeConfig): StorefrontThemeConfig {
  const sections = config.pages.home.sections;
  const kept = sections.filter((section) => section.type !== "categoryStrip");
  if (kept.length === sections.length) return config;
  return { ...config, pages: { ...config.pages, home: { ...config.pages.home, sections: kept } } };
}

// ── publish summary (plain words) ──────────────────────────────────────────

function devicesLabel(visibility: SectionVisibility): string {
  const shown = [
    visibility.mobile ? "mobile" : null,
    visibility.tablet ? "tablet" : null,
    visibility.desktop ? "desktop" : null,
  ].filter(Boolean) as string[];
  return shown.length === 3 ? "all devices" : shown.length === 0 ? "no devices" : shown.join(", ");
}

/** Human lines naming exactly what a publish would change about the category strip. */
export function describeCategoriesForPublish(config: StorefrontThemeConfig): string[] {
  const section = findCategoryStripSection(config);
  if (!section) return ["Categories: today's circle strip — no custom categories saved"];

  if (section.enabled === false) return ["Categories: hidden (turned off)"];

  const settings = section.settings ?? { title: null, subtitle: null, maxItems: DEFAULT_CATEGORY_MAX_ITEMS };
  const visibility = { ...VISIBLE_EVERYWHERE, ...(section.visibility ?? {}) };
  const variant = isCategoryStripVariant(section.variant) ? section.variant : DEFAULT_CATEGORY_VARIANT;
  const source = isCategorySource(settings.source) ? settings.source : DEFAULT_CATEGORY_SOURCE;
  const title = settings.title?.trim();

  const picked = Array.isArray(settings.categoryIds)
    ? settings.categoryIds.filter((id) => typeof id === "string" && id.length > 0)
    : [];
  return [
    `Categories: ${SECTION_REGISTRY.categoryStrip.variants[variant].label}${title ? ` — “${title}”` : ""} · up to ${resolveCategoryMaxItems(settings.maxItems)} items`,
    `Categories source: ${source === "featured" ? 'categories tagged “featured”' : "top-level categories"}${
      settings.showProductCount ? " · shows product counts" : ""
    }${settings.hideEmpty ? " · hides empty categories" : ""}`,
    `Categories devices: ${devicesLabel(visibility)}`,
    ...(picked.length ? [`Categories picked: ${picked.length} specific categories in your order`] : []),
  ];
}
