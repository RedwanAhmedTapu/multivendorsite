"use client";

import { useState } from "react";
import {
  Search,
  X,
  SlidersHorizontal,
  Download,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { useGetVendorsQuery } from "@/features/vendorManageApi";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import type { OrderFilters } from "./useOrderFilters";
import {
  ORDER_STATUS_CONFIG,
  PAYMENT_STATUS_CONFIG,
  FULFILLMENT_STATUS_CONFIG,
} from "./OrderStatusBadge";
import { Btn, Input, Select, Checkbox } from "./ui";

interface Props {
  filters: OrderFilters;
  setFilter: <K extends keyof OrderFilters>(key: K, value: OrderFilters[K]) => void;
  resetFilters: () => void;
  activeFilterCount: number;
  isLoading?: boolean;
  onExport?: () => void;
  onRefresh?: () => void;
}

const RISK_OPTIONS = [
  { value: "LOW", label: "Low Risk" },
  { value: "MEDIUM", label: "Medium Risk" },
  { value: "HIGH", label: "High Risk" },
  { value: "CRITICAL", label: "Critical" },
] as const;

export function OrderFiltersBar({
  filters,
  setFilter,
  resetFilters,
  activeFilterCount,
  isLoading,
  onExport,
  onRefresh,
}: Props) {
  const [panelOpen, setPanelOpen] = useState(false);
  const { data: vendorsData } = useGetVendorsQuery({ limit: 100, status: "ACTIVE" });
  const vendors = vendorsData?.data || [];

  // Removable chips for every active filter
  const chips: { key: string; label: string; clear: () => void }[] = [];
  if (filters.search) chips.push({ key: "search", label: `“${filters.search}”`, clear: () => setFilter("search", "") });
  if (filters.status) chips.push({ key: "status", label: ORDER_STATUS_CONFIG[filters.status]?.label ?? filters.status, clear: () => setFilter("status", undefined) });
  if (filters.paymentStatus) chips.push({ key: "paymentStatus", label: PAYMENT_STATUS_CONFIG[filters.paymentStatus]?.label ?? filters.paymentStatus, clear: () => setFilter("paymentStatus", undefined) });
  if (filters.fulfillmentStatus) chips.push({ key: "fulfillmentStatus", label: FULFILLMENT_STATUS_CONFIG[filters.fulfillmentStatus]?.label ?? filters.fulfillmentStatus, clear: () => setFilter("fulfillmentStatus", undefined) });
  if (filters.riskBand) chips.push({ key: "riskBand", label: `${filters.riskBand} risk`, clear: () => setFilter("riskBand", undefined) });
  if (filters.needsReview) chips.push({ key: "needsReview", label: "Needs review", clear: () => setFilter("needsReview", undefined) });
  if (filters.vendorId) {
    const v = vendors.find((x) => x.id === filters.vendorId);
    chips.push({ key: "vendorId", label: v?.storeName ?? "Vendor", clear: () => setFilter("vendorId", "") });
  }
  if (filters.fromDate || filters.toDate) {
    chips.push({
      key: "dates",
      label: `${filters.fromDate || "…"} → ${filters.toDate || "…"}`,
      clear: () => { setFilter("fromDate", ""); setFilter("toDate", ""); },
    });
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      {/* Primary toolbar — ONE row on desktop (xl+): search · status · date range · filters · actions.
          flex-nowrap is only applied at xl so tablet/mobile can still wrap. */}
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 xl:flex-nowrap">
        {/* Search — grows to consume remaining width */}
        <div className="relative min-w-[180px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            className="h-9 pl-8 text-[12px]"
            placeholder="Search order #, customer name or phone…"
            value={filters.search ?? ""}
            onChange={(e) => setFilter("search", e.target.value)}
          />
          {filters.search && (
            <button
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              onClick={() => setFilter("search", "")}
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Order status — fixed width wrapper (Select is w-full inside) */}
        <div className="w-36 shrink-0">
          <Select
            className="h-9 text-[12px]"
            value={filters.status ?? "ALL"}
            onChange={(e) => setFilter("status", e.target.value === "ALL" ? undefined : (e.target.value as OrderFilters["status"]))}
            aria-label="Order status"
          >
            <option value="ALL">All statuses</option>
            {Object.entries(ORDER_STATUS_CONFIG).map(([key, cfg]) => (
              <option key={key} value={key}>{cfg.label}</option>
            ))}
          </Select>
        </div>

        {/* Date range — same picker as Accounting → Ledger */}
        <div className="w-[228px] shrink-0 sm:w-[248px]">
          <DateRangePicker
            value={{ from: filters.fromDate ?? "", to: filters.toDate ?? "" }}
            onChange={({ from, to }) => {
              setFilter("fromDate", from);
              setFilter("toDate", to);
            }}
            placeholder="Any date range"
            months={1}
            align="start"
            triggerClassName="h-9 rounded-md px-2.5 text-[12px]"
          />
        </div>

        {/* Filters panel toggle */}
        <Btn
          variant={panelOpen || activeFilterCount > 0 ? "primary" : "secondary"}
          size="auto"
          className="h-9 px-3"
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
        </Btn>

        <div className="ml-auto flex items-center gap-1.5">
          {activeFilterCount > 0 && (
            <Btn variant="ghost" size="auto" className="h-9 px-2.5" onClick={resetFilters}>
              <X className="h-3.5 w-3.5" />
              Clear
            </Btn>
          )}
          <Btn variant="secondary" size="auto" className="h-9 px-2.5" onClick={onRefresh} disabled={isLoading} aria-label="Refresh">
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
          </Btn>
          <Btn variant="secondary" size="auto" className="h-9 px-3" onClick={onExport}>
            <Download className="h-3.5 w-3.5" />
            Export
          </Btn>
        </div>
      </div>

      {/* Extended filter panel */}
      {panelOpen && (
        <div className="grid grid-cols-2 gap-2 border-t border-slate-100 px-3 py-3 sm:grid-cols-3 lg:grid-cols-6">
          <label className="block">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400">Payment</span>
            <Select
              className="h-8 text-[12px]"
              value={filters.paymentStatus ?? "ALL"}
              onChange={(e) => setFilter("paymentStatus", e.target.value === "ALL" ? undefined : (e.target.value as OrderFilters["paymentStatus"]))}
            >
              <option value="ALL">All payments</option>
              {Object.entries(PAYMENT_STATUS_CONFIG).map(([key, cfg]) => (
                <option key={key} value={key}>{cfg.label}</option>
              ))}
            </Select>
          </label>

          <label className="block">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400">Fulfillment</span>
            <Select
              className="h-8 text-[12px]"
              value={filters.fulfillmentStatus ?? "ALL"}
              onChange={(e) => setFilter("fulfillmentStatus", e.target.value === "ALL" ? undefined : (e.target.value as OrderFilters["fulfillmentStatus"]))}
            >
              <option value="ALL">All</option>
              {Object.entries(FULFILLMENT_STATUS_CONFIG).map(([key, cfg]) => (
                <option key={key} value={key}>{cfg.label}</option>
              ))}
            </Select>
          </label>

          <label className="block">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400">Risk band</span>
            <Select
              className="h-8 text-[12px]"
              value={filters.riskBand ?? "ALL"}
              onChange={(e) => setFilter("riskBand", e.target.value === "ALL" ? undefined : (e.target.value as OrderFilters["riskBand"]))}
            >
              <option value="ALL">All risk</option>
              {RISK_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </Select>
          </label>

          <label className="block">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400">Vendor</span>
            <Select
              className="h-8 text-[12px]"
              value={filters.vendorId || "ALL"}
              onChange={(e) => setFilter("vendorId", e.target.value === "ALL" ? "" : e.target.value)}
            >
              <option value="ALL">All vendors</option>
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>{v.storeName}</option>
              ))}
            </Select>
          </label>

          <label className="col-span-2 flex items-end gap-2 pb-0.5">
            <Checkbox
              checked={!!filters.needsReview}
              onChange={(e) => setFilter("needsReview", e.target.checked ? true : undefined)}
            />
            <span className="flex items-center gap-1.5 text-[12px] font-medium text-slate-700">
              <ShieldAlert className="h-3.5 w-3.5 text-amber-500" />
              Needs review only
            </span>
          </label>
        </div>
      )}

      {/* Active filter chips */}
      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 px-3 py-2">
          {chips.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={c.clear}
              className="inline-flex items-center gap-1 rounded-full border border-border-strong bg-primary-tint px-2 py-0.5 text-[10px] font-semibold text-primary transition-colors hover:bg-primary-tint/70"
              title="Remove filter"
            >
              {c.label}
              <X className="h-2.5 w-2.5" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
