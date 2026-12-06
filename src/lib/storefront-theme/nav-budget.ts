// lib/storefront-theme/nav-budget.ts
//
// Predictive warnings for the header navigation editor. Pure estimates only:
// they flag "too many links" and "labels will wrap" before the admin saves,
// using the same breakpoints the configured header renders at.

export type NavBreakpointId = "desktop" | "tablet" | "mobile";

export interface NavBreakpoint {
  id: NavBreakpointId;
  label: string;
  /** Max top-level links before items are pushed into overflow. */
  budget: number;
  /** Rough horizontal space the links get; Infinity = vertical drawer (no wrap). */
  trackWidth: number;
}

export const NAV_BREAKPOINTS: NavBreakpoint[] = [
  { id: "desktop", label: "Desktop", budget: 8, trackWidth: 760 },
  { id: "tablet", label: "Tablet", budget: 6, trackWidth: 560 },
  { id: "mobile", label: "Mobile drawer", budget: 12, trackWidth: Number.POSITIVE_INFINITY },
];

// ~14px medium text; gap applied between items.
const CHAR_WIDTH = 7.2;
const ITEM_PADDING = 16;
const ITEM_GAP = 20;

export function estimateNavItemWidth(label: string): number {
  return Math.round(label.length * CHAR_WIDTH + ITEM_PADDING);
}

export interface NavBudgetReport extends NavBreakpoint {
  count: number;
  estimatedWidth: number;
  overCount: boolean;
  wraps: boolean;
  warnings: string[];
}

export function analyzeNavBudget(labels: string[]): NavBudgetReport[] {
  const estimatedWidth =
    labels.reduce((sum, label) => sum + estimateNavItemWidth(label), 0) +
    Math.max(labels.length - 1, 0) * ITEM_GAP;

  return NAV_BREAKPOINTS.map((breakpoint) => {
    const overCount = labels.length > breakpoint.budget;
    const wraps = Number.isFinite(breakpoint.trackWidth) && estimatedWidth > breakpoint.trackWidth;
    const warnings: string[] = [];
    if (overCount) {
      warnings.push(
        `${labels.length}/${breakpoint.budget} links — over the ${breakpoint.label.toLowerCase()} budget`,
      );
    }
    if (wraps) {
      warnings.push(
        `Est. ${estimatedWidth}px wide vs ${breakpoint.trackWidth}px track — labels may wrap`,
      );
    }
    return { ...breakpoint, count: labels.length, estimatedWidth, overCount, wraps, warnings };
  });
}

/**
 * Backend already hides zero-product categories/brands; this is the last line
 * of defence so the editor never offers a link to an empty listing.
 */
export function hideEmptySuggestions<T extends { kind: string; productCount: number | null }>(
  suggestions: T[],
): T[] {
  return suggestions.filter(
    (s) => s.kind === "page" || s.productCount === null || s.productCount > 0,
  );
}
