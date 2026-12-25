"use client";

// src/components/orders/OrderStatsBar.tsx
//
// Compact KPI strip for Admin Order Management — same card language as the
// admin dashboard StatCard (see table-kit.tsx KpiCard). Each card maps to a
// status/needs-review filter so clicking filters the table below.

import {
  ShoppingBag,
  Clock,
  ShieldAlert,
  Loader2,
  Truck,
  PackageCheck,
} from "lucide-react";
import { useGetAdminOrderStatisticsQuery } from "@/features/adminOrderApi";
import { KpiCard } from "./table-kit";

export type KpiKey = "all" | "pending" | "needsReview" | "processing" | "shipped" | "delivered";

interface Kpi {
  key: KpiKey;
  label: string;
  icon: React.ReactNode;
  value: number | undefined;
  sub?: string;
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
      icon: <ShoppingBag />,
      value: stats?.total,
      active: !activeStatus && !needsReview,
    },
    {
      key: "pending",
      label: "Pending",
      icon: <Clock />,
      value: stats?.byStatus.pending,
      active: activeStatus === "PENDING" && !needsReview,
    },
    {
      key: "needsReview",
      label: "Needs Review",
      icon: <ShieldAlert />,
      value: stats?.actionRequired.fraudQueue,
      sub: "fraud queue",
      active: needsReview,
    },
    {
      key: "processing",
      label: "Processing",
      icon: <Loader2 />,
      value: stats?.byStatus.processing,
      active: activeStatus === "PROCESSING" && !needsReview,
    },
    {
      key: "shipped",
      label: "In Transit",
      icon: <Truck />,
      value: stats?.byStatus.shipped,
      active: activeStatus === "SHIPPED" && !needsReview,
    },
    {
      key: "delivered",
      label: "Completed",
      icon: <PackageCheck />,
      value: stats?.byStatus.delivered,
      active: activeStatus === "DELIVERED" && !needsReview,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
      {kpis.map((k) => (
        <KpiCard
          key={k.key}
          icon={k.icon}
          label={k.label}
          value={(k.value ?? 0).toLocaleString()}
          sub={k.sub}
          active={k.active}
          loading={isLoading}
          onClick={() => onSelect(k.key)}
        />
      ))}
    </div>
  );
}
