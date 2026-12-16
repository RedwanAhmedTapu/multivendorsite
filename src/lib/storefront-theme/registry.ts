// lib/storefront-theme/registry.ts
//
// Zod-free metadata for the storefront theme contract. Safe to import from
// client components and from `node --test` without pulling in zod.
//
// The registry is the single list of section types and their design variants.
// It is mirrored as plain arrays in the backend validator
// (multivendorbackend/src/validators/storefront-theme.validator.ts); the
// contract test keeps the two in step. Adding a variant = add it here, in the
// schema, in the backend twin, and map the component in Phase 2.

export const STOREFRONT_THEME_SCHEMA_VERSION = 1 as const;

export const TOPBAR_VARIANTS = ["classic", "announcement", "contact"] as const;
export const NAVBAR_VARIANTS = ["modern", "default", "minimal"] as const;
export const DRAWER_VARIANTS = ["slide", "fullscreen", "accordion"] as const;

// Layout presets (Phase 4). Enums only — the admin can never type a raw px /
// rem / percentage value; each value maps to literal, breakpoint-aware classes
// in lib/storefront-theme/layout.ts. Unknown values fall back to the legacy
// rendering (see the twin validators), so a bad payload never crashes a page.
export const HEIGHT_PRESETS = ["compact", "normal", "comfortable"] as const;
export const CONTAINER_WIDTHS = ["full", "wide", "standard", "narrow"] as const;
export const SECTION_SPACINGS = ["compact", "standard", "spacious", "boxed"] as const;

export const NAV_ITEM_KINDS = ["category", "brand", "offer", "page"] as const;

export const TRUST_ICON_KEYS = [
  "tag",
  "award",
  "truck",
  "shield",
  "returns",
  "headset",
  "lock",
  "gift",
  "star",
  "clock",
  "card",
  "package",
] as const;

export const TRUST_TONES = ["primary", "success", "warning", "danger", "info", "neutral"] as const;

export const HOME_LAYOUTS = ["layout_1", "layout_2", "layout_3"] as const;
export const PRODUCT_LISTING_LAYOUTS = ["sidebar", "top-filter", "compact"] as const;
export const PRODUCT_LAYOUTS = ["classic", "gallery-left", "sticky-buybox"] as const;
// Single product page visual design presets (pages.product.design +
// layoutOverrides.*.product). Presets only — the admin never types raw
// spacing values; each maps to literal classes in the product page client.
export const PRODUCT_META_ROWS = ["split", "stacked"] as const;
export const PRODUCT_DENSITIES = ["compact", "standard", "spacious"] as const;
export const CART_LAYOUTS = ["two-column", "single-column"] as const;
export const CHECKOUT_LAYOUTS = ["single-column", "two-column"] as const;

export const PRODUCT_SOURCES = ["flashSale", "featured", "newArrivals", "trending", "bestSelling", "discounted"] as const;

export const SECTION_TYPES = ["hero", "categoryStrip", "trustStrip", "productGrid", "appPromo", "footer"] as const;

export const HERO_VARIANTS = ["slider-panel", "rounded-banner", "full-bleed", "split-promo", "compact-banner"] as const;
export const HERO_HEIGHTS = ["compact", "standard", "tall"] as const;
export const CATEGORY_STRIP_VARIANTS = ["circles", "tiles", "horizontal-nav", "mosaic"] as const;
/** Where the strip's categories come from: the category tree, or the live
 *  `featured` tag (admin-curated through the existing tag endpoints). */
export const CATEGORY_SOURCES = ["top-level", "featured"] as const;
export const TRUST_STRIP_VARIANTS = ["strip", "cards", "compact", "gradient"] as const;
export const PRODUCT_GRID_VARIANTS = ["standard", "dense", "showcase"] as const;
// Three distinct footer compositions, one per homepage layout. The stored
// value lives on the footer settings row (`variant`), so the admin can assign
// any design to any layout. "standard" is kept as the canonical id for the
// structured multi-column design so existing rows stay valid.
export const FOOTER_VARIANTS = ["standard", "editorial", "signature"] as const;

// Global layout & spacing (admin-managed px values, never raw CSS). Six
// admin buckets mapped onto min-width media queries by lib/storefront-home/
// spacing.ts; unset breakpoints inherit the next-lower configured value.
export const SPACING_BREAKPOINTS = ["mobileSmall", "mobile", "largeMobile", "tablet", "laptop", "desktop"] as const;
export type SpacingBreakpoint = (typeof SPACING_BREAKPOINTS)[number];

// App promotion / QR download component. Placement = position in the home
// sections array (or the hero "slider-panel"/"split-promo" side panel).
export const APP_PROMO_VARIANTS = ["card", "compact", "banner"] as const;
export const APP_PROMO_ORIENTATIONS = ["horizontal", "vertical"] as const;

// Approved chrome slots for the single appPromo instance (placement slots).
// "between-sections" keeps the promo inside the home sections array (the
// pre-existing behaviour); every other value mounts the same appPromo
// settings into storefront chrome. Mirrored in the backend validator.
export const PROMO_SLOTS = [
  "topbar-left",
  "topbar-right",
  "below-topbar",
  "navbar-left",
  "navbar-right",
  "below-navbar",
  "hero-side",
  "above-hero",
  "below-hero",
  "between-sections",
  "footer-brand",
  "footer-top",
  "footer-bottom",
] as const;

export type HeightPreset = (typeof HEIGHT_PRESETS)[number];
export type ContainerWidth = (typeof CONTAINER_WIDTHS)[number];
export type SectionSpacing = (typeof SECTION_SPACINGS)[number];

export type TopbarVariant = (typeof TOPBAR_VARIANTS)[number];
export type NavbarVariant = (typeof NAVBAR_VARIANTS)[number];
export type DrawerVariant = (typeof DRAWER_VARIANTS)[number];
export type NavItemKind = (typeof NAV_ITEM_KINDS)[number];
export type TrustIcon = (typeof TRUST_ICON_KEYS)[number];
export type TrustTone = (typeof TRUST_TONES)[number];
export type HomeLayout = (typeof HOME_LAYOUTS)[number];
export type ProductListingLayout = (typeof PRODUCT_LISTING_LAYOUTS)[number];
export type ProductLayout = (typeof PRODUCT_LAYOUTS)[number];
export type ProductMetaRow = (typeof PRODUCT_META_ROWS)[number];
export type ProductDensity = (typeof PRODUCT_DENSITIES)[number];
export type CartLayout = (typeof CART_LAYOUTS)[number];
export type CheckoutLayout = (typeof CHECKOUT_LAYOUTS)[number];
export type ProductSource = (typeof PRODUCT_SOURCES)[number];
export type SectionType = (typeof SECTION_TYPES)[number];
export type HeroVariant = (typeof HERO_VARIANTS)[number];
export type HeroHeight = (typeof HERO_HEIGHTS)[number];
export type CategoryStripVariant = (typeof CATEGORY_STRIP_VARIANTS)[number];
export type CategorySource = (typeof CATEGORY_SOURCES)[number];
export type TrustStripVariant = (typeof TRUST_STRIP_VARIANTS)[number];
export type ProductGridVariant = (typeof PRODUCT_GRID_VARIANTS)[number];
export type FooterVariant = (typeof FOOTER_VARIANTS)[number];
export type AppPromoVariant = (typeof APP_PROMO_VARIANTS)[number];
export type AppPromoOrientation = (typeof APP_PROMO_ORIENTATIONS)[number];
export type PromoSlot = (typeof PROMO_SLOTS)[number];

/** Admin-facing labels for the placement-slot picker (grouped in the editor). */
export const PROMO_SLOT_GROUPS: readonly { label: string; slots: readonly PromoSlot[] }[] = [
  {
    label: "Header",
    slots: ["topbar-left", "topbar-right", "below-topbar", "navbar-left", "navbar-right", "below-navbar"],
  },
  {
    label: "Hero",
    slots: ["hero-side", "above-hero", "below-hero"],
  },
  {
    label: "Home sections",
    slots: ["between-sections"],
  },
  {
    label: "Footer",
    slots: ["footer-brand", "footer-top", "footer-bottom"],
  },
];

export const PROMO_SLOT_LABELS: Record<PromoSlot, string> = {
  "topbar-left": "Topbar · left",
  "topbar-right": "Topbar · right",
  "below-topbar": "Strip below topbar",
  "navbar-left": "Navbar · beside logo (desktop)",
  "navbar-right": "Navbar · right (desktop)",
  "below-navbar": "Strip below navbar",
  "hero-side": "Beside hero slider",
  "above-hero": "Above hero",
  "below-hero": "Below hero",
  "between-sections": "In the sections list",
  "footer-brand": "Beside footer logo",
  "footer-top": "Above footer",
  "footer-bottom": "Below footer",
};

/** Hard caps enforced by both validators. */
export const LIMITS = {
  topbarLeftLinks: 6,
  topbarRightLinks: 4,
  navTopLevel: 12,
  navChildren: 10,
  trustCards: 8,
  homeSections: 20,
  label: 40,
  subtitle: 80,
  message: 160,
  badge: 12,
  phone: 24,
  href: 300,
  idLength: 40,
} as const;

export interface SectionVariantMeta {
  label: string;
  description: string;
}

export interface SectionTypeMeta {
  label: string;
  description: string;
  defaultVariant: string;
  variants: Record<string, SectionVariantMeta>;
}

/**
 * Section type → ordered variants. Phase 1 renders none of these (home still
 * uses the published homepage config); Phase 2 maps each key to a component.
 */
export const SECTION_REGISTRY: Record<(typeof SECTION_TYPES)[number], SectionTypeMeta> = {
  hero: {
    label: "Hero",
    description: "Top-of-page banner carousel",
    defaultVariant: "slider-panel",
    variants: {
      "slider-panel": { label: "Slider + QR panel", description: "Slider beside the QR & app download panel" },
      "rounded-banner": { label: "Rounded banner", description: "Full-container rounded promotional slider" },
      "full-bleed": { label: "Full bleed", description: "Edge-to-edge slides, no side panel" },
      "split-promo": { label: "Split promo", description: "Main slider beside stacked promo tiles" },
      "compact-banner": { label: "Compact banner", description: "Slim rounded marketplace slider" },
    },
  },
  categoryStrip: {
    label: "Categories",
    description: "Shows the category tree",
    defaultVariant: "circles",
    variants: {
      circles: { label: "Circles", description: "Round icons in a row (today)" },
      tiles: { label: "Tiles", description: "Square tiles with counts" },
      "horizontal-nav": { label: "Horizontal nav", description: "Link bar with a hover dropdown" },
      mosaic: { label: "Mosaic", description: "Mixed-size image cards" },
    },
  },
  trustStrip: {
    label: "Trust strip",
    description: "Service promises / KPI cards",
    defaultVariant: "strip",
    variants: {
      strip: { label: "Strip", description: "One tinted row of small items (today)" },
      cards: { label: "Cards", description: "Separate bordered cards" },
      compact: { label: "Compact", description: "Icon + title only, one line" },
      gradient: { label: "Gradient", description: "Gradient band with white glyphs" },
    },
  },
  productGrid: {
    label: "Product grid",
    description: "Live products from a source",
    defaultVariant: "standard",
    variants: {
      standard: { label: "Standard", description: "Title + grid (today)" },
      dense: { label: "Dense", description: "More columns, tighter gaps" },
      showcase: { label: "Showcase", description: "Larger cards, fewer columns" },
    },
  },
  appPromo: {
    label: "App promotion",
    description: "QR code + app download call-to-action",
    defaultVariant: "card",
    variants: {
      card: { label: "Card", description: "QR beside promo text and store buttons" },
      compact: { label: "Compact", description: "Slim single-row strip" },
      banner: { label: "Banner", description: "Full-width promotional band" },
    },
  },
  footer: {
    label: "Footer",
    description: "Storefront footer",
    defaultVariant: "standard",
    variants: {
      standard: { label: "Standard", description: "Structured multi-column footer" },
      editorial: { label: "Editorial", description: "Magazine-style footer" },
      signature: { label: "Signature", description: "Bold brand footer" },
    },
  },
};

export interface NavBudget {
  key: "mobile" | "tablet" | "desktop" | "wide";
  label: string;
  range: string;
  /** Max visible top-level links. 0 = hidden behind the drawer. */
  maxTopLevel: number;
  note: string;
}

/**
 * Responsive budget used by the navigation suggestions (Phase 1f). A link is
 * roughly 7.5px per character plus padding; the suggestion engine flags
 * anything that will wrap or overflow.
 */
export const NAV_BUDGETS: readonly NavBudget[] = [
  { key: "mobile", label: "Mobile", range: "< 768px", maxTopLevel: 0, note: "All links live in the hamburger drawer" },
  { key: "tablet", label: "Tablet", range: "768–1023px", maxTopLevel: 4, note: "Extra links collapse into a More menu" },
  { key: "desktop", label: "Desktop", range: "1024–1279px", maxTopLevel: 6, note: "Recommended maximum 6" },
  { key: "wide", label: "Wide", range: "≥ 1280px", maxTopLevel: 8, note: "Recommended maximum 8" },
];

/** Labels longer than this are flagged as likely to wrap on narrow widths. */
export const LONG_LABEL_THRESHOLD = 18;

/** Rough character width used by the wrap estimate (px at 13–14px). */
export const NAV_CHAR_WIDTH = 7.5;
