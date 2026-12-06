// components/offers/shared/offer-ui.tsx
//
// Offer management design system — the presentational pieces shared by the
// Admin and Vendor offer pages (header, approval banner, stat cards, status
// tabs, toolbar, table states, badges, voucher code, confirmation dialog).
// Pure UI: no data fetching and no permission decisions — callers pass in
// what they are allowed to show.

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

const TONE: Record<
  OfferTone,
  { icon: string; soft: string; text: string; ring: string; card: string; glow: string; label: string; hint: string }
> = {
  indigo: {
    icon: "from-primary to-violet-600", soft: "bg-primary-tint", text: "text-primary", ring: "ring-primary-tint",
    card: "border-border-strong/70 bg-gradient-to-br from-primary-tint via-white to-violet-50",
    glow: "bg-border-strong/30", label: "text-primary/80", hint: "text-indigo-950/60",
  },
  blue: {
    icon: "from-blue-500 to-primary", soft: "bg-blue-50", text: "text-blue-700", ring: "ring-blue-100",
    card: "border-blue-200/70 bg-gradient-to-br from-blue-50 via-white to-sky-50",
    glow: "bg-blue-300/30", label: "text-blue-700/80", hint: "text-blue-950/60",
  },
  violet: {
    icon: "from-violet-500 to-fuchsia-600", soft: "bg-violet-50", text: "text-violet-700", ring: "ring-violet-100",
    card: "border-violet-200/70 bg-gradient-to-br from-violet-50 via-white to-fuchsia-50",
    glow: "bg-violet-300/30", label: "text-violet-700/80", hint: "text-violet-950/60",
  },
  cyan: {
    icon: "from-cyan-500 to-sky-600", soft: "bg-cyan-50", text: "text-cyan-700", ring: "ring-cyan-100",
    card: "border-cyan-200/70 bg-gradient-to-br from-cyan-50 via-white to-sky-50",
    glow: "bg-cyan-300/30", label: "text-cyan-700/80", hint: "text-cyan-950/60",
  },
  emerald: {
    icon: "from-[#16A36A] to-primary", soft: "bg-[#E9F8F0]", text: "text-[#12805A]", ring: "ring-[#E9F8F0]",
    card: "border-[#A7E3C7]/70 bg-gradient-to-br from-[#E9F8F0] via-white to-primary-tint",
    glow: "bg-[#A7E3C7]/30", label: "text-[#12805A]/80", hint: "text-emerald-950/60",
  },
  amber: {
    icon: "from-amber-400 to-orange-500", soft: "bg-amber-50", text: "text-amber-700", ring: "ring-amber-100",
    card: "border-amber-200/70 bg-gradient-to-br from-amber-50 via-white to-orange-50",
    glow: "bg-amber-300/30", label: "text-amber-700/80", hint: "text-amber-950/60",
  },
  rose: {
    icon: "from-rose-500 to-pink-600", soft: "bg-rose-50", text: "text-rose-700", ring: "ring-rose-100",
    card: "border-rose-200/70 bg-gradient-to-br from-rose-50 via-white to-pink-50",
    glow: "bg-rose-300/30", label: "text-rose-700/80", hint: "text-rose-950/60",
  },
  orange: {
    icon: "from-orange-400 to-rose-500", soft: "bg-orange-50", text: "text-orange-700", ring: "ring-orange-100",
    card: "border-orange-200/70 bg-gradient-to-br from-orange-50 via-white to-rose-50",
    glow: "bg-orange-300/30", label: "text-orange-700/80", hint: "text-orange-950/60",
  },
  slate: {
    icon: "from-slate-500 to-slate-600", soft: "bg-slate-50", text: "text-slate-700", ring: "ring-slate-100",
    card: "border-slate-200/80 bg-gradient-to-br from-slate-50 via-white to-slate-100",
    glow: "bg-slate-300/30", label: "text-slate-600/90", hint: "text-slate-600/70",
  },
};

/** Card surface used across every offer page. */
export const offerCard = "rounded-2xl border border-[#E5EAF2] bg-white shadow-[0_1px_2px_rgba(13,27,46,0.04)]";

/** Vivid strip that tops the main list card on every offer page. */
export const offerAccentBar = "h-1 w-full bg-gradient-to-r from-primary via-violet-500 to-fuchsia-500";

/** Primary gradient action (indigo → violet). */
export const offerPrimaryButton =
  "border-0 bg-gradient-to-r from-primary to-violet-600 text-white shadow-sm shadow-primary/20 hover:from-primary hover:to-violet-500 focus-visible:ring-2 focus-visible:ring-[#4FA9EC] focus-visible:ring-offset-2";

/** Secondary action. */
export const offerSecondaryButton =
  "border-[#E5EAF2] bg-white text-[#0D1B2E] hover:bg-[#F5F8FD] focus-visible:ring-2 focus-visible:ring-border-strong";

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
    <header className={cn(offerCard, "relative overflow-hidden")}>
      <div aria-hidden className="absolute inset-0 bg-gradient-to-br from-primary-tint/90 via-white to-violet-50/80" />
      <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-gradient-to-br from-border-strong/35 via-violet-300/25 to-fuchsia-300/20 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-gradient-to-tr from-cyan-200/40 to-transparent blur-3xl" />
      <div className={cn(offerAccentBar, "absolute inset-x-0 top-0")} />
      <div className="relative flex flex-col gap-4 px-4 pb-4 pt-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:pb-5 sm:pt-6">
        <div className="flex min-w-0 items-start gap-3.5">
          <span className="relative grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-primary via-violet-600 to-fuchsia-500 text-white shadow-lg shadow-primary/30 ring-1 ring-white/50">
            <span aria-hidden className="absolute inset-0 rounded-2xl bg-gradient-to-t from-black/10 to-transparent" />
            <Icon className="relative h-6 w-6" aria-hidden />
          </span>
          <div className="min-w-0">
            {eyebrow && (
              <span className="inline-flex items-center rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-primary ring-1 ring-primary-tint">
                {eyebrow}
              </span>
            )}
            <h1 className="mt-1 truncate text-2xl font-extrabold tracking-tight text-[#0D1B2E] sm:text-[26px]">{title}</h1>
            {description && <p className="mt-0.5 max-w-2xl text-sm text-[#5B6B82]">{description}</p>}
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
    <span className={cn("inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 text-xs font-medium ring-1", t.text, t.ring)}>
      {Icon && <Icon className="h-3.5 w-3.5" aria-hidden />}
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
    <div className="flex flex-col gap-3 border-b border-[#EEF2F7] bg-gradient-to-r from-[#F6F8FF] via-white to-[#FCF7FF] px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white shadow-sm ring-1 ring-white/60 [&>svg]:h-4 [&>svg]:w-4", t.icon)}>
          <Icon aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#0D1B2E]">
            {title}
            {count !== undefined && count !== null && (
              <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-primary ring-1 ring-primary-tint">{count}</span>
            )}
          </p>
          {description && <p className="truncate text-xs text-[#7A90AB]">{description}</p>}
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
  const skin = {
    amber: { wash: "bg-gradient-to-r from-amber-50 via-amber-50/70 to-orange-50 ring-amber-200/80", glow: "bg-amber-200/60" },
    indigo: { wash: "bg-gradient-to-r from-primary-tint via-primary-tint/70 to-violet-50 ring-border-strong/80", glow: "bg-border-strong/60" },
    rose: { wash: "bg-gradient-to-r from-rose-50 via-rose-50/70 to-pink-50 ring-rose-200/80", glow: "bg-rose-200/60" },
    cyan: { wash: "bg-gradient-to-r from-cyan-50 via-cyan-50/70 to-sky-50 ring-cyan-200/80", glow: "bg-cyan-200/60" },
    emerald: { wash: "bg-gradient-to-r from-[#E9F8F0] via-[#E9F8F0]/70 to-primary-tint ring-[#A7E3C7]/80", glow: "bg-[#A7E3C7]/60" },
  }[tone];
  return (
    <div role="status" className={cn("relative flex flex-col gap-3 overflow-hidden rounded-2xl px-4 py-3 ring-1 sm:flex-row sm:items-center sm:justify-between", skin.wash)}>
      <span aria-hidden className={cn("pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full blur-2xl", skin.glow)} />
      <div className="relative flex items-start gap-3">
        <span className={cn("mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white shadow-sm", t.icon)}>
          <Icon className="h-4 w-4" aria-hidden />
        </span>
        <div className="text-sm">
          <p className={cn("font-semibold", t.text)}>{title}</p>
          {children && <div className="mt-0.5 text-[#3D5068]">{children}</div>}
        </div>
      </div>
      {action && <div className="relative shrink-0 sm:pl-2">{action}</div>}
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
    <div
      className={cn(
        "group relative overflow-hidden rounded-2xl border p-4 shadow-[0_1px_2px_rgba(13,27,46,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-16px_rgba(67,56,202,0.45)]",
        t.card,
      )}
    >
      <span aria-hidden className={cn("pointer-events-none absolute -right-8 -top-10 h-24 w-24 rounded-full blur-2xl", t.glow)} />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className={cn("truncate text-[10px] font-bold uppercase tracking-[0.09em]", t.label)}>{label}</p>
          {loading ? (
            <Skeleton className="mt-2 h-7 w-16" />
          ) : (
            <p className="mt-1.5 text-[24px] font-extrabold leading-none tracking-tight text-[#0D1B2E] tabular-nums">{value}</p>
          )}
          {hint && !loading && <p className={cn("mt-1.5 line-clamp-2 text-[11px] leading-4", t.hint)}>{hint}</p>}
        </div>
        <span
          className={cn(
            "grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white shadow-md ring-1 ring-white/50 transition-transform duration-200 group-hover:scale-105 [&>svg]:h-[18px] [&>svg]:w-[18px]",
            t.icon,
          )}
        >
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
  VOUCHER: "bg-violet-50 text-violet-700 ring-violet-200",
  FLASH_SALE: "bg-orange-50 text-orange-700 ring-orange-200",
  COUNTDOWN_DEAL: "bg-cyan-50 text-cyan-700 ring-cyan-200",
  REGULAR_DISCOUNT: "bg-blue-50 text-blue-700 ring-blue-200",
};

export function OfferTypeBadge({ type }: { type: string }) {
  return (
    <span className={cn("inline-flex whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset", TYPE_STYLE[type] ?? "bg-primary-tint text-primary ring-border-strong")}>
      {offerTypeLabel(type)}
    </span>
  );
}

/** Thin usage meter — only rendered when a usage limit exists. */
export function UsageMeter({ percent }: { percent: number }) {
  return (
    <div className="mt-1 h-1 w-20 overflow-hidden rounded-full bg-[#EEF3FB]" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label="Usage">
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
    <div role="tablist" aria-label={label} className="flex max-w-full gap-1 overflow-x-auto rounded-xl bg-[#EEF2F9] p-1 ring-1 ring-[#E3E9F4] [scrollbar-width:none]">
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
              "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4FA9EC]",
              selected
                ? "bg-gradient-to-r from-primary to-violet-600 text-white shadow-sm shadow-primary/25"
                : "text-[#3D5068] hover:bg-white/80 hover:text-[#0D1B2E]",
            )}
          >
            {t.label}
            {typeof t.count === "number" && t.count > 0 && (
              <span className={cn("rounded-full px-1.5 text-[11px] font-bold tabular-nums", selected ? "bg-white/20 text-white" : "bg-white text-[#7A90AB]")}>{t.count}</span>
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

export function OfferSearchInput({ value, onChange, placeholder, label }: { value: string; onChange: (v: string) => void; placeholder: string; label: string }) {
  return (
    <div className="relative min-w-0 flex-1">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A90AB]" aria-hidden />
      <input
        type="search"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-9 w-full rounded-xl border border-[#E5EAF2] bg-white pl-9 pr-8 text-sm text-[#0D1B2E] placeholder:text-[#9AABC1] focus:border-border-strong focus:outline-none focus:ring-2 focus:ring-primary-tint [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button type="button" onClick={() => onChange("")} aria-label="Clear search" className="absolute right-2 top-1/2 grid h-5 w-5 -translate-y-1/2 place-items-center rounded-md text-[#7A90AB] hover:bg-[#F1F4F9] hover:text-[#0D1B2E]">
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
      className="h-9 min-w-0 rounded-xl border border-[#E5EAF2] bg-white px-3 text-sm text-[#0D1B2E] focus:border-border-strong focus:outline-none focus:ring-2 focus:ring-primary-tint"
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
    <div className="divide-y divide-[#EEF2F7]" aria-busy="true" aria-label="Loading offers">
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
    <div className="relative flex flex-col items-center justify-center overflow-hidden px-6 py-14 text-center">
      <span aria-hidden className="pointer-events-none absolute -top-16 left-1/2 h-48 w-64 -translate-x-1/2 rounded-full bg-gradient-to-br from-primary-tint/70 via-violet-100/50 to-transparent blur-3xl" />
      <span className="relative grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-primary via-violet-500 to-fuchsia-500 text-white shadow-lg shadow-primary/25 ring-1 ring-white/40">
        <Icon className="h-6 w-6" aria-hidden />
      </span>
      <p className="relative mt-3.5 text-sm font-bold text-[#0D1B2E]">{title}</p>
      {description && <p className="relative mt-1 max-w-sm text-sm text-[#7A90AB]">{description}</p>}
      {action && <div className="relative mt-4">{action}</div>}
    </div>
  );
}

export function OfferErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-500 ring-1 ring-rose-100">
        <AlertTriangle className="h-6 w-6" aria-hidden />
      </span>
      <p className="mt-3 text-sm font-semibold text-[#0D1B2E]">Couldn&apos;t load offers</p>
      <p className="mt-1 max-w-sm text-sm text-[#7A90AB]">{message}</p>
      {onRetry && (
        <Button type="button" variant="outline" size="sm" className={cn("mt-4", offerSecondaryButton)} onClick={onRetry}>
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
    <nav aria-label="Offer pages" className="flex items-center justify-between gap-3 border-t border-[#EEF2F7] px-4 py-2.5 text-xs text-[#7A90AB]">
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
    <span className={cn("inline-flex items-center gap-1 rounded-lg border border-dashed border-violet-300 bg-violet-50/70 font-mono font-semibold text-violet-700", size === "lg" ? "px-3 py-1.5 text-base tracking-wider" : "px-1.5 py-0.5 text-[11px]")}>
      {code}
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? `Copied ${code}` : `Copy voucher code ${code}`}
        className="grid place-items-center rounded p-0.5 text-violet-500 hover:bg-violet-100 hover:text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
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
  const iconTone = tone === "destructive" ? "bg-rose-50 text-rose-600 ring-rose-100" : tone === "success" ? "bg-[#E9F8F0] text-[#12805A] ring-[#E9F8F0]" : "bg-primary-tint text-primary ring-primary-tint";
  const btnTone = tone === "destructive" ? "bg-rose-600 text-white hover:bg-rose-500" : tone === "success" ? "bg-[#16A36A] text-white hover:bg-[#16A36A]" : offerPrimaryButton;
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!busy) onOpenChange(o); }}>
      <DialogContent className="rounded-2xl sm:max-w-md">
        <DialogHeader>
          <div className="flex items-start gap-3">
            <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl ring-1", iconTone)}>
              {tone === "success" ? <Check className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
            </span>
            <div className="space-y-1 text-left">
              <DialogTitle className="text-base text-[#0D1B2E]">{title}</DialogTitle>
              <DialogDescription className="text-sm text-[#3D5068]">{description}</DialogDescription>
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
