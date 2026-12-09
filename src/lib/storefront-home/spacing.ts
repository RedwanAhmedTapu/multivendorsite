// lib/storefront-home/spacing.ts
//
// Pure spacing-grid engine for the published storefront theme (Phase: global
// spacing system). Zod-free and React-free: imported by the server renderer,
// client components and `node --test` suites.
//
// Inheritance chain (per property, per breakpoint bucket):
//   section.spacing  →  layoutOverrides[layout].home.grid  →  layout.grid
// Unset breakpoints inherit the next-LOWER configured bucket, so a scale like
// { tablet: 24 } means "24px from 768px up" and nothing below. The CSS
// emitter walks mobileSmall → desktop filling unset buckets from below, then
// only writes a media-query override where the effective value changes.
//
// Emitted variables (always on `:root` so every storefront page can consume
// them; later <style> tags win over earlier ones at equal specificity):
//   --fm-grid-page-x          layout.grid.pagePaddingX
//   --fm-grid-section-gap-y   layout.grid.sectionGapY
//   --fm-grid-section-pad-y   layout.grid.sectionPaddingY
//   --fm-grid-footer-gap-y    layout.grid.footerGapY
// Per-section overrides (section.spacing) emit scoped rules on
// [data-fm-section="<id>"]:
//   --fm-sec-pad-x / --fm-sec-pad-y / --fm-sec-gap

import type {
  HomeLayout,
  HomeSection,
  LayoutGrid,
  SectionSpacingOverride,
  SpacingScale,
  StorefrontThemeConfig,
} from "@/lib/storefront-theme/model";
import { HOME_LAYOUTS, SPACING_BREAKPOINTS } from "@/lib/storefront-theme/registry";
import type { SpacingBreakpoint } from "@/lib/storefront-theme/registry";

// Ordered breakpoint → min-width map. mobileSmall (0) is the base bucket and
// is emitted as a plain :root rule, never inside a media query.
export const SPACING_BREAKPOINT_MEDIA = [
  ["mobileSmall", 0],
  ["mobile", 375],
  ["largeMobile", 480],
  ["tablet", 768],
  ["laptop", 1024],
  ["desktop", 1440],
] as const satisfies ReadonlyArray<readonly [SpacingBreakpoint, number]>;

const MIN_WIDTH: Record<SpacingBreakpoint, number> = Object.fromEntries(
  SPACING_BREAKPOINT_MEDIA,
) as Record<SpacingBreakpoint, number>;

export { MIN_WIDTH as SPACING_MIN_WIDTH };

// ── layout grid resolution ─────────────────────────────────────────────────

const GRID_VARS = {
  pagePaddingX: "--fm-grid-page-x",
  sectionGapY: "--fm-grid-section-gap-y",
  sectionPaddingY: "--fm-grid-section-pad-y",
  footerGapY: "--fm-grid-footer-gap-y",
} as const;

type GridKey = keyof typeof GRID_VARS;
const GRID_KEYS = Object.keys(GRID_VARS) as GridKey[];

/** Merge two scales: the upper (page-level) value wins per breakpoint. */
function mergeScales(
  globalScale: SpacingScale | undefined,
  pageScale: SpacingScale | undefined,
): SpacingScale | undefined {
  if (!globalScale && !pageScale) return undefined;
  const merged: SpacingScale = {};
  let any = false;
  for (const bp of SPACING_BREAKPOINTS) {
    const value = pageScale?.[bp] ?? globalScale?.[bp];
    if (typeof value === "number") {
      merged[bp] = value;
      any = true;
    }
  }
  return any ? merged : undefined;
}

/**
 * Resolve the effective spacing grid for one homepage layout: global
 * `layout.grid` merged with `layoutOverrides[layoutId].home.grid`. Returns
 * null when no theme is published or no grid is configured — the caller then
 * keeps the legacy rendering untouched.
 */
export function resolveLayoutGrid(
  theme: StorefrontThemeConfig | null | undefined,
  layoutId?: HomeLayout | string | null,
): LayoutGrid | null {
  if (!theme) return null;
  const globalGrid = theme.layout?.grid;
  const pageGrid =
    layoutId && (HOME_LAYOUTS as readonly string[]).includes(layoutId)
      ? theme.layoutOverrides?.[layoutId as HomeLayout]?.home?.grid
      : undefined;
  if (!globalGrid && !pageGrid) return null;

  const merged: LayoutGrid = {};
  for (const key of GRID_KEYS) {
    const scale = mergeScales(globalGrid?.[key], pageGrid?.[key]);
    if (scale) merged[key] = scale;
  }
  return GRID_KEYS.some((key) => merged[key]) ? merged : null;
}

// ── scale helpers ──────────────────────────────────────────────────────────

export function spacingScaleHasValues(scale: SpacingScale | null | undefined): boolean {
  if (!scale) return false;
  return SPACING_BREAKPOINTS.some((bp) => typeof scale[bp] === "number");
}

const SECTION_SPACING_KEYS = ["paddingX", "paddingY", "gap"] as const;

export function hasSectionSpacingOverride(
  spacing: SectionSpacingOverride | null | undefined,
): spacing is SectionSpacingOverride {
  if (!spacing) return false;
  return SECTION_SPACING_KEYS.some((key) => spacingScaleHasValues(spacing[key]));
}

/** Effective per-breakpoint values: unset buckets inherit the lower one. */
function effectiveValues(scale: SpacingScale): Array<number | undefined> {
  const out: Array<number | undefined> = [];
  let current: number | undefined;
  for (const [bp] of SPACING_BREAKPOINT_MEDIA) {
    const value = scale[bp];
    if (typeof value === "number") current = value;
    out.push(current);
  }
  return out;
}

function escapeCssIdent(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

/**
 * Core emitter: for each {name, scale} pair write `name: Npx` on `selector`.
 * The base rule carries the mobileSmall value; each later breakpoint gets a
 * min-width media override only where the effective value changes.
 */
function varsCss(
  entries: ReadonlyArray<{ name: string; scale: SpacingScale }>,
  selector: string,
): string {
  const base: string[] = [];
  const media = new Map<number, string[]>();

  for (const { name, scale } of entries) {
    const effective = effectiveValues(scale);
    effective.forEach((value, index) => {
      if (typeof value !== "number") return;
      const decl = `${name}:${value}px;`;
      if (index === 0) {
        base.push(decl);
        return;
      }
      if (value === effective[index - 1]) return; // inherited — no override needed
      const minWidth = MIN_WIDTH[SPACING_BREAKPOINT_MEDIA[index][0]];
      const list = media.get(minWidth) ?? [];
      list.push(decl);
      media.set(minWidth, list);
    });
  }

  const parts: string[] = [];
  if (base.length > 0) parts.push(`${selector}{${base.join("")}}`);
  for (const minWidth of [...media.keys()].sort((a, b) => a - b)) {
    parts.push(`@media (min-width:${minWidth}px){${selector}{${media.get(minWidth)!.join("")}}}`);
  }
  return parts.join("");
}

// ── public emitters ────────────────────────────────────────────────────────

/**
 * CSS for the four grid variables on `:root`. Returns "" when the grid is
 * absent or empty so the legacy path emits no style tag at all.
 *
 * When `pagePaddingX` is configured an extra rule lets opted-in containers
 * (`data-fm-page-x`) swap their padding for the variable. The rule is scoped
 * to a min-width media query at the FIRST configured bucket: below it the
 * var is intentionally undefined and the element's own px-* classes keep
 * working untouched.
 */
export function gridCssVars(grid: LayoutGrid | null | undefined): string {
  if (!grid) return "";
  const entries: Array<{ name: string; scale: SpacingScale }> = [];
  for (const key of GRID_KEYS) {
    const scale = grid[key];
    if (scale && spacingScaleHasValues(scale)) entries.push({ name: GRID_VARS[key], scale });
  }
  if (entries.length === 0) return "";

  let css = varsCss(entries, ":root");
  if (grid.pagePaddingX && spacingScaleHasValues(grid.pagePaddingX)) {
    // First bucket where the effective value is defined (lower-fill means
    // everything above it is defined too). Unlayered author CSS beats
    // Tailwind's layered utilities, so inside this range the rule overrides
    // px-* classes on opted-in elements only.
    const firstDefined = effectiveValues(grid.pagePaddingX).findIndex(
      (value) => typeof value === "number",
    );
    if (firstDefined >= 0) {
      const minWidth = SPACING_BREAKPOINT_MEDIA[firstDefined][1];
      const rule = "[data-fm-page-x]{padding-inline:var(--fm-grid-page-x)}";
      css += minWidth === 0 ? rule : `@media (min-width:${minWidth}px){${rule}}`;
    }
  }
  return css;
}

const SECTION_SPACING_VARS = {
  paddingX: "--fm-sec-pad-x",
  paddingY: "--fm-sec-pad-y",
  gap: "--fm-sec-gap",
} as const;

/**
 * CSS for one section's spacing override, scoped to
 * `[data-fm-section="<id>"]`. Only the configured properties emit rules;
 * unset breakpoints inherit the next-lower configured bucket (same fill as
 * the grid). Returns "" when the section has no usable override.
 */
export function sectionSpacingCss(
  sectionId: string,
  spacing: SectionSpacingOverride | null | undefined,
): string {
  if (!hasSectionSpacingOverride(spacing)) return "";
  const selector = `[data-fm-section="${escapeCssIdent(sectionId)}"]`;
  const entries: Array<{ name: string; scale: SpacingScale }> = [];
  for (const key of SECTION_SPACING_KEYS) {
    const scale = spacing[key];
    if (scale && spacingScaleHasValues(scale)) entries.push({ name: SECTION_SPACING_VARS[key], scale });
  }
  return varsCss(entries, selector);
}

/**
 * The section-level spacing override itself. Grid fallbacks
 * (pagePaddingX / sectionPaddingY) are applied at the consumption site via
 * var() chains, not merged here.
 */
export function resolveSectionSpacing(
  section: Pick<HomeSection, "spacing"> | null | undefined,
  _grid?: LayoutGrid | null,
): SectionSpacingOverride | null {
  const spacing = section?.spacing;
  return hasSectionSpacingOverride(spacing) ? spacing : null;
}
