"use client";

// Compact server-side pagination bar used by admin management tables.
// Shows "Showing a–b of n", page-size options, First/Prev/Next/Last and the
// current page indicator. Parent owns page/pageSize state and refetches.

import * as React from "react";
import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface DataPaginationLabels {
  /** Defaults to `Showing ${from}–${to} of ${total} ${noun}`. */
  range?: (from: number, to: number, total: number) => string;
  /** Defaults to `Page ${page} of ${totalPages}`. */
  pageOf?: (page: number, totalPages: number) => string;
  first?: string;
  previous?: string;
  next?: string;
  last?: string;
}

export interface DataPaginationProps {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  isFetching?: boolean;
  className?: string;
  /** e.g. "campaigns" — used in "Showing 1–10 of 42 campaigns". */
  noun?: string;
  labels?: DataPaginationLabels;
}

const BTN =
  "inline-flex h-7 min-w-7 items-center justify-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11.5px] font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40";

export function DataPagination({
  page,
  pageSize,
  total,
  totalPages,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions,
  isFetching,
  className,
  noun = "records",
  labels,
}: DataPaginationProps) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const pages = Math.max(1, totalPages);
  const busy = !!isFetching;

  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-3 py-2", className)}>
      <div className="flex items-center gap-3 text-[11.5px] text-slate-500">
        <span>{labels?.range ? labels.range(from, to, total) : `Showing ${from}–${to} of ${total} ${noun}`}</span>
        {onPageSizeChange && pageSizeOptions && pageSizeOptions.length > 0 && (
          <label className="flex items-center gap-1.5">
            <span className="sr-only">Rows per page</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="h-7 rounded-md border border-slate-200 bg-white px-1.5 text-[11.5px] font-semibold text-slate-600 focus:outline-none focus:ring-2 focus:ring-primary/30"
              aria-label="Rows per page"
            >
              {pageSizeOptions.map((n) => (
                <option key={n} value={n}>
                  {n} / page
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="flex items-center gap-1.5">
        <span className="mr-1 text-[11.5px] tabular-nums text-slate-500">
          {labels?.pageOf ? labels.pageOf(page, pages) : `Page ${page} of ${pages}`}
        </span>
        <button type="button" className={BTN} onClick={() => onPageChange(1)} disabled={busy || page <= 1} aria-label={labels?.first ?? "First page"}>
          <ChevronFirst size={14} />
        </button>
        <button type="button" className={BTN} onClick={() => onPageChange(page - 1)} disabled={busy || page <= 1} aria-label={labels?.previous ?? "Previous page"}>
          <ChevronLeft size={14} />
        </button>
        <button type="button" className={BTN} onClick={() => onPageChange(page + 1)} disabled={busy || page >= pages} aria-label={labels?.next ?? "Next page"}>
          <ChevronRight size={14} />
        </button>
        <button type="button" className={BTN} onClick={() => onPageChange(pages)} disabled={busy || page >= pages} aria-label={labels?.last ?? "Last page"}>
          <ChevronLast size={14} />
        </button>
      </div>
    </div>
  );
}
