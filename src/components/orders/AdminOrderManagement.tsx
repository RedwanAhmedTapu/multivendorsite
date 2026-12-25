"use client";

// src/components/orders/AdminOrderManagement.tsx
//
// Unified Admin Order Management — rendered by BOTH
//   /admin-dashboard/order            (normal context)
//   /admin-dashboard/order-acceptance (same UI, Needs Attention focused)
// The acceptance queue is embedded as the "Needs attention" section; there is
// exactly one OrdersTable and one OrderDetailDrawer. Route state comes from
// props (focusAcceptance) and query params:
//   ?focus=acceptance  → scroll to / highlight the Needs attention section
//   ?order=<id>        → open the order detail drawer for that order
//   ?vendorOrder=<id>  → highlight that vendor leg inside the drawer
// Notification actionUrls deep-link here (see vendor-order-acceptance
// service/jobs notifyAdmins calls).

import { useState, useCallback, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { ClipboardList, Clock, ChevronDown } from "lucide-react";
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
import { AcceptanceQueuePanel } from "@/components/orders/VendorAcceptanceQueue";

export function AdminOrderManagement({ focusAcceptance = false }: { focusAcceptance?: boolean }) {
  const { filters, setFilter, resetFilters, activeFilterCount, queryParams } = useOrderFilters();
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [attentionOpen, setAttentionOpen] = useState(true);
  const searchParams = useSearchParams();
  const attentionRef = useRef<HTMLElement | null>(null);

  // ── Deep links ────────────────────────────────────────────────────────────
  // ?order=<id> opens the drawer; ?vendorOrder=<legId> highlights that leg;
  // ?focus=acceptance (or the order-acceptance route prop) focuses the section.
  const orderParam = searchParams.get("order");
  const vendorOrderParam = searchParams.get("vendorOrder");
  const focusParam = searchParams.get("focus") === "acceptance";

  useEffect(() => {
    if (orderParam) setSelectedOrderId(orderParam);
  }, [orderParam]);

  const wantsAttention = focusAcceptance || focusParam;
  useEffect(() => {
    if (!wantsAttention) return;
    setAttentionOpen(true);
    // Wait a tick so the section is mounted/laid out, then scroll + focus it.
    const t = setTimeout(() => {
      const el = attentionRef.current;
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      el.focus({ preventScroll: true });
    }, 50);
    return () => clearTimeout(t);
  }, [wantsAttention]);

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

  // Queue cards only carry the order id.
  const handleViewOrderId = useCallback((id: string) => {
    setSelectedOrderId(id);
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

        {/* Needs attention — vendor acceptance queue (P1-1) */}
        <section
          ref={attentionRef}
          id="needs-attention"
          tabIndex={-1}
          aria-label="Needs attention — vendor order acceptance"
          className={`scroll-mt-4 rounded-2xl outline-none transition-shadow ${
            wantsAttention ? "ring-2 ring-primary/30" : ""
          }`}
        >
          <div className="mb-2 flex items-center gap-2 px-1">
            <Clock className="h-4 w-4 text-amber-600" aria-hidden />
            <h2 className="text-sm font-semibold text-slate-900">Needs attention</h2>
            <span className="text-[11px] text-slate-500">
              Vendor acceptance — pending deadlines, rejections and expiries
            </span>
            <button
              type="button"
              onClick={() => setAttentionOpen((v) => !v)}
              aria-expanded={attentionOpen}
              className="ml-auto inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 transition-colors hover:border-primary/40 hover:text-primary"
            >
              {attentionOpen ? "Collapse" : "Expand"}
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${attentionOpen ? "rotate-180" : ""}`} aria-hidden />
            </button>
          </div>
          {attentionOpen && <AcceptanceQueuePanel onViewOrder={handleViewOrderId} />}
        </section>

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

        {/* Order detail drawer — single instance for table + queue drill-in */}
        <OrderDetailDrawer
          orderId={selectedOrderId}
          orders={orders}
          onNavigate={setSelectedOrderId}
          onClose={() => setSelectedOrderId(null)}
          focusVendorOrderId={vendorOrderParam}
        />
      </div>
    </div>
  );
}
