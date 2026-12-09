import React from "react";
import Footer from "@/components/footer/Footer";
import { getPublishedStorefrontTheme } from "@/lib/storefront-theme/active";
import { getActiveLayoutType } from "@/lib/theme-utils";
import { normalizeLayoutId } from "@/lib/homepage-config/core";

// Storefront route group: pages that render the shared global footer below
// their content (the homepage gets its footer from LayoutProvider instead, so
// it stays outside this group). The spacer keeps the fixed mobile bottom nav
// from covering the footer's last row on small screens.
// The published theme + active layout feed the footer-top/footer-bottom app
// promo placement slots; both resolvers fail soft to null/legacy.
export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const [storefrontTheme, layoutType] = await Promise.all([
    getPublishedStorefrontTheme(),
    getActiveLayoutType(),
  ]);
  return (
    <>
      {children}
      <Footer storefrontTheme={storefrontTheme} layoutId={normalizeLayoutId(layoutType)} />
      <div className="h-16 md:hidden" aria-hidden="true" />
    </>
  );
}
