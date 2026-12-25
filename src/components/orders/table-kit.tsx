"use client";

// src/components/orders/table-kit.tsx
//
// Shared compact-UI primitives for the Admin + Vendor order-management
// surfaces — one visual language per AI_CONTEXT/AI_DESIGN_SYSTEM.md:
//   - KpiCard: benchmark-styled compact KPI tile (matches the admin
//     dashboard StatCard: rounded-lg, p-3, h-7 primary-tint icon, 20px
//     tabular value, hover border-primary/50, motion-safe transitions).
//   - SortableTh: table header cell with neutral/asc/desc arrow indicators.
//   - ColumnChooser: "Columns" popover — per-column checkboxes, Show all,
//     Reset, visible-count badge.
//   - useColumnVisibility: localStorage-backed visibility prefs (versioned,
//     surface-scoped key; invalid ids are dropped on read).

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Columns3, RotateCcw } from "lucide-react";
import { Checkbox } from "./ui";

// ── KPI card ──────────────────────────────────────────────────────────────────

export function KpiCard({
  icon,
  label,
  value,
  sub,
  active,
  onClick,
  loading,
}: {
  icon: ReactNode;
  label: string;
  value: ReactNode;
  sub?: string;
  active?: boolean;
  onClick?: () => void;
  loading?: boolean;
}) {
  const inner = (
    <div
      className={`h-full rounded-lg border bg-white p-3 text-left motion-safe:transition-colors motion-safe:duration-150 ${
        active ? "border-primary ring-1 ring-primary/25" : "border-border hover:border-primary/50"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
            {label}
          </p>
          {loading ? (
            <div className="mt-1 h-6 w-14 animate-pulse rounded bg-slate-100" />
          ) : (
            <p className="mt-0.5 truncate text-[20px] font-bold leading-6 tabular-nums text-foreground">
              {value}
            </p>
          )}
          {sub && <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{sub}</p>}
        </div>
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-primary-tint text-primary [&>svg]:h-3.5 [&>svg]:w-3.5">
          {icon}
        </span>
      </div>
    </div>
  );
  if (!onClick) return inner;
  return (
    <button type="button" onClick={onClick} aria-pressed={!!active} className="block h-full w-full text-left">
      {inner}
    </button>
  );
}

// ── Sortable header cell ──────────────────────────────────────────────────────

export type SortDir = "asc" | "desc";

export function SortableTh({
  label,
  field,
  sortBy,
  sortOrder,
  onSort,
  className = "",
}: {
  label: string;
  field: string;
  sortBy?: string;
  sortOrder?: SortDir;
  onSort?: (field: string) => void;
  className?: string;
}) {
  const active = sortBy === field;
  const Icon = !active ? ArrowUpDown : sortOrder === "asc" ? ArrowUp : ArrowDown;
  return (
    <th className={`px-3 py-2 text-left ${className}`} aria-sort={active ? (sortOrder === "asc" ? "ascending" : "descending") : "none"}>
      <button
        type="button"
        onClick={() => onSort?.(field)}
        disabled={!onSort}
        className={`group inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.06em] transition-colors ${
          active ? "text-primary" : "text-slate-400 hover:text-slate-600"
        } ${onSort ? "cursor-pointer" : "cursor-default"}`}
      >
        {label}
        {onSort && (
          <Icon
            className={`h-3 w-3 transition-opacity ${active ? "opacity-100" : "opacity-0 group-hover:opacity-60"}`}
            aria-hidden
          />
        )}
      </button>
    </th>
  );
}

// ── Column visibility (localStorage) ──────────────────────────────────────────

const STORAGE_PREFIX = "finixmart:colvis:";
const STORAGE_VERSION = 1;

export interface ColumnDef {
  id: string;
  label: string;
}

/**
 * Per-surface column visibility persisted to localStorage.
 * Key: finixmart:colvis:<surface>:v<version>. Unknown/obsolete ids are
 * dropped on read; missing key = all columns visible.
 */
export function useColumnVisibility(surface: string, columns: ColumnDef[]) {
  const key = `${STORAGE_PREFIX}${surface}:v${STORAGE_VERSION}`;
  const validIds = columns.map((c) => c.id);
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as { hidden?: unknown };
        if (Array.isArray(parsed.hidden)) {
          setHidden(new Set(parsed.hidden.filter((id): id is string => typeof id === "string" && validIds.includes(id))));
        }
      }
    } catch {
      /* corrupted pref — start from defaults */
    }
    setHydrated(true);
  }, [key]); // validIds is derived from the stable `columns` prop per surface

  const persist = useCallback(
    (next: Set<string>) => {
      setHidden(next);
      try {
        window.localStorage.setItem(key, JSON.stringify({ hidden: [...next] }));
      } catch {
        /* storage unavailable — session-only */
      }
    },
    [key]
  );

  const toggle = useCallback(
    (id: string) => {
      const next = new Set(hidden);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      // Never allow hiding every data column.
      if (validIds.every((c) => next.has(c))) return;
      persist(next);
    },
    [hidden, persist, validIds]
  );

  const showAll = useCallback(() => persist(new Set()), [persist]);
  const reset = showAll;

  const isVisible = useCallback((id: string) => !hidden.has(id), [hidden]);
  const visibleCount = validIds.length - hidden.size;

  return { isVisible, toggle, showAll, reset, visibleCount, totalCount: validIds.length, hydrated };
}

// ── Column chooser popover ────────────────────────────────────────────────────

export function ColumnChooser({
  columns,
  isVisible,
  onToggle,
  onShowAll,
  onReset,
  visibleCount,
}: {
  columns: ColumnDef[];
  isVisible: (id: string) => boolean;
  onToggle: (id: string) => void;
  onShowAll: () => void;
  onReset: () => void;
  visibleCount: number;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[12px] font-semibold transition-colors ${
          open || visibleCount < columns.length
            ? "border-primary/40 bg-primary-tint text-primary"
            : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
        }`}
        title="Choose visible columns"
      >
        <Columns3 className="h-3.5 w-3.5" aria-hidden />
        Columns
        <span className="rounded-full bg-slate-100 px-1.5 text-[10px] font-bold text-slate-500">
          {visibleCount}/{columns.length}
        </span>
      </button>

      {open && (
        <div className="absolute right-0 top-9 z-30 w-56 rounded-lg border border-slate-200 bg-white p-2 shadow-lg motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95">
          <div className="flex items-center justify-between px-1.5 pb-1.5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-400">
              Visible columns
            </p>
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary hover:underline"
            >
              <RotateCcw className="h-2.5 w-2.5" aria-hidden />
              Reset
            </button>
          </div>
          <ul className="max-h-64 space-y-0.5 overflow-y-auto">
            {columns.map((c) => (
              <li key={c.id}>
                <label className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1.5 text-[12px] font-medium text-slate-700 transition-colors hover:bg-slate-50">
                  <Checkbox checked={isVisible(c.id)} onChange={() => onToggle(c.id)} />
                  {c.label}
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-1 border-t border-slate-100 pt-1.5">
            <button
              type="button"
              onClick={onShowAll}
              className="w-full rounded-md px-1.5 py-1 text-center text-[11px] font-semibold text-primary hover:bg-primary-tint"
            >
              Show all columns
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
