"use client";

// Shared admin + vendor UI kit: brand-blue actions on a light mist canvas,
// hairline borders, 8px controls / 12px panels / 16px overlays, 44px table
// rows, and a mono face for ledger figures.
//
// The kit is consumed by other consoles too (courier, locations, chat), so it
// keeps its API and stays a neutral admin language. Exact Stitch surfaces are
// opted into per page through <PayoutShell scope> (.payout-scope in globals).

import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  Banknote, CircleDollarSign, CreditCard, FileText, Landmark, Loader2, Search, Smartphone, X,
} from "lucide-react";
import { twMerge } from "tailwind-merge";
import { monthLabel, taka } from "@/lib/billing/format";
import {
  HIDDEN_INSTRUMENTS, INSTRUMENT_LABEL, statusMeta,
  type ChipTone, type PayoutInstrument, type PayoutStatusKind,
} from "./status";

export const cx = (...c: (string | false | null | undefined)[]) => twMerge(c.filter(Boolean).join(" "));

/** Primary action brand blue (matches --primary). */
export const INDIGO = "#2997E8";
/** Navy used for brand emphasis only (matches --primary-dark). */
export const PLUM = "#15324B";

export const inputCls =
  "h-9 w-full rounded-lg border border-[#C9D6E2] bg-white px-2.5 text-[13px] text-[#172B3A] placeholder:text-[#8AA0B2] transition-colors hover:border-[#B7C8D8] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-[#F6F9FC] disabled:text-[#8AA0B2]";
export const textareaCls = cx(inputCls, "h-auto min-h-[88px] py-2");
export const tableCls = "w-full min-w-[760px] border-collapse text-left text-[13px] text-[#172B3A]";
export const thCls = "h-9 whitespace-nowrap border-b border-[#E2EAF1] bg-[#F6F9FC] px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-[#647789]";
export const tdCls = "h-11 border-b border-[#EFF4F9] px-3 py-2 align-middle text-[13px] text-[#33475B]";
export const moneyCls = "tabular-nums";
/** Ledger reference / account digits: mono + tabular inside .payout-scope. */
export const codeCls = "payout-code";

export function PayoutShell({ children, className, scope }: { children: ReactNode; className?: string; scope?: boolean }) {
  return (
    <div
      className={cx(
        "min-h-full rounded-xl p-3 sm:p-5 lg:p-6",
        scope ? "payout-scope bg-[var(--p-canvas)]" : "bg-[#F6F9FC]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Breadcrumb({ items }: { items: string[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-2 flex items-center gap-1.5 overflow-x-auto whitespace-nowrap text-[11px] text-[#647789]">
      {items.map((it, i) => (
        <span key={`${it}-${i}`} className="flex items-center gap-1.5">
          {i > 0 && <span className="text-[#C9D6E2]">/</span>}
          <span className={i === items.length - 1 ? "font-medium text-[#33475B]" : ""}>{it}</span>
        </span>
      ))}
    </nav>
  );
}

export interface PageTab { key: string; label: string; icon?: ReactNode; count?: number }

export function PageTabs({ items, active, onChange, label = "Payout sections" }: { items: PageTab[]; active: string; onChange: (k: string) => void; label?: string }) {
  return (
    <div role="tablist" aria-label={label} className="-mx-3 mb-4 overflow-x-auto border-b border-[#E2EAF1] px-3 sm:-mx-5 sm:px-5">
      <div className="flex min-w-max gap-0.5 md:w-full md:min-w-0 md:flex-wrap">
        {items.map((it) => {
          const on = it.key === active;
          return (
            <button
              key={it.key}
              role="tab"
              aria-selected={on}
              onClick={() => onChange(it.key)}
              className={cx(
                "relative flex items-center gap-1.5 px-2 pb-2.5 pt-1 text-[13px] font-medium transition-colors sm:px-2.5",
                on ? "text-primary" : "text-[#647789] hover:text-[#172B3A]",
              )}
            >
              {it.icon && <span className="[&>svg]:h-3.5 [&>svg]:w-3.5">{it.icon}</span>}
              {it.label}
              {it.count !== undefined && (
                <span className={cx("rounded px-1 text-[10px] tabular-nums", on ? "bg-primary-tint text-primary" : "bg-[#EFF4F9] text-[#647789]")}>{it.count}</span>
              )}
              <span aria-hidden className={cx("absolute inset-x-1 -bottom-px h-0.5 rounded-full", on ? "bg-primary" : "bg-transparent")} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function PageHeader({ title, subtitle, badge, icon, actions }: {
  title: string; subtitle?: ReactNode; badge?: ReactNode; icon?: ReactNode; actions?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {icon && <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary-tint text-[#15324B] [&>svg]:h-4 [&>svg]:w-4">{icon}</span>}
          <h1 className="text-[24px] font-bold leading-8 tracking-[-0.02em] text-[#172B3A] sm:text-[30px] sm:leading-[38px]">{title}</h1>
          {badge}
        </div>
        {subtitle && <p className="mt-1 max-w-3xl text-[13px] leading-5 text-[#5C7086]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ children, className, title, subtitle, action, flush }: {
  children: ReactNode; className?: string; title?: ReactNode; subtitle?: ReactNode; action?: ReactNode; flush?: boolean;
}) {
  return (
    <section className={cx("rounded-xl border border-[#E2EAF1] bg-white shadow-[0_1px_3px_rgba(21,50,75,0.05)] transition-shadow duration-300 hover:shadow-[0_12px_32px_-20px_rgba(21,50,75,0.28)]", className)}>
      {(title || action) && (
        <div className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-b border-[#EFF4F9] px-4 py-2.5">
          <div className="min-w-0">
            {title && <h2 className="text-[13px] font-semibold text-[#172B3A]">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-[11px] leading-4 text-[#647789]">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      <div className={flush ? "" : "p-4"}>{children}</div>
    </section>
  );
}

const ICON_TONES: Record<string, string> = {
  indigo: "bg-primary-tint text-[#15324B]",
  green: "bg-[#E9F8F0] text-[#12805A]",
  amber: "bg-[#FFF6E5] text-[#9A6A0F]",
  rose: "bg-[#FDECEC] text-[#C03B3B]",
  sky: "bg-primary-tint text-primary",
  teal: "bg-primary-tint text-primary",
  slate: "bg-[#EFF4F9] text-[#4A6478]",
  violet: "bg-[#F1EDFB] text-[#6D28D9]",
  cyan: "bg-primary-tint text-primary",
  purple: "bg-[#F5F0FB] text-[#7E22CE]",
};

export function StatCard({ label, value, hint, icon, accent = "indigo", footer, visual }: {
  label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode; accent?: keyof typeof ICON_TONES; footer?: ReactNode; visual?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-[#E2EAF1] bg-white p-4 shadow-[0_1px_3px_rgba(21,50,75,0.05)] transition-shadow duration-300 hover:shadow-[0_12px_32px_-20px_rgba(21,50,75,0.28)]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="payout-code text-[10px] font-medium uppercase tracking-[0.08em] text-[#5C7086]">{label}</p>
          <p className="mt-1 text-[22px] font-bold leading-7 tracking-[-0.01em] text-[#172B3A] tabular-nums sm:truncate">{value}</p>
          {hint && <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-[#647789]">{hint}</p>}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          {icon && <span className={cx("grid h-8 w-8 shrink-0 place-items-center rounded-lg [&>svg]:h-4 [&>svg]:w-4", ICON_TONES[accent])}>{icon}</span>}
          {visual}
        </div>
      </div>
      {footer && <div className="mt-2.5 border-t border-[#EFF4F9] pt-2 text-[11px] text-[#647789]">{footer}</div>}
    </div>
  );
}

const TONES: Record<ChipTone, string> = {
  green: "border-[#A7E3C7] bg-[#E9F8F0] text-[#12805A]",
  amber: "border-[#F6DFAF] bg-[#FFF6E5] text-[#9A6A0F]",
  red: "border-[#F2C4C4] bg-[#FDECEC] text-[#C03B3B]",
  slate: "border-[#E2EAF1] bg-[#EFF4F9] text-[#4A6478]",
  violet: "border-border-strong bg-primary-tint text-primary",
  blue: "border-border-strong bg-primary-tint text-primary",
  teal: "border-border-strong bg-primary-tint text-primary",
};

const DOT_TONES: Record<ChipTone, string> = {
  green: "bg-[#16A36A]",
  amber: "bg-[#E9A23B]",
  red: "bg-[#DC5252]",
  slate: "bg-[#8AA0B2]",
  violet: "bg-primary",
  blue: "bg-primary",
  teal: "bg-primary",
};

export function Badge({ tone = "slate", children, dot, code, title }: {
  tone?: ChipTone; children: ReactNode; dot?: boolean; code?: boolean; title?: string;
}) {
  return (
    <span
      title={title}
      className={cx(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[11px] font-medium leading-4",
        code && "payout-code text-[10px] uppercase tracking-[0.06em]",
        TONES[tone],
      )}
    >
      {dot && <span aria-hidden className={cx("h-1.5 w-1.5 rounded-full", DOT_TONES[tone])} />}
      {children}
    </span>
  );
}

/** Status chip driven by the shared mapper (batch/item/account/hold/...). */
export function StatusChip({ kind, status, dot, code }: {
  kind: PayoutStatusKind; status: string | null | undefined; dot?: boolean; code?: boolean;
}) {
  const meta = statusMeta(kind, status);
  return <Badge tone={meta.tone} dot={dot} code={code} title={meta.hint}>{meta.label}</Badge>;
}

export function Button({
  children, onClick, variant = "primary", type = "button", disabled, loading, className, size = "md", title,
}: {
  children: ReactNode; onClick?: () => void; variant?: "primary" | "secondary" | "danger" | "ghost"; type?: "button" | "submit";
  disabled?: boolean; loading?: boolean; className?: string; size?: "sm" | "md"; title?: string;
}) {
  const v = {
    primary: "border border-primary bg-primary text-white hover:border-primary hover:bg-primary active:bg-primary-hover focus-visible:ring-primary/40",
    secondary: "border border-[#C9D6E2] bg-white text-[#15324B] hover:border-[#8AA0B2] hover:bg-[#F6F9FC] focus-visible:ring-[#8AA0B2]/40",
    danger: "border border-[#F2C4C4] bg-[#FDECEC] text-[#DC5252] hover:border-[#DC5252] hover:bg-[#DC5252] hover:text-white focus-visible:ring-[#F2C4C4]",
    ghost: "border border-transparent bg-transparent text-[#4A6478] hover:bg-[#EFF4F9] hover:text-[#15324B] focus-visible:ring-[#C9D6E2]",
  }[variant];
  return (
    <button
      type={type}
      title={title}
      onClick={onClick}
      disabled={disabled || loading}
      className={cx(
        "inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold transition focus:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "h-7 px-2.5 text-[11px]" : "h-9 px-3.5 text-[12px]",
        v,
        className,
      )}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function Field({ label, hint, children, error }: { label: string; hint?: string; children: ReactNode; error?: string | null }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold text-[#4A6478]">{label}</span>
      {children}
      {error
        ? <span className="mt-1 block text-[11px] text-[#DC5252]">{error}</span>
        : hint
          ? <span className="mt-1 block text-[11px] leading-4 text-[#647789]">{hint}</span>
          : null}
    </label>
  );
}

export function Toggle({ checked, onChange, label, hint, disabled }: {
  checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; disabled?: boolean;
}) {
  return (
    <label className={cx("flex items-start gap-2.5", disabled ? "cursor-not-allowed opacity-70" : "cursor-pointer")}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cx("relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-primary/40", checked ? "bg-primary" : "bg-[#C9D6E2]")}
      >
        <span className={cx("absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all", checked ? "left-[18px]" : "left-0.5")} />
      </button>
      <span>
        <span className="block text-[12px] font-medium text-[#172B3A]">{label}</span>
        {hint && <span className="mt-0.5 block text-[11px] leading-4 text-[#647789]">{hint}</span>}
      </span>
    </label>
  );
}

export function Notice({ tone = "violet", children }: {
  tone?: "violet" | "amber" | "red" | "green" | "slate"; children: ReactNode;
}) {
  const t = {
    violet: "border-border-strong bg-primary-tint text-primary",
    amber: "border-[#F6DFAF] bg-[#FFF6E5] text-[#9A6A0F]",
    red: "border-[#F2C4C4] bg-[#FDECEC] text-[#C03B3B]",
    green: "border-[#A7E3C7] bg-[#E9F8F0] text-[#12805A]",
    slate: "border-[#E2EAF1] bg-[#F6F9FC] text-[#4A6478]",
  }[tone];
  return <div role={tone === "red" ? "alert" : "status"} className={cx("rounded border px-3 py-2 text-[12px] leading-5", t)}>{children}</div>;
}

export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#C9D6E2] bg-[#F6F9FC]/60 px-6 py-10 text-center">
      {icon && <span className="mb-2.5 grid h-9 w-9 place-items-center rounded-lg bg-white text-[#647789] shadow-sm [&>svg]:h-4 [&>svg]:w-4">{icon}</span>}
      <p className="text-[13px] font-semibold text-[#33475B]">{title}</p>
      {body && <p className="mt-1 max-w-md text-[12px] leading-5 text-[#647789]">{body}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => <div key={i} className="h-10 animate-pulse rounded bg-[#E4EFF9]" />)}
    </div>
  );
}

function useDismiss(open: boolean, onClose: () => void, ref: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  // Focus the dialog once on open. It must not depend on onClose: callers pass
  // an inline arrow, so re-running on every render would steal focus from
  // inputs after each keystroke.
  useEffect(() => {
    if (open) ref.current?.focus();
  }, [open, ref]);
}

export function Modal({ open, title, onClose, children, footer, wide }: {
  open: boolean; title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean;
}) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(open, onClose, ref);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-[#15324B]/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        className={cx(
          "flex max-h-[92vh] w-full flex-col rounded-t-2xl border border-[#E2EAF1] bg-white shadow-[0_24px_60px_-20px_rgba(21,50,75,0.35)] outline-none sm:rounded-2xl",
          wide ? "sm:max-w-4xl" : "sm:max-w-lg",
        )}
      >
        <div className="flex items-center justify-between border-b border-[#E2EAF1] px-4 py-3">
          <h2 id={id} className="text-[14px] font-semibold text-[#172B3A]">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded p-1 text-[#647789] hover:bg-[#EFF4F9] hover:text-[#172B3A]"><X className="h-4 w-4" /></button>
        </div>
        <div className="overflow-y-auto px-4 py-3.5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-[#E2EAF1] px-4 py-2.5">{footer}</div>}
      </div>
    </div>
  );
}

/** Right-side overlay (Stitch 12px surface). Used for batch + item details. */
export function Drawer({ open, title, subtitle, onClose, children, footer, width = "md" }: {
  open: boolean; title: string; subtitle?: string; onClose: () => void; children: ReactNode; footer?: ReactNode; width?: "sm" | "md" | "lg";
}) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(open, onClose, ref);
  if (!open) return null;
  const w = { sm: "sm:max-w-md", md: "sm:max-w-xl", lg: "sm:max-w-3xl" }[width];
  return (
    <div
      className="fixed inset-0 z-[100] flex justify-end bg-[#15324B]/45 backdrop-blur-[2px]"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        className={cx("flex h-full w-full flex-col bg-white shadow-[-8px_0_24px_-12px_rgba(21,50,75,0.18)] outline-none sm:rounded-l-xl", w)}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E2EAF1] px-4 py-3">
          <div className="min-w-0">
            <h2 id={id} className="truncate text-[15px] font-semibold text-[#172B3A]">{title}</h2>
            {subtitle && <p className="mt-0.5 truncate text-[11px] text-[#647789]">{subtitle}</p>}
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded p-1 text-[#647789] hover:bg-[#EFF4F9] hover:text-[#172B3A]"><X className="h-4 w-4" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-3.5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-[#E2EAF1] px-4 py-2.5">{footer}</div>}
      </div>
    </div>
  );
}

export function ReasonDialog({ open, title, body, confirmLabel = "Confirm", danger, onClose, onConfirm, loading, extra, minLength = 3 }: {
  open: boolean; title: string; body?: ReactNode; confirmLabel?: string; danger?: boolean; loading?: boolean; extra?: ReactNode;
  onClose: () => void; onConfirm: (reason: string) => void; minLength?: number;
}) {
  const [reason, setReason] = useState("");
  useEffect(() => { if (open) setReason(""); }, [open]);
  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Back</Button>
        <Button variant={danger ? "danger" : "primary"} loading={loading} disabled={reason.trim().length < minLength} onClick={() => onConfirm(reason.trim())}>{confirmLabel}</Button>
      </>}
    >
      {body && <div className="mb-3 text-[12px] leading-5 text-[#4A6478]">{body}</div>}
      {extra}
      <Field label="Reason" hint={`Kept in the audit log (at least ${minLength} characters).`}>
        <textarea className={textareaCls} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
      </Field>
    </Modal>
  );
}

export function PillTabs({ options, value, onChange, className }: {
  options: { key: string; label: string; count?: number }[]; value: string; onChange: (k: string) => void; className?: string;
}) {
  return (
    <div className={cx("flex flex-wrap items-center gap-1", className)} role="group">
      {options.map((o) => {
        const on = o.key === value;
        return (
          <button
            key={o.key || "all"}
            onClick={() => onChange(o.key)}
            aria-pressed={on}
            className={cx(
              "inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium transition-colors",
              on ? "border-primary bg-white text-primary shadow-[0_2px_8px_-4px_rgba(41,151,232,0.55)]" : "border-transparent text-[#647789] hover:bg-[#EFF4F9] hover:text-[#172B3A]",
            )}
          >
            {o.label}
            {o.count !== undefined && (
              <span className={cx("rounded px-1 text-[10px] tabular-nums", on ? "bg-white text-primary" : "bg-[#EFF4F9] text-[#647789]")}>{o.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Consistent filter row: filters left, search/meta right. */
export function FilterBar({ children, right, className }: { children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <div className={cx("mb-3 flex flex-col gap-2 border-b border-[#EFF4F9] pb-3 md:flex-row md:items-center md:justify-between", className)}>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder, className }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <div className={cx("relative", className)}>
      <Search aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8AA0B2]" />
      <input className={cx(inputCls, "pl-8")} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </div>
  );
}

export function Pager({ page, pages, onPage, total, pageSize }: { page: number; pages: number; onPage: (p: number) => void; total?: number; pageSize?: number }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFF4F9] px-1 pt-3">
      <p className="text-[11px] text-[#647789]">
        {total !== undefined
          ? <>Showing page <b className="text-[#33475B]">{page}</b> of <b className="text-[#33475B]">{pages}</b> · {total} record{total === 1 ? "" : "s"}</>
          : <>Page {page} of {pages}</>}
        {pageSize ? ` · ${pageSize} per page` : ""}
      </p>
      <div className="flex items-center gap-1">
        <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
        <span className="grid h-7 min-w-7 place-items-center rounded-md bg-primary px-1.5 text-[11px] font-semibold text-white tabular-nums shadow-[0_4px_12px_-6px_rgba(41,151,232,0.8)]">{page}</span>
        <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</Button>
      </div>
    </div>
  );
}

export function Avatar({ name }: { name: string }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
  return (
    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-border-strong bg-primary-tint text-[11px] font-bold text-[#15324B]">
      {initials}
    </span>
  );
}

/** Instrument marker: neutral lucide icon + provider name, never a brand logo. */
export function MethodIcon({ method, withLabel, className }: { method: string | null | undefined; withLabel?: boolean; className?: string }) {
  if (!method || HIDDEN_INSTRUMENTS.has(method)) return <span className="text-[#8AA0B2]">—</span>;
  const Icon =
    method === "BANK_TRANSFER" ? Landmark
      : method === "BKASH" || method === "NAGAD" || method === "ROCKET" ? Smartphone
        : method === "CASH" ? Banknote
          : method === "CHEQUE" ? FileText
            : method === "CARD" ? CreditCard
              : CircleDollarSign;
  return (
    <span className={cx("inline-flex items-center gap-1.5 text-[12px] text-[#4A6478]", className)}>
      <Icon aria-hidden className="h-3.5 w-3.5 shrink-0 text-[#647789]" />
      {withLabel !== false && <span>{INSTRUMENT_LABEL[method] ?? method}</span>}
    </span>
  );
}

export function Progress({ segments, total }: { segments: { label: string; value: number; color: string }[]; total?: number }) {
  const sum = total ?? segments.reduce((s, x) => s + Math.max(0, x.value), 0);
  return (
    <div>
      <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#E4EFF9]">
        {sum > 0 ? segments.map((s) => (
          <span key={s.label} title={`${s.label}: ${taka(s.value)}`} style={{ width: `${(Math.max(0, s.value) / sum) * 100}%`, background: s.color }} className="h-full" />
        )) : null}
      </div>
      <ul className="mt-2.5 space-y-1.5">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center gap-2 text-[11px]">
            <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: s.color }} />
            <span className="flex-1 text-[#647789]">{s.label}</span>
            <span className="font-medium text-[#33475B] tabular-nums">{taka(s.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Label/value pair for detail drawers. */
export function KeyValue({ label, children, mono }: { label: string; children: ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3 py-1.5">
      <dt className="text-[11px] text-[#647789]">{label}</dt>
      <dd className={cx("text-right text-[12px] font-medium text-[#172B3A]", mono && codeCls)}>{children}</dd>
    </div>
  );
}

/** Single-series paid-payouts chart; the hue carries the series, text stays slate. */
export function MonthlyBars({ data, label }: { data: { month: string; value: number }[]; label: string }) {
  if (!data.some((d) => d.value > 0)) return <EmptyState title="No payout history yet" body={`${label} will appear here once vendors are paid.`} />;
  return (
    <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: -18, bottom: 0 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke="#E2EAF1" strokeDasharray="3 3" />
          <XAxis dataKey="month" tickFormatter={(v: string) => monthLabel(v)} tick={{ fontSize: 10, fill: "#647789" }} tickLine={false} axisLine={{ stroke: "#E2EAF1" }} />
          <YAxis tick={{ fontSize: 10, fill: "#647789" }} tickLine={false} axisLine={false} tickFormatter={(v: number) => (v >= 1000 ? `৳${Math.round(v / 1000)}k` : `৳${v}`)} />
          <Tooltip
            cursor={{ fill: "#EAF5FF" }}
            content={({ active, payload, label: l }) => active && payload?.length ? (
              <div className="rounded border border-[#E2EAF1] bg-white px-2.5 py-1.5 text-[11px] shadow-md">
                <div className="font-semibold text-[#172B3A] tabular-nums">{taka(payload[0].value as number)}</div>
                <div className="text-[#647789]">{monthLabel(String(l))}</div>
              </div>
            ) : null}
          />
          <Bar dataKey="value" name={label} fill={INDIGO} radius={[3, 3, 0, 0]} maxBarSize={28} isAnimationActive={false}>
            {data.map((d, i) => <Cell key={d.month} fill={i === data.length - 1 ? "#1682D4" : INDIGO} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Compact inline "dot + label" used in table cells. */
export function Dot({ tone = "slate" }: { tone?: "green" | "amber" | "red" | "indigo" | "slate" }) {
  const c = { green: "bg-[#16A36A]", amber: "bg-[#E9A23B]", red: "bg-[#DC5252]", indigo: "bg-primary", slate: "bg-[#8AA0B2]" }[tone];
  return <span aria-hidden className={cx("inline-block h-1.5 w-1.5 shrink-0 rounded-full", c)} />;
}

export type { ChipTone, PayoutInstrument, PayoutStatusKind };
