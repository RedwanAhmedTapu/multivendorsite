// lib/storefront-theme/active.ts
//
// Published storefront theme for the root layout (server-only). Never throws:
// a missing/unpublished/invalid payload returns null, and the header keeps
// today's rendering. Publish / Restore-previous expire this tag immediately
// via /api/revalidate-homepage; the 5-minute revalidate is only a safety net.

import { shouldApplyStorefrontTheme, type StorefrontThemeConfig } from "./model";
import { validateStorefrontThemeConfig } from "./schema";
import { STOREFRONT_THEME_CACHE_TAG } from "./cache-tag";

export { STOREFRONT_THEME_CACHE_TAG };

/** Pure selector: only a valid 'published' payload is applied. */
export function selectPublishedStorefrontTheme(payload: unknown): StorefrontThemeConfig | null {
  if (!shouldApplyStorefrontTheme(payload)) return null;
  const data = (payload as { data?: { config?: unknown } }).data;
  const validation = validateStorefrontThemeConfig(data?.config);
  if (!validation.ok || !validation.config) {
    console.warn("Storefront theme: published config failed validation, using legacy header:", validation.message);
    return null;
  }
  return validation.config;
}

export async function getPublishedStorefrontTheme(): Promise<StorefrontThemeConfig | null> {
  try {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";
    const response = await fetch(`${apiUrl}/themes/storefront`, {
      cache: "force-cache",
      next: { revalidate: 300, tags: [STOREFRONT_THEME_CACHE_TAG] },
      headers: { "Content-Type": "application/json" },
    });
    if (!response.ok) return null;
    return selectPublishedStorefrontTheme(await response.json());
  } catch (error) {
    console.error("Error fetching storefront theme, using legacy header:", error);
    return null;
  }
}
