import type {
  RateCheckAdjustment,
  RateCheckChangeFilter,
  RateCheckChainEntry,
  RateCheckPayBy,
  RateCheckRuleFilter,
  VendorRateCheckRow,
} from "@/features/commissionApi";

export const PAGE_SIZES = [25, 50, 100] as const;

export const VENDOR_RULE_OPTIONS: { value: "" | RateCheckRuleFilter; label: string }[] = [
  { value: "", label: "All rules" },
  { value: "VENDOR_CATEGORY", label: "Vendor + category" },
  { value: "VENDOR", label: "Vendor-wide" },
  { value: "BADGE_CATEGORY", label: "Badge (special)" },
  { value: "BADGE", label: "Badge" },
  { value: "CATEGORY", label: "Category" },
  { value: "GLOBAL_DEFAULT", label: "Global default" },
];

export const BADGE_RULE_OPTIONS: { value: "" | RateCheckRuleFilter; label: string }[] = [
  { value: "", label: "All rules" },
  { value: "BADGE_CATEGORY", label: "Badge (special)" },
  { value: "BADGE", label: "Badge" },
  { value: "CATEGORY", label: "Category" },
  { value: "GLOBAL_DEFAULT", label: "Global default" },
];

export const CHANGE_OPTIONS: { value: "" | RateCheckChangeFilter; label: string }[] = [
  { value: "", label: "All changes" },
  { value: "lower", label: "Lower" },
  { value: "higher", label: "Higher" },
  { value: "same", label: "Same" },
];

export const PAY_BY_LABEL: Record<RateCheckPayBy, string> = {
  VENDOR_WIDE: "Vendor-wide fixed rate",
  VENDOR_SPECIFIC: "Vendor + category rates",
  BADGE: "Badge discount",
  STANDARD: "Standard category rate",
};

/** Keep the last two path segments for compact display; full path goes in title. */
export function shortCategoryPath(fullPath: string): string {
  const parts = fullPath
    .split(">")
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length <= 2) return parts.join(" / ");
  return parts.slice(-2).join(" / ");
}

/** Formats pre-adjustment delta without "pts" or "points". */
export function formatChangeLabel(delta: number): string {
  if (!Number.isFinite(delta) || delta === 0) return "Same";
  const amount = Number(Math.abs(delta).toFixed(2));
  return `${amount}% ${delta > 0 ? "higher" : "lower"}`;
}

/** Formats the summary strip adjustment chip, e.g. "+2% adjustment on all rows". */
export function formatAdjustmentChip(adjustment: RateCheckAdjustment | null | undefined): string | null {
  if (!adjustment) return null;
  const value = Number(adjustment.value);
  if (!Number.isFinite(value)) return null;
  const shown = Number(Math.abs(value).toFixed(2));
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}${shown}% adjustment on all rows`;
}

/** Formats the inline final-column adjustment note without "pts" or "points". */
export function formatInlineAdjustment(
  rowAdjustmentNote: string | null,
  summaryAdjustment: RateCheckAdjustment | null | undefined,
): string | null {
  if (!rowAdjustmentNote) return null;
  if (summaryAdjustment) {
    const value = Number(summaryAdjustment.value);
    if (Number.isFinite(value)) {
      const shown = Number(Math.abs(value).toFixed(2));
      const sign = value > 0 ? "+" : value < 0 ? "-" : "";
      return `incl. ${sign}${shown}% adjustment`;
    }
  }
  const cleaned = rowAdjustmentNote
    .replace(/\s*of the base/gi, "")
    .replace(/\s*pts?\b/gi, "%")
    .replace(/\s*points?\b/gi, "%")
    .trim();
  return `incl. ${cleaned} adjustment`;
}

/** Removes any "pts"/"points" wording from backend summary strings. */
export function cleanDetailText(detail: string): string {
  return detail.replace(/\s+points?\b/gi, "%").replace(/\s+pts?\b/gi, "%");
}

export type BarKind = "standard" | "vendor" | "badge" | "badge-special" | "base";

export const BAR_FILL: Record<BarKind, string> = {
  standard: "bg-slate-400",
  vendor: "bg-indigo-600",
  badge: "bg-amber-300",
  "badge-special": "border border-dashed border-amber-600 bg-amber-100",
  base: "bg-slate-400",
};

export function finalBarKind(row: VendorRateCheckRow): BarKind {
  if (row.winner === "VENDOR_CATEGORY" || row.winner === "VENDOR") return "vendor";
  if (row.winner === "BADGE_CATEGORY") return "badge-special";
  if (row.winner === "BADGE") {
    const badge = row.chain.find((entry) => entry.kind === "BADGE");
    return badge?.label.toLowerCase().includes("special") ? "badge-special" : "badge";
  }
  return "base";
}

export function chainLabel(entry: RateCheckChainEntry): string {
  switch (entry.kind) {
    case "VENDOR_CATEGORY":
      return "Vendor + category";
    case "VENDOR":
      return entry.label.toLowerCase().includes("adjustment") ? "Vendor adjustment" : "Vendor-wide";
    case "BADGE":
      return entry.label.toLowerCase().includes("special") ? "Badge (special)" : "Badge";
    default:
      return entry.label.toLowerCase().includes("global") ? "Global default" : "Category";
  }
}

export const CHAIN_STATE_STYLE = {
  WON: "border border-[#12805A] bg-[#ECFDF5] font-semibold text-[#065F46]",
  BEATEN: "border border-slate-200 bg-slate-50 text-slate-600 line-through",
  INPUT: "border border-slate-300 bg-white text-[#334155]",
} as const;

export const CHAIN_STATE_WORD = {
  WON: "won",
  BEATEN: "beaten",
  INPUT: "used as the base",
} as const;
