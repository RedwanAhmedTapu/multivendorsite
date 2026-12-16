"use client";
import React from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { BlogPostStatus } from "@/features/blogApi";

/* ─── Shared class tokens (theme-aware, match Design Editor chrome) ─────── */

export const PANEL =
  "rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]";

export const INPUT =
  "h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-[13px] text-slate-800 placeholder:text-slate-400 transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 disabled:bg-slate-50 disabled:text-slate-400";

export const TEXTAREA =
  "w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-800 placeholder:text-slate-400 transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 disabled:bg-slate-50";

export const SELECT =
  "h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 text-[13px] text-slate-800 transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15";

export const LABEL =
  "mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500";

export const BTN_PRIMARY =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-primary px-4 text-[13px] font-semibold text-primary-foreground transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50";

export const BTN_SECONDARY =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 text-[13px] font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";

export const BTN_DANGER =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-rose-200 bg-white px-3.5 text-[13px] font-semibold text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50";

export const ICON_BTN =
  "inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-35";

/* ─── Small primitives ──────────────────────────────────────────────────── */

export function FieldLabel({
  children,
  required,
  hint,
  className,
}: {
  children: React.ReactNode;
  required?: boolean;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={cn("mb-1.5", className)}>
      <span className={LABEL}>
        {children}
        {required && <span className="ml-0.5 text-rose-500">*</span>}
      </span>
      {hint && <p className="mt-0.5 text-[11px] normal-case tracking-normal text-slate-400">{hint}</p>}
    </div>
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1 flex items-center gap-1 text-[11.5px] text-rose-600">
      <AlertCircle size={12} />
      {message}
    </p>
  );
}

export function SectionCard({
  title,
  subtitle,
  children,
  right,
  className,
}: {
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  right?: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn(PANEL, className)}>
      {(title || right) && (
        <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-2.5">
          <div className="min-w-0">
            {title && <h3 className="text-[13px] font-bold text-slate-800">{title}</h3>}
            {subtitle && <p className="mt-0.5 truncate text-[11.5px] text-slate-500">{subtitle}</p>}
          </div>
          {right}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function StatusBadge({ status }: { status: BlogPostStatus | string }) {
  const map: Record<string, { dot: string; text: string; bg: string }> = {
    DRAFT: { dot: "bg-slate-400", text: "text-slate-600", bg: "bg-slate-100" },
    PUBLISHED: { dot: "bg-emerald-500", text: "text-emerald-700", bg: "bg-emerald-50" },
    SCHEDULED: { dot: "bg-sky-500", text: "text-sky-700", bg: "bg-sky-50" },
    ARCHIVED: { dot: "bg-rose-500", text: "text-rose-700", bg: "bg-rose-50" },
  };
  const c = map[status] ?? map.DRAFT;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide",
        c.bg,
        c.text
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", c.dot)} />
      {status}
    </span>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("animate-spin text-slate-400", className)} size={16} />;
}

/* ─── Backwards-compatible aliases kept for any missed import site ──────── */

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement> & { error?: boolean }) {
  const { error, className, ...rest } = props;
  return (
    <input
      {...rest}
      className={cn(INPUT, error && "border-rose-300 focus:border-rose-400 focus:ring-rose-100", className)}
    />
  );
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { error?: boolean }) {
  const { error, className, ...rest } = props;
  return (
    <textarea
      {...rest}
      className={cn(TEXTAREA, "min-h-[90px]", error && "border-rose-300 focus:border-rose-400 focus:ring-rose-100", className)}
    />
  );
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement> & { error?: boolean }) {
  const { error, className, children, ...rest } = props;
  return (
    <select
      {...rest}
      className={cn(SELECT, error && "border-rose-300 focus:border-rose-400 focus:ring-rose-100", className)}
    >
      {children}
    </select>
  );
}
