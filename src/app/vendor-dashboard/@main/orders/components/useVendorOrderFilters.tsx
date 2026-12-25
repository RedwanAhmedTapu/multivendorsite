"use client";

import { useState, useCallback, useMemo, useEffect } from "react";
import type {
  OrderStatus,
  FulfillmentStatus,
  VendorOrderFilters,
} from "@/features/vendorOrderApi";

// UI-facing filter shape (all strings so <Select>/<Input> bind cleanly).
export interface VendorOrderUiFilters {
  page: number;
  limit: number;
  search: string;
  status: OrderStatus | "";
  fulfillmentStatus: FulfillmentStatus | "";
  /** P1-1 acceptance state filter. */
  acceptanceStatus: string;
  dateFrom: string;
  dateTo: string;
  sortBy: "createdAt" | "subtotal";
  sortOrder: "asc" | "desc";
}

const DEFAULT_FILTERS: VendorOrderUiFilters = {
  page: 1,
  limit: 20,
  search: "",
  status: "",
  fulfillmentStatus: "",
  acceptanceStatus: "",
  dateFrom: "",
  dateTo: "",
  sortBy: "createdAt",
  sortOrder: "desc",
};

export function useVendorOrderFilters() {
  const [filters, setFilters] = useState<VendorOrderUiFilters>(DEFAULT_FILTERS);
  // Debounced copy of the search term — the query key only changes after the
  // vendor stops typing, so we don't fire a request per keystroke.
  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(filters.search.trim()), 400);
    return () => clearTimeout(t);
  }, [filters.search]);

  const setFilter = useCallback(
    <K extends keyof VendorOrderUiFilters>(key: K, value: VendorOrderUiFilters[K]) => {
      setFilters((prev) => ({
        ...prev,
        [key]: value,
        // any filter change resets pagination back to page 1
        page: key === "page" ? (value as number) : 1,
      }));
    },
    []
  );

  const resetFilters = useCallback(() => setFilters(DEFAULT_FILTERS), []);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.search) count++;
    if (filters.status) count++;
    if (filters.fulfillmentStatus) count++;
    if (filters.acceptanceStatus) count++;
    if (filters.dateFrom || filters.dateTo) count++;
    return count;
  }, [filters]);

  // What actually gets passed to useGetVendorOrdersQuery — matches the
  // VendorOrderFilters interface field-for-field (fromDate/toDate, not
  // dateFrom/dateTo), and strips empty values so we don't send "".
  const apiFilters: VendorOrderFilters = useMemo(() => {
    const f: VendorOrderFilters = { page: filters.page, limit: filters.limit };
    if (debouncedSearch) f.search = debouncedSearch;
    if (filters.status) f.status = filters.status;
    if (filters.fulfillmentStatus) f.fulfillmentStatus = filters.fulfillmentStatus;
    if (filters.acceptanceStatus) f.acceptanceStatus = filters.acceptanceStatus;
    if (filters.dateFrom) f.fromDate = filters.dateFrom;
    if (filters.dateTo) f.toDate = filters.dateTo;
    f.sortBy = filters.sortBy;
    f.sortOrder = filters.sortOrder;
    return f;
  }, [filters, debouncedSearch]);

  return { filters, setFilter, resetFilters, activeFilterCount, apiFilters };
}