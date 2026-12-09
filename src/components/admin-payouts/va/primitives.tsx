"use client";

// Vendor-style primitives for the admin payout console. Copied in the same
// visual language as VendorDirectory (slate surfaces, indigo primary, lucide
// icons) without touching the shared payouts/ui.tsx kit or the vendor page.

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { twMerge } from "tailwind-merge";

export function cx(...parts: Array<string | false | null | undefined>) {
  return twMerge(parts.filter(Boolean).join(" "));
}

type ChipTone = "slate" | "indigo" | "emerald" | "amber" | "rose" | "sky";

const CHIP_TONES: Record<ChipTone, string> = {
  slate: "bg-slate-100 text-slate-700 ring-slate-200",
  indigo: "bg-primary-tint text-primary ring-border-strong",
  emerald: "bg-[#E9F8F0] text-[#12805A] ring-[#A7E3C7]",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  rose: "bg-rose-50 text-rose-700 ring-rose-200",
  sky: "bg-sky-50 text-sky-700 ring-sky-200",
};

export function Chip({ tone = "slate", children, className }: { tone?: ChipTone; children: ReactNode; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset", CHIP_TONES[tone], className)}>
      {children}
    </span>
  );
}

export function Kpi({ label, value, hint, icon }: { label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-code-sm text-code-sm uppercase tracking-wider text-slate-500">{label}</div>
          <div className="mt-1 font-headline-md text-headline-md font-bold text-slate-900">{value}</div>
          {hint ? <div className="mt-1 font-body-sm text-body-sm text-slate-500">{hint}</div> : null}
        </div>
        {icon ? <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-tint text-primary">{icon}</div> : null}
      </div>
    </div>
  );
}

export type SegmentItem = {
  key: string;
  label: string;
  count?: number | null;
  href?: string;
  onClick?: () => void;
  title?: string;
};

export function SegmentPills({ items, active, className }: { items: SegmentItem[]; active: string; className?: string }) {
  return (
    <div className={cx("flex flex-wrap items-center gap-1.5", className)} role="tablist" aria-label="Payout sections">
      {items.map((item) => {
        const isActive = item.key === active;
        const inner = (
          <>
            {item.label}
            {item.count !== undefined ? (
              <span className={cx("rounded-full px-1.5 py-0.5 text-[10px] font-semibold", isActive ? "bg-slate-700 text-white" : "bg-slate-200 text-slate-700")}>
                {item.count === null ? "—" : item.count.toLocaleString()}
              </span>
            ) : null}
          </>
        );
        const cls = cx(
          "inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 font-label-sm text-label-sm transition-colors",
          isActive ? "bg-slate-900 font-semibold text-white shadow-sm" : "font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900",
        );
        if (item.href) {
          return (
            <Link key={item.key} href={item.href} role="tab" aria-selected={isActive} aria-current={isActive ? "page" : undefined} title={item.title} className={cls}>
              {inner}
            </Link>
          );
        }
        return (
          <button key={item.key} type="button" role="tab" aria-selected={isActive} title={item.title} onClick={item.onClick} className={cls}>
            {inner}
          </button>
        );
      })}
    </div>
  );
}

function pageWindow(page: number, pages: number): Array<number | "…"> {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const out: Array<number | "…"> = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(pages - 1, page + 1);
  if (start > 2) out.push("…");
  for (let i = start; i <= end; i++) out.push(i);
  if (end < pages - 1) out.push("…");
  out.push(pages);
  return out;
}

export function Pagination({
  page,
  pages,
  total,
  pageSize,
  onPage,
  onPageSize,
  pageSizeOptions = [10, 25, 50],
  noun = "rows",
}: {
  page: number;
  pages: number;
  total: number;
  pageSize: number;
  onPage: (page: number) => void;
  onPageSize?: (size: number) => void;
  pageSizeOptions?: number[];
  noun?: string;
}) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <div className="flex flex-col gap-2 border-t border-slate-200 bg-slate-50/80 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="font-code-sm text-code-sm text-slate-500">
        Showing <strong className="text-slate-800">{from}</strong>–<strong className="text-slate-800">{to}</strong> of <strong className="text-slate-800">{total}</strong> {noun}
      </div>
      <div className="flex items-center gap-2">
        {onPageSize ? (
          <label className="flex items-center gap-1.5 font-code-sm text-code-sm text-slate-500">
            Rows
            <select
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/30"
              value={pageSize}
              onChange={(e) => onPageSize(Number(e.target.value))}
            >
              {pageSizeOptions.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </label>
        ) : null}
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)} className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:opacity-40">
            <ChevronLeft size={15} />
          </button>
          {pageWindow(page, Math.max(pages, 1)).map((n, i) =>
            n === "…" ? (
              <span key={`e${i}`} className="px-1 text-slate-400">…</span>
            ) : (
              <button
                key={n}
                type="button"
                onClick={() => onPage(n)}
                aria-current={n === page ? "page" : undefined}
                className={cx(
                  "h-8 min-w-8 rounded-lg px-2 text-xs font-semibold transition",
                  n === page ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                )}
              >
                {n}
              </button>
            ),
          )}
          <button type="button" aria-label="Next page" disabled={page >= pages} onClick={() => onPage(page + 1)} className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:opacity-40">
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}

export function Overlay({ open, onClose, label, children, wide }: { open: boolean; onClose: () => void; label: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" role="dialog" aria-modal="true" aria-label={label} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} className={cx("max-h-[85vh] w-full overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl", wide ? "max-w-3xl" : "max-w-lg")}>
        {children}
      </div>
    </div>
  );
}

export function Drawer({ open, onClose, title, subtitle, children }: { open: boolean; onClose: () => void; title: ReactNode; subtitle?: ReactNode; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : "Details"}>
      <div className="absolute inset-0 bg-slate-950/40" onClick={onClose} />
      <aside className="absolute right-0 top-0 flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <h2 className="font-headline-md text-headline-md font-bold text-slate-900">{title}</h2>
            {subtitle ? <div className="mt-1 font-body-sm text-body-sm text-slate-500">{subtitle}</div> : null}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900">
            <ChevronRight size={0} className="hidden" />
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </aside>
    </div>
  );
}

export function ActionMenu({ items }: { items: Array<{ label: string; onClick?: () => void; href?: string; danger?: boolean; disabled?: boolean }> }) {
  return (
    <div className="absolute right-0 z-30 mt-1 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
      {items.map((item) => {
        const cls = cx("flex w-full items-center px-3 py-2 text-left font-label-sm text-label-sm transition", item.danger ? "text-rose-600 hover:bg-rose-50" : "text-slate-700 hover:bg-slate-50", item.disabled && "pointer-events-none opacity-50");
        if (item.href) return <Link key={item.label} href={item.href} className={cls}>{item.label}</Link>;
        return <button key={item.label} type="button" disabled={item.disabled} onClick={item.onClick} className={cls}>{item.label}</button>;
      })}
    </div>
  );
}
