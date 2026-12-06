// lib/storefront-theme/risks.ts
//
// Editor-only crowding predictions. Nothing is measured in the browser: every
// warning is derived from the enum presets plus the nav labels the admin
// already typed, so the result is deterministic and unit-testable. The three
// breakpoints match the sticky preview rail (390 / 768 / 1440).

import type { StorefrontThemeConfig } from "./model";
import { analyzeNavBudget } from "./nav-budget";

export type RiskBreakpointId = "mobile" | "tablet" | "desktop";
export type RiskSeverity = "warning" | "info";

export interface RiskBreakpoint {
  id: RiskBreakpointId;
  label: string;
  width: number;
}

export const RISK_BREAKPOINTS: readonly RiskBreakpoint[] = [
  { id: "mobile", label: "Mobile", width: 390 },
  { id: "tablet", label: "Tablet", width: 768 },
  { id: "desktop", label: "Desktop", width: 1440 },
];

export interface ThemeRisk {
  breakpoint: RiskBreakpointId;
  severity: RiskSeverity;
  message: string;
}

type HomeSection = StorefrontThemeConfig["pages"]["home"]["sections"][number];
type CategorySection = Extract<HomeSection, { type: "categoryStrip" }>;
type TrustSection = Extract<HomeSection, { type: "trustStrip" }>;
type HeroSection = Extract<HomeSection, { type: "hero" }>;

interface SectionByType {
  hero: HeroSection;
  categoryStrip: CategorySection;
  trustStrip: TrustSection;
  productGrid: Extract<HomeSection, { type: "productGrid" }>;
  footer: Extract<HomeSection, { type: "footer" }>;
}

function findSection<T extends keyof SectionByType>(
  config: StorefrontThemeConfig,
  type: T,
): SectionByType[T] | null {
  const sections = config.pages?.home?.sections;
  if (!Array.isArray(sections)) return null;
  const found = sections.find((section) => section.type === type);
  return (found as SectionByType[T] | undefined) ?? null;
}

/** Total vertical footprint of the fixed header on a phone, in px. */
export const HEADER_HEIGHT_PX = {
  topbar: { compact: 32, normal: 40, comfortable: 44 },
  navbar: { compact: 48, normal: 64, comfortable: 80 },
} as const;

function normalizedCategoryCount(section: CategorySection | null): number {
  if (!section) return 0;
  const raw = Number(section.settings?.maxItems);
  if (!Number.isFinite(raw)) return 8;
  return Math.min(48, Math.max(4, Math.round(raw)));
}

/**
 * Warnings for the three preview breakpoints. Empty array = no predicted
 * crowding. Unknown enum values simply never match a rule.
 */
export function analyzeStorefrontRisks(
  config: StorefrontThemeConfig,
  navLabels: string[] = [],
): ThemeRisk[] {
  const risks: ThemeRisk[] = [];
  const header = config.header;
  const navbarHeight = header.navbar.height ?? "normal";
  const topbarHeight = header.topbar.enabled ? header.topbar.height ?? "normal" : null;

  // ── header vertical budget ───────────────────────────────────────────────
  if (topbarHeight && navbarHeight === "comfortable" && topbarHeight === "comfortable") {
    const total = HEADER_HEIGHT_PX.topbar.comfortable + HEADER_HEIGHT_PX.navbar.comfortable;
    risks.push({
      breakpoint: "mobile",
      severity: "warning",
      message: `Top bar + navbar use about ${total}px of a 390px screen before any content. Compact keeps more above the fold.`,
    });
  } else if (navbarHeight === "comfortable") {
    risks.push({
      breakpoint: "mobile",
      severity: "info",
      message: "A comfortable navbar is ~80px tall on mobile; short screens lose room for content.",
    });
  }
  if (topbarHeight === "comfortable" && (header.topbar.message?.length ?? 0) > 40) {
    risks.push({
      breakpoint: "mobile",
      severity: "warning",
      message: "A long top-bar message wraps to two lines at 390px and pushes the navbar down.",
    });
  }

  // ── navigation width ─────────────────────────────────────────────────────
  const budget = analyzeNavBudget(navLabels.filter((label) => label.trim().length > 0));
  const tablet = budget.find((report) => report.id === "tablet");
  const desktop = budget.find((report) => report.id === "desktop");
  if (tablet?.wraps) {
    risks.push({
      breakpoint: "tablet",
      severity: "warning",
      message: `Top-level links need about ${tablet.estimatedWidth}px; the 768px header keeps ~${tablet.trackWidth}px for them, so labels may wrap.`,
    });
  }
  if (desktop?.wraps) {
    risks.push({
      breakpoint: "desktop",
      severity: "warning",
      message: `Top-level links need about ${desktop.estimatedWidth}px; the desktop bar keeps ~${desktop.trackWidth}px.`,
    });
  }

  // ── category strip ───────────────────────────────────────────────────────
  const categories = findSection(config, "categoryStrip");
  const categoryCount = normalizedCategoryCount(categories);
  const container = config.layout?.container;
  if (categories && categories.enabled !== false) {
    if (categories.variant === "horizontal-nav" && categoryCount > 6) {
      risks.push({
        breakpoint: "mobile",
        severity: "warning",
        message: `A horizontal category bar with ${categoryCount} items scrolls sideways at 390px — 6 or fewer is safer.`,
      });
    }
    if (categories.variant === "mosaic" && categoryCount > 8) {
      risks.push({
        breakpoint: "mobile",
        severity: "info",
        message: `Mosaic's large first tile pushes category ${9}+ below the fold at 390px.`,
      });
    }
    if (categories.variant === "horizontal-nav" && categoryCount > 10) {
      risks.push({
        breakpoint: "desktop",
        severity: "info",
        message: `${categoryCount} pill links can overflow a narrow container even at 1440px.`,
      });
    }
    if (container === "narrow" && categoryCount >= 8 && (categories.variant === "mosaic" || categories.variant === "tiles")) {
      risks.push({
        breakpoint: "desktop",
        severity: "info",
        message: `The narrow container makes ${categoryCount} category tiles feel cramped at 1440px.`,
      });
    }
  }

  // ── trust strip ──────────────────────────────────────────────────────────
  const trust = findSection(config, "trustStrip");
  if (trust && trust.enabled !== false) {
    const columns = Number(trust.settings?.columns) || 4;
    if (columns >= 5 && (trust.variant === "cards" || trust.variant === "gradient")) {
      risks.push({
        breakpoint: "mobile",
        severity: "warning",
        message: `${columns} trust columns wrap card titles at 390px — two or three columns is safer.`,
      });
    }
    if (columns === 6 && trust.variant === "cards") {
      risks.push({
        breakpoint: "tablet",
        severity: "info",
        message: "Six bordered trust cards show first at very wide screens; 768px looks tight.",
      });
    }
  }

  // ── hero ─────────────────────────────────────────────────────────────────
  const hero = findSection(config, "hero") as HeroSection | null;
  if (hero?.variant === "split-promo" && container === "narrow") {
    risks.push({
      breakpoint: "desktop",
      severity: "info",
      message: "Split promo needs room for the side promos; the narrow container stacks them early.",
    });
  }

  const order = new Map(RISK_BREAKPOINTS.map((breakpoint, index) => [breakpoint.id, index]));
  return risks.sort(
    (a, b) =>
      (order.get(a.breakpoint) ?? 0) - (order.get(b.breakpoint) ?? 0) ||
      (a.severity === b.severity ? 0 : a.severity === "warning" ? -1 : 1),
  );
}

/** Risks grouped by breakpoint, always all three keys in rail order. */
export function groupRisksByBreakpoint(risks: ThemeRisk[]): Record<RiskBreakpointId, ThemeRisk[]> {
  const grouped: Record<RiskBreakpointId, ThemeRisk[]> = { mobile: [], tablet: [], desktop: [] };
  for (const risk of risks) grouped[risk.breakpoint].push(risk);
  return grouped;
}
