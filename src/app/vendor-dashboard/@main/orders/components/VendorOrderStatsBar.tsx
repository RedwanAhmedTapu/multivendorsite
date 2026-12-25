"use client";

import {
  ShoppingBag,
  Clock,
  Package,
  Truck,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { useGetVendorOrderStatisticsQuery } from "@/features/vendorOrderApi";
import { KpiCard } from "@/components/orders/table-kit";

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

  const num = (n?: number) => (isLoading ? "—" : (n ?? 0).toLocaleString());

  const totalOrders   = s?.total;
  const pendingOrders = (s?.byStatus.pending ?? 0) + (s?.byStatus.confirmed ?? 0);
  const codPending    = s?.pendingCodConfirmations ?? 0;
  const processing    = (s?.byStatus.processing ?? 0) + (s?.byStatus.packaging ?? 0);
  const shipped       = s?.byStatus.shipped ?? 0;
  const delivered     = s?.byStatus.delivered ?? 0;
  const cancelled     = s?.byStatus.cancelled ?? 0;
  const totalRevenue  = s?.totalRevenue;

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
      <KpiCard
        icon={<ShoppingBag />}
        label="Total Orders"
        value={num(totalOrders)}
        loading={isLoading}
      />
      <KpiCard
        icon={<Clock />}
        label="New / Pending"
        value={num(pendingOrders)}
        sub={codPending > 0 ? `${codPending} COD to confirm` : "Needs your action"}
        loading={isLoading}
      />
      <KpiCard
        icon={<Package />}
        label="Processing"
        value={num(processing)}
        loading={isLoading}
      />
      <KpiCard
        icon={<Truck />}
        label="Shipped"
        value={num(shipped)}
        sub="With courier"
        loading={isLoading}
      />
      <KpiCard
        icon={<CheckCircle2 />}
        label="Delivered"
        value={num(delivered)}
        sub={totalRevenue !== undefined ? `${fmt(totalRevenue)} delivered value` : undefined}
        loading={isLoading}
      />
      <KpiCard
        icon={<XCircle />}
        label="Cancelled"
        value={num(cancelled)}
        loading={isLoading}
      />
    </div>
  );
}
