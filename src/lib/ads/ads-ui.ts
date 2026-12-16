// src/lib/ads/ads-ui.ts
//
// Shared types + pure helpers for the Advertisement screens, adapted to the
// REAL backend model (multivendorbackend src/modules/ads). Replaces the old
// demo layer — no sample records live here.

import type {
  AdBillingModel,
  AdCampaign,
  AdCampaignStatus,
  AdDestinationType,
  AdPackage,
  AdPlacementConfig,
  AdType,
  DecimalString,
} from "@/features/adsApi";

export const AD_STATUS_LABEL: Record<AdCampaignStatus, string> = {
  DRAFT: "Draft",
  PENDING_REVIEW: "Pending review",
  REJECTED: "Rejected",
  PAYMENT_PENDING: "Approved · payment pending",
  ACTIVE: "Active",
  PAUSED: "Paused",
  SUSPENDED: "Suspended",
  OUT_OF_BUDGET: "Out of budget",
  ENDED: "Ended",
};

export const AD_TYPE_LABEL: Record<AdType, string> = {
  PRODUCT: "Product Ad",
  STORE: "Store Ad",
  BANNER: "Banner Ad",
};

export const BILLING_LABEL: Record<AdBillingModel, string> = {
  FIXED_DURATION: "Fixed duration",
  CPC: "Cost per click",
};

export const DESTINATION_LABEL: Record<AdDestinationType, string> = {
  PRODUCT: "Product page",
  STORE: "Store page",
  CAMPAIGN_PAGE: "Campaign page",
  EXTERNAL: "External link",
};

export const num = (d: DecimalString | number | null | undefined): number => {
  const n = Number(d ?? 0);
  return Number.isFinite(n) ? n : 0;
};

export const money = (d: DecimalString | number | null | undefined, currency = "৳") =>
  `${currency}${num(d).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

export function placementLabel(placement: string, configs?: AdPlacementConfig[]) {
  return configs?.find((p) => p.placement === placement)?.label ?? placement;
}

export function productsOf(c: AdCampaign) {
  return (c.products ?? [])
    .map((p) => p.product)
    .filter((p): p is NonNullable<typeof p> => !!p && !p.isDeleted)
    .map((p) => ({
      id: p.id,
      name: p.name,
      image: p.images?.[0]?.url ?? null,
    }));
}

export function packageCovers(pkg: AdPackage, type: AdType, placement: string) {
  const types = pkg.adTypes ?? [];
  const placements = pkg.placements ?? [];
  return (!types.length || types.includes(type)) && (!placements.length || placements.includes(placement));
}

// ── list helpers ──────────────────────────────────────────────────────────

export type AdStatusFilter = AdCampaignStatus | "ALL";
export type AdTypeFilter = AdType | "ALL";
export type AdBillingFilter = AdBillingModel | "ALL";
export type AdSort = "newest" | "oldest" | "name";

export interface AdListQuery {
  search?: string;
  status?: AdStatusFilter;
  type?: AdTypeFilter;
  billingModel?: AdBillingFilter;
  sort?: AdSort;
}

const timeOf = (c: AdCampaign) => new Date(c.submittedAt ?? c.updatedAt).getTime();

export function filterAndSortAds(list: AdCampaign[], q: AdListQuery = {}): AdCampaign[] {
  const needle = (q.search ?? "").trim().toLowerCase();
  const out = list.filter(
    (c) =>
      (!q.status || q.status === "ALL" || c.status === q.status) &&
      (!q.type || q.type === "ALL" || c.type === q.type) &&
      (!q.billingModel || q.billingModel === "ALL" || c.billingModel === q.billingModel) &&
      (!needle || c.name.toLowerCase().includes(needle) || (c.vendor?.storeName ?? "").toLowerCase().includes(needle)),
  );
  const sort = q.sort ?? "newest";
  return out.sort((a, b) =>
    sort === "name" ? a.name.localeCompare(b.name) : sort === "oldest" ? timeOf(a) - timeOf(b) : timeOf(b) - timeOf(a),
  );
}

export function paginate<T>(items: T[], page: number, pageSize: number) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);
  return { items: items.slice((current - 1) * pageSize, current * pageSize), page: current, totalPages, total: items.length };
}

export function adSummary(list: AdCampaign[]) {
  const count = (s: AdCampaignStatus) => list.filter((c) => c.status === s).length;
  return {
    total: list.length,
    draft: count("DRAFT"),
    pendingReview: count("PENDING_REVIEW"),
    paymentPending: count("PAYMENT_PENDING"),
    active: count("ACTIVE") + count("OUT_OF_BUDGET"),
    rejected: count("REJECTED"),
    paused: count("PAUSED") + count("SUSPENDED"),
    ended: count("ENDED"),
  };
}

/** Vendor-side editable states (mirrors backend VENDOR_EDITABLE). */
export const canVendorEdit = (status: AdCampaignStatus) => status === "DRAFT" || status === "REJECTED";
export const canVendorWithdraw = (status: AdCampaignStatus) =>
  ["DRAFT", "PENDING_REVIEW", "REJECTED", "PAYMENT_PENDING"].includes(status);
export const canVendorCancel = (status: AdCampaignStatus) => !["ENDED", "SUSPENDED"].includes(status);
export const canVendorPay = (c: AdCampaign) => c.status === "PAYMENT_PENDING" && c.billingModel === "FIXED_DURATION";

// ── create/edit form ──────────────────────────────────────────────────────

export interface AdFormState {
  name: string;
  type: AdType;
  billingModel: AdBillingModel;
  placement: string;
  packageId: string;
  productIds: string[];
  bidCpc: string;
  dailyBudget: string;
  totalBudget: string;
  bannerImage: string;
  destinationType: AdDestinationType | "";
  destinationId: string;
  destinationUrl: string;
}

export type AdFormErrors = Partial<Record<
  "name" | "type" | "placement" | "packageId" | "products" | "bidCpc" | "dailyBudget" | "bannerImage" | "destination",
  string
>>;

export const emptyAdForm = (type: AdType = "PRODUCT"): AdFormState => ({
  name: "",
  type,
  billingModel: "FIXED_DURATION",
  placement: "",
  packageId: "",
  productIds: [],
  bidCpc: "",
  dailyBudget: "",
  totalBudget: "",
  bannerImage: "",
  destinationType: "",
  destinationId: "",
  destinationUrl: "",
});

export function adToForm(c: AdCampaign): AdFormState {
  return {
    name: c.name,
    type: c.type,
    billingModel: c.billingModel,
    placement: c.placement,
    packageId: c.packageId ?? "",
    productIds: productsOf(c).map((p) => p.id),
    bidCpc: c.bidCpc != null ? String(num(c.bidCpc)) : "",
    dailyBudget: c.dailyBudget != null ? String(num(c.dailyBudget)) : "",
    totalBudget: c.totalBudget != null ? String(num(c.totalBudget)) : "",
    bannerImage: c.bannerImage ?? "",
    destinationType: c.destinationType ?? "",
    destinationId: c.destinationId ?? "",
    destinationUrl: c.destinationUrl ?? "",
  };
}

export function formToInput(f: AdFormState): Record<string, unknown> {
  const input: Record<string, unknown> = {
    name: f.name.trim(),
    type: f.type,
    billingModel: f.billingModel,
    placement: f.placement,
  };
  if (f.billingModel === "FIXED_DURATION") input.packageId = f.packageId || null;
  if (f.type === "PRODUCT") input.productIds = f.productIds;
  if (f.type === "BANNER") {
    input.bannerImage = f.bannerImage || null;
    input.bannerImageMobile = f.bannerImage || null;
  }
  if (f.billingModel === "CPC") {
    input.bidCpc = Number(f.bidCpc) || 0;
    input.dailyBudget = Number(f.dailyBudget) || 0;
    input.totalBudget = f.totalBudget ? Number(f.totalBudget) : null;
  }
  if (f.destinationType) {
    input.destinationType = f.destinationType;
    if (f.destinationType === "EXTERNAL") input.destinationUrl = f.destinationUrl.trim();
    // STORE destinations resolve to the advertiser's own storefront server-side.
    else if (f.destinationType !== "STORE") input.destinationId = f.destinationId;
  }
  return input;
}

export function validateAdForm(
  f: AdFormState,
  opts: {
    placements?: AdPlacementConfig[];
    packages?: AdPackage[];
    cpc?: { minCpc: number; maxCpc: number; defaultDailyBudget: number } | null;
  } = {},
): AdFormErrors {
  const e: AdFormErrors = {};
  if (!f.name.trim()) e.name = "Campaign name is required";
  else if (f.name.trim().length > 120) e.name = "Keep the name under 120 characters";
  if (!f.placement) e.placement = "Choose where the ad should appear";
  else {
    const p = opts.placements?.find((x) => x.placement === f.placement);
    if (p && p.adTypes?.length && !p.adTypes.includes(f.type)) e.placement = "This placement does not accept this ad type";
  }
  if (f.type === "PRODUCT" && f.productIds.length === 0) e.products = "Select at least one product";
  if (f.type === "BANNER" && !f.bannerImage.trim()) e.bannerImage = "A banner image URL is required";
  if (f.billingModel === "FIXED_DURATION") {
    if (!f.packageId) e.packageId = "Choose a duration package";
    else {
      const pkg = opts.packages?.find((x) => x.id === f.packageId);
      if (pkg && !packageCovers(pkg, f.type, f.placement)) e.packageId = "This package does not cover the selected type/placement";
    }
  }
  if (f.billingModel === "CPC") {
    const bid = Number(f.bidCpc);
    if (!f.bidCpc || !Number.isFinite(bid)) e.bidCpc = "Enter your cost-per-click bid";
    else if (opts.cpc && (bid < opts.cpc.minCpc || bid > opts.cpc.maxCpc)) e.bidCpc = `Bid must be between ${money(opts.cpc.minCpc)} and ${money(opts.cpc.maxCpc)}`;
    const daily = Number(f.dailyBudget);
    if (!f.dailyBudget || !Number.isFinite(daily) || daily <= 0) e.dailyBudget = "Enter a daily budget";
    else if (opts.cpc?.defaultDailyBudget && daily < opts.cpc.defaultDailyBudget) e.dailyBudget = `Minimum daily budget is ${money(opts.cpc.defaultDailyBudget)}`;
    if (f.totalBudget && (!Number.isFinite(Number(f.totalBudget)) || Number(f.totalBudget) <= 0)) e.dailyBudget = e.dailyBudget ?? "Total budget must be positive";
  }
  if (f.destinationType === "EXTERNAL") {
    const raw = f.destinationUrl.trim();
    let ok = false;
    try {
      const u = new URL(raw);
      ok = u.protocol === "https:" && u.hostname.includes(".") && !/^\d+\.\d+\.\d+\.\d+$/.test(u.hostname);
    } catch { ok = false; }
    if (!ok) e.destination = "External links must be valid https:// URLs";
  } else if (f.destinationType && f.destinationType !== "STORE" && !f.destinationId.trim()) {
    e.destination = "Choose the destination";
  }
  return e;
}

// ── admin review ──────────────────────────────────────────────────────────

export const MAX_REJECTION_REASON = 500;
export const MAX_PRIORITY = 9999;

export function formatAdDate(iso?: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function formatAdDateTime(iso?: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString(undefined, { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}
