// lib/storefront-home/trust.ts
//
// Pure rules for the config-driven homepage trust strip (Phase 2, Step A).
// Zod-free: imported by the server renderer, the admin editor and node tests.
//
// Fallback contract: a config with no `trustStrip` section (Phase 1 configs,
// `sections: []`, or nothing published) returns a null plan, and the homepage
// keeps rendering today's <BenefitsSection /> untouched. An invalid variant or
// column count inside an existing section falls back to the type default
// ("strip" / 6 columns) instead of crashing. Omitted per-card flags mean
// "enabled and visible everywhere".
//
// KPI values are deliberately NOT part of this module: no public endpoint
// exposes product/vendor/order counts today, so the feature is proposed in the
// report instead of being built.

import type {
  HomeSection,
  SectionVisibility,
  StorefrontThemeConfig,
  TrustCard,
  TrustStripVariant,
} from "@/lib/storefront-theme/model";
import { LIMITS, TRUST_STRIP_VARIANTS } from "@/lib/storefront-theme/registry";
import { normalizeItemId } from "@/lib/storefront-theme/ids";
import { VISIBLE_EVERYWHERE } from "./visibility";

export { VISIBLE_EVERYWHERE, visibilityClass } from "./visibility";

export type TrustStripSection = Extract<HomeSection, { type: "trustStrip" }>;

export const TRUST_COLUMNS = [3, 4, 5, 6] as const;
export type TrustColumns = (typeof TRUST_COLUMNS)[number];

export const DEFAULT_TRUST_COLUMNS: TrustColumns = 6;
export const DEFAULT_TRUST_STRIP_VARIANT: TrustStripVariant = "strip";
export const MAX_TRUST_CARDS = LIMITS.trustCards;
export const TRUST_STRIP_SECTION_ID = "home-trust-strip";

export function isTrustStripVariant(value: unknown): value is TrustStripVariant {
  return typeof value === "string" && (TRUST_STRIP_VARIANTS as readonly string[]).includes(value);
}

export function resolveTrustColumns(value: unknown): TrustColumns {
  return (TRUST_COLUMNS as readonly number[]).includes(value as number)
    ? (value as TrustColumns)
    : DEFAULT_TRUST_COLUMNS;
}

/** Omitted = enabled. */
export function trustCardEnabled(card: TrustCard): boolean {
  return card.enabled !== false;
}

/** Omitted = visible on every device. */
export function trustCardVisibility(card: TrustCard): SectionVisibility {
  return { ...VISIBLE_EVERYWHERE, ...(card.visibility ?? {}) };
}

export function enabledTrustCards(cards: TrustCard[]): TrustCard[] {
  return (cards ?? []).filter(trustCardEnabled);
}

export function findTrustStripSection(config: StorefrontThemeConfig | null | undefined): TrustStripSection | null {
  const sections = config?.pages?.home?.sections;
  if (!Array.isArray(sections)) return null;
  return (sections.find((section) => section.type === "trustStrip") as TrustStripSection | undefined) ?? null;
}

export interface ConfiguredTrustStrip {
  cards: TrustCard[];
  variant: TrustStripVariant;
  columns: TrustColumns;
  title: string | null;
  visibility: SectionVisibility;
}

/**
 * null → render today's strip; "hidden" → the published config switched the
 * strip off; "configured" → render the config-driven strip.
 */
export type TrustStripPlan =
  | { mode: "configured"; strip: ConfiguredTrustStrip }
  | { mode: "hidden" }
  | null;

export function resolveTrustStripPlan(config: StorefrontThemeConfig | null | undefined): TrustStripPlan {
  const section = findTrustStripSection(config);
  if (!section) return null;
  const strip = trustStripFromSection(section, config?.trustCards ?? []);
  return strip ? { mode: "configured", strip } : { mode: "hidden" };
}

/** The section itself → render settings; null when switched off / invisible / cardless. */
export function trustStripFromSection(section: TrustStripSection, trustCards: TrustCard[]): ConfiguredTrustStrip | null {
  const visibility = { ...VISIBLE_EVERYWHERE, ...(section.visibility ?? {}) };
  if (section.enabled === false || !(visibility.mobile || visibility.tablet || visibility.desktop)) {
    return null;
  }
  const cards = enabledTrustCards(trustCards);
  if (cards.length === 0) return null;

  return {
    cards,
    variant: isTrustStripVariant(section.variant) ? section.variant : DEFAULT_TRUST_STRIP_VARIANT,
    columns: resolveTrustColumns(section.settings?.columns),
    title: section.settings?.title ?? null,
    visibility,
  };
}

// ── editor transforms (pure, return new arrays) ────────────────────────────

export function createTrustStripSection(existing: TrustStripSection[] = []): TrustStripSection {
  const taken = new Set(existing.map((section) => section.id));
  return {
    id: normalizeItemId(TRUST_STRIP_SECTION_ID, taken),
    type: "trustStrip",
    variant: DEFAULT_TRUST_STRIP_VARIANT,
    enabled: true,
    visibility: { ...VISIBLE_EVERYWHERE },
    settings: { title: null, columns: DEFAULT_TRUST_COLUMNS },
  };
}

/** Append the default section unless one already exists (identity kept). */
export function withTrustStripSection(config: StorefrontThemeConfig): StorefrontThemeConfig {
  if (findTrustStripSection(config)) return config;
  const sections = config.pages.home.sections;
  const existing = sections.filter((section): section is TrustStripSection => section.type === "trustStrip");
  const footerIndex = sections.findIndex((section) => section.type === "footer");
  const next = [...sections];
  next.splice(footerIndex < 0 ? next.length : footerIndex, 0, createTrustStripSection(existing));
  return {
    ...config,
    pages: {
      ...config.pages,
      home: { ...config.pages.home, sections: next },
    },
  };
}

/** Remove every trust strip section → the storefront shows today's strip again. */
export function withoutTrustStripSections(config: StorefrontThemeConfig): StorefrontThemeConfig {
  const sections = config.pages.home.sections;
  const kept = sections.filter((section) => section.type !== "trustStrip");
  if (kept.length === sections.length) return config;
  return { ...config, pages: { ...config.pages, home: { ...config.pages.home, sections: kept } } };
}

export function createTrustCard(cards: TrustCard[], raw: Partial<TrustCard> = {}): TrustCard {
  const taken = new Set(cards.map((card) => card.id));
  return {
    id: normalizeItemId(`trust-card-${cards.length + 1}`, taken),
    icon: "star",
    title: "New benefit",
    subtitle: "",
    href: null,
    tone: "primary",
    enabled: true,
    visibility: { ...VISIBLE_EVERYWHERE },
    ...raw,
  };
}

/** Add a card unless the 8-card cap is reached. */
export function addTrustCard(cards: TrustCard[], raw: Partial<TrustCard> = {}): TrustCard[] {
  if (cards.length >= MAX_TRUST_CARDS) return cards;
  return [...cards, createTrustCard(cards, raw)];
}

export function removeTrustCard(cards: TrustCard[], id: string): TrustCard[] {
  return cards.filter((card) => card.id !== id);
}

export function moveTrustCard(cards: TrustCard[], index: number, dir: -1 | 1): TrustCard[] {
  const target = index + dir;
  if (index < 0 || index >= cards.length || target < 0 || target >= cards.length) return cards;
  const next = [...cards];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/** Fold ids from imported/legacy drafts into the contract regex; valid ids keep identity. */
export function repairTrustCardIds(cards: TrustCard[]): TrustCard[] {
  const taken = new Set<string>();
  return cards.map((card) => {
    const id = normalizeItemId(card.id, taken);
    taken.add(id);
    return id === card.id ? card : { ...card, id };
  });
}

// ── publish summary (plain words) ──────────────────────────────────────────

export const TRUST_VARIANT_LABEL: Record<TrustStripVariant, string> = {
  strip: "Strip (today's tinted row)",
  cards: "Separate cards",
  compact: "Compact icon row",
  gradient: "Gradient band",
};

function devicesLabel(visibility: SectionVisibility): string {
  const shown = [
    visibility.mobile ? "mobile" : null,
    visibility.tablet ? "tablet" : null,
    visibility.desktop ? "desktop" : null,
  ].filter(Boolean) as string[];
  return shown.length === 3 ? "all devices" : shown.length === 0 ? "no devices" : shown.join(", ");
}

/** Human lines naming exactly what a publish would change about the home page. */
export function describeHomeForPublish(config: StorefrontThemeConfig): string[] {
  const section = findTrustStripSection(config);
  if (!section) return ["Home page: today's layout — no custom trust strip saved"];

  if (section.enabled === false) return ["Trust strip: hidden (turned off)"];

  const visibility = { ...VISIBLE_EVERYWHERE, ...(section.visibility ?? {}) };
  const cards = enabledTrustCards(config.trustCards ?? []);
  const variant = isTrustStripVariant(section.variant) ? section.variant : DEFAULT_TRUST_STRIP_VARIANT;
  const title = section.settings?.title?.trim();

  return [
    `Trust strip: ${TRUST_VARIANT_LABEL[variant]}${title ? ` — “${title}”` : ""}`,
    cards.length
      ? `Trust items (${cards.length}): ${cards.map((card) => card.title.trim() || "(untitled)").join(", ")}`
      : "Trust items: none — the strip is not shown",
    `Trust strip devices: ${devicesLabel(visibility)}`,
  ];
}
