// lib/storefront-theme/preview.ts
//
// postMessage protocol between the admin preview modal (parent) and the
// /storefront-preview iframe (child). Same-origin only: the child accepts
// messages exclusively from its own origin, so nothing cross-site can inject
// a draft. The child validates the config itself before rendering.

import type { HomeLayout } from "./model";
import { HOME_LAYOUTS } from "./registry";

export const STOREFRONT_PREVIEW_MESSAGE = "finixmart:storefront-preview";
export const STOREFRONT_PREVIEW_READY = "finixmart:storefront-preview-ready";

type MessageInput = { origin: string; expectedOrigin: string; data: unknown };

/** Draft config payload from the admin modal, or null when the message is not ours. */
export function readPreviewConfigMessage(input: MessageInput): unknown {
  if (input.origin !== input.expectedOrigin) return null;
  if (!input.data || typeof input.data !== "object") return null;
  const message = input.data as { type?: unknown; config?: unknown };
  if (message.type !== STOREFRONT_PREVIEW_MESSAGE) return null;
  return message.config === undefined ? null : message.config;
}

// Palette preview (Global Color Palette page): the parent may attach a
// resolved palette token map so the canvas can override the storefront's
// :root color variables inside the iframe only. Values are re-validated
// here — anything that is not a plain CSS color string is dropped, so a
// malformed message can never inject CSS.
export type PreviewPaletteTokens = Record<string, string>;

const SAFE_COLOR_VALUE =
  /^(#[0-9a-fA-F]{3,8}|(?:rgb|rgba|hsl|hsla|hwb|oklch|oklab|lab|lch|color|color-mix)\([^;{}]*\)|var\(--[a-zA-Z0-9-]+\))$/;

export function sanitizePreviewPalette(input: unknown): PreviewPaletteTokens | undefined {
  if (!input || typeof input !== "object") return undefined;
  const tokens = (input as { tokens?: unknown }).tokens;
  if (!tokens || typeof tokens !== "object" || Array.isArray(tokens)) return undefined;
  const out: PreviewPaletteTokens = {};
  for (const [key, value] of Object.entries(tokens as Record<string, unknown>)) {
    if (Object.keys(out).length >= 100) break;
    if (typeof value === "string" && SAFE_COLOR_VALUE.test(value)) out[key] = value;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Draft config + optional target layoutType/palette from the admin preview rail/modal. */
export function readPreviewMessage(input: MessageInput): {
  config: unknown;
  layoutType?: HomeLayout;
  palette?: PreviewPaletteTokens;
  page?: "home" | "product";
  productSlug?: string;
} | null {
  const config = readPreviewConfigMessage(input);
  if (config === null) return null;
  const raw = input.data as { layoutType?: unknown; palette?: unknown; page?: unknown; productSlug?: unknown };
  const rawLayout = raw.layoutType;
  const layoutType =
    typeof rawLayout === "string" && (HOME_LAYOUTS as readonly string[]).includes(rawLayout)
      ? (rawLayout as HomeLayout)
      : undefined;
  const palette = sanitizePreviewPalette(raw.palette);
  const page = raw.page === "product" ? "product" : raw.page === "home" ? "home" : undefined;
  const productSlug =
    typeof raw.productSlug === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,120}$/.test(raw.productSlug)
      ? raw.productSlug
      : undefined;
  return { config, layoutType, palette, page, productSlug };
}

/** True when the iframe announces it is ready to receive the draft. */
export function isPreviewReadyMessage(input: MessageInput): boolean {
  if (input.origin !== input.expectedOrigin) return false;
  if (!input.data || typeof input.data !== "object") return false;
  return (input.data as { type?: unknown }).type === STOREFRONT_PREVIEW_READY;
}
