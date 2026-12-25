"use client";

import { useState, useCallback, useEffect } from "react";
import { ClipboardList, AlertCircle, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import {
  useGetVendorOrdersQuery,
  useGetVendorOrderStatisticsQuery,
  type VendorOrder,
} from "@/features/vendorOrderApi";
import { useVendorOrderFilters } from "./components/useVendorOrderFilters";
import { VendorOrderStatsBar } from "./components/VendorOrderStatsBar";
import { VendorOrderFiltersBar } from "./components/VendorOrderFiltersBar";
import { VendorOrdersTable } from "./components/VendorOrdersTable";
import { VendorOrderDetailDrawer } from "./components/VendorOrderDetailDrawer";

export default function VendorOrdersPage() {
  const {
    filters,
    setFilter,
    resetFilters,
    activeFilterCount,
    apiFilters,
  } = useVendorOrderFilters();

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  // Deep link from notifications: /vendor-dashboard/orders?vendorOrder=<legId>
  // opens the detail drawer for that exact leg on first mount.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("vendorOrder");
    if (id) setSelectedOrderId(id);
  }, []);

  const {
    data,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useGetVendorOrdersQuery(apiFilters);

  // Global (unfiltered) statistics — same query VendorOrderStatsBar uses, so
  // RTK Query serves both from one request. Used only for the header's
  // "needs action" count, which must reflect the whole store, not the page.
  const { data: statsData } = useGetVendorOrderStatisticsQuery();
  const stats = statsData?.data;
  const actionNeeded =
    (stats?.byStatus.confirmed ?? 0) + (stats?.pendingCodConfirmations ?? 0);

  const orders = data?.data || [];
  const pagination = data?.pagination;

  const handleViewOrder = useCallback((order: VendorOrder) => {
    setSelectedOrderId(order.id);
  }, []);

  const handleRefresh = () => {
    refetch();
    toast.success("Orders refreshed");
  };

  const handleExport = () => {
    toast.info("Export feature coming soon");
  };

  return (
    <div className="min-h-full">
      <div className="mx-auto max-w-[1600px] space-y-4 px-4 sm:px-6 pb-6">

        {/* ── Header ─────────────────────────────────────────────────── */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary-tint text-primary">
              <ClipboardList className="w-4 h-4" aria-hidden />
            </div>
            <div className="min-w-0">
              <h1 className="text-[15px] font-semibold leading-tight text-slate-900">Orders</h1>
              <p className="text-[12px] text-slate-500 -mt-0.5">
                Manage customer orders, products, payments and fulfillment.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {actionNeeded > 0 && (
              <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-lg">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" aria-hidden />
                <p className="text-xs text-amber-700 font-semibold">
                  {actionNeeded} order{actionNeeded > 1 ? "s" : ""} need{actionNeeded === 1 ? "s" : ""} action
                </p>
              </div>
            )}

            {pagination && (
              <div className="px-3 py-1.5 bg-white rounded-lg border border-slate-200">
                <p className="text-xs text-slate-500">
                  <span className="font-bold text-slate-900 font-mono">
                    {pagination.total.toLocaleString()}
                  </span>{" "}
                  total
                  {activeFilterCount > 0 && (
                    <span className="ml-1 text-primary font-medium">
                      · {activeFilterCount} filter{activeFilterCount > 1 ? "s" : ""}
                    </span>
                  )}
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={handleRefresh}
              disabled={isFetching}
              aria-label="Refresh orders"
              title="Refresh orders"
              className="grid size-9 place-items-center rounded-lg border border-slate-300 bg-white text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isFetching ? "animate-spin" : ""}`} aria-hidden />
            </button>
          </div>
        </div>

        {/* ── Stats ──────────────────────────────────────────────────── */}
        <VendorOrderStatsBar />

        {/* ── Filters ────────────────────────────────────────────────── */}
        <VendorOrderFiltersBar
          filters={filters}
          setFilter={setFilter}
          resetFilters={resetFilters}
          activeFilterCount={activeFilterCount}
          isLoading={isFetching}
          onRefresh={handleRefresh}
          onExport={handleExport}
        />

        {isFetching && !isLoading && (
          <div className="flex items-center gap-2 text-xs text-slate-500 -mt-2">
            <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
            Updating…
          </div>
        )}

        {/* ── Table ──────────────────────────────────────────────────── */}
        <VendorOrdersTable
          orders={orders}
          pagination={pagination}
          isLoading={isLoading}
          isError={isError}
          filters={filters}
          setFilter={setFilter}
          onViewOrder={handleViewOrder}
          onRetry={() => refetch()}
          hasActiveFilters={activeFilterCount > 0}
          onClearFilters={resetFilters}
        />

        {/* ── Detail Drawer ───────────────────────────────────────────── */}
        <VendorOrderDetailDrawer
          vendorOrderId={selectedOrderId}
          onClose={() => setSelectedOrderId(null)}
        />
      </div>
    </div>
  );
}
