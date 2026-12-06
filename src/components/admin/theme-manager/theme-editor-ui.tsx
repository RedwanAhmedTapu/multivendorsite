"use client";

// Shared visual primitives for the storefront theme editors (header + home).
// Same design language as the payouts/commission admin kit: white panels,
// 1px slate borders, indigo #1682D4 accent, compact 11–12px type.

import type { ReactNode } from "react";
import { AlertTriangle, Check, Info, Loader2, Save } from "lucide-react";
import type { SectionVisibility, TrustIcon, TrustTone } from "@/lib/storefront-theme/model";
import { TRUST_ICON_KEYS, TRUST_TONES } from "@/lib/storefront-theme/registry";
import { RISK_BREAKPOINTS, type ThemeRisk } from "@/lib/storefront-theme/risks";
import { TRUST_ICON_COMPONENTS, TRUST_ICON_LABELS } from "@/components/storefront-home/trust-icons";

export const CARD = "rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]";
export const BTN = "inline-flex h-8 items-center justify-center gap-1.5 rounded-md border px-2.5 text-[12px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50";
export const BTN_PRIMARY = `${BTN} border-primary bg-primary text-white hover:bg-primary-hover`;
export const BTN_SECONDARY = `${BTN} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;
export const BTN_DANGER = `${BTN} border-rose-200 bg-white text-rose-600 hover:bg-rose-50`;
export const INPUT = "h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-[12px] text-slate-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";
export const SELECT = `${INPUT} pr-1`;

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="block text-[11px] font-semibold text-slate-600">{label}</span>
      {children}
      {hint && !error && <span className="block text-[10px] text-slate-400">{hint}</span>}
      {error && <span className="block text-[10px] font-medium text-rose-600">{error}</span>}
    </label>
  );
}

export function CheckRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-[12px] font-medium text-slate-700">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-3.5 w-3.5 rounded border-slate-300 accent-primary" />
      {label}
    </label>
  );
}

export function SectionCard({ title, description, badge, children }: { title: string; description?: string; badge?: ReactNode; children: ReactNode }) {
  return (
    <section className={`${CARD} p-4 sm:p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-[13px] font-semibold text-slate-900">{title}</h2>
          {description && <p className="mt-0.5 text-[11px] leading-4 text-slate-500">{description}</p>}
        </div>
        {badge}
      </div>
      <div className="mt-3.5 space-y-3.5">{children}</div>
    </section>
  );
}

export function ActionButton({ label, icon: Icon, reason, busy, onClick, variant = "secondary" }: {
  label: string;
  icon: typeof Save;
  reason: string | null;
  busy: boolean;
  onClick: () => void;
  variant?: "primary" | "secondary" | "danger";
}) {
  const cls = variant === "primary" ? BTN_PRIMARY : variant === "danger" ? BTN_DANGER : BTN_SECONDARY;
  return (
    <button type="button" onClick={onClick} disabled={!!reason || busy} title={reason ?? undefined} className={cls}>
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
      {label}
    </button>
  );
}

// ── visual option pickers (Step 3) ─────────────────────────────────────────
//
// Every choice is still an enum in the draft; these components only make the
// choice legible. Previews are static markup (no measurement), and each card is
// a real button so hover previews also work from the keyboard (focus-within).

export interface OptionCard<T extends string> {
  value: T;
  label: string;
  description?: string;
  preview?: ReactNode;
}

const OPTION_COLUMNS = {
  1: "grid-cols-1",
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-2 sm:grid-cols-3",
  4: "grid-cols-2 sm:grid-cols-4",
} as const;

export function HoverPreview({ preview, children, panelClass = "w-60" }: {
  preview: ReactNode;
  children: ReactNode;
  panelClass?: string;
}) {
  return (
    <div className="group relative min-w-0">
      {children}
      <div
        role="tooltip"
        className={`pointer-events-none absolute left-0 top-full z-40 mt-1 hidden ${panelClass} rounded-lg border border-slate-200 bg-white p-2 shadow-xl group-hover:block group-focus-within:block`}
      >
        {preview}
      </div>
    </div>
  );
}

export function OptionCards<T extends string>({ label, value, options, onChange, columns = 2, hoverPreview = false }: {
  label: string;
  value: T;
  options: OptionCard<T>[];
  onChange: (value: T) => void;
  columns?: 1 | 2 | 3 | 4;
  hoverPreview?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className={`grid gap-2 ${OPTION_COLUMNS[columns]}`}>
      {options.map((option) => {
        const selected = option.value === value;
        const button = (
          <button
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={`h-full w-full rounded-md border p-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
              selected
                ? "border-primary bg-primary-tint/60 ring-1 ring-primary/20"
                : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
            }`}
          >
            {option.preview && !hoverPreview && (
              <span className="mb-1.5 block overflow-hidden rounded border border-slate-100 bg-slate-50 p-1">
                {option.preview}
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={`grid h-3.5 w-3.5 shrink-0 place-items-center rounded-full border ${
                  selected ? "border-primary bg-primary text-white" : "border-slate-300 bg-white"
                }`}
              >
                {selected && <Check className="h-2.5 w-2.5" />}
              </span>
              <span className="text-[11px] font-semibold text-slate-800">{option.label}</span>
            </span>
            {option.description && (
              <span className="mt-0.5 block text-[10px] leading-3.5 text-slate-500">{option.description}</span>
            )}
          </button>
        );
        return option.preview && hoverPreview ? (
          <HoverPreview key={option.value} preview={option.preview}>{button}</HoverPreview>
        ) : (
          <div key={option.value} className="min-w-0">{button}</div>
        );
      })}
    </div>
  );
}

export function PresetPicker<T extends string>({ label, hint, value, options, onChange, columns = 3, preview }: {
  label: string;
  hint?: string;
  value: T;
  options: OptionCard<T>[];
  onChange: (value: T) => void;
  columns?: 1 | 2 | 3 | 4;
  preview?: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-[11px] font-semibold text-slate-600">{label}</p>
      {preview}
      <OptionCards label={label} value={value} options={options} onChange={onChange} columns={columns} />
      {hint && <p className="text-[10px] leading-4 text-slate-400">{hint}</p>}
    </div>
  );
}

/** Tone dots for a trust card; the palette tokens stay the source of truth. */
export const TONE_SWATCH_CLASS: Record<TrustTone, string> = {
  primary: "bg-primary",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-destructive",
  info: "bg-info",
  neutral: "bg-muted-foreground",
};

export function ToneSwatches({ value, onChange, tones = [...TRUST_TONES] }: {
  value: TrustTone;
  onChange: (tone: TrustTone) => void;
  tones?: TrustTone[];
}) {
  return (
    <div role="group" aria-label="Tone" className="flex flex-wrap gap-1.5">
      {tones.map((tone) => {
        const selected = tone === value;
        return (
          <button
            key={tone}
            type="button"
            aria-pressed={selected}
            title={tone}
            onClick={() => onChange(tone)}
            className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-medium capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
              selected ? "border-slate-400 bg-slate-50 text-slate-800" : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
            }`}
          >
            <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${TONE_SWATCH_CLASS[tone]}`} />
            {tone}
          </button>
        );
      })}
    </div>
  );
}

export function IconGrid({ value, onChange, keys = [...TRUST_ICON_KEYS] }: {
  value: TrustIcon;
  onChange: (icon: TrustIcon) => void;
  keys?: TrustIcon[];
}) {
  return (
    <div role="group" aria-label="Icon" className="grid grid-cols-6 gap-1">
      {keys.map((key) => {
        const Icon = TRUST_ICON_COMPONENTS[key];
        const selected = key === value;
        return (
          <button
            key={key}
            type="button"
            aria-pressed={selected}
            aria-label={TRUST_ICON_LABELS[key]}
            title={TRUST_ICON_LABELS[key]}
            onClick={() => onChange(key)}
            className={`grid h-7 w-7 place-items-center rounded border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
              selected
                ? "border-primary bg-primary-tint text-primary"
                : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
          </button>
        );
      })}
    </div>
  );
}

/** Per-breakpoint crowding notes, driven by lib/storefront-theme/risks.ts. */
export function RiskWarnings({ risks, className = "" }: { risks: ThemeRisk[]; className?: string }) {
  return (
    <div className={`grid gap-2 sm:grid-cols-3 ${className}`}>
      {RISK_BREAKPOINTS.map((breakpoint) => {
        const list = risks.filter((risk) => risk.breakpoint === breakpoint.id);
        return (
          <div key={breakpoint.id} className="rounded border border-slate-200 bg-slate-50/60 p-2">
            <p className="flex items-baseline justify-between text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              {breakpoint.label}
              <span className="font-normal normal-case tracking-normal text-slate-400">{breakpoint.width}px</span>
            </p>
            {list.length === 0 ? (
              <p className="mt-1 flex items-start gap-1 text-[10px] leading-4 text-[#12805A]">
                <Check className="mt-0.5 h-3 w-3 flex-shrink-0" aria-hidden="true" /> No predicted crowding.
              </p>
            ) : (
              <ul className="mt-1 space-y-1">
                {list.map((risk) => (
                  <li
                    key={risk.message}
                    className={`flex items-start gap-1 text-[10px] leading-4 ${
                      risk.severity === "warning" ? "text-amber-700" : "text-slate-600"
                    }`}
                  >
                    {risk.severity === "warning" ? (
                      <AlertTriangle className="mt-0.5 h-3 w-3 flex-shrink-0" aria-hidden="true" />
                    ) : (
                      <Info className="mt-0.5 h-3 w-3 flex-shrink-0" aria-hidden="true" />
                    )}
                    {risk.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Mobile / tablet / desktop checkboxes for per-card or per-section visibility. */
export function DeviceVisibilityFields({ idPrefix, value, onChange }: {
  idPrefix: string;
  value: SectionVisibility;
  onChange: (value: SectionVisibility) => void;
}) {
  const devices = [
    { key: "mobile", label: "Mobile" },
    { key: "tablet", label: "Tablet" },
    { key: "desktop", label: "Desktop" },
  ] as const;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Show on</span>
      {devices.map((device) => (
        <label key={device.key} className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
          <input
            type="checkbox"
            checked={value[device.key]}
            onChange={(e) => onChange({ ...value, [device.key]: e.target.checked })}
            className="h-3.5 w-3.5 rounded border-slate-300 accent-primary"
            aria-label={`${idPrefix} ${device.label}`}
          />
          {device.label}
        </label>
      ))}
    </div>
  );
}
