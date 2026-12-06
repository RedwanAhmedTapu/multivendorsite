// src/lib/palette/global.ts
//
// Global palette selection — pure helpers shared by the admin selector, the
// server-side active-palette loader (lib/palette/active.ts) and the tests.
//
// ONE palette controls the whole application:
//
//   admin selects a palette → confirm → palette published (if needed) →
//   ThemeAssignment rows written for every global theme scope →
//   the root layout SSR-injects the active palette on :root →
//   every route (storefront + all dashboards + shared components) follows it.
//
// Everything here is side-effect free: no fetch, no DOM, no storage.
//
// Row shapes are declared structurally (not imported from the RTK slice) so
// this module stays runnable by the Node test runner and importable from
// server components.

import { isSafeCssSelector, paletteToCssVars, type CssVarEntries } from "./css.ts";
import { NEUTRAL_PRESET, isDefaultPaletteName, presetIdFromName, type PalettePreset } from "./presets.ts";
import { resolvePaletteTokens, type PaletteTokens, type ResolvedPaletteTokens } from "./tokens.ts";

// ── minimal row shapes (structural subset of features/themePaletteApi) ──────

export type PaletteStatusValue = "DRAFT" | "PUBLISHED" | "ARCHIVED";

export interface PaletteListRow {
  id: string;
  name: string;
  description: string | null;
  kind: "PRESET" | "CUSTOM";
  status: PaletteStatusValue;
  version: number;
}

export interface AssignmentListRow {
  paletteId: string;
  scope: string;
  scopeId: string;
  palette: { id: string; name: string; status: PaletteStatusValue; version: number };
}

// ── scopes ──────────────────────────────────────────────────────────────────

/**
 * The scopes the global palette governs. Every one of them is a GLOBAL scope
 * (scopeId ""): the platform website, both dashboards and the customer
 * default. VENDOR_STOREFRONT is intentionally excluded — it is per-tenant
 * branding (policy-gated, vendor-owned) and must never be overwritten by a
 * platform-wide selection.
 */
export const GLOBAL_THEME_SCOPES = [
  "PLATFORM_WEBSITE",
  "ADMIN_DASHBOARD",
  "VENDOR_DASHBOARD",
  "CUSTOMER_DEFAULT",
] as const;

export type GlobalThemeScope = (typeof GLOBAL_THEME_SCOPES)[number];

/** The scope that defines "the global palette" (the others mirror it). */
export const PRIMARY_THEME_SCOPE: GlobalThemeScope = "PLATFORM_WEBSITE";

// ── selection model ─────────────────────────────────────────────────────────

export interface PaletteOption {
  /** Built-in preset id when the option is a preset, else the palette row id. */
  key: string;
  /** Palette row id used by the publish/assign APIs. */
  paletteId: string;
  name: string;
  description: string;
  kind: "PRESET" | "CUSTOM";
  /** Fully resolved light tokens (safe for swatches/previews). */
  tokens: ResolvedPaletteTokens;
  status: PaletteStatusValue;
  isDefault: boolean;
}

const EMPTY_TOKENS: PaletteTokens = {};

function resolveOrEmpty(tokens: PaletteTokens | null | undefined): ResolvedPaletteTokens | null {
  const r = resolvePaletteTokens(tokens ?? EMPTY_TOKENS);
  return r.ok ? r.tokens : null;
}

/**
 * Placeholder token set for CUSTOM rows. The list payload carries no tokens
 * for custom palettes, so the selector renders their swatches from the detail
 * endpoint; this keeps the option shape total (never null) so a caller that
 * reads `tokens` before the detail loads cannot crash. It resolves the default
 * preset rather than an empty map, because the token resolver fails closed on
 * missing required tokens — and the default is what an unassigned custom
 * palette looks like anyway.
 */
const CUSTOM_PLACEHOLDER_TOKENS: ResolvedPaletteTokens =
  resolveOrEmpty(NEUTRAL_PRESET.tokens) as ResolvedPaletteTokens;

/**
 * The selector's option list: every built-in preset (always shown, whether or
 * not its row has been seeded yet) followed by published custom palettes.
 *
 * Preset rows are matched by NAME (see presetIdFromName) because that is how
 * the backend seeds them; a preset with no row yet has `paletteId: ""` and
 * the caller must publish/seed it before assigning (the backend seeds all
 * presets on the first admin list call, so this is a transient state).
 */
export function buildPaletteOptions(
  palettes: readonly PaletteListRow[],
  presets: readonly PalettePreset[],
): PaletteOption[] {
  const options: PaletteOption[] = [];
  const usedRowIds = new Set<string>();

  for (const preset of presets) {
    const row =
      palettes.find((p) => presetIdFromName(p.name) === preset.id) ??
      palettes.find((p) => p.kind === "PRESET" && presetIdFromName(p.name) === preset.id);
    if (row) usedRowIds.add(row.id);
    const resolved = resolveOrEmpty(preset.tokens);
    if (!resolved) continue; // impossible for built-ins; fail closed
    options.push({
      key: `preset:${preset.id}`,
      paletteId: row?.id ?? "",
      name: preset.name,
      description: preset.description,
      kind: "PRESET",
      tokens: resolved,
      status: row?.status ?? "PUBLISHED",
      isDefault: preset.id === "neutral",
    });
  }

  for (const palette of palettes) {
    if (palette.kind !== "CUSTOM") continue;
    if (usedRowIds.has(palette.id)) continue;
    if (palette.status === "ARCHIVED") continue;
    options.push({
      key: `custom:${palette.id}`,
      paletteId: palette.id,
      name: palette.name,
      description: palette.description ?? "Custom palette",
      kind: "CUSTOM",
      tokens: CUSTOM_PLACEHOLDER_TOKENS,
      status: palette.status,
      isDefault: false,
    });
  }

  return options;
}

/** The assignment row that currently defines the global palette, if any. */
export function findGlobalAssignment(
  assignments: readonly AssignmentListRow[],
  scope: GlobalThemeScope = PRIMARY_THEME_SCOPE,
): AssignmentListRow | null {
  return assignments.find((a) => a.scope === scope && a.scopeId === "") ?? null;
}

export interface GlobalPaletteState {
  /** The active palette row (null = built-in default, no assignment). */
  assignment: AssignmentListRow | null;
  /** Display name of what the application is currently rendering. */
  name: string;
  version: number;
  /** True when the active palette is the FinixMart default. */
  isDefault: boolean;
  /** Built-in preset id when the active palette is one of the presets. */
  presetId: string | null;
}

/**
 * What the application is currently serving, derived from the assignment
 * list. No assignment (or an assignment to the default palette) means the
 * default palette — which is exactly what the server injects for
 * `source: 'default'`.
 */
export function describeGlobalPalette(assignments: readonly AssignmentListRow[]): GlobalPaletteState {
  const assignment = findGlobalAssignment(assignments);
  if (!assignment) {
    return { assignment: null, name: "FinixMart Default Blue", version: 0, isDefault: true, presetId: "neutral" };
  }
  const presetId = presetIdFromName(assignment.palette.name);
  return {
    assignment,
    name: assignment.palette.name,
    version: assignment.palette.version,
    isDefault: isDefaultPaletteName(assignment.palette.name),
    presetId,
  };
}

/** True when an option is the palette the application currently renders. */
export function isOptionActive(option: PaletteOption, state: GlobalPaletteState): boolean {
  if (!state.assignment) return option.isDefault;
  return option.paletteId === state.assignment.paletteId;
}

// ── apply plan ──────────────────────────────────────────────────────────────

export type ApplyPaletteStep =
  | { kind: "publish"; paletteId: string }
  | { kind: "assign"; scope: GlobalThemeScope; paletteId: string };

export interface ApplyPalettePlan {
  paletteId: string;
  name: string;
  /** Ordered operations the page executes (publish first, then assignments). */
  steps: ApplyPaletteStep[];
  /** Human summary for the confirm dialog. */
  summary: string;
}

/**
 * Builds the "Confirm & Apply" operation list for one palette:
 *   1. publish it when it is still a draft (an unpublished palette cannot be
 *      assigned — the backend refuses with 409 NOT_PUBLISHED);
 *   2. upsert the assignment for EVERY global scope, so the storefront and
 *      all dashboards switch together.
 * Nothing else is touched: no tokens are edited, no other palette is changed.
 */
export function buildApplyPlan(option: PaletteOption): ApplyPalettePlan {
  if (!option.paletteId) {
    throw new Error(`Palette "${option.name}" has no row yet — reload the page and try again.`);
  }
  const steps: ApplyPaletteStep[] = [];
  const willPublish = option.status === "DRAFT";
  if (willPublish) steps.push({ kind: "publish", paletteId: option.paletteId });
  for (const scope of GLOBAL_THEME_SCOPES) {
    steps.push({ kind: "assign", scope, paletteId: option.paletteId });
  }
  const summary = [
    willPublish ? `“${option.name}” will be published as a new version and then applied.` : `“${option.name}” will be applied.`,
    "The storefront, the admin dashboard, the vendor dashboard and the customer dashboard will all switch to this palette.",
  ].join(" ");
  return { paletteId: option.paletteId, name: option.name, steps, summary };
}

// ── "Reset to Default" plan ─────────────────────────────────────────────────

/**
 * The default palette's row from a palette list (matched by name, with the
 * legacy "Neutral" row accepted).
 */
export function findDefaultPaletteRow(palettes: readonly PaletteListRow[]): PaletteListRow | null {
  return (
    palettes.find((p) => p.kind === "PRESET" && isDefaultPaletteName(p.name)) ??
    palettes.find((p) => p.kind === "PRESET" && p.name.trim().toLowerCase() === "neutral") ??
    null
  );
}

/**
 * Reset-to-Default plan. Restores the EXACT FinixMart default palette:
 *   1. restore-default on the default preset row (so a previously edited
 *      default cannot linger — the backend republishes the built-in tokens);
 *   2. assign it to every global scope, clearing any custom global selection.
 * Component designs, typography and layout settings are untouched.
 */
export function buildResetPlan(defaultRow: PaletteListRow): ApplyPalettePlan {
  return {
    paletteId: defaultRow.id,
    name: defaultRow.name,
    steps: [{ kind: "publish", paletteId: defaultRow.id }, ...GLOBAL_THEME_SCOPES.map((scope) => ({ kind: "assign" as const, scope, paletteId: defaultRow.id }))],
    summary:
      "The FinixMart default palette will be restored everywhere: the storefront and every dashboard return to the original brand blue. Layout, typography and component designs are not changed.",
  };
}

// ── application root CSS ────────────────────────────────────────────────────

/**
 * Extra root-level variables that make a palette govern the WHOLE app, not
 * just the shadcn tokens. The FinixMart brand utilities declared in
 * globals.css (`--color-brand`, `--color-navy`, `--color-page`, …) are
 * compile-time constants used by admin/vendor chrome; re-pointing them at the
 * palette tokens here is what lets a dashboard follow the global palette
 * without editing every component.
 *
 * Values are var() references, so they always track the injected tokens.
 */
export const BRAND_BRIDGE_VARS: CssVarEntries = [
  ["--color-brand", "var(--primary)"],
  ["--color-brand-hover", "var(--primary-hover)"],
  ["--color-soft-blue", "var(--primary-tint)"],
  ["--color-sky", "var(--primary-tint)"],
  ["--color-page", "var(--background)"],
  ["--color-navy", "var(--primary-dark)"],
  ["--color-ink", "var(--foreground)"],
  ["--color-ink-muted", "var(--muted-foreground)"],
];

function rule(selector: string, vars: CssVarEntries): string {
  return `${selector} {\n${vars.map(([n, v]) => `  ${n}: ${v};`).join("\n")}\n}`;
}

/**
 * Stylesheet for the application root. `:root` only — this is mounted once in
 * the root layout, so every route (storefront, dashboards, shared components)
 * inherits the same palette and client-side navigation can never reset it.
 * Returns "" for the default palette (globals.css already carries those exact
 * values, so the default look is byte-identical to today).
 */
export function buildGlobalPaletteCss(tokens: ResolvedPaletteTokens, isDefault: boolean): string {
  if (isDefault) return "";
  if (!isSafeCssSelector(":root")) return ""; // constant; keeps the guard honest
  return rule(":root", [...paletteToCssVars(tokens), ...BRAND_BRIDGE_VARS]);
}
