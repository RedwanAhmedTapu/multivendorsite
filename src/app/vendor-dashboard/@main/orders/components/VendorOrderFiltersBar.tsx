"use client";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import {
  Search,
  X,
} from "lucide-react";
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
        <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
          <Input
            className="pl-9 h-9 text-sm bg-slate-50 border-slate-200 focus:bg-white"
            placeholder="Search order # or customer name…"
            value={filters.search}
            onChange={(e) => setFilter("search", e.target.value)}
          />
          {filters.search && (
            <button
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              onClick={() => setFilter("search", "")}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Order Status */}
        <Select
          value={filters.status || "ALL"}
          onValueChange={(v) => setFilter("status", v === "ALL" ? "" : (v as any))}
        >
          <SelectTrigger className="h-8 text-xs border-slate-200 bg-slate-50 w-36">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Statuses</SelectItem>
            {ORDER_STATUS_OPTIONS.map(({ value, label, dot }) => (
              <SelectItem key={value} value={value}>
                <span className="flex items-center gap-2">
                  <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${dot}`} />
                  {label}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Fulfillment */}
        <Select
          value={filters.fulfillmentStatus || "ALL"}
          onValueChange={(v) => setFilter("fulfillmentStatus", v === "ALL" ? "" : (v as any))}
        >
          <SelectTrigger className="h-8 text-xs border-slate-200 bg-slate-50 w-36">
            <SelectValue placeholder="Fulfillment" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Fulfillment</SelectItem>
            {FULFILLMENT_OPTIONS.map(({ value, label }) => (
              <SelectItem key={value} value={value}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Date range — same picker as Admin Ledger (shared component) */}
        <DateRangePicker
          value={{ from: filters.dateFrom, to: filters.dateTo }}
          onChange={({ from, to }) => {
            setFilter("dateFrom", from);
            setFilter("dateTo", to);
          }}
          triggerClassName="h-8 w-full border-slate-200 bg-slate-50 text-slate-600 sm:w-[200px]"
        />

        {/* Per page — the only "sort-like" control the backend actually supports */}
        <Select
          value={String(filters.limit)}
          onValueChange={(v) => setFilter("limit", Number(v))}
        >
          <SelectTrigger className="h-8 text-xs border-slate-200 bg-slate-50 w-24">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {[10, 20, 50].map((n) => (
              <SelectItem key={n} value={String(n)}>{n} / page</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {activeFilterCount > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={resetFilters}
            className="h-9 flex-shrink-0 text-xs text-slate-500 hover:text-slate-700 gap-1.5"
          >
            <X className="w-3.5 h-3.5" />
            Clear ({activeFilterCount})
          </Button>
        )}
      </div>
    </div>
  );
}