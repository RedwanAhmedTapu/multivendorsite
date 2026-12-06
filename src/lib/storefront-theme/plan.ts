// lib/storefront-theme/plan.ts
//
// Pure header decision, extracted so the fallback is testable without
// rendering React: with no published storefront theme the plan must reproduce
// today's rules exactly (layout_1 → modern dark header, layout_2/3 → default
// white header with the static top strip).

import { legacyNavbarVariant } from "./model";
import type {
  DrawerConfig,
  HomeLayout,
  NavItem,
  NavbarConfig,
  NavbarVariant,
  StorefrontThemeConfig,
  TopbarConfig,
} from "./model";
import { HOME_LAYOUTS } from "./registry";

/** Today's header fixes itself after one viewport height; unchanged. */
export const NAVBAR_STICKY_SCROLL_RATIO = 0.7;

export function normalizeHomeLayout(value: unknown): HomeLayout {
  return typeof value === "string" && (HOME_LAYOUTS as readonly string[]).includes(value)
    ? (value as HomeLayout)
    : "layout_1";
}

function isUntouchedDefaultTopbar(topbar: TopbarConfig): boolean {
  return (
    !topbar.enabled &&
    topbar.variant === "classic" &&
    !topbar.message &&
    topbar.leftLinks.length === 0 &&
    topbar.rightLinks.length === 0 &&
    !topbar.phone
  );
}

/**
 * Resolves the effective header config for a specific storefront layout.
 * Explicit per-layout overrides (`layoutOverrides[layout].header`) win;
 * otherwise explicit global header choices are preserved while untouched
 * seed defaults (`variant: "modern"`, `topbar.enabled: false`) adapt to the
 * selected layout (`layout_1` -> modern dark, `layout_2`/`layout_3` -> default white + topbar).
 */
export function resolveHeaderForLayout(
  published: StorefrontThemeConfig,
  layoutType: string | null | undefined,
): { topbar: TopbarConfig; navbar: NavbarConfig; drawer: DrawerConfig; isLayoutOverridden: boolean } {
  const layoutId = normalizeHomeLayout(layoutType);
  const override = published.layoutOverrides?.[layoutId]?.header;
  const base = published.header;
  const isDefaultAwareLayout = layoutId === "layout_2" || layoutId === "layout_3";

  const navbar: NavbarConfig = override?.navbar
    ? override.navbar
    : isDefaultAwareLayout && base.navbar.variant === "modern"
      ? { ...base.navbar, variant: "default" }
      : base.navbar;

  const topbar: TopbarConfig = override?.topbar
    ? override.topbar
    : isDefaultAwareLayout && isUntouchedDefaultTopbar(base.topbar)
      ? layoutId === "layout_3"
        ? {
            ...base.topbar,
            enabled: true,
            variant: "announcement",
            message: "Verified Sellers Nationwide · Cash on Delivery · Buyer Protection",
          }
        : { ...base.topbar, enabled: true }
      : base.topbar;

  const drawer: DrawerConfig = override?.drawer ?? base.drawer;

  return {
    topbar,
    navbar,
    drawer,
    isLayoutOverridden: Boolean(override?.navbar || override?.topbar || override?.drawer),
  };
}

/**
 * Routes where the header is not rendered at all. Same expressions as the
 * pre-refactor component (substring checks included) so nothing changes.
 */
export function isHeaderHiddenPath(pathname: string): boolean {
  return (
    pathname.includes("admin-dashboard") || pathname.includes("vendor-dashboard") ||
    pathname.includes("user-dashboard") || pathname.includes("register") ||
    pathname.includes("reset-password") || pathname.includes("login") ||
    pathname.includes("accounting") || pathname.includes("vendor-store-decoration") || pathname.includes("store-editor") ||
    pathname.includes("payout-console") ||
    pathname === "/hrm" || pathname.startsWith("/hrm/") || pathname === "/pos" || pathname.startsWith("/pos/") ||
    pathname === "/storefront-preview" || pathname.startsWith("/storefront-preview/")
  );
}

export type HeaderPlan =
  | { mode: "legacy"; variant: "modern" | "default" }
  | {
      mode: "configured";
      variant: NavbarVariant;
      config: StorefrontThemeConfig;
      topbar: TopbarConfig | null;
      drawer: DrawerConfig;
      items: NavItem[];
    };

export function resolveHeaderPlan(input: {
  layoutType: string | null | undefined;
  published: StorefrontThemeConfig | null;
}): HeaderPlan {
  if (!input.published) {
    return { mode: "legacy", variant: legacyNavbarVariant(input.layoutType) };
  }
  const { navigation } = input.published;
  const resolvedHeader = resolveHeaderForLayout(input.published, input.layoutType);
  const resolvedConfig: StorefrontThemeConfig = {
    ...input.published,
    header: {
      topbar: resolvedHeader.topbar,
      navbar: resolvedHeader.navbar,
      drawer: resolvedHeader.drawer,
    },
  };
  return {
    mode: "configured",
    variant: resolvedHeader.navbar.variant,
    config: resolvedConfig,
    topbar: resolvedHeader.topbar.enabled ? resolvedHeader.topbar : null,
    drawer: resolvedHeader.drawer,
    items: navigation.items,
  };
}

/** Mobile drawer slice: `maxItems` first links, unless the admin opened "show all". */
export function visibleDrawerItems(
  items: NavItem[],
  drawer: DrawerConfig,
  showAll: boolean,
): { visible: NavItem[]; hiddenCount: number } {
  const visible = showAll ? items : items.slice(0, drawer.maxItems);
  return { visible, hiddenCount: items.length - visible.length };
}
