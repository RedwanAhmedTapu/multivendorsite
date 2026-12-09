"use client";

// Shared light UI kit for the vendor-dashboard accounting module. Mirrors the
// vendor management language: white rounded-2xl cards, slate-200 borders,
// indigo #1682D4 accents and compact 9px controls.

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Loader2, X } from "lucide-react";
import { twMerge } from "tailwind-merge";

export const cx = (...c: (string | false | null | undefined)[]) => twMerge(c.filter(Boolean).join(" "));

export const inputCls =
  "h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#4FA9EC] focus:ring-2 focus:ring-primary/15 disabled:bg-slate-50 disabled:text-slate-400";
export const selectCls = cx(inputCls, "appearance-none pr-8");
export const textareaCls = cx(inputCls, "h-auto min-h-[80px] py-2");
export const tableCls = "w-full min-w-[720px] border-collapse text-left text-[13px]";
export const thCls =
  "whitespace-nowrap border-b border-slate-200 bg-slate-50 px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500";
export const tdCls = "h-11 border-b border-slate-100 px-3 py-2 align-middle text-slate-700";
export const moneyCls = "tabular-nums";

export function Card({
  title, subtitle, action, children, className, flush,
}: {
  title?: ReactNode; subtitle?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; flush?: boolean;
}) {
  return (
    <section className={cx("rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]", className)}>
      {(title || action) && (
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
          <div className="min-w-0">
            {title && <h2 className="text-[13px] font-semibold text-slate-800">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-[11px] text-slate-500">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      <div className={flush ? "" : "p-4"}>{children}</div>
    </section>
  );
}

const TONES = {
  indigo: "border-border-strong bg-primary-tint text-primary",
  green: "border-[#A7E3C7] bg-[#E9F8F0] text-[#12805A]",
  amber: "border-amber-200 bg-amber-50 text-amber-700",
  red: "border-rose-200 bg-rose-50 text-rose-700",
  slate: "border-slate-200 bg-slate-50 text-slate-600",
  sky: "border-sky-200 bg-sky-50 text-sky-700",
  violet: "border-violet-200 bg-violet-50 text-violet-700",
} as const;
export type Tone = keyof typeof TONES;

export function Badge({ tone = "slate", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded border px-1.5 py-0.5 text-[11px] font-medium leading-4", TONES[tone])}>
      {children}
    </span>
  );
}

export function Button({
  children, onClick, variant = "primary", type = "button", disabled, loading, className, size = "md", title,
}: {
  children: ReactNode; onClick?: () => void; variant?: "primary" | "secondary" | "danger" | "ghost"; type?: "button" | "submit";
  disabled?: boolean; loading?: boolean; className?: string; size?: "sm" | "md"; title?: string;
}) {
  const v = {
    primary: "border border-transparent bg-gradient-to-r from-primary to-violet-600 text-white shadow-[0_4px_12px_rgba(67,56,202,0.22)] hover:opacity-95",
    secondary: "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
    danger: "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100",
    ghost: "border border-transparent bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900",
  }[variant];
  return (
    <button
      type={type}
      title={title}
      onClick={onClick}
      disabled={disabled || loading}
      className={cx(
        "inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "h-7 px-2 text-[11px]" : "h-9 px-3 text-xs",
        v,
        className,
      )}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold text-slate-600">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] leading-4 text-slate-500">{hint}</span>}
    </label>
  );
}

export function EmptyState({ title, body, icon }: { title: string; body?: string; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-10 text-center">
      {icon && <span className="mb-2 grid h-9 w-9 place-items-center rounded-lg bg-white text-slate-400 shadow-sm [&>svg]:h-4 [&>svg]:w-4">{icon}</span>}
      <p className="text-[13px] font-semibold text-slate-700">{title}</p>
      {body && <p className="mt-1 max-w-sm text-[12px] leading-5 text-slate-500">{body}</p>}
    </div>
  );
}

export function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => <div key={i} className="h-9 animate-pulse rounded-lg bg-slate-100" />)}
    </div>
  );
}

/** Inline error surface for failed accounting API calls — shows the
 *  server's message (or a generic fallback) instead of silently rendering
 *  an empty table. */
export function ErrorNotice({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const data: any = (error as any)?.data;
  const message =
    (typeof data?.message === "string" && data.message) ||
    (typeof (error as any)?.error === "string" && (error as any).error) ||
    (typeof (error as any)?.status === "number" ? `Request failed (${(error as any).status})` : null) ||
    "Something went wrong while loading this data.";
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-semibold text-rose-700">Could not load data</p>
        <p className="mt-0.5 text-[11px] leading-4 text-rose-600">{message}</p>
      </div>
      {onRetry && (
        <Button size="sm" variant="secondary" onClick={onRetry}>Retry</Button>
      )}
    </div>
  );
}

export function StatCard({
  label, value, hint, icon, tone = "indigo",
}: { label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode; tone?: Tone }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-500">{label}</p>
          <p className="mt-1 truncate text-[19px] font-semibold tracking-tight text-slate-900 tabular-nums">{value}</p>
          {hint && <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-slate-500">{hint}</p>}
        </div>
        {icon && <span className={cx("grid h-8 w-8 shrink-0 place-items-center rounded-lg border [&>svg]:h-4 [&>svg]:w-4", TONES[tone])}>{icon}</span>}
      </div>
    </div>
  );
}

export function Modal({
  open, title, onClose, children, footer, wide,
}: { open: boolean; title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    ref.current?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-900/40 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id} className={cx("flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-xl outline-none sm:rounded-2xl", wide ? "sm:max-w-3xl" : "sm:max-w-lg")}>
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 id={id} className="text-[14px] font-semibold text-slate-900">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"><X className="h-4 w-4" /></button>
        </div>
        <div className="overflow-y-auto px-4 py-3.5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 px-4 py-2.5">{footer}</div>}
      </div>
    </div>
  );
}

export function money(value: string | number | null | undefined): string {
  const n = typeof value === "number" ? value : Number(value);
  if (value === null || value === undefined || value === "" || !Number.isFinite(n)) return "৳ 0.00";
  return `৳ ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function fmtDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}
