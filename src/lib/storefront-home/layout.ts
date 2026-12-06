// lib/storefront-home/layout.ts
//
// Pure resolver for the published page geometry (Phase 4). Zod-free so the
// server renderers, client components and node tests can all import it.
//
// D1 contract: with no published theme the resolver returns null and every
// section keeps today's markup pixel-for-pixel. Once a theme is published the
// container defaults to "standard" so the header, hero, trust, category and
// product sections share one edge; spacing defaults to "standard". Presets are
// enums only — the class maps below use the literal Tailwind scale only, so no
// raw px / rem / percentage value can reach the markup.

import type { ContainerWidth, HomeLayout, SectionSpacing, StorefrontThemeConfig } from "@/lib/storefront-theme/model";
import { CONTAINER_WIDTHS, HOME_LAYOUTS, SECTION_SPACINGS } from "@/lib/storefront-theme/registry";

export const DEFAULT_CONTAINER_WIDTH: ContainerWidth = "standard";
export const DEFAULT_SECTION_SPACING: SectionSpacing = "standard";

export interface StorefrontGeometry {
  container: ContainerWidth;
  spacing: SectionSpacing;
}

/** Unknown/absent preset → the published default (never a crash). */
export function normalizeContainerWidth(value: unknown): ContainerWidth {
  return typeof value === "string" && (CONTAINER_WIDTHS as readonly string[]).includes(value)
    ? (value as ContainerWidth)
    : DEFAULT_CONTAINER_WIDTH;
}

export function normalizeSectionSpacing(value: unknown): SectionSpacing {
  return typeof value === "string" && (SECTION_SPACINGS as readonly string[]).includes(value)
    ? (value as SectionSpacing)
    : DEFAULT_SECTION_SPACING;
}

/** null → legacy rendering (no container/spacing overrides at all). */
export function resolveStorefrontLayout(
  theme: StorefrontThemeConfig | null | undefined,
  layoutType?: string | null,
): StorefrontGeometry | null {
  if (!theme) return null;
  const layoutId =
    typeof layoutType === "string" && (HOME_LAYOUTS as readonly string[]).includes(layoutType)
      ? (layoutType as HomeLayout)
      : null;
  const override = layoutId ? theme.layoutOverrides?.[layoutId]?.home : undefined;
  return {
    container: normalizeContainerWidth(override?.container ?? theme.layout?.container),
    spacing: normalizeSectionSpacing(override?.spacing ?? theme.layout?.spacing),
  };
}

/**
 * Vertical rhythm for one content section. "boxed" additionally paints a card
 * surface, which is why it carries inner padding (the width Container already
 * supplies the gutters).
 */
export const SECTION_SPACING_CLASS: Record<SectionSpacing, string> = {
  compact: "py-1 sm:py-2",
  standard: "py-3 sm:py-4",
  spacious: "py-4 sm:py-6 md:py-8",
  boxed: "p-3 sm:p-4 md:p-6 rounded-lg border border-border bg-card",
};

export function sectionSpacingClass(spacing: SectionSpacing): string {
  return SECTION_SPACING_CLASS[spacing];
}

export const CONTAINER_WIDTH_LABEL: Record<ContainerWidth, string> = {
  full: "Full width",
  wide: "Wide",
  standard: "Standard",
  narrow: "Narrow",
};

export const SECTION_SPACING_LABEL: Record<SectionSpacing, string> = {
  compact: "Compact",
  standard: "Standard",
  spacious: "Spacious",
  boxed: "Boxed cards",
};

/** Plain-words line for the editor's publish summary. */
export function describeLayoutForPublish(theme: StorefrontThemeConfig | null | undefined): string[] {
  if (!theme) return ["Page layout: today's width and spacing — no theme published"];
  return [
    `Page layout: ${CONTAINER_WIDTH_LABEL[normalizeContainerWidth(theme.layout?.container)]} container · ${SECTION_SPACING_LABEL[
      normalizeSectionSpacing(theme.layout?.spacing)
    ]} spacing`,
  ];
}
