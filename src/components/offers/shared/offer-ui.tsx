// components/offers/shared/offer-ui.tsx
//
// Offer management design system — the presentational pieces shared by the
// Admin and Vendor offer pages (header, approval banner, stat cards, status
// tabs, toolbar, table states, badges, voucher code, confirmation dialog).
// Pure UI: no data fetching and no permission decisions — callers pass in
// what they are allowed to show.
//
// Themed to AI_CONTEXT/AI_DESIGN_SYSTEM.md: flat white surfaces, slate
// borders, single #2495E8 primary accent, semantic status colors, compact
// 10–13px type. No gradients, blobs, or decorative color washes.

"use client";

import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { AlertTriangle, Check, ChevronLeft, ChevronRight, Copy, RefreshCw, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import {
  DISPLAY_STATUS_LABEL,
  offerTypeLabel,
  type OfferDisplayStatus,
} from "@/lib/offers/offer-view";

export type OfferTone = "indigo" | "blue" | "violet" | "cyan" | "emerald" | "amber" | "rose" | "orange" | "slate";

// Tone keys are kept for API compatibility; values now map onto the spec
// palette (primary blue + semantic status colors only).
const TONE: Record<
  OfferTone,
  { soft: string; text: string; ring: string; label: string; hint: string; icon: string }
> = {
  indigo: {
    soft: "bg-primary-tint", text: "text-primary", ring: "ring-border-strong",
    label: "text-primary/80", hint: "text-slate-500", icon: "text-primary",
  },
  blue: {
    soft: "bg-primary-tint", text: "text-primary", ring: "ring-border-strong",
    label: "text-primary/80", hint: "text-slate-500", icon: "text-primary",
  },
  violet: {
    soft: "bg-primary-tint", text: "text-primary", ring: "ring-border-strong",
    label: "text-primary/80", hint: "text-slate-500", icon: "text-primary",
  },
  cyan: {
    soft: "bg-sky-50", text: "text-sky-700", ring: "ring-sky-200",
    label: "text-sky-700/80", hint: "text-slate-500", icon: "text-sky-600",
  },
  emerald: {
    soft: "bg-[#E9F8F0]", text: "text-[#12805A]", ring: "ring-[#A7E3C7]",
    label: "text-[#12805A]/80", hint: "text-slate-500", icon: "text-[#16A36A]",
  },
  amber: {
    soft: "bg-amber-50", text: "text-amber-700", ring: "ring-amber-200",
    label: "text-amber-700/80", hint: "text-slate-500", icon: "text-amber-600",
  },
  rose: {
    soft: "bg-rose-50", text: "text-rose-700", ring: "ring-rose-200",
    label: "text-rose-700/80", hint: "text-slate-500", icon: "text-rose-600",
  },
  orange: {
    soft: "bg-orange-50", text: "text-orange-700", ring: "ring-orange-200",
    label: "text-orange-700/80", hint: "text-slate-500", icon: "text-orange-600",
  },
  slate: {
    soft: "bg-slate-100", text: "text-slate-700", ring: "ring-slate-200",
    label: "text-slate-600", hint: "text-slate-500", icon: "text-slate-500",
  },
};

/** Card surface used across every offer page. */
export const offerCard = "rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]";

/** Thin accent strip that tops the main list card on every offer page. */
export const offerAccentBar = "h-1 w-full bg-primary";

/** Primary action. */
export const offerPrimaryButton =
  "border border-primary bg-primary text-white hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2";

/** Secondary action. */
export const offerSecondaryButton =
  "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-slate-300";

// ---------------------------------------------------------------------------
// Header
// ---------------------------------------------------------------------------

export function OfferPageHeader({
  icon: Icon,
  eyebrow,
  title,
  description,
  actions,
  meta,
}: {
  icon: LucideIcon;
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  meta?: React.ReactNode;
}) {
  return (
    <header className={offerCard}>
      <div className="flex flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-5">
        <div className="flex min-w-0 items-start gap-3.5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary-tint text-primary ring-1 ring-border-strong">
            <Icon className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0">
            {eyebrow && (
              <span className="inline-flex items-center rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                {eyebrow}
              </span>
            )}
            <h1 className="mt-1 truncate text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">{title}</h1>
            {description && <p className="mt-0.5 max-w-2xl text-[13px] text-slate-500">{description}</p>}
            {meta && <div className="mt-2.5 flex flex-wrap items-center gap-2">{meta}</div>}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:justify-end">{actions}</div>}
      </div>
    </header>
  );
}

/** Small pill for header metadata (limits, scopes). */
export function OfferMetaPill({ icon: Icon, children, tone = "slate" }: { icon?: LucideIcon; children: React.ReactNode; tone?: OfferTone }) {
  const t = TONE[tone];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-medium ring-1 ring-inset", t.text, t.ring)}>
      {Icon && <Icon className={cn("h-3.5 w-3.5", t.icon)} aria-hidden />}
      {children}
    </span>
  );
}

/** Title row above a page section (list card, permissions panel). */
export function OfferSectionHeading({
  icon: Icon,
  title,
  description,
  count,
  tone = "indigo",
  actions,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  count?: React.ReactNode;
  tone?: OfferTone;
  actions?: React.ReactNode;
}) {
  const t = TONE[tone];
  return (
    <div className="flex flex-col gap-3 border-b border-slate-200/80 bg-slate-50/60 px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-lg ring-1 ring-inset [&>svg]:h-4 [&>svg]:w-4", t.soft, t.text, t.ring)}>
          <Icon aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-slate-900">
            {title}
            {count !== undefined && count !== null && (
              <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-primary ring-1 ring-inset ring-border-strong">{count}</span>
            )}
          </p>
          {description && <p className="truncate text-xs text-slate-500">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 sm:shrink-0">{actions}</div>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Banner (approval notices etc.)
// ---------------------------------------------------------------------------

export function OfferBanner({
  tone = "amber",
  icon: Icon = AlertTriangle,
  title,
  children,
  action,
}: {
  tone?: Extract<OfferTone, "amber" | "indigo" | "rose" | "cyan" | "emerald">;
  icon?: LucideIcon;
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  const t = TONE[tone];
  return (
    <div role="status" className={cn("flex flex-col gap-3 rounded-xl px-4 py-3 ring-1 ring-inset sm:flex-row sm:items-center sm:justify-between", t.soft, t.ring)}>
      <div className="flex items-start gap-3">
        <span className={cn("mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white ring-1 ring-inset", t.text, t.ring)}>
          <Icon className="h-4 w-4" aria-hidden />
        </span>
        <div className="text-[13px]">
          <p className={cn("font-semibold", t.text)}>{title}</p>
          {children && <div className="mt-0.5 text-slate-600">{children}</div>}
        </div>
      </div>
      {action && <div className="shrink-0 sm:pl-2">{action}</div>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Stat cards
// ---------------------------------------------------------------------------

export function OfferStatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone,
  loading,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon: LucideIcon;
  tone: OfferTone;
  loading?: boolean;
}) {
  const t = TONE[tone];
  return (
    <div className="group rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-shadow duration-200 hover:shadow-[0_4px_12px_-4px_rgba(15,23,42,0.10)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className={cn("truncate text-[10px] font-semibold uppercase tracking-wide", t.label)}>{label}</p>
          {loading ? (
            <Skeleton className="mt-2 h-7 w-16" />
          ) : (
            <p className="mt-1.5 text-[22px] font-semibold leading-none tracking-tight text-slate-900 tabular-nums">{value}</p>
          )}
          {hint && !loading && <p className={cn("mt-1.5 line-clamp-2 text-[11px] leading-4", t.hint)}>{hint}</p>}
        </div>
        <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-lg ring-1 ring-inset [&>svg]:h-[18px] [&>svg]:w-[18px]", t.soft, t.text, t.ring)}>
          <Icon aria-hidden />
        </span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Badges
// ---------------------------------------------------------------------------

const STATUS_STYLE: Record<OfferDisplayStatus, string> = {
  active: "bg-[#E9F8F0] text-[#12805A] ring-[#A7E3C7]",
  scheduled: "bg-primary-tint text-primary ring-border-strong",
  pending: "bg-amber-50 text-amber-700 ring-amber-200",
  inactive: "bg-slate-100 text-slate-600 ring-slate-200",
  expired: "bg-rose-50/70 text-rose-500 ring-rose-100",
  rejected: "bg-rose-50 text-rose-700 ring-rose-200",
};

const STATUS_DOT: Record<OfferDisplayStatus, string> = {
  active: "bg-[#16A36A]",
  scheduled: "bg-primary",
  pending: "bg-amber-500",
  inactive: "bg-slate-400",
  expired: "bg-rose-300",
  rejected: "bg-rose-600",
};

export function OfferStatusBadge({ status, className }: { status: OfferDisplayStatus; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", STATUS_STYLE[status], className)}>
      <span aria-hidden className={cn("h-1.5 w-1.5 rounded-full", STATUS_DOT[status])} />
      {DISPLAY_STATUS_LABEL[status]}
    </span>
  );
}

const TYPE_STYLE: Record<string, string> = {
  VOUCHER: "bg-primary-tint text-primary ring-border-strong",
  FLASH_SALE: "bg-orange-50 text-orange-700 ring-orange-200",
  COUNTDOWN_DEAL: "bg-sky-50 text-sky-700 ring-sky-200",
  REGULAR_DISCOUNT: "bg-primary-tint text-primary ring-border-strong",
};

export function OfferTypeBadge({ type }: { type: string }) {
  return (
    <span className={cn("inline-flex whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset", TYPE_STYLE[type] ?? "bg-slate-100 text-slate-600 ring-slate-200")}>
      {offerTypeLabel(type)}
    </span>
  );
}

/** Thin usage meter — only rendered when a usage limit exists. */
export function UsageMeter({ percent }: { percent: number }) {
  return (
    <div className="mt-1 h-1 w-20 overflow-hidden rounded-full bg-slate-100" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label="Usage">
      <div className={cn("h-full rounded-full", percent >= 90 ? "bg-rose-500" : percent >= 70 ? "bg-amber-500" : "bg-primary")} style={{ width: `${percent}%` }} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Status tabs (segmented control, keyboard accessible)
// ---------------------------------------------------------------------------

export function OfferStatusTabs<T extends string>({
  value,
  onChange,
  tabs,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  tabs: { value: T; label: string; count?: number }[];
  label: string;
}) {
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = (i + d + tabs.length) % tabs.length;
    refs.current[next]?.focus();
    onChange(tabs[next].value);
  };
  return (
    <div role="tablist" aria-label={label} className="flex max-w-full gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1 ring-1 ring-slate-200 [scrollbar-width:none]">
      {tabs.map((t, i) => {
        const selected = t.value === value;
        return (
          <button
            key={t.value}
            ref={(el) => { refs.current[i] = el; }}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(t.value)}
            onKeyDown={(e) => onKey(e, i)}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30",
              selected
                ? "bg-white text-slate-900 shadow-sm ring-1 ring-inset ring-slate-200"
                : "text-slate-600 hover:bg-white/60 hover:text-slate-900",
            )}
          >
            {t.label}
            {typeof t.count === "number" && t.count > 0 && (
              <span className={cn("rounded-full px-1.5 text-[11px] font-semibold tabular-nums", selected ? "bg-primary-tint text-primary" : "bg-white text-slate-500 ring-1 ring-inset ring-slate-200")}>{t.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Toolbar
// ---------------------------------------------------------------------------

export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [v, setV] = React.useState(value);
  React.useEffect(() => {
    const id = setTimeout(() => setV(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return v;
}

const toolbarInput =
  "h-9 w-full rounded-md border border-slate-300 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

export function OfferSearchInput({ value, onChange, placeholder, label }: { value: string; onChange: (v: string) => void; placeholder: string; label: string }) {
  return (
    <div className="relative min-w-0 flex-1">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
      <input
        type="search"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(toolbarInput, "pl-9 pr-8")}
      />
      {value && (
        <button type="button" onClick={() => onChange("")} aria-label="Clear search" className="absolute right-2 top-1/2 grid h-5 w-5 -translate-y-1/2 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export function OfferSelect<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  label: string;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
      className={cn(toolbarInput, "min-w-0 px-3")}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}

// ---------------------------------------------------------------------------
// Table states
// ---------------------------------------------------------------------------

export function OfferTableSkeleton({ rows = 5, cols = 6 }: { rows?: number; cols?: number }) {
  return (
    <div className="divide-y divide-slate-100" aria-busy="true" aria-label="Loading offers">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex items-center gap-4 px-4 py-3.5">
          <div className="flex min-w-0 flex-[2] items-center gap-3">
            <Skeleton className="h-9 w-9 rounded-lg" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-2/3" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          </div>
          {Array.from({ length: Math.max(0, cols - 2) }).map((__, c) => (
            <Skeleton key={c} className="hidden h-3.5 flex-1 md:block" />
          ))}
          <Skeleton className="h-7 w-7 rounded-md" />
        </div>
      ))}
    </div>
  );
}

export function OfferEmptyState({ icon: Icon, title, description, action }: { icon: LucideIcon; title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-xl bg-primary-tint text-primary ring-1 ring-inset ring-border-strong">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <p className="mt-3.5 text-[13px] font-semibold text-slate-900">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[13px] text-slate-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function OfferErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-xl bg-rose-50 text-rose-500 ring-1 ring-inset ring-rose-200">
        <AlertTriangle className="h-5 w-5" aria-hidden />
      </span>
      <p className="mt-3 text-[13px] font-semibold text-slate-900">Couldn&apos;t load offers</p>
      <p className="mt-1 max-w-sm text-[13px] text-slate-500">{message}</p>
      {onRetry && (
        <Button type="button" variant="outline" size="sm" className={cn("mt-4 h-9", offerSecondaryButton)} onClick={onRetry}>
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Try again
        </Button>
      )}
    </div>
  );
}

/** Message from an RTK Query error, without leaking anything sensitive. */
export function offerErrorMessage(error: unknown): string {
  const e = error as { status?: unknown; data?: { message?: unknown } } | undefined;
  if (e?.status === 401) return "Your session has expired. Please sign in again.";
  if (e?.status === 403) return "You don't have permission to view these offers.";
  if (typeof e?.data?.message === "string" && e.data.message.length < 200) return e.data.message;
  if (e?.status === "FETCH_ERROR") return "The server could not be reached. Check your connection and try again.";
  return "Something went wrong while loading offers.";
}

export function OfferPagination({
  page,
  hasNext,
  onPage,
  shown,
  busy,
}: {
  page: number;
  hasNext: boolean;
  onPage: (p: number) => void;
  shown: number;
  busy?: boolean;
}) {
  if (page === 1 && !hasNext) return null;
  return (
    <nav aria-label="Offer pages" className="flex items-center justify-between gap-3 border-t border-slate-200/80 px-4 py-2.5 text-xs text-slate-500">
      <span>Page {page} · {shown} shown</span>
      <div className="flex items-center gap-1.5">
        <Button type="button" variant="outline" size="sm" className={cn("h-8", offerSecondaryButton)} disabled={page <= 1 || busy} onClick={() => onPage(page - 1)}>
          <ChevronLeft className="h-4 w-4" /> <span className="sr-only sm:not-sr-only">Previous</span>
        </Button>
        <Button type="button" variant="outline" size="sm" className={cn("h-8", offerSecondaryButton)} disabled={!hasNext || busy} onClick={() => onPage(page + 1)}>
          <span className="sr-only sm:not-sr-only">Next</span> <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </nav>
  );
}

// ---------------------------------------------------------------------------
// Voucher code with copy
// ---------------------------------------------------------------------------

export function VoucherCode({ code, size = "sm" }: { code: string; size?: "sm" | "lg" }) {
  const [copied, setCopied] = React.useState(false);
  React.useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(id);
  }, [copied]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md border border-dashed border-border-strong bg-primary-tint font-mono font-semibold text-primary", size === "lg" ? "px-3 py-1.5 text-base tracking-wider" : "px-1.5 py-0.5 text-[11px]")}>
      {code}
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? `Copied ${code}` : `Copy voucher code ${code}`}
        className="grid place-items-center rounded p-0.5 text-primary/70 hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
      >
        {copied ? <Check className={size === "lg" ? "h-4 w-4" : "h-3 w-3"} /> : <Copy className={size === "lg" ? "h-4 w-4" : "h-3 w-3"} />}
      </button>
      <span className="sr-only" aria-live="polite">{copied ? "Copied" : ""}</span>
    </span>
  );
}

// ---------------------------------------------------------------------------
// Confirmation dialog
// ---------------------------------------------------------------------------

export function OfferConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmText,
  tone = "default",
  busy,
  onConfirm,
  confirmDisabled,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: React.ReactNode;
  confirmText: string;
  tone?: "default" | "destructive" | "success";
  busy?: boolean;
  onConfirm: () => void;
  confirmDisabled?: boolean;
  children?: React.ReactNode;
}) {
  const iconTone = tone === "destructive" ? "bg-rose-50 text-rose-600 ring-rose-200" : tone === "success" ? "bg-[#E9F8F0] text-[#12805A] ring-[#A7E3C7]" : "bg-primary-tint text-primary ring-border-strong";
  const btnTone = tone === "destructive" ? "bg-[#E05252] text-white hover:bg-[#c94545]" : tone === "success" ? "bg-[#16A36A] text-white hover:bg-[#12805A]" : offerPrimaryButton;
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!busy) onOpenChange(o); }}>
      <DialogContent className="rounded-xl sm:max-w-md">
        <DialogHeader>
          <div className="flex items-start gap-3">
            <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-lg ring-1 ring-inset", iconTone)}>
              {tone === "success" ? <Check className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
            </span>
            <div className="space-y-1 text-left">
              <DialogTitle className="text-sm font-semibold text-slate-900">{title}</DialogTitle>
              <DialogDescription className="text-[13px] text-slate-600">{description}</DialogDescription>
            </div>
          </div>
        </DialogHeader>
        {children}
        <DialogFooter className="gap-2 sm:gap-2">
          <Button type="button" variant="outline" className={offerSecondaryButton} disabled={busy} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" className={btnTone} disabled={busy || confirmDisabled} onClick={onConfirm}>
            {busy ? "Working…" : confirmText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
