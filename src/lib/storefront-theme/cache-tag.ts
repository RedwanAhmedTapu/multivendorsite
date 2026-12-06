// lib/storefront-theme/cache-tag.ts
//
// Single source of truth for the SSR cache tag shared by the published-theme
// fetch (active.ts) and the ADMIN revalidation route. Dependency-free so the
// Node test runner can load it with native type stripping (no loader/alias).

export const STOREFRONT_THEME_CACHE_TAG = "storefront-theme";
