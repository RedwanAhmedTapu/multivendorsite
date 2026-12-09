"use client";

// components/admin/theme-manager/SpacingScaleInputs.tsx
//
// Shared breakpoint-column editor for admin-managed px spacing values. Used by
// the global layout/spacing page (layout.grid and layoutOverrides.*.home.grid)
// and by the per-section "Spacing override" control in the home editor.
//
// Values are integers 0–128 px per admin bucket; an empty input means
// "inherit" and is stored as an absent key — the strict contract schema only
// accepts the six known breakpoint keys, so nothing here may emit raw CSS or
// unknown properties.

import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp, RotateCcw } from "lucide-react";
import type {
  SectionSpacingOverride,
  SpacingBreakpoint,
  SpacingScale,
} from "@/lib/storefront-theme/model";
import { SPACING_BREAKPOINTS } from "@/lib/storefront-theme/registry";

export const SPACING_VALUE_MIN = 0;
export const SPACING_VALUE_MAX = 128;

export const SPACING_BREAKPOINT_META: Record<SpacingBreakpoint, { label: string; range: string }> = {
  mobileSmall: { label: "XS", range: "< 375px" },
  mobile: { label: "SM", range: "375–479px" },
  largeMobile: { label: "LG", range: "480–767px" },
  tablet: { label: "Tablet", range: "768–1023px" },
  laptop: { label: "Laptop", range: "1024–1439px" },
  desktop: { label: "Desktop", range: "≥ 1440px" },
};

export function spacingScaleIsEmpty(scale: SpacingScale | null | undefined): boolean {
  if (!scale) return true;
  return SPACING_BREAKPOINTS.every((bp) => scale[bp] === undefined);
}

/**
 * Render-side cascade: an unset breakpoint inherits the next-lower configured
 * value (see the contract comment in model.ts). Returns one entry per
 * SPACING_BREAKPOINTS bucket; leading entries stay undefined until the first
 * configured value.
 */
export function effectiveSpacingValues(scale: SpacingScale | null | undefined): (number | undefined)[] {
  let last: number | undefined;
  return SPACING_BREAKPOINTS.map((bp) => {
    const value = scale?.[bp];
    if (value !== undefined) last = value;
    return last;
  });
}

/** Compact summary like "12px / 16px / 20px / …"; null when nothing is set. */
export function spacingSummary(scale: SpacingScale | null | undefined): string | null {
  const values = effectiveSpacingValues(scale);
  if (values.every((value) => value === undefined)) return null;
  return values.map((value) => (value === undefined ? "auto" : `${value}px`)).join(" / ");
}

/**
 * Apply one raw input to a scale. Returns the next scale (undefined when every
 * bucket is empty), or null when the input is not a finite number and must be
 * ignored (e.g. a transient "-" while typing).
 */
function withSpacingValue(
  scale: SpacingScale | undefined,
  bp: SpacingBreakpoint,
  raw: string,
): SpacingScale | undefined | null {
  const trimmed = raw.trim();
  if (trimmed === "") {
    const next: SpacingScale = { ...(scale ?? {}) };
    delete next[bp];
    return spacingScaleIsEmpty(next) ? undefined : next;
  }
  const n = Number(trimmed);
  if (!Number.isFinite(n)) return null;
  const next: SpacingScale = { ...(scale ?? {}), [bp]: Math.min(SPACING_VALUE_MAX, Math.max(SPACING_VALUE_MIN, Math.round(n))) };
  return spacingScaleIsEmpty(next) ? undefined : next;
}

export interface SpacingScaleRow {
  key: string;
  label: string;
  hint?: string;
  /** Extra node under the label (badges, reset buttons…). */
  aside?: ReactNode;
  /** Small summary line under the label (e.g. the effective px cascade). */
  summary?: string | null;
  value: SpacingScale | undefined;
  /** Dot-path prefix for per-breakpoint field errors ("….pagePaddingX."). */
  errorPrefix?: string;
}

const GRID_COLS = "grid-cols-[150px_repeat(6,minmax(0,1fr))]";

/**
 * One shared-header table: rows = spacing properties, columns = the six admin
 * breakpoints. Scrolls horizontally on narrow screens so the admin stays
 * usable on mobile.
 */
export function SpacingScaleTable({
  rows,
  onChangeRow,
  errors,
  disabled,
}: {
  rows: SpacingScaleRow[];
  onChangeRow: (key: string, next: SpacingScale | undefined) => void;
  errors?: Record<string, string>;
  disabled?: boolean;
}) {
  return (
    <div className="overflow-x-auto rounded-md border border-slate-200">
      <div className="min-w-[540px]">
        <div className={`grid ${GRID_COLS} border-b border-slate-100 bg-slate-50/70`}>
          <span className="px-2 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Property
          </span>
          {SPACING_BREAKPOINTS.map((bp) => (
            <span
              key={bp}
              title={SPACING_BREAKPOINT_META[bp].range}
              className="px-1 py-1.5 text-center text-[10px] font-semibold leading-3.5 text-slate-500"
            >
              {SPACING_BREAKPOINT_META[bp].label}
              <span className="block text-[9px] font-normal text-slate-400">{SPACING_BREAKPOINT_META[bp].range}</span>
            </span>
          ))}
        </div>
        {rows.map((row, rowIndex) => (
          <div
            key={row.key}
            className={`grid ${GRID_COLS} items-center gap-y-1 px-1 py-1.5 ${rowIndex > 0 ? "border-t border-slate-100" : ""}`}
          >
            <div className="min-w-0 px-1.5">
              <p className="text-[11px] font-semibold text-slate-700">{row.label}</p>
              {row.hint && <p className="text-[9.5px] leading-3.5 text-slate-400">{row.hint}</p>}
              {row.aside}
              {row.summary && <p className="mt-0.5 text-[9.5px] leading-3.5 text-slate-400">{row.summary}</p>}
            </div>
            {SPACING_BREAKPOINTS.map((bp) => {
              const meta = SPACING_BREAKPOINT_META[bp];
              const fieldError = row.errorPrefix && errors ? errors[`${row.errorPrefix}${bp}`] : undefined;
              return (
                <span key={bp} className="flex justify-center px-0.5">
                  <input
                    type="number"
                    inputMode="numeric"
                    min={SPACING_VALUE_MIN}
                    max={SPACING_VALUE_MAX}
                    step={1}
                    disabled={disabled}
                    value={row.value?.[bp] ?? ""}
                    placeholder="·"
                    aria-label={`${row.label} — ${meta.label} (${meta.range})`}
                    title={fieldError ?? `${row.label} · ${meta.label} (${meta.range}) — px, 0–${SPACING_VALUE_MAX}, empty inherits`}
                    onChange={(e) => {
                      const next = withSpacingValue(row.value, bp, e.target.value);
                      if (next !== null) onChangeRow(row.key, next);
                    }}
                    className={`h-7 w-full max-w-[64px] rounded border bg-white px-1 text-center text-[11px] tabular-nums outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:bg-slate-50 ${
                      fieldError ? "border-rose-300" : "border-slate-200 hover:border-slate-300"
                    }`}
                  />
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── per-section spacing override ───────────────────────────────────────────

const SECTION_SPACING_GROUPS = [
  { key: "paddingX", label: "Padding X", hint: "Horizontal padding inside the section." },
  { key: "paddingY", label: "Padding Y", hint: "Vertical padding inside the section." },
  { key: "gap", label: "Gap", hint: "Gap between the section's inner blocks." },
] as const satisfies readonly { key: keyof SectionSpacingOverride; label: string; hint: string }[];

function spacingOverrideIsEmpty(value: SectionSpacingOverride | null | undefined): boolean {
  if (!value) return true;
  return SECTION_SPACING_GROUPS.every((group) => spacingScaleIsEmpty(value[group.key]));
}

/**
 * Collapsible "Spacing" block rendered inside every home section row. Writes
 * section.spacing = { paddingX?, paddingY?, gap? }; undefined clears the whole
 * override so the section inherits page → global → theme default.
 */
export function SectionSpacingEditor({
  value,
  onChange,
  errors,
  pathPrefix,
  disabled,
}: {
  value: SectionSpacingOverride | undefined;
  onChange: (next: SectionSpacingOverride | undefined) => void;
  errors?: Record<string, string>;
  /** Dot-path up to and including "spacing." (e.g. "pages.home.sections.0.spacing."). */
  pathPrefix?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const configured = !spacingOverrideIsEmpty(value);

  const rows: SpacingScaleRow[] = SECTION_SPACING_GROUPS.map((group) => ({
    key: group.key,
    label: group.label,
    hint: group.hint,
    value: value?.[group.key],
    errorPrefix: pathPrefix ? `${pathPrefix}${group.key}.` : undefined,
  }));

  return (
    <div className="overflow-hidden rounded-md border border-slate-200">
      <button
        type="button"
        onClick={() => setOpen((cur) => !cur)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 bg-slate-50/60 px-2.5 py-1.5 text-left transition-colors hover:bg-slate-50"
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-600">Spacing override</span>
          {configured && (
            <span className="rounded bg-primary-tint px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-primary">
              Custom
            </span>
          )}
        </span>
        <span className="flex shrink-0 items-center gap-1 text-[10px] text-slate-400">
          {configured ? "Custom per breakpoint" : "Inherits page & global"}
          {open ? (
            <ChevronUp className="h-3 w-3" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3 w-3" aria-hidden="true" />
          )}
        </span>
      </button>
      {open && (
        <div className="space-y-2 border-t border-slate-100 p-2">
          <SpacingScaleTable
            rows={rows}
            errors={errors}
            disabled={disabled}
            onChangeRow={(key, scale) => {
              const next: SectionSpacingOverride = { ...(value ?? {}) };
              const prop = key as keyof SectionSpacingOverride;
              if (scale === undefined) delete next[prop];
              else next[prop] = scale;
              onChange(spacingOverrideIsEmpty(next) ? undefined : next);
            }}
          />
          {configured && (
            <button
              type="button"
              onClick={() => onChange(undefined)}
              className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 transition-colors hover:text-rose-600"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" /> Reset to inherited
            </button>
          )}
          <p className="text-[9.5px] leading-3.5 text-slate-400">
            Empty cells inherit: this section → page grid → global grid → theme default. Values are whole px, 0–
            {SPACING_VALUE_MAX}.
          </p>
        </div>
      )}
    </div>
  );
}
