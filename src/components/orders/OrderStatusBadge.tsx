"use client";

import type {
  OrderStatus,
  PaymentStatus,
  FulfillmentStatus,
  CourierOrderStatus,
} from "@/features/adminOrderApi";

// ─── Order Status ─────────────────────────────────────────────────────────────

export const ORDER_STATUS_CONFIG: Record<
  OrderStatus,
  { label: string; cls: string; dot: string }
> = {
  PENDING:           { label: "Pending",        cls: "bg-amber-50 text-amber-700 border-amber-200",    dot: "bg-amber-400" },
  CONFIRMED:         { label: "Confirmed",       cls: "bg-blue-50 text-blue-700 border-blue-200",       dot: "bg-blue-500" },
  PROCESSING:        { label: "Processing",      cls: "bg-primary-tint text-primary border-border-strong", dot: "bg-primary" },
  PACKAGING:         { label: "Packaging",       cls: "bg-violet-50 text-violet-700 border-violet-200", dot: "bg-violet-500" },
  SHIPPED:           { label: "Shipped",         cls: "bg-sky-50 text-sky-700 border-sky-200",          dot: "bg-sky-500" },
  DELIVERED:         { label: "Delivered",       cls: "bg-[#E9F8F0] text-[#12805A] border-[#A7E3C7]", dot: "bg-[#16A36A]" },
  RETURNED:          { label: "Returned",        cls: "bg-orange-50 text-orange-700 border-orange-200", dot: "bg-orange-500" },
  FAILED_TO_DELIVER: { label: "Failed Delivery", cls: "bg-red-50 text-red-700 border-red-200",          dot: "bg-red-500" },
  CANCELLED:         { label: "Cancelled",       cls: "bg-slate-100 text-slate-500 border-slate-200",   dot: "bg-slate-400" },
  REFUNDED:          { label: "Refunded",        cls: "bg-rose-50 text-rose-700 border-rose-200",       dot: "bg-rose-500" },
};

export const PAYMENT_STATUS_CONFIG: Record<
  PaymentStatus,
  { label: string; cls: string }
> = {
  PENDING:  { label: "Unpaid",   cls: "bg-amber-50 text-amber-600 border-amber-200" },
  PAID:     { label: "Paid",     cls: "bg-[#E9F8F0] text-[#12805A] border-[#A7E3C7]" },
  FAILED:   { label: "Failed",   cls: "bg-red-50 text-red-700 border-red-200" },
  PARTIALLY_REFUNDED: { label: "Partially Refunded", cls: "bg-orange-50 text-orange-700 border-orange-200" },
  REFUNDED: { label: "Refunded", cls: "bg-rose-50 text-rose-700 border-rose-200" },
};

export const FULFILLMENT_STATUS_CONFIG: Record<
  FulfillmentStatus,
  { label: string; cls: string }
> = {
  UNFULFILLED:         { label: "Unfulfilled", cls: "bg-slate-100 text-slate-600 border-slate-200" },
  PARTIALLY_FULFILLED: { label: "Partial",     cls: "bg-yellow-50 text-yellow-700 border-yellow-200" },
  FULFILLED:           { label: "Fulfilled",   cls: "bg-primary-tint text-primary border-border-strong" },
  SHIPPED:             { label: "Shipped",     cls: "bg-sky-50 text-sky-700 border-sky-200" },
  DELIVERED:           { label: "Delivered",   cls: "bg-[#E9F8F0] text-[#12805A] border-[#A7E3C7]" },
  RETURNED:            { label: "Returned",    cls: "bg-orange-50 text-orange-700 border-orange-200" },
  CANCELLED:           { label: "Cancelled",   cls: "bg-slate-100 text-slate-500 border-slate-200" },
};

const COURIER_STATUS_CONFIG: Record<
  CourierOrderStatus,
  { label: string; cls: string }
> = {
  PENDING_PICKUP:   { label: "Pending Pickup",   cls: "bg-amber-50 text-amber-700 border-amber-200" },
  READY_FOR_PICKUP: { label: "Ready",            cls: "bg-blue-50 text-blue-700 border-blue-200" },
  PICKUP_PENDING:   { label: "Pickup Pending",   cls: "bg-amber-50 text-amber-600 border-amber-200" },
  PICKED_UP:        { label: "Picked Up",        cls: "bg-primary-tint text-primary border-border-strong" },
  IN_TRANSIT:       { label: "In Transit",       cls: "bg-sky-50 text-sky-700 border-sky-200" },
  OUT_FOR_DELIVERY: { label: "Out for Delivery", cls: "bg-violet-50 text-violet-700 border-violet-200" },
  DELIVERED:        { label: "Delivered",        cls: "bg-[#E9F8F0] text-[#12805A] border-[#A7E3C7]" },
  PARTIAL_DELIVERED: { label: "Partial Delivery", cls: "bg-yellow-50 text-yellow-700 border-yellow-200" },
  FAILED_DELIVERY:  { label: "Failed",           cls: "bg-red-50 text-red-700 border-red-200" },
  RETURNING:        { label: "Returning",        cls: "bg-orange-50 text-orange-700 border-orange-200" },
  RETURNED:         { label: "Returned",         cls: "bg-orange-50 text-orange-600 border-orange-200" },
  CANCELLED:        { label: "Cancelled",        cls: "bg-slate-100 text-slate-500 border-slate-200" },
  ON_HOLD:          { label: "On Hold",          cls: "bg-rose-50 text-rose-600 border-rose-200" },
};

// ─── Components ───────────────────────────────────────────────────────────────

interface BadgeProps {
  size?: "sm" | "md";
}

export function OrderStatusBadge({
  status,
  size = "sm",
}: BadgeProps & { status: OrderStatus }) {
  const cfg = ORDER_STATUS_CONFIG[status] ?? ORDER_STATUS_CONFIG.PENDING;
  const textSize = size === "sm" ? "text-[11px] h-5" : "text-xs h-6";
  return (
    <span
      title={cfg.label}
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 leading-none font-semibold ${textSize} ${cfg.cls}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

export function PaymentStatusBadge({
  status,
  size = "sm",
}: BadgeProps & { status: PaymentStatus }) {
  const cfg = PAYMENT_STATUS_CONFIG[status] ?? PAYMENT_STATUS_CONFIG.PENDING;
  const textSize = size === "sm" ? "text-[11px] h-5" : "text-xs h-6";
  return (
    <span
      title={cfg.label}
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2 leading-none font-semibold ${textSize} ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
}

export function FulfillmentStatusBadge({
  status,
  size = "sm",
}: BadgeProps & { status: FulfillmentStatus }) {
  const cfg = FULFILLMENT_STATUS_CONFIG[status] ?? FULFILLMENT_STATUS_CONFIG.UNFULFILLED;
  const textSize = size === "sm" ? "text-[11px] h-5" : "text-xs h-6";
  return (
    <span
      title={cfg.label}
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2 leading-none font-semibold ${textSize} ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
}

// ── Risk band badge ───────────────────────────────────────────────────────────

export type RiskBand = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export const RISK_BAND_CONFIG: Record<
  RiskBand,
  { label: string; cls: string; dot: string }
> = {
  LOW: {
    label: "Low Risk",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-emerald-500",
  },
  MEDIUM: {
    label: "Medium Risk",
    cls: "bg-amber-50 text-amber-700 border-amber-200",
    dot: "bg-amber-500",
  },
  HIGH: {
    label: "High Risk",
    cls: "bg-orange-50 text-orange-700 border-orange-200",
    dot: "bg-orange-500",
  },
  CRITICAL: {
    label: "Critical",
    cls: "bg-red-50 text-red-700 border-red-200",
    dot: "bg-red-500",
  },
};

/** Resolve band from a stored assessment, or derive from the numeric score. */
export function resolveRiskBand(
  assessment?: { band?: string } | null,
  score?: number | string | null
): RiskBand | null {
  if (assessment?.band && assessment.band in RISK_BAND_CONFIG) {
    return assessment.band as RiskBand;
  }
  if (score === null || score === undefined) return null;
  const n = typeof score === "string" ? Number(score) : score;
  if (!Number.isFinite(n)) return null;
  if (n >= 80) return "CRITICAL";
  if (n >= 60) return "HIGH";
  if (n >= 30) return "MEDIUM";
  return "LOW";
}

export function RiskBandBadge({
  band,
  size = "sm",
}: { band: RiskBand | null; size?: "sm" | "md" }) {
  if (!band) return null;
  const cfg = RISK_BAND_CONFIG[band];
  const textSize = size === "sm" ? "text-[11px] h-5" : "text-xs h-6";
  return (
    <span
      title={cfg.label}
      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 leading-none font-semibold ${textSize} ${cfg.cls}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

export function CourierStatusBadge({
  status,
  size = "sm",
}: BadgeProps & { status: CourierOrderStatus }) {
  const cfg = COURIER_STATUS_CONFIG[status] ?? COURIER_STATUS_CONFIG.PENDING_PICKUP;
  const textSize = size === "sm" ? "text-[11px] h-5" : "text-xs h-6";
  return (
    <span
      title={cfg.label}
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2 leading-none font-semibold ${textSize} ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
}