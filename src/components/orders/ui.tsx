"use client";

// Local non-shadcn primitives for the admin order workspace.
// Tailwind-only, design-system tokens (AI_DESIGN_SYSTEM.md §8–§12).

import { useEffect, type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { X, Loader2 } from "lucide-react";

// ── Buttons ──────────────────────────────────────────────────────────────────

type BtnVariant = "primary" | "secondary" | "danger" | "ghost" | "outline" | "success";
type BtnSize = "sm" | "md" | "auto";

const BTN_BASE =
  "inline-flex items-center justify-center gap-1.5 rounded-md border px-2.5 text-[12px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30";

const BTN_VARIANTS: Record<BtnVariant, string> = {
  primary: "border-primary bg-primary text-white hover:bg-primary-hover",
  secondary: "border-slate-300 bg-white text-slate-700 hover:bg-slate-50",
  outline: "border-slate-300 bg-white text-slate-700 hover:border-sky-300 hover:bg-primary-tint/40 hover:text-primary-hover",
  danger: "border-rose-200 bg-white text-rose-600 hover:bg-rose-50",
  ghost: "border-transparent bg-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-700",
  success: "border-[#16A36A] bg-[#16A36A] text-white hover:bg-[#12805A]",
};

const BTN_SIZES: Record<BtnSize, string> = {
  sm: "h-7 px-2 text-[11px]",
  md: "h-8 px-2.5",
  auto: "",
};

// When size="auto" the caller's className owns sizing (e.g. h-11 sm:h-9).

export function Btn({
  variant = "secondary",
  size = "md",
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: BtnSize }) {
  return (
    <button className={`${BTN_BASE} ${BTN_VARIANTS[variant]} ${BTN_SIZES[size]} ${className}`} {...rest}>
      {children}
    </button>
  );
}

// ── Form controls ────────────────────────────────────────────────────────────

export const OInput =
  "h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-[12px] text-slate-800 outline-none transition-colors placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/20";

export function Input({ className = "", ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${OInput} ${className}`} {...rest} />;
}

export function Textarea({ className = "", ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`${OInput} min-h-[72px] py-2 leading-relaxed ${className}`} {...rest} />;
}

export function Select({ className = "", children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`${OInput} pr-7 appearance-none bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000/svg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%2371839A%22%20stroke-width%3D%222.5%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22%2F%3E%3C%2Fsvg%3E')] bg-[length:12px] bg-[right_8px_center] bg-no-repeat ${className}`} {...rest}>
      {children}
    </select>
  );
}

export function Checkbox({ className = "", ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      type="checkbox"
      className={`h-3.5 w-3.5 shrink-0 cursor-pointer rounded border-slate-300 accent-primary ${className}`}
      {...rest}
    />
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-slate-100 ${className}`} />;
}

export function Separator({ className = "" }: { className?: string }) {
  return <div className={`h-px w-full bg-slate-100 ${className}`} />;
}

// ── Modal (replaces shadcn Dialog/AlertDialog) ───────────────────────────────

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = "sm:max-w-md",
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  width?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-[1px]" onClick={onClose} />
      <div className={`relative w-full ${width} max-h-[90vh] overflow-y-auto rounded-t-2xl border border-slate-200 bg-white shadow-xl sm:rounded-xl`}>
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="min-w-0">
            <h3 className="text-[14px] font-semibold text-slate-900">{title}</h3>
            {description && <div className="mt-0.5 text-[12px] text-slate-500">{description}</div>}
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children && <div className="px-5 py-4">{children}</div>}
        {footer && <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

/** Compact destructive/primary confirmation dialog. */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirm",
  danger = false,
  loading = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
  children?: ReactNode;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      footer={
        <>
          <Btn variant="ghost" onClick={onClose} disabled={loading}>Cancel</Btn>
          <Btn
            variant={danger ? "danger" : "primary"}
            onClick={onConfirm}
            disabled={loading}
            className={danger ? "!border-rose-600 !bg-rose-600 !text-white hover:!bg-rose-700" : ""}
          >
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {confirmLabel}
          </Btn>
        </>
      }
    >
      {children}
    </Modal>
  );
}

// ── Drawer (replaces shadcn Sheet) ───────────────────────────────────────────

export function Drawer({
  open,
  onClose,
  header,
  children,
  footer,
  widthClass = "sm:w-[70%] lg:w-[min(72%,900px)]",
}: {
  open: boolean;
  onClose: () => void;
  header: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  widthClass?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-[1px]" onClick={onClose} />
      <div
        className={`absolute inset-y-0 right-0 flex w-full ${widthClass} max-w-full flex-col border-l border-slate-200 bg-[#f8fafc] shadow-2xl`}
      >
        <div className="flex-shrink-0">{header}</div>
        <div className="flex-1 overflow-y-auto">{children}</div>
        {footer && (
          <div className="flex-shrink-0 border-t border-slate-200 bg-white px-4 py-3 sm:px-6">{footer}</div>
        )}
      </div>
    </div>
  );
}
