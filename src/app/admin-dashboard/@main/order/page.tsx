"use client";

import { useState, useCallback } from "react";
import { ClipboardList } from "lucide-react";
import { toast } from "sonner";

import {
  useGetAllAdminOrdersQuery,
  type AdminOrder,
} from "@/features/adminOrderApi";
import { useOrderFilters } from "@/components/orders/useOrderFilters";
import { OrderStatsBar } from "@/components/orders/OrderStatsBar";
import { OrderFiltersBar } from "@/components/orders/OrderFiltersBar";
import { OrdersTable } from "@/components/orders/OrdersTable";
import { OrderDetailDrawer } from "@/components/orders/OrderDetailDrawer";

export default function AdminOrdersPage() {
  const { filters, setFilter, resetFilters, activeFilterCount, queryParams } = useOrderFilters();
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  // ── Data fetching ─────────────────────────────────────────────────────────
  const {
    data,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useGetAllAdminOrdersQuery(queryParams);

  const orders = data?.data || [];
  const pagination = data?.pagination;

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleViewOrder = useCallback((order: AdminOrder) => {
    setSelectedOrderId(order.id);
  }, []);

  const handleRefresh = () => {
    refetch();
    toast.success("Orders refreshed");
  };

  // KPI click → apply the matching list filter (toggle off when already active)
  const handleKpiFilter = useCallback(
    (key: "all" | "pending" | "needsReview" | "processing" | "shipped" | "delivered") => {
      const clear = () => {
        setFilter("status", undefined);
        setFilter("needsReview", undefined);
      };
      if (key === "all") {
        clear();
        return;
      }
      if (key === "needsReview") {
        setFilter("needsReview", filters.needsReview ? undefined : true);
        setFilter("status", undefined);
        return;
      }
      const statusMap = {
        pending: "PENDING",
        processing: "PROCESSING",
        shipped: "SHIPPED",
        delivered: "DELIVERED",
      } as const;
      const target = statusMap[key as keyof typeof statusMap];
      if (filters.status === target && !filters.needsReview) {
        clear();
      } else {
        setFilter("status", target);
        setFilter("needsReview", undefined);
      }
    },
    [filters.status, filters.needsReview, setFilter]
  );

  const handleExport = () => {
    toast.info("Export feature coming soon");
  };

  return (
    <div className="min-h-full w-full bg-[#F5F8FC]">
      <div className="w-full px-3 py-4 sm:px-4 lg:px-6 space-y-3">

        {/* Page header — compact */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary-tint text-primary">
              <ClipboardList className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-semibold tracking-tight text-slate-900">
                Order Management
              </h1>
              <p className="text-[11px] text-slate-500">
                Manage orders, vendor fulfillment, payments, and risk reviews.
              </p>
            </div>
          </div>

          {pagination && (
            <div className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <p className="text-[11px] text-slate-500 whitespace-nowrap">
                <span className="font-semibold text-slate-900 font-mono">
                  {pagination.total.toLocaleString()}
                </span>{" "}
                total orders
                {activeFilterCount > 0 && (
                  <span className="ml-1.5 font-medium text-primary">
                    · {activeFilterCount} filter{activeFilterCount > 1 ? "s" : ""}
                  </span>
                )}
              </p>
            </div>
          )}
        </div>

        {/* KPI summary — click applies the matching filter */}
        <OrderStatsBar
          activeStatus={filters.status}
          needsReview={!!filters.needsReview}
          onSelect={handleKpiFilter}
        />

        {/* Filter toolbar */}
        <OrderFiltersBar
          filters={filters}
          setFilter={setFilter}
          resetFilters={resetFilters}
          activeFilterCount={activeFilterCount}
          isLoading={isLoading || isFetching}
          onExport={handleExport}
          onRefresh={handleRefresh}
        />

        {/* Orders table — primary workspace */}
        <OrdersTable
          orders={orders}
          pagination={pagination}
          isLoading={isLoading}
          isError={isError}
          filters={filters}
          setFilter={setFilter}
          onViewOrder={handleViewOrder}
        />

        {/* Order detail drawer */}
        <OrderDetailDrawer
          orderId={selectedOrderId}
          orders={orders}
          onNavigate={setSelectedOrderId}
          onClose={() => setSelectedOrderId(null)}
        />
      </div>
    </div>
  );
}
