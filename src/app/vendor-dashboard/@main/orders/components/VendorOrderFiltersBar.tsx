"use client";

import { Search, X } from "lucide-react";
import type { VendorOrderUiFilters } from "./useVendorOrderFilters";

const ORDER_STATUS_OPTIONS = [
  { value: "CONFIRMED",  label: "New Order",   dot: "bg-blue-500" },
  { value: "PROCESSING", label: "Processing",  dot: "bg-primary" },
  { value: "PACKAGING",  label: "Packaging",   dot: "bg-violet-500" },
  { value: "SHIPPED",    label: "Shipped",     dot: "bg-sky-500" },
  { value: "DELIVERED",  label: "Delivered",   dot: "bg-[#16A36A]" },
  { value: "CANCELLED",  label: "Cancelled",   dot: "bg-slate-400" },
  { value: "RETURNED",   label: "Returned",    dot: "bg-orange-500" },
] as const;

const FULFILLMENT_OPTIONS = [
  { value: "UNFULFILLED",         label: "Unfulfilled" },
  { value: "PARTIALLY_FULFILLED", label: "Partial" },
  { value: "FULFILLED",           label: "Fulfilled" },
  { value: "SHIPPED",             label: "Shipped" },
  { value: "DELIVERED",           label: "Delivered" },
] as const;

const selectCls =
  "h-9 rounded-md border border-slate-300 bg-white px-2.5 pr-7 text-[12px] outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

interface Props {
  filters: VendorOrderUiFilters;
  setFilter: <K extends keyof VendorOrderUiFilters>(key: K, value: VendorOrderUiFilters[K]) => void;
  resetFilters: () => void;
  activeFilterCount: number;
}

export function VendorOrderFiltersBar({
  filters,
  setFilter,
  resetFilters,
  activeFilterCount,
}: Props) {
  return (
    <div className="rounded-xl border border-slate-200/90 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="flex flex-wrap items-center gap-2">
        {/* Search */}
        <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
          <input
            className="h-9 w-full rounded-md border border-slate-300 bg-white py-0 pl-8 pr-8 text-[12px] outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            placeholder="Search order # or customer…"
            value={filters.search}
            onChange={(e) => setFilter("search", e.target.value)}
          />
          {filters.search && (
            <button
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              onClick={() => setFilter("search", "")}
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Order Status */}
        <select
          className={selectCls + " w-36"}
          value={filters.status || "ALL"}
          onChange={(e) => setFilter("status", e.target.value === "ALL" ? "" : (e.target.value as any))}
        >
          <option value="ALL">All Statuses</option>
          {ORDER_STATUS_OPTIONS.map(({ value, label }) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>

        {/* Fulfillment */}
        <select
          className={selectCls + " w-36"}
          value={filters.fulfillmentStatus || "ALL"}
          onChange={(e) => setFilter("fulfillmentStatus", e.target.value === "ALL" ? "" : (e.target.value as any))}
        >
          <option value="ALL">All Fulfillment</option>
          {FULFILLMENT_OPTIONS.map(({ value, label }) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>

        {/* Acceptance (P1-1) */}
        <select
          className={selectCls + " w-40"}
          value={filters.acceptanceStatus || "ALL"}
          onChange={(e) => setFilter("acceptanceStatus", e.target.value === "ALL" ? "" : e.target.value)}
        >
          <option value="ALL">All Acceptance</option>
          <option value="PENDING">Awaiting response</option>
          <option value="ACCEPTED">Accepted</option>
          <option value="REJECTED">Rejected</option>
          <option value="EXPIRED">Expired</option>
        </select>

        {/* Date range — two native date inputs */}
        <div className="flex items-center gap-1">
          <input
            type="date"
            className={selectCls + " w-36"}
            value={filters.dateFrom}
            onChange={(e) => setFilter("dateFrom", e.target.value)}
            aria-label="From date"
          />
          <span className="text-[11px] text-slate-400">–</span>
          <input
            type="date"
            className={selectCls + " w-36"}
            value={filters.dateTo}
            onChange={(e) => setFilter("dateTo", e.target.value)}
            aria-label="To date"
          />
        </div>

        {/* Per page */}
        <select
          className={selectCls + " w-24"}
          value={String(filters.limit)}
          onChange={(e) => setFilter("limit", Number(e.target.value))}
        >
          {[10, 20, 50].map((n) => (
            <option key={n} value={String(n)}>{n} / page</option>
          ))}
        </select>

        {/* Sort — UI only; TODO: wire backend sort param when supported */}
        {/* <select className={selectCls + " w-36"} disabled>
          <option>Newest first</option>
          <option>Oldest first</option>
        </select> */}

        {activeFilterCount > 0 && (
          <button
            onClick={resetFilters}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-[12px] font-semibold text-slate-600 hover:bg-slate-50"
          >
            <X className="h-3.5 w-3.5" />
            Clear ({activeFilterCount})
          </button>
        )}
      </div>
    </div>
  );
}
