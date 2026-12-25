"use client";

import { useState } from "react";
import { Search, X, SlidersHorizontal, Download, RefreshCw } from "lucide-react";
import { DateRangePicker } from "@/components/ui/date-range-picker";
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

const inputCls =
  "h-9 rounded-md border border-slate-300 bg-white px-2.5 pr-7 text-[12px] outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20";
const btnCls =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-md border px-3 text-[12px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30";
const btnSecondary = `${btnCls} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;
const btnPrimary = `${btnCls} border-primary bg-primary text-white hover:bg-primary-hover`;

interface Props {
  filters: VendorOrderUiFilters;
  setFilter: <K extends keyof VendorOrderUiFilters>(key: K, value: VendorOrderUiFilters[K]) => void;
  resetFilters: () => void;
  activeFilterCount: number;
  isLoading?: boolean;
  onRefresh?: () => void;
  onExport?: () => void;
}

export function VendorOrderFiltersBar({
  filters,
  setFilter,
  resetFilters,
  activeFilterCount,
  isLoading,
  onRefresh,
  onExport,
}: Props) {
  const [panelOpen, setPanelOpen] = useState(false);
  // Secondary filters live behind the Filters button; the badge counts them
  // plus any primary-row filter so the total stays honest.
  const secondaryActive = !!(filters.fulfillmentStatus || filters.acceptanceStatus);

  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      {/* Primary toolbar — ONE row on desktop (xl+); wraps only below xl. */}
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 xl:flex-nowrap">
        {/* Search — grows to consume remaining width */}
        <div className="relative min-w-[180px] flex-1">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            className="h-9 w-full rounded-md border border-slate-300 bg-white py-0 pl-8 pr-8 text-[12px] outline-none transition-colors placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/20"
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
          className={inputCls + " w-36 shrink-0"}
          value={filters.status || "ALL"}
          onChange={(e) => setFilter("status", e.target.value === "ALL" ? "" : (e.target.value as any))}
          aria-label="Order status"
        >
          <option value="ALL">All Statuses</option>
          {ORDER_STATUS_OPTIONS.map(({ value, label }) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>

        {/* Date range — same picker as Accounting → Ledger */}
        <div className="w-[228px] shrink-0 sm:w-[248px]">
          <DateRangePicker
            value={{ from: filters.dateFrom, to: filters.dateTo }}
            onChange={({ from, to }) => {
              setFilter("dateFrom", from);
              setFilter("dateTo", to);
            }}
            placeholder="Any date range"
            months={1}
            align="start"
            triggerClassName="h-9 rounded-md px-2.5 text-[12px]"
          />
        </div>

        {/* Filters panel toggle — Fulfillment + Acceptance */}
        <button
          type="button"
          className={secondaryActive || panelOpen ? btnPrimary : btnSecondary}
          onClick={() => setPanelOpen((v) => !v)}
          aria-expanded={panelOpen}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Filters
          {activeFilterCount > 0 && (
            <span className="ml-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-white/90 px-1 text-[10px] font-bold text-primary">
              {activeFilterCount}
            </span>
          )}
        </button>

        <div className="ml-auto flex items-center gap-1.5">
          {activeFilterCount > 0 && (
            <button type="button" onClick={resetFilters} className={btnSecondary}>
              <X className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              aria-label="Refresh orders"
              title="Refresh orders"
              className={btnSecondary + " !px-2.5"}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
            </button>
          )}
          {onExport && (
            <button type="button" onClick={onExport} className={btnSecondary}>
              <Download className="h-3.5 w-3.5" />
              Export
            </button>
          )}
        </div>
      </div>

      {/* Extended filter panel — fulfillment + acceptance */}
      {panelOpen && (
        <div className="grid grid-cols-2 gap-2 border-t border-slate-100 px-3 py-3 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400">Fulfillment</span>
            <select
              className={inputCls + " w-full"}
              value={filters.fulfillmentStatus || "ALL"}
              onChange={(e) => setFilter("fulfillmentStatus", e.target.value === "ALL" ? "" : (e.target.value as any))}
            >
              <option value="ALL">All Fulfillment</option>
              {FULFILLMENT_OPTIONS.map(({ value, label }) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400">Acceptance</span>
            <select
              className={inputCls + " w-full"}
              value={filters.acceptanceStatus || "ALL"}
              onChange={(e) => setFilter("acceptanceStatus", e.target.value === "ALL" ? "" : e.target.value)}
            >
              <option value="ALL">All Acceptance</option>
              <option value="PENDING">Awaiting response</option>
              <option value="ACCEPTED">Accepted</option>
              <option value="REJECTED">Rejected</option>
              <option value="EXPIRED">Expired</option>
            </select>
          </label>

          <label className="col-span-2 flex items-end gap-2 pb-0.5 sm:col-span-1">
            <button
              type="button"
              onClick={() => setPanelOpen(false)}
              className="text-[11px] font-semibold text-slate-500 hover:text-slate-700"
            >
              Done
            </button>
          </label>
        </div>
      )}
    </div>
  );
}
