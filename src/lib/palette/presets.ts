// src/lib/palette/presets.ts
//
// The built-in global color palettes (THEME_MANAGEMENT_ARCHITECTURE.md §2.2,
// extended by the global-palette consolidation).
//
//   NEUTRAL      — "FinixMart Default Blue". EXACT production values,
//                  extracted verbatim from src/app/globals.css (`:root` +
//                  the Part-1 extension vars). oklch strings are kept in
//                  their source-native form so parity with production is a
//                  string comparison, not a color conversion. This is the
//                  palette "Reset to Default" restores.
//   EMERALD      — "Modern Green"; the given values are Tailwind's
//                  emerald/slate scale, so derived companions follow the
//                  same scale (documented inline).
//   ORANGE       — "Warm Orange"; does not exist anywhere else in the
//                  codebase. Derived values use one documented rule: sRGB
//                  mix of `primary` toward white or black by a fixed
//                  percentage (each value annotated).
//   PURPLE       — "Elegant Purple"   } additive catalog, built with the same
//   OCEAN        — "Ocean Blue"       } documented rules (scale steps from
//   NEUTRAL_GRAY — "Minimal Neutral"  } the Tailwind palette, status colors
//   DARK         — "Professional Dark"} platform-shared, documented inline).
//
// Status colors (success/warning/danger/info) are deliberately SHARED across
// every preset — they are platform semantics, not brand (architecture §2.1),
// so switching the global palette can never repaint an order status.
//
// Presets are DATA. They reach the live site only by being published and
// assigned to a theme scope (see lib/palette/global.ts).

import type { PaletteTokens } from "./tokens.ts";

export type PalettePresetId = "neutral" | "emerald" | "orange" | "purple" | "ocean" | "neutralGray" | "dark";

export interface PalettePreset {
  id: PalettePresetId;
  name: string;
  description: string;
  kind: "PRESET";
  tokens: PaletteTokens;
  /** Optional dark variant. Only Neutral ships one today (the dormant
   *  production `.dark` map); the others are light-first by decision. */
  darkTokens?: PaletteTokens;
}

/** Status group shared by every brand palette (identical to Neutral). */
const SHARED_STATUS = {
  success: "#16A36A",
  successForeground: "#FFFFFF",
  warning: "#E9A23B",
  warningForeground: "#1E293B",
  danger: "#E05252",
  dangerForeground: "#FFFFFF",
  info: "#2495E8",
  infoForeground: "#FFFFFF",
} as const;


// ── NEUTRAL — verbatim production extraction ────────────────────────────────
// Sources: globals.css :root (lines 47–81) + the Part-1 extension block.
// Tokens that production does not define (status group, hover/active/tint/
// dark, border-strong) take the exact values added to globals.css in Part 1,
// so the token layer and the live stylesheet cannot drift.
export const NEUTRAL_PRESET: PalettePreset = {
  id: "neutral",
  name: "FinixMart Default Blue",
  description: "The original FinixMart look — brand blue on a light mist canvas.",
  kind: "PRESET",
  tokens: {
    background: "#F5F8FC",
    text: "#172B45",
    card: "#FFFFFF",
    cardForeground: "#172B45",
    surface: "#FFFFFF", // → --popover
    surfaceForeground: "#172B45",
    primary: "#2495E8",
    primaryForeground: "#FFFFFF",
    // Brand primary is a mid-tone blue, so hover/active DEEPEN.
    primaryHover: "#1677C8",
    primaryActive: "#1573BD",
    primaryTint: "#E9F2FC",
    primaryDark: "#172B45",
    secondary: "#E9F2FC",
    secondaryForeground: "#1677C8",
    muted: "#EDF2F8",
    textSecondary: "#71839A",
    accent: "#E9F2FC",
    accentForeground: "#1677C8",
    border: "#E1EAF3",
    borderStrong: "#C9D6E2",
    input: "#E1EAF3",
    focusRing: "#2495E8",
    danger: "#E05252",
    // Status group — platform-shared (hex; see file header).
    success: "#16A36A",
    successForeground: "#FFFFFF",
    warning: "#E9A23B",
    warningForeground: "#1E293B",
    info: "#2495E8",
    infoForeground: "#FFFFFF",
    dangerForeground: "#FFFFFF",
    chart1: "#2495E8",
    chart2: "#16A36A",
    chart3: "#E9A23B",
    chart4: "#7C5CE0",
    chart5: "#E05252",
    sidebar: "#15324B",
    sidebarForeground: "#E6F0F7",
    sidebarPrimary: "#2997E8",
    sidebarPrimaryForeground: "#FFFFFF",
    sidebarAccent: "#1E415C",
    sidebarAccentForeground: "#FFFFFF",
    sidebarBorder: "#24465F",
    sidebarRing: "#2997E8",
  },
  // Verbatim globals.css .dark map (dormant in production) + the Part-1
  // extension values added to .dark alongside it.
  darkTokens: {
    background: "oklch(0.145 0 0)",
    text: "oklch(0.985 0 0)",
    card: "oklch(0.205 0 0)",
    cardForeground: "oklch(0.985 0 0)",
    surface: "oklch(0.205 0 0)",
    surfaceForeground: "oklch(0.985 0 0)",
    primary: "oklch(0.922 0 0)",
    primaryForeground: "oklch(0.205 0 0)",
    // Dark primary is near-white — hover/active DARKEN.
    primaryHover: "oklch(0.85 0 0)",
    primaryActive: "oklch(0.8 0 0)",
    primaryTint: "oklch(0.269 0 0)",
    primaryDark: "oklch(1 0 0)",
    secondary: "oklch(0.269 0 0)",
    secondaryForeground: "oklch(0.985 0 0)",
    muted: "oklch(0.269 0 0)",
    textSecondary: "oklch(0.708 0 0)",
    accent: "oklch(0.269 0 0)",
    accentForeground: "oklch(0.985 0 0)",
    border: "oklch(1 0 0 / 10%)",
    borderStrong: "oklch(1 0 0 / 25%)",
    input: "oklch(1 0 0 / 15%)",
    focusRing: "oklch(0.556 0 0)",
    danger: "oklch(0.704 0.191 22.216)",
    success: "#16A34A",
    successForeground: "#FFFFFF",
    warning: "#E9A23B",
    warningForeground: "#1E293B",
    info: "#2495E8",
    infoForeground: "#FFFFFF",
    dangerForeground: "#FFFFFF",
    chart1: "oklch(0.488 0.243 264.376)",
    chart2: "oklch(0.696 0.17 162.48)",
    chart3: "oklch(0.769 0.188 70.08)",
    chart4: "oklch(0.627 0.265 303.9)",
    chart5: "oklch(0.645 0.246 16.439)",
    sidebar: "oklch(0.205 0 0)",
    sidebarForeground: "oklch(0.985 0 0)",
    sidebarPrimary: "oklch(0.488 0.243 264.376)",
    sidebarPrimaryForeground: "oklch(0.985 0 0)",
    sidebarAccent: "oklch(0.269 0 0)",
    sidebarAccentForeground: "oklch(0.985 0 0)",
    sidebarBorder: "oklch(1 0 0 / 10%)",
    sidebarRing: "oklch(0.556 0 0)",
  },
};

// ── EMERALD — "Modern Green" (Tailwind emerald + slate) ─────────────────────
export const EMERALD_PRESET: PalettePreset = {
  id: "emerald",
  name: "Modern Green",
  description: "Fresh emerald accents on a cool slate canvas.",
  kind: "PRESET",
  tokens: {
    primary: "#10B981", // emerald-500
    primaryHover: "#059669", // emerald-600
    primaryActive: "#047857", // emerald-700 — the scale step below hover
    primaryTint: "#ECFDF5", // emerald-50
    primaryDark: "#064E3B", // emerald-900
    secondary: "#F1F5F9", // slate-100
    accent: "#D1FAE5", // emerald-100
    background: "#F8FAFC", // slate-50
    surface: "#FFFFFF",
    card: "#FFFFFF",
    text: "#0F172A", // slate-900
    textSecondary: "#64748B", // slate-500
    muted: "#F1F5F9", // slate-100
    border: "#E2E8F0", // slate-200
    borderStrong: "#CBD5E1", // slate-300
    focusRing: "#10B981",
    ...SHARED_STATUS,
  },
};

// ── ORANGE — "Warm Orange" ──────────────────────────────────────────────────
// `primaryTint` is the spec's Coral #FFB7A8 (a tint, not a surface), so the
// derived surfaces (secondary/accent/muted) use the documented white-mix
// steps instead, and hover/active are genuine shades of the primary.
export const ORANGE_PRESET: PalettePreset = {
  id: "orange",
  name: "Warm Orange",
  description: "Warm orange accents on a soft cream canvas.",
  kind: "PRESET",
  tokens: {
    primary: "#FF7A1A",
    primaryHover: "#FF9B45", // spec "Soft Orange" — the lighter hover step
    primaryActive: "#DE6512", // primary → black 10%
    primaryTint: "#FFB7A8", // spec "Coral"
    primaryDark: "#8C430E", // primary → black 45%
    secondary: "#FFF2E8", // primary → white 90%
    accent: "#FFDEC6", // primary → white 75%
    background: "#FFF7F2",
    surface: "#FFFFFF",
    card: "#FFFFFF", // spec "Card White"
    text: "#1E293B",
    textSecondary: "#64748B", // slate-500
    muted: "#FBE9DC", // warm neutral between background and tint
    border: "#E5E7EB", // spec "Border Gray"
    borderStrong: "#D1D5DB", // gray-300
    focusRing: "#FF7A1A",
    ...SHARED_STATUS,
  },
};

// ── PURPLE — "Elegant Purple" (Tailwind violet + slate) ─────────────────────
export const PURPLE_PRESET: PalettePreset = {
  id: "purple",
  name: "Elegant Purple",
  description: "Deep violet accents on a soft lavender canvas.",
  kind: "PRESET",
  tokens: {
    primary: "#7C3AED", // violet-600
    primaryHover: "#6D28D9", // violet-700
    primaryActive: "#5B21B6", // violet-800
    primaryTint: "#F5F3FF", // violet-50
    primaryDark: "#2E1065", // violet-950
    secondary: "#F1F5F9", // slate-100
    accent: "#EDE9FE", // violet-100
    background: "#FAF9FE", // violet-tinted canvas
    surface: "#FFFFFF",
    card: "#FFFFFF",
    text: "#1E1B4B", // indigo-950
    textSecondary: "#6B7280", // gray-500
    muted: "#F3F1FA", // between background and tint
    border: "#E9E5F4", // violet-tinted hairline
    borderStrong: "#D6CFEA",
    focusRing: "#7C3AED",
    ...SHARED_STATUS,
  },
};

// ── OCEAN — "Ocean Blue" (Tailwind sky/cyan + slate) ────────────────────────
export const OCEAN_PRESET: PalettePreset = {
  id: "ocean",
  name: "Ocean Blue",
  description: "Bright ocean blue accents on a crisp cool canvas.",
  kind: "PRESET",
  tokens: {
    primary: "#0EA5E9", // sky-500
    primaryHover: "#0284C7", // sky-600
    primaryActive: "#0369A1", // sky-700
    primaryTint: "#F0F9FF", // sky-50
    primaryDark: "#0C4A6E", // sky-900
    secondary: "#F1F5F9", // slate-100
    accent: "#E0F2FE", // sky-100
    background: "#F4FAFE", // cool canvas
    surface: "#FFFFFF",
    card: "#FFFFFF",
    text: "#0F2B3D", // deep sea slate
    textSecondary: "#64748B", // slate-500
    muted: "#EAF2F8", // between background and tint
    border: "#DFECF5", // cool hairline
    borderStrong: "#C3D9E8",
    focusRing: "#0EA5E9",
    ...SHARED_STATUS,
  },
};

// ── NEUTRAL GRAY — "Minimal Neutral" (pure grays, no brand hue) ─────────────
export const NEUTRAL_GRAY_PRESET: PalettePreset = {
  id: "neutralGray",
  name: "Minimal Neutral",
  description: "Quiet grayscale surfaces with near-black actions — no brand hue.",
  kind: "PRESET",
  tokens: {
    primary: "#1F2937", // gray-800
    primaryHover: "#111827", // gray-900
    primaryActive: "#030712", // gray-950
    primaryTint: "#F3F4F6", // gray-100
    primaryDark: "#111827", // gray-900
    secondary: "#F3F4F6", // gray-100
    accent: "#E5E7EB", // gray-200
    background: "#F9FAFB", // gray-50
    surface: "#FFFFFF",
    card: "#FFFFFF",
    text: "#111827", // gray-900
    textSecondary: "#6B7280", // gray-500
    muted: "#F3F4F6", // gray-100
    border: "#E5E7EB", // gray-200
    borderStrong: "#D1D5DB", // gray-300
    focusRing: "#4B5563", // gray-600 — visible against white and gray-50
    ...SHARED_STATUS,
  },
};

// ── DARK — "Professional Dark" (violet accents on a navy canvas) ────────────
// A deliberately dark storefront palette (not the dormant `.dark` mode map):
// the tokens are simply dark values, so no theme provider is required.
// Status bases stay the shared platform colors; their foregrounds are white
// for contrast on the dark canvas.
export const DARK_PRESET: PalettePreset = {
  id: "dark",
  name: "Professional Dark",
  description: "A dark navy storefront with vivid violet accents.",
  kind: "PRESET",
  tokens: {
    primary: "#818CF8", // indigo-400 — readable on navy
    primaryHover: "#A5B4FC", // indigo-300
    primaryActive: "#6366F1", // indigo-500
    primaryTint: "#1E293B", // slate-800 — dark tint surface
    primaryDark: "#E2E8F0", // slate-200 — the "deep" step on dark = light
    secondary: "#1E293B", // slate-800
    accent: "#312E81", // indigo-900
    background: "#0B1220", // near-black navy canvas
    surface: "#111C2E",
    card: "#111C2E",
    text: "#E6EDF7",
    textSecondary: "#94A3B8", // slate-400
    muted: "#16233A",
    border: "#1E2E47",
    borderStrong: "#2C405E",
    focusRing: "#818CF8",
    success: "#34D399",
    successForeground: "#052E1B",
    warning: "#FBBF24",
    warningForeground: "#3B2600",
    danger: "#F87171",
    dangerForeground: "#3B0A0A",
    info: "#60A5FA",
    infoForeground: "#08213D",
    // Foregrounds over the brand/status surfaces are dark on dark mode's
    // light primary, so they are set explicitly rather than derived.
    primaryForeground: "#0B1220",
    secondaryForeground: "#E6EDF7",
    accentForeground: "#E6EDF7",
    cardForeground: "#E6EDF7",
    surfaceForeground: "#E6EDF7",
    chart1: "#818CF8",
    chart2: "#34D399",
    chart3: "#FBBF24",
    chart4: "#C084FC",
    chart5: "#F87171",
    sidebar: "#0E1828",
    sidebarForeground: "#E6EDF7",
    sidebarPrimary: "#818CF8",
    sidebarPrimaryForeground: "#0B1220",
    sidebarAccent: "#1A2A42",
    sidebarAccentForeground: "#FFFFFF",
    sidebarBorder: "#233650",
    sidebarRing: "#818CF8",
  },
};

/** The complete built-in catalog, in selector display order. */
export const PALETTE_PRESETS: readonly PalettePreset[] = [
  NEUTRAL_PRESET,
  EMERALD_PRESET,
  PURPLE_PRESET,
  OCEAN_PRESET,
  ORANGE_PRESET,
  NEUTRAL_GRAY_PRESET,
  DARK_PRESET,
];

export function getPalettePreset(id: string): PalettePreset | null {
  return PALETTE_PRESETS.find((p) => p.id === id) ?? null;
}

// ── palette name ↔ preset id ────────────────────────────────────────────────
//
// Presets are seeded into the database as rows whose `name` is the preset name
// (services/theme-palette.service.ts ensurePresetPalettes), and the admin
// list/selector matches them client-side by that name. This map is the single
// translation point, so renaming a preset can never silently orphan its row.
// The former Part-1 names (Neutral / Emerald / Orange) are accepted as aliases
// because those rows were seeded under them.
const PRESET_NAME_ALIASES: Record<string, PalettePresetId> = {
  "finixmart default blue": "neutral",
  neutral: "neutral", // Part-1 seeded name
  "modern green": "emerald",
  emerald: "emerald", // Part-1 seeded name
  "elegant purple": "purple",
  "ocean blue": "ocean",
  "warm orange": "orange",
  orange: "orange", // Part-1 seeded name
  "minimal neutral": "neutralGray",
  "professional dark": "dark",
};

/**
 * Normalizes a palette name for alias lookup: trimmed, lowercased and with
 * internal whitespace collapsed, so "Modern   Green" matches "Modern Green".
 * A hand-typed or migrated row name must never silently fall out of the
 * preset catalog just because of spacing.
 */
function normalizePaletteName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Built-in preset id for a palette row name, or null for custom palettes. */
export function presetIdFromName(name: string | null | undefined): PalettePresetId | null {
  if (!name) return null;
  return PRESET_NAME_ALIASES[normalizePaletteName(name)] ?? null;
}

/** Resolves a palette row name to its built-in preset (null for custom rows). */
export function presetFromName(name: string | null | undefined): PalettePreset | null {
  const id = presetIdFromName(name);
  return id ? getPalettePreset(id) : null;
}

/** True when a row name identifies the FinixMart default palette. */
export function isDefaultPaletteName(name: string | null | undefined): boolean {
  return presetIdFromName(name) === "neutral";
}
