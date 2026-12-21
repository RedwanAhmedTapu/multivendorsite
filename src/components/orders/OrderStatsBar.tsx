"use client";

import {
  ShoppingBag,
  Clock,
  ShieldAlert,
  Loader2,
  Truck,
  PackageCheck,
} from "lucide-react";
import { useGetAdminOrderStatisticsQuery } from "@/features/adminOrderApi";
import { Skeleton } from "./ui";

export type KpiKey = "all" | "pending" | "needsReview" | "processing" | "shipped" | "delivered";

interface Kpi {
  key: KpiKey;
  label: string;
  icon: React.ReactNode;
  value: number | undefined;
  active: boolean;
}

export function OrderStatsBar({
  activeStatus,
  needsReview,
  onSelect,
}: {
  activeStatus?: string;
  needsReview: boolean;
  onSelect: (key: KpiKey) => void;
}) {
  const { data, isLoading } = useGetAdminOrderStatisticsQuery();
  const stats = data?.data;

  const kpis: Kpi[] = [
    {
      key: "all",
      label: "Total Orders",
      icon: <ShoppingBag className="h-3.5 w-3.5" />,
      value: stats?.total,
      active: !activeStatus && !needsReview,
    },
    {
      key: "pending",
      label: "Pending",
      icon: <Clock className="h-3.5 w-3.5" />,
      value: stats?.byStatus.pending,
      active: activeStatus === "PENDING" && !needsReview,
    },
    {
      key: "needsReview",
      label: "Needs Review",
      icon: <ShieldAlert className="h-3.5 w-3.5" />,
      value: stats?.actionRequired.fraudQueue,
      active: needsReview,
    },
    {
      key: "processing",
      label: "Processing",
      icon: <Loader2 className="h-3.5 w-3.5" />,
      value: stats?.byStatus.processing,
      active: activeStatus === "PROCESSING" && !needsReview,
    },
    {
      key: "shipped",
      label: "In Transit",
      icon: <Truck className="h-3.5 w-3.5" />,
      value: stats?.byStatus.shipped,
      active: activeStatus === "SHIPPED" && !needsReview,
    },
    {
      key: "delivered",
      label: "Completed",
      icon: <PackageCheck className="h-3.5 w-3.5" />,
      value: stats?.byStatus.delivered,
      active: activeStatus === "DELIVERED" && !needsReview,
    },
  ];

  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
      {kpis.map((k) => (
        <button
          key={k.key}
          type="button"
          onClick={() => onSelect(k.key)}
          aria-pressed={k.active}
          className={`group rounded-xl border bg-white px-3 py-2.5 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors ${
            k.active
              ? "border-primary ring-1 ring-primary/25"
              : "border-slate-200/90 hover:border-border-strong"
          }`}
        >
          <div className="flex items-center gap-1.5 text-slate-400">
            {k.icon}
            <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 group-hover:text-slate-500">
              {k.label}
            </span>
          </div>
          {isLoading ? (
            <Skeleton className="mt-1.5 h-6 w-12" />
          ) : (
            <p className="mt-0.5 text-xl font-bold tracking-tight text-slate-900 font-mono">
              {(k.value ?? 0).toLocaleString()}
            </p>
          )}
        </button>
      ))}
    </div>
  );
}
