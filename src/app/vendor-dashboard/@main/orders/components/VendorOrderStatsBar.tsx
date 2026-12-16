"use client";

import {
  ShoppingBag,
  Banknote,
  Clock,
  Package,
  Truck,
  CheckCircle2,
} from "lucide-react";
import { useGetVendorOrderStatisticsQuery } from "@/features/vendorOrderApi";

// Canonical card + tone palette — mirrors the accounting StatCard
// (src/components/accounting/ui.tsx) so vendor KPIs share the same language.
const CARD =
  "rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]";

const TONES = {
  indigo: "border-border-strong bg-primary-tint text-primary",
  green: "border-[#A7E3C7] bg-[#E9F8F0] text-[#12805A]",
  amber: "border-amber-200 bg-amber-50 text-amber-700",
  sky: "border-sky-200 bg-sky-50 text-sky-700",
  violet: "border-violet-200 bg-violet-50 text-violet-700",
  slate: "border-slate-200 bg-slate-50 text-slate-600",
} as const;
type Tone = keyof typeof TONES;

function StatCard({
  icon,
  label,
  value,
  sub,
  tone,
  isLoading,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  sub?: string;
  tone: Tone;
  isLoading?: boolean;
}) {
  return (
    <div className={CARD}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-500">
            {label}
          </p>
          {isLoading ? (
            <div className="mt-1.5 h-6 w-14 animate-pulse rounded bg-slate-100" />
          ) : (
            <p
              className="mt-1 truncate text-[19px] font-semibold leading-6 tracking-tight tabular-nums text-slate-900"
              title={typeof value === "string" ? value : undefined}
            >
              {value}
            </p>
          )}
          {sub && <p className="mt-1 truncate text-[11px] text-slate-500">{sub}</p>}
        </div>
        <span
          className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg border [&>svg]:h-4 [&>svg]:w-4 ${TONES[tone]}`}
          aria-hidden
        >
          {icon}
        </span>
      </div>
    </div>
  );
}

export function VendorOrderStatsBar() {
  const { data, isLoading } = useGetVendorOrderStatisticsQuery();
  const s = data?.data;

  const fmt = (n?: number) =>
    n === undefined
      ? "—"
      : n >= 1_000_000
      ? `৳${(n / 1_000_000).toFixed(1)}M`
      : n >= 1_000
      ? `৳${(n / 1_000).toFixed(1)}K`
      : `৳${n.toLocaleString()}`;

  const num = (n?: number) =>
    isLoading ? "—" : (n ?? 0).toLocaleString();

  const totalOrders   = s?.total;
  const pendingOrders = (s?.byStatus.pending ?? 0) + (s?.byStatus.confirmed ?? 0);
  const processing    = (s?.byStatus.processing ?? 0) + (s?.byStatus.packaging ?? 0);
  const shipped       = s?.byStatus.shipped ?? 0;
  const delivered     = s?.byStatus.delivered ?? 0;
  const totalRevenue  = s?.totalRevenue;

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      <StatCard
        icon={<ShoppingBag />}
        label="Total Orders"
        value={num(totalOrders)}
        tone="indigo"
        isLoading={isLoading}
      />
      <StatCard
        icon={<Banknote />}
        label="Delivered Value"
        value={isLoading ? "—" : fmt(totalRevenue)}
        sub="Delivered orders · items subtotal"
        tone="green"
        isLoading={isLoading}
      />
      <StatCard
        icon={<Clock />}
        label="New / Pending"
        value={num(pendingOrders)}
        sub="Needs your action"
        tone="amber"
        isLoading={isLoading}
      />
      <StatCard
        icon={<Package />}
        label="Processing"
        value={num(processing)}
        tone="violet"
        isLoading={isLoading}
      />
      <StatCard
        icon={<Truck />}
        label="Shipped"
        value={num(shipped)}
        sub="With courier"
        tone="sky"
        isLoading={isLoading}
      />
      <StatCard
        icon={<CheckCircle2 />}
        label="Delivered"
        value={num(delivered)}
        tone="green"
        isLoading={isLoading}
      />
    </div>
  );
}
