import { Suspense } from "react";

import LayoutProvider from "@/components/layout/LayoutProvider";
import { SponsoredSlot } from "@/components/ads/SponsoredSlot";
import { getCategoriesServer } from "@/lib/api-utils";
import { getActiveLayoutType, getPublishedHomepageConfig } from "@/lib/theme-utils";
import { getPublishedStorefrontTheme } from "@/lib/storefront-theme/active";

// The global color palette is injected once by app/layout.tsx (`:root`, every
// route), so this page no longer mounts a palette <style> of its own — a
// homepage-only tag would be removed on client navigation and the rest of the
// app would fall back to the default palette.
export default async function Home() {
  const [layoutType, categoriesData, homepageConfig, storefrontTheme] = await Promise.all([
    getActiveLayoutType(),
    getCategoriesServer(),
    getPublishedHomepageConfig(),
    getPublishedStorefrontTheme(),
  ]);

  const categories = categoriesData || [];

  return (
    <Suspense>
      {/* data-fm-home scopes homepage-only styling */}
      <main className="min-h-screen pb-24 md:pb-0" data-fm-home="">
        {/* product card design comes from the root layout's ProductCardConfigProvider */}
        <LayoutProvider
          layoutType={layoutType}
          categories={categories}
          config={homepageConfig}
          storefrontTheme={storefrontTheme}
        />
        {/* Sponsored placements — render only when eligible ads exist */}
        <div className="mx-auto mt-8 w-full max-w-7xl space-y-8 px-4">
          <SponsoredSlot placement="HOME_BANNERS" limit={4} />
          <SponsoredSlot placement="HOME_SPONSORED_PRODUCTS" limit={12} />
          <SponsoredSlot placement="HOME_FEATURED_STORES" limit={4} />
        </div>
      </main>
    </Suspense>
  );
}
