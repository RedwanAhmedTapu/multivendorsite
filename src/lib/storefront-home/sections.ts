// lib/storefront-home/sections.ts
//
// Pure rules for the homepage section manager (Phase 2, Step D). Zod-free:
// imported by the server renderer, the admin editor and node tests.
//
// The theme config's `pages.home.sections` becomes the homepage when it holds
// at least one section; an empty list keeps today's legacy layout untouched.
// The manager can therefore never publish a partial page silently:
//   • the editor seeds/merges from the live layout's sections,
//   • describeSectionsForPublish lists the exact order in plain words,
//   • the footer is always rendered last, exactly once.
//
// Caps: 20 sections total (contract LIMITS.homeSections) and one section per
// singleton type (hero / categoryStrip / trustStrip / footer); product grids
// may repeat up to PRODUCT_SECTION_CAP. The footer cannot be removed.

import type {
  HomeLayout,
  HomeSection,
  ProductGridVariant,
  SectionVisibility,
  StorefrontThemeConfig,
} from "@/lib/storefront-theme/model";
import { LIMITS, PRODUCT_GRID_VARIANTS, SECTION_REGISTRY } from "@/lib/storefront-theme/registry";
import { normalizeItemId } from "@/lib/storefront-theme/ids";
import { VISIBLE_EVERYWHERE } from "./visibility";

export const MAX_THEME_SECTIONS = LIMITS.homeSections;
export const PRODUCT_SECTION_CAP = 8;

export type SectionType = HomeSection["type"];

export const SECTION_TYPE_CAPS: Record<SectionType, number> = {
  hero: 1,
  categoryStrip: 1,
  trustStrip: 1,
  productGrid: PRODUCT_SECTION_CAP,
  appPromo: 1,
  footer: 1,
};

export const REMOVABLE_SECTION_TYPES: SectionType[] = ["productGrid", "appPromo"];

/** A legacy (homepage-config) section, as stored by the live layout. */
export interface LegacyHomeSection {
  id: string;
  type: string;
  enabled?: boolean;
  visibility?: SectionVisibility;
  settings?: Record<string, unknown>;
}

export type ProductGridSection = Extract<HomeSection, { type: "productGrid" }>;

export function isSectionVisible(section: Pick<HomeSection, "visibility">): boolean {
  const visibility = { ...VISIBLE_EVERYWHERE, ...(section.visibility ?? {}) };
  return visibility.mobile || visibility.tablet || visibility.desktop;
}

export function sectionEnabled(section: HomeSection): boolean {
  return section.enabled !== false && isSectionVisible(section);
}

export function sectionCounts(sections: HomeSection[], type: SectionType): number {
  return sections.filter((section) => section.type === type).length;
}

export function canAddSection(sections: HomeSection[], type: SectionType): boolean {
  return sections.length < MAX_THEME_SECTIONS && sectionCounts(sections, type) < SECTION_TYPE_CAPS[type];
}

export function sectionLabel(section: HomeSection): string {
  const meta = SECTION_REGISTRY[section.type];
  const variant = meta.variants[section.variant as keyof typeof meta.variants];
  return variant ? `${meta.label} · ${variant.label}` : meta.label;
}

// ── legacy → theme mapping (seeding / merging) ─────────────────────────────

/** Types that exist in the legacy homepage config but not in the theme contract. */
const UNMAPPABLE_LEGACY: Record<string, string> = {
  horizontalCategoryNav: "Horizontal category nav (layout 2)",
  categoryGrid: "Category grid (layout 3)",
};

export function unmappableLegacyTypes(sections: LegacyHomeSection[]): string[] {
  const found = new Set<string>();
  for (const section of sections) {
    if (UNMAPPABLE_LEGACY[section.type]) found.add(UNMAPPABLE_LEGACY[section.type]);
  }
  return [...found];
}

function legacySettings(section: LegacyHomeSection): Record<string, unknown> {
  return section.settings && typeof section.settings === "object" ? section.settings : {};
}

function safeVisibility(section: LegacyHomeSection): SectionVisibility {
  return { ...VISIBLE_EVERYWHERE, ...(section.visibility ?? {}) };
}

function mappedType(legacyType: string): SectionType | null {
  switch (legacyType) {
    case "hero":
      return "hero";
    case "benefits":
      return "trustStrip";
    case "categoryCircles":
      return "categoryStrip";
    case "productCollection":
      return "productGrid";
    case "footer":
      return "footer";
    default:
      return null;
  }
}

function fromLegacy(section: LegacyHomeSection, id: string): HomeSection | null {
  const enabled = section.enabled !== false;
  const visibility = safeVisibility(section);
  const settings = legacySettings(section);
  switch (mappedType(section.type)) {
    case "hero":
      return {
        id,
        type: "hero",
        variant: "slider-panel",
        enabled,
        visibility,
        settings: { autoplay: true, intervalMs: 5000, arrows: true, dots: true, height: "standard" },
      };
    case "trustStrip":
      return { id, type: "trustStrip", variant: "strip", enabled, visibility, settings: { title: null, columns: 6 } };
    case "categoryStrip":
      return {
        id,
        type: "categoryStrip",
        variant: "circles",
        enabled,
        visibility,
        settings: { title: null, subtitle: null, maxItems: 8, source: "top-level", showProductCount: false, hideEmpty: false },
      };
    case "productGrid": {
      const source = typeof settings.source === "string" ? settings.source : "featured";
      const columns = settings.columns && typeof settings.columns === "object"
        ? (settings.columns as ProductGridSection["settings"]["columns"])
        : { mobile: 2, tablet: 3, desktop: 4 };
      return {
        id,
        type: "productGrid",
        variant: "standard",
        enabled,
        visibility,
        settings: {
          source: source as ProductGridSection["settings"]["source"],
          title: typeof settings.title === "string" && settings.title.trim() ? settings.title : "Featured",
          subtitle: null,
          limit: typeof settings.limit === "number" ? settings.limit : 12,
          columns,
          showSeeAll: settings.showSeeAll !== false,
        },
      };
    }
    case "footer":
      return { id, type: "footer", variant: "standard", enabled, visibility, settings: {} };
    default:
      return null;
  }
}

/**
 * Merge today's live layout into the theme section list. Existing theme
 * sections keep their variant/settings; missing types and repeats are filled
 * from the legacy layout in its order. Legacy-only sections (layout 2/3) are
 * skipped — see unmappableLegacyTypes. The footer ends up last.
 */
export function seedThemeSections(
  legacy: LegacyHomeSection[],
  existing: HomeSection[] = [],
): HomeSection[] {
  const queues = new Map<SectionType, HomeSection[]>();
  for (const section of existing) {
    const list = queues.get(section.type) ?? [];
    list.push(section);
    queues.set(section.type, list);
  }

  const taken = new Set<string>();
  const nextId = (base: string) => {
    const id = normalizeItemId(base, taken);
    taken.add(id);
    return id;
  };
  existing.forEach((section) => taken.add(section.id));

  const usedIds = new Set<string>();
  const merged: HomeSection[] = [];
  for (const section of legacy) {
    const type = mappedType(section.type);
    if (!type) continue;
    const reuse = queues.get(type)?.shift();
    if (reuse && !usedIds.has(reuse.id)) {
      usedIds.add(reuse.id);
      merged.push(reuse);
      continue;
    }
    const created = fromLegacy(section, nextId(section.id || type));
    if (created) merged.push(created);
  }

  // Keep any remaining custom sections (e.g. an extra product grid).
  for (const section of existing) {
    if (!usedIds.has(section.id)) {
      usedIds.add(section.id);
      merged.push(section);
    }
  }

  return normalizeThemeSections(merged);
}

/** Enforce the caps, a single footer and "footer last" without mutating. */
export function normalizeThemeSections(sections: HomeSection[]): HomeSection[] {
  const counts = new Map<SectionType, number>();
  const seenFooters: HomeSection[] = [];
  const kept: HomeSection[] = [];
  for (const section of sections) {
    const count = counts.get(section.type) ?? 0;
    if (section.type === "footer") {
      if (seenFooters.length === 0) seenFooters.push(section);
      continue;
    }
    if (count >= SECTION_TYPE_CAPS[section.type]) continue;
    counts.set(section.type, count + 1);
    kept.push(section);
  }
  const footer = seenFooters[0];
  return [...kept.slice(0, footer ? MAX_THEME_SECTIONS - 1 : MAX_THEME_SECTIONS), ...(footer ? [footer] : [])];
}

// ── editor transforms ──────────────────────────────────────────────────────

export function moveThemeSection(sections: HomeSection[], index: number, dir: -1 | 1): HomeSection[] {
  const target = index + dir;
  if (index < 0 || index >= sections.length || target < 0 || target >= sections.length) return sections;
  // The footer is pinned last.
  if (sections[index].type === "footer" || sections[target].type === "footer") return sections;
  const next = [...sections];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/** Drag-and-drop move between any two non-footer indices (footer stays last). */
export function reorderThemeSections(sections: HomeSection[], fromIndex: number, toIndex: number): HomeSection[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= sections.length ||
    toIndex >= sections.length
  ) {
    return sections;
  }
  if (sections[fromIndex].type === "footer" || sections[toIndex].type === "footer") return sections;
  const next = [...sections];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function toggleThemeSection(sections: HomeSection[], index: number, enabled: boolean): HomeSection[] {
  if (index < 0 || index >= sections.length) return sections;
  const next = [...sections];
  next[index] = { ...next[index], enabled };
  return next;
}

/** Remove a section. The footer is required and can never be removed. */
export function removeThemeSection(sections: HomeSection[], index: number): HomeSection[] {
  if (index < 0 || index >= sections.length) return sections;
  if (!REMOVABLE_SECTION_TYPES.includes(sections[index].type)) return sections;
  return sections.filter((_, i) => i !== index);
}

const PRODUCT_SOURCES_ORDER = ["flashSale", "featured", "newArrivals", "trending", "bestSelling", "discounted"] as const;

export function createProductSection(sections: HomeSection[]): HomeSection[] {
  if (!canAddSection(sections, "productGrid")) return sections;
  const taken = new Set(sections.map((section) => section.id));
  const suffix = sectionCounts(sections, "productGrid") + 1;
  const section: ProductGridSection = {
    id: normalizeItemId(`home-products-${suffix}`, taken),
    type: "productGrid",
    variant: "standard",
    enabled: true,
    visibility: { ...VISIBLE_EVERYWHERE },
    settings: {
      source: PRODUCT_SOURCES_ORDER[Math.min(suffix - 1, PRODUCT_SOURCES_ORDER.length - 1)],
      title: "Featured products",
      subtitle: null,
      limit: 12,
      columns: { mobile: 2, tablet: 3, desktop: 4 },
      showSeeAll: true,
    },
  };
  const footerIndex = sections.findIndex((s) => s.type === "footer");
  if (footerIndex < 0) return [...sections, section];
  const next = [...sections];
  next.splice(footerIndex, 0, section);
  return next;
}

// ── product-grid variant → column density ─────────────────────────────────

export function productColumnsForVariant(
  columns: { mobile: number; tablet: number; desktop: number },
  variant: ProductGridVariant,
): { mobile: number; tablet: number; desktop: number } {
  if (!(PRODUCT_GRID_VARIANTS as readonly string[]).includes(variant) || variant === "standard") return columns;
  const clamp = (n: number) => Math.min(8, Math.max(1, n));
  if (variant === "dense") {
    return { mobile: columns.mobile, tablet: clamp(columns.tablet + 1), desktop: clamp(columns.desktop + 2) };
  }
  return { mobile: 1, tablet: clamp(columns.tablet - 1), desktop: clamp(columns.desktop - 1) };
}

// ── renderer helper ────────────────────────────────────────────────────────

export function productSettingsFromSection(section: ProductGridSection) {
  return {
    source: section.settings.source,
    title: section.settings.title,
    subtitle: section.settings.subtitle,
    limit: section.settings.limit,
    columns: productColumnsForVariant(section.settings.columns, section.variant),
    showSeeAll: section.settings.showSeeAll,
  };
}

// ── publish summary (plain words) ──────────────────────────────────────────

export function describeSectionsForPublish(sections: HomeSection[]): string[] {
  if (sections.length === 0) return ["Home sections: today's layout — no custom section list saved"];

  const visible = sections.filter(sectionEnabled);
  const hidden = sections.filter((section) => !sectionEnabled(section));
  const lines = [
    `Home order: ${visible.length ? visible.map(sectionLabel).join(" → ") : "no sections"}`,
    `Hidden sections: ${hidden.length ? hidden.map(sectionLabel).join(", ") : "none"}`,
  ];
  if (!sections.some((section) => section.type === "footer")) {
    lines.push("Footer: missing — the storefront keeps today's full layout until the footer is included");
  }
  return lines;
}

/** The theme config is authoritative only when it actually lists sections. */
export function hasThemeSections(config: StorefrontThemeConfig | null | undefined): boolean {
  return (config?.pages?.home?.sections?.length ?? 0) > 0;
}

/**
 * The published list drives the homepage only once it is a complete page: a
 * footer marks a full layout (seeding always ends with one). Drafts from the
 * single-section editors (a hero or strip added on its own) therefore keep
 * today's layout, so a partial list can never silently drop sections.
 */
export function themeSectionsAuthoritative(config: StorefrontThemeConfig | null | undefined): boolean {
  const sections = config?.pages?.home?.sections;
  if (!Array.isArray(sections) || sections.length === 0) return false;
  return sections.some((section) => section.type === "footer");
}

/**
 * Resolves the authoritative section list for a specific layout:
 * 1. If `layoutOverrides[layoutType].home.sections` is complete (has footer), use it.
 * 2. Else if global `pages.home.sections` is complete (has footer), use it.
 * 3. Else null (caller falls back to legacy homepageConfig for `layoutType`).
 */
export function resolveSectionsForLayout(
  config: StorefrontThemeConfig | null | undefined,
  layoutType: HomeLayout,
): { sections: HomeSection[]; isLayoutOverridden: boolean } | null {
  if (!config) return null;
  const overrideSections = config.layoutOverrides?.[layoutType]?.home?.sections;
  if (Array.isArray(overrideSections) && overrideSections.length > 0 && overrideSections.some((s) => s.type === "footer")) {
    return { sections: overrideSections, isLayoutOverridden: true };
  }
  if (themeSectionsAuthoritative(config)) {
    return { sections: config.pages.home.sections, isLayoutOverridden: false };
  }
  return null;
}

/**
 * Pure per-section resolver used by both `LayoutProvider` and `StorefrontPreviewCanvas`
 * when no full `pages.home.sections` list exists yet for a layout.
 */
export function resolveEffectiveLayoutSections(
  config: StorefrontThemeConfig | null | undefined,
  layoutType: HomeLayout,
): HomeSection[] | null {
  return resolveSectionsForLayout(config, layoutType)?.sections ?? null;
}
