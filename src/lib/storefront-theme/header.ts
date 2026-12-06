// lib/storefront-theme/header.ts
//
// Height tokens for the configured header. Tailwind needs literal class
// strings, so every value is a closed map — never generated or measured.
//
// Presets (Phase 4) are enums only: the admin cannot type a raw size. Every
// class comes from the standard Tailwind scale, so no arbitrary px/rem/% value
// can ever reach the markup. "normal" is exactly today's height; an omitted or
// unknown preset resolves to "normal".
//
// The topbar is deliberately not rendered while the header is fixed (it
// scrolls away), so the exact fixed offset is the bar height. ConfiguredHeader
// renders its Containers `bare` (no md:my-4), which keeps that math exact.

import type { HeightPreset } from "./model";

export const DEFAULT_HEIGHT_PRESET: HeightPreset = "normal";

/** Navbar bar heights for the two logo sizes (minimal variant = slim). */
export const HEADER_BAR_HEIGHT = {
  default: "h-16 md:h-20",
  slim: "h-14 md:h-16",
} as const;

export const HEADER_BAR_HEIGHT_PRESETS: Record<"default" | "slim", Record<HeightPreset, string>> = {
  default: {
    compact: "h-12 sm:h-14",
    normal: HEADER_BAR_HEIGHT.default,
    comfortable: "h-20 md:h-24",
  },
  slim: {
    compact: "h-11 sm:h-12",
    normal: HEADER_BAR_HEIGHT.slim,
    comfortable: "h-16 md:h-20",
  },
};

export const TOPBAR_HEIGHT = {
  announcement: "h-9",
  classic: "h-10",
  contact: "h-10",
} as const;

export const TOPBAR_HEIGHT_PRESETS: Record<TopbarHeightKey, Record<HeightPreset, string>> = {
  announcement: { compact: "h-8", normal: TOPBAR_HEIGHT.announcement, comfortable: "h-10 md:h-11" },
  classic: { compact: "h-8 md:h-9", normal: TOPBAR_HEIGHT.classic, comfortable: "h-11 md:h-12" },
  contact: { compact: "h-8 md:h-9", normal: TOPBAR_HEIGHT.contact, comfortable: "h-11 md:h-12" },
};

export type TopbarHeightKey = keyof typeof TOPBAR_HEIGHT;

/** Unknown/absent preset → "normal" (today's rendering). */
export function normalizeHeightPreset(value: unknown): HeightPreset {
  return value === "compact" || value === "comfortable" || value === "normal" ? value : DEFAULT_HEIGHT_PRESET;
}

export function headerBarHeightClass(slim: boolean, preset: HeightPreset = DEFAULT_HEIGHT_PRESET): string {
  return HEADER_BAR_HEIGHT_PRESETS[slim ? "slim" : "default"][normalizeHeightPreset(preset)];
}

/** Spacer shown only while the header is fixed → exactly the fixed header height. */
export function fixedHeaderSpacerClass(slim: boolean, preset: HeightPreset = DEFAULT_HEIGHT_PRESET): string {
  return headerBarHeightClass(slim, preset);
}

export function topbarHeightClass(
  variant: TopbarHeightKey,
  preset: HeightPreset = DEFAULT_HEIGHT_PRESET,
): string {
  return TOPBAR_HEIGHT_PRESETS[variant][normalizeHeightPreset(preset)];
}
