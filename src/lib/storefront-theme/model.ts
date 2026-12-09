// lib/storefront-theme/model.ts
//
// Zod-free shape of the published storefront theme configuration, plus the
// legacy mapping that keeps today's rendering when nothing is published.
// Client components import only this file (types + helpers), never the zod
// schema, so zod stays out of the storefront bundle.

import type {
  AppPromoOrientation,
  AppPromoVariant,
  CartLayout,
  SpacingBreakpoint,
  CategorySource,
  CategoryStripVariant,
  CheckoutLayout,
  ContainerWidth,
  DrawerVariant,
  FooterVariant,
  HeightPreset,
  HeroHeight,
  HeroVariant,
  HomeLayout,
  NavbarVariant,
  NavItemKind,
  ProductGridVariant,
  ProductLayout,
  ProductListingLayout,
  ProductSource,
  PromoSlot,
  SectionSpacing,
  TopbarVariant,
  TrustIcon,
  TrustStripVariant,
  TrustTone,
} from "./registry";

export type {
  AppPromoOrientation,
  AppPromoVariant,
  CartLayout,
  SpacingBreakpoint,
  CategorySource,
  CategoryStripVariant,
  CheckoutLayout,
  ContainerWidth,
  DrawerVariant,
  FooterVariant,
  HeightPreset,
  HeroHeight,
  HeroVariant,
  HomeLayout,
  NavbarVariant,
  NavItemKind,
  ProductGridVariant,
  ProductLayout,
  ProductListingLayout,
  ProductSource,
  PromoSlot,
  SectionSpacing,
  TopbarVariant,
  TrustIcon,
  TrustStripVariant,
  TrustTone,
};

/** A simple link (topbar, child of a nav item). */
export interface SimpleLink {
  id: string;
  label: string;
  href: string;
}

export interface TopbarConfig {
  enabled: boolean;
  variant: TopbarVariant;
  message: string | null;
  leftLinks: SimpleLink[];
  rightLinks: SimpleLink[];
  showLanguage: boolean;
  phone: string | null;
  /** Optional (Phase 4); omitted renders today's height. */
  height?: HeightPreset;
}

export interface NavbarConfig {
  variant: NavbarVariant;
  /** Today the navbar is fixed; kept explicit so it is visible in preview. */
  sticky: boolean;
  showSearch: boolean;
  showCategoryMenu: boolean;
  /** Optional (Phase 4); omitted renders today's height (Normal). */
  height?: HeightPreset;
}

export interface DrawerConfig {
  variant: DrawerVariant;
  /** How many links the drawer lists before a "View all" row. */
  maxItems: number;
}

export interface NavItem {
  id: string;
  label: string;
  href: string;
  kind: NavItemKind;
  /** Short badge text (e.g. "New"), rendered only when non-null. */
  badge: string | null;
  /** Level-2 links (accordion/hover). Depth is capped at 2. */
  children: SimpleLink[];
}

export interface ResponsiveColumns {
  mobile: number;
  tablet: number;
  desktop: number;
}

export interface SectionVisibility {
  mobile: boolean;
  tablet: boolean;
  desktop: boolean;
}

/**
 * Admin-managed spacing scale: px values per admin breakpoint bucket.
 * Unset breakpoints inherit the next-lower configured value at render time
 * (see lib/storefront-home/spacing.ts).
 */
export interface SpacingScale {
  mobileSmall?: number;
  mobile?: number;
  largeMobile?: number;
  tablet?: number;
  laptop?: number;
  desktop?: number;
}

/** Per-section spacing override; unset properties inherit page → global. */
export interface SectionSpacingOverride {
  paddingX?: SpacingScale;
  paddingY?: SpacingScale;
  gap?: SpacingScale;
}

/** Global horizontal/vertical rhythm grid (layout.grid). */
export interface LayoutGrid {
  /** Horizontal page padding applied to shared containers. */
  pagePaddingX?: SpacingScale;
  /** Vertical gap between stacked homepage sections. */
  sectionGapY?: SpacingScale;
  /** Vertical padding inside each homepage section. */
  sectionPaddingY?: SpacingScale;
  /** Extra space above the footer. */
  footerGapY?: SpacingScale;
}

export interface TrustCard {
  id: string;
  icon: TrustIcon;
  title: string;
  subtitle: string;
  /** When set the card becomes a link. */
  href: string | null;
  tone: TrustTone;
  /** Omitted means enabled (Phase 1 configs stay valid). */
  enabled?: boolean;
  /** Omitted means visible on every device. */
  visibility?: SectionVisibility;
}

interface SectionBase {
  id: string;
  enabled: boolean;
  visibility: SectionVisibility;
  /** Optional component-level spacing override (inherits page → global). */
  spacing?: SectionSpacingOverride;
}

export type HomeSection =
  | (SectionBase & {
      type: "hero";
      variant: HeroVariant;
      /** arrows/dots/height were added in Phase 2; omitted means today's values. */
      settings: { autoplay: boolean; intervalMs: number; arrows?: boolean; dots?: boolean; height?: HeroHeight };
    })
  | (SectionBase & {
      type: "categoryStrip";
      variant: CategoryStripVariant;
      /** source/showProductCount/hideEmpty were added in Phase 2; omitted means today's values. */
      settings: {
        title: string | null;
        subtitle: string | null;
        maxItems: number;
        source?: CategorySource;
        showProductCount?: boolean;
        hideEmpty?: boolean;
        /** Optional (Phase 4): exact categories and order; omitted = source order. */
        categoryIds?: string[];
      };
    })
  | (SectionBase & {
      type: "trustStrip";
      variant: TrustStripVariant;
      settings: { title: string | null; columns: 3 | 4 | 5 | 6 };
    })
  | (SectionBase & {
      type: "productGrid";
      variant: ProductGridVariant;
      settings: {
        source: ProductSource;
        title: string;
        subtitle: string | null;
        limit: number;
        columns: ResponsiveColumns;
        showSeeAll: boolean;
      };
    })
  | (SectionBase & {
      type: "appPromo";
      variant: AppPromoVariant;
      settings: {
        title: string;
        subtitle: string | null;
        /** QR / promo image — internal path or https URL; null hides the image. */
        imageUrl: string | null;
        iosUrl: string | null;
        androidUrl: string | null;
        showQr: boolean;
        showButtons: boolean;
        orientation?: AppPromoOrientation;
      };
    })
  | (SectionBase & { type: "footer"; variant: FooterVariant; settings: Record<string, never> });

export interface LayoutHeaderOverride {
  topbar?: TopbarConfig;
  navbar?: NavbarConfig;
  drawer?: DrawerConfig;
}

/** Per-bucket slot overrides for the app promo (mobile/tablet only). */
export interface PromoResponsiveSlots {
  mobile?: PromoSlot;
  tablet?: PromoSlot;
}

/**
 * Where the single appPromo instance renders. `slot` picks an approved chrome
 * slot (or "between-sections" for the sections array); `responsive` overrides
 * it per device bucket; `enabled`/`visibility` gate rendering. Content always
 * comes from the appPromo section in the resolved home sections.
 */
export interface PromoPlacement {
  enabled?: boolean;
  slot: PromoSlot;
  responsive?: PromoResponsiveSlots;
  visibility?: SectionVisibility;
  /**
   * Compact-mode shortcut for layouts 1/3: pin the promo to a tiny QR chip
   * beside the navbar logo ("navbar") or the footer logo ("footer"). When set
   * it wins over `slot` on every device bucket (explicit `responsive`
   * overrides still apply). The chip renders the appPromo section's QR +
   * store links in a modal on tap.
   */
  compactPosition?: "navbar" | "footer";
}

export interface LayoutHomeOverride {
  sections?: HomeSection[];
  container?: ContainerWidth;
  spacing?: SectionSpacing;
  /** Per-layout page-level spacing grid override (inherits global grid). */
  grid?: LayoutGrid;
  /** Per-layout app-promo chrome placement (overrides pages.home.promoPlacement). */
  promoPlacement?: PromoPlacement;
}

export interface LayoutOverride {
  header?: LayoutHeaderOverride;
  home?: LayoutHomeOverride;
}

export interface StorefrontThemeConfig {
  schemaVersion: 1;
  header: {
    topbar: TopbarConfig;
    navbar: NavbarConfig;
    drawer: DrawerConfig;
  };
  navigation: {
    items: NavItem[];
  };
  trustCards: TrustCard[];
  pages: {
    home: { layout: HomeLayout; sections: HomeSection[]; promoPlacement?: PromoPlacement };
    productListing: { layout: ProductListingLayout };
    product: { layout: ProductLayout };
    cart: { layout: CartLayout };
    /** visualOnly is a fixed contract marker: checkout never gains logic keys. */
    checkout: { layout: CheckoutLayout; visualOnly: true };
  };
  theme: {
    /** Optional published palette (ThemePalette.id). Null = palette system untouched. */
    paletteId: string | null;
  };
  /**
   * Optional (Phase 4) page geometry. Omitted on the legacy path; once a theme
   * is published the resolver defaults the container to "standard" so every
   * section shares one edge. Enums only — never raw sizes.
   */
  layout?: {
    container?: ContainerWidth;
    spacing?: SectionSpacing;
    /** Detailed responsive spacing grid (global level of the inheritance chain). */
    grid?: LayoutGrid;
  };
  /**
   * Optional per-layout overrides (layout_1 / layout_2 / layout_3) for header
   * and homepage section composition/geometry. Omitted = inherit global/layout defaults.
   */
  layoutOverrides?: Partial<Record<HomeLayout, LayoutOverride>>;
}

/**
 * Today's navbar selection, preserved verbatim for the fallback path:
 * layout_1 renders the dark "modern" navbar, layout_2/3 the white "default"
 * navbar with the static top strip. Used when no storefront theme is published
 * and asserted by tests. Do not change without updating the fallback snapshot.
 */
export function legacyNavbarVariant(layoutType: string | null | undefined): "modern" | "default" {
  return layoutType === "layout_1" ? "modern" : "default";
}

/** Whether the legacy (pre-config) header renders its static top strip. */
export function legacyTopbarVisible(layoutType: string | null | undefined): boolean {
  return legacyNavbarVariant(layoutType) === "default";
}

/**
 * True when a payload from GET /themes/storefront is safe to apply. Only a
 * 'published' source is ever applied; 'default' / 'fallback' mean the
 * storefront keeps its legacy rendering (exactly like the product card).
 */
export function shouldApplyStorefrontTheme(payload: unknown): boolean {
  if (!payload || typeof payload !== "object") return false;
  const data = (payload as { data?: unknown }).data;
  if (!data || typeof data !== "object") return false;
  return (data as { source?: unknown }).source === "published";
}
