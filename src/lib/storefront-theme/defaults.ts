// lib/storefront-theme/defaults.ts
//
// Editor seed for the storefront theme. Zod-free and typed by model.ts.
// IMPORTANT: these defaults are NOT applied to the storefront on their own.
// With no published config the legacy header/layout renders exactly as today
// (see model.ts legacy* helpers). Defaults only seed the admin editor.
//
// The trust cards mirror today's hardcoded BenefitsSection copy.

import type { StorefrontThemeConfig } from "./model";
import { STOREFRONT_THEME_SCHEMA_VERSION } from "./registry";

/** Fresh copy on every call — callers may mutate it safely. */
export function getDefaultStorefrontThemeConfig(): StorefrontThemeConfig {
  return {
    schemaVersion: STOREFRONT_THEME_SCHEMA_VERSION,
    header: {
      topbar: {
        enabled: false,
        variant: "classic",
        message: null,
        leftLinks: [],
        rightLinks: [],
        showLanguage: true,
        phone: null,
        height: "normal",
      },
      navbar: {
        variant: "modern",
        sticky: true,
        showSearch: true,
        showCategoryMenu: true,
        height: "normal",
      },
      drawer: {
        variant: "slide",
        maxItems: 12,
      },
    },
    navigation: {
      items: [],
    },
    trustCards: [
      { id: "competitive-price", icon: "tag", title: "Competitive Price", subtitle: "Best prices every day", href: null, tone: "danger" },
      { id: "authentic-products", icon: "award", title: "Authentic Products", subtitle: "Brand warranty", href: null, tone: "primary" },
      { id: "fast-shipping", icon: "truck", title: "Fast Shipping", subtitle: "Fast and reliable delivery", href: null, tone: "info" },
      { id: "secure-payments", icon: "shield", title: "Secure Payments", subtitle: "Safe transactions", href: null, tone: "success" },
      { id: "easy-returns", icon: "returns", title: "Easy Returns", subtitle: "Hassle-free returns", href: null, tone: "warning" },
      { id: "expert-service", icon: "headset", title: "Expert Service", subtitle: "Chat or call us anytime", href: null, tone: "info" },
    ],
    pages: {
      // Stored from Phase 1; home sections are still rendered from the
      // published homepage config until Phase 2.
      home: { layout: "layout_1", sections: [] },
      productListing: { layout: "sidebar" },
      product: { layout: "classic" },
      cart: { layout: "two-column" },
      checkout: { layout: "single-column", visualOnly: true },
    },
    theme: {
      paletteId: null,
    },
    // Phase 4 geometry is stored explicitly in the seed so the editor and the
    // published payloads agree; the resolver still defaults to these values
    // when an older published config omits them.
    layout: {
      container: "standard",
      spacing: "standard",
    },
  };
}
