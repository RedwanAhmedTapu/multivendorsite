// src/components/footer/footer-designs.ts
//
// Pure helpers shared by the three footer designs. No React, no fetch — so the
// resolution rules are unit-testable and the three designs stay purely
// presentational.
//
// Colour policy: designs consume ONLY global palette tokens (bg-card,
// text-foreground, text-muted-foreground, border, primary, primary-tint…).
// No design introduces its own palette, and no design adds container borders,
// divider lines or shadows — hierarchy comes from spacing and type scale.

// Relative imports (not "@/…") keep this module loadable by node --test.
import type { ContainerWidth } from "../../lib/storefront-theme/model.ts";
import { HOME_LAYOUTS, type HomeLayout } from "../../lib/storefront-theme/registry.ts";

/** The three footer compositions. Ids match FOOTER_VARIANTS in the registry. */
export type FooterDesignId = "standard" | "editorial" | "signature";

export interface FooterDesignMeta {
  id: FooterDesignId;
  name: string;
  tagline: string;
  /** Human description shown in the admin picker. */
  description: string;
}

export const FOOTER_DESIGNS: readonly FooterDesignMeta[] = [
  {
    id: "standard",
    name: "Structured",
    tagline: "Clean · elegant · multi-column",
    description:
      "Balanced link columns under a brand block, with contact and newsletter in a calm right rail. The safest, most scannable layout.",
  },
  {
    id: "editorial",
    name: "Editorial",
    tagline: "Modern · typographic · magazine",
    description:
      "Oversized wordmark and a wide newsletter lead, then link columns on a rule-free grid. Feels like a publication, not a shop.",
  },
  {
    id: "signature",
    name: "Signature",
    tagline: "Premium · brand-first · creative",
    description:
      "A centred brand statement with a tinted newsletter panel and link columns arranged around it. The most distinctive composition.",
  },
] as const;

export const FOOTER_DESIGN_IDS = FOOTER_DESIGNS.map((d) => d.id) as FooterDesignId[];

/** Default design per homepage layout when the settings row has no variant. */
export const DEFAULT_DESIGN_BY_LAYOUT: Record<HomeLayout, FooterDesignId> = {
  layout_1: "standard",
  layout_2: "editorial",
  layout_3: "signature",
};

export function isFooterDesignId(value: unknown): value is FooterDesignId {
  return typeof value === "string" && (FOOTER_DESIGN_IDS as string[]).includes(value);
}

/* ── per-layout footer scopes ──────────────────────────────────────────────
 * A FooterSettings row's `variant` doubles as its scope key, so each homepage
 * layout can own a full footer configuration without a schema change:
 *
 *   null / "standard" | "editorial" | "signature"  → global default row
 *   "layout_N"                                    → layout_N override, design
 *                                                    falls back to the layout
 *                                                    default
 *   "layout_N:<designId>"                         → layout_N override with an
 *                                                    explicit design
 *
 * The backend resolves `GET /footer-settings?layout=layout_N` to the override
 * row when present, otherwise to the global row. */

export type FooterScope = "global" | HomeLayout;

const HOME_LAYOUT_ID_SET: ReadonlySet<string> = new Set<string>(HOME_LAYOUTS);

export interface ParsedFooterVariant {
  scope: FooterScope;
  /** Explicit design id, or null when the scope's default design applies. */
  design: FooterDesignId | null;
}

export function parseFooterVariant(variant: string | null | undefined): ParsedFooterVariant {
  if (!variant) return { scope: "global", design: null };
  const sep = variant.indexOf(":");
  const head = sep === -1 ? variant : variant.slice(0, sep);
  const tail = sep === -1 ? null : variant.slice(sep + 1);
  if (HOME_LAYOUT_ID_SET.has(head)) {
    return { scope: head as HomeLayout, design: isFooterDesignId(tail) ? tail : null };
  }
  return { scope: "global", design: isFooterDesignId(variant) ? variant : null };
}

/** Stored `variant` string for a scope + design choice (null = layout default). */
export function encodeFooterVariant(scope: FooterScope, design: FooterDesignId | null): string | null {
  if (scope === "global") return design;
  return design ? `${scope}:${design}` : scope;
}

/** Admin scope picker options, in display order. */
export const FOOTER_SCOPE_OPTIONS: readonly {
  id: FooterScope;
  label: string;
  description: string;
}[] = [
  { id: "global", label: "Global default", description: "Fallback for every layout without its own footer." },
  { id: "layout_1", label: "Layout 1", description: "Only the homepage Layout 1 footer." },
  { id: "layout_2", label: "Layout 2", description: "Only the homepage Layout 2 footer." },
  { id: "layout_3", label: "Layout 3", description: "Only the homepage Layout 3 footer." },
];

/**
 * Which design to render. An explicitly stored variant always wins (that is
 * what the admin picked); otherwise the layout's own default applies, so each
 * layout looks distinct out of the box.
 */
export function resolveFooterDesign(
  variant: string | null | undefined,
  layoutId: HomeLayout | null | undefined,
): FooterDesignId {
  // parseFooterVariant understands both the legacy bare design id and the
  // layout-scoped "layout_N:<design>" encoding.
  const { design } = parseFooterVariant(variant);
  if (design) return design;
  return DEFAULT_DESIGN_BY_LAYOUT[layoutId ?? "layout_1"];
}

/** Section keys the admin can toggle. Order drives the admin checkbox list. */
export const FOOTER_SECTIONS = [
  { key: "brand", label: "Brand & about" },
  { key: "columns", label: "Link columns" },
  { key: "contact", label: "Contact details" },
  { key: "newsletter", label: "Newsletter" },
  { key: "social", label: "Social links" },
  { key: "payments", label: "Payment methods" },
  { key: "legal", label: "Copyright / legal" },
] as const;

export type FooterSectionKey = (typeof FOOTER_SECTIONS)[number]["key"];

/**
 * Absent keys mean visible — so a row created before section toggles existed
 * (sectionVisibility === null) renders every section, exactly as it did before.
 */
export function isSectionVisible(
  visibility: Record<string, boolean> | null | undefined,
  key: FooterSectionKey,
): boolean {
  if (!visibility) return true;
  const v = visibility[key];
  return typeof v === "boolean" ? v : true;
}

export function visibleSections(
  visibility: Record<string, boolean> | null | undefined,
): FooterSectionKey[] {
  return FOOTER_SECTIONS.filter((s) => isSectionVisible(visibility, s.key)).map((s) => s.key);
}

/** Social links in a stable order; only entries with a URL are returned. */
export const SOCIAL_KEYS = ["facebook", "instagram", "twitter", "youtube", "whatsapp"] as const;
export type SocialKey = (typeof SOCIAL_KEYS)[number];

export interface SocialEntry {
  key: SocialKey;
  url: string;
  label: string;
}

export function collectSocialLinks(source: {
  facebookUrl?: string | null;
  instagramUrl?: string | null;
  twitterUrl?: string | null;
  youtubeUrl?: string | null;
  whatsappUrl?: string | null;
}): SocialEntry[] {
  const labels: Record<SocialKey, string> = {
    facebook: "Facebook",
    instagram: "Instagram",
    twitter: "X (Twitter)",
    youtube: "YouTube",
    whatsapp: "WhatsApp",
  };
  const out: SocialEntry[] = [];
  for (const key of SOCIAL_KEYS) {
    const url = (source as Record<string, string | null | undefined>)[`${key}Url`];
    if (typeof url === "string" && url.trim()) {
      out.push({ key, url: url.trim(), label: labels[key] });
    }
  }
  return out;
}

/** Contact lines, skipping empties. Used by all three designs. */
export interface ContactLine {
  kind: "address" | "email" | "phone";
  value: string;
  href?: string;
}

export function collectContactLines(source: {
  address?: string | null;
  email?: string | null;
  phone1?: string | null;
  phone2?: string | null;
}): ContactLine[] {
  const out: ContactLine[] = [];
  if (source.address?.trim()) out.push({ kind: "address", value: source.address.trim() });
  if (source.email?.trim()) {
    out.push({ kind: "email", value: source.email.trim(), href: `mailto:${source.email.trim()}` });
  }
  for (const phone of [source.phone1, source.phone2]) {
    if (phone?.trim()) {
      out.push({
        kind: "phone",
        value: phone.trim(),
        href: `tel:${phone.replace(/[^\d+]/g, "")}`,
      });
    }
  }
  return out;
}

/**
 * Footer content width — the SAME presets the homepage sections use
 * (components/Container.tsx WIDTH_CLASS), so footer edges line up with the
 * sections above it instead of the old hardcoded max-w-7xl. Without a
 * published container width the legacy max-w-7xl is kept.
 */
export const FOOTER_WIDTH_CLASS: Record<ContainerWidth, string> = {
  full: "w-full max-w-none",
  wide: "mx-auto w-full max-w-7xl",
  standard: "mx-auto w-full max-w-4xl lg:max-w-[85%]",
  narrow: "mx-auto w-full max-w-3xl",
};

export function footerWidthClass(containerWidth?: ContainerWidth | null): string {
  return containerWidth ? FOOTER_WIDTH_CLASS[containerWidth] : "mx-auto w-full max-w-7xl";
}

/** Visible columns with their visible links, already ordered. */
export function visibleColumns<T extends {
  isVisible: boolean;
  elements: { isVisible: boolean; displayOrder: number }[];
}>(columns: T[]): T[] {
  return columns
    .filter((c) => c.isVisible)
    .map((c) => ({
      ...c,
      elements: [...c.elements]
        .filter((e) => e.isVisible)
        .sort((a, b) => a.displayOrder - b.displayOrder),
    }))
    .filter((c) => c.elements.length > 0);
}
