// lib/storefront-theme/schema.ts
//
// Frontend copy of the storefront theme contract. The backend twin lives in
// multivendorbackend/src/validators/storefront-theme.validator.ts; the
// contract test (tests/storefront-theme-contract.test.mjs) asserts both sides
// accept each other's configs and produce identical defaults.
//
// Server-side only (it imports zod). Client components import ./model and
// ./registry instead. Safety rules follow the homepage/product-card schemas:
// strict objects, bounded enums, plain text only, links limited to internal
// paths / https / mailto / tel (never javascript:), curated icon + tone keys.

import { z } from "zod";
import type { StorefrontThemeConfig } from "./model";
import {
  CART_LAYOUTS,
  CATEGORY_SOURCES,
  CATEGORY_STRIP_VARIANTS,
  CHECKOUT_LAYOUTS,
  CONTAINER_WIDTHS,
  DRAWER_VARIANTS,
  FOOTER_VARIANTS,
  HEIGHT_PRESETS,
  HERO_HEIGHTS,
  HERO_VARIANTS,
  HOME_LAYOUTS,
  LIMITS,
  NAVBAR_VARIANTS,
  NAV_ITEM_KINDS,
  PRODUCT_GRID_VARIANTS,
  PRODUCT_LAYOUTS,
  PRODUCT_LISTING_LAYOUTS,
  PRODUCT_SOURCES,
  SECTION_SPACINGS,
  STOREFRONT_THEME_SCHEMA_VERSION,
  TOPBAR_VARIANTS,
  TRUST_ICON_KEYS,
  TRUST_STRIP_VARIANTS,
  TRUST_TONES,
} from "./registry";

const id = z.string().regex(/^[a-z0-9][a-z0-9_-]{0,39}$/, "ID must be lowercase letters, digits, - or _");
const plainText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .regex(/^[^<>{}\u0000-\u001F\u007F]*$/, "Plain text only (no markup or control characters)");
const requiredText = (max: number) => plainText(max).min(1, "Required");
const href = z
  .string()
  .trim()
  .max(LIMITS.href)
  .regex(
    /^(?:\/(?!\/)[^\s<>"']*|#[^\s<>"']*|https:\/\/[^\s<>"']+|mailto:[^\s<>"']+|tel:[+0-9 ()-]{3,24})$/,
    "Use a relative path (/…), #anchor, https://…, mailto: or tel:",
  );
const int = (min: number, max: number) => z.number().int().min(min).max(max);

export const simpleLinkSchema = z.strictObject({
  id,
  label: requiredText(LIMITS.label),
  href,
});

// Preset enums added later (Phase 4) are optional AND tolerate unknown values:
// an unrecognised preset falls back to undefined (= today's rendering) instead
// of rejecting the whole config. Strictness still applies to key names/types.
const optionalPreset = <T extends readonly [string, ...string[]]>(values: T) => z.enum(values).optional().catch(undefined);

export const topbarSchema = z.strictObject({
  enabled: z.boolean(),
  variant: z.enum(TOPBAR_VARIANTS),
  message: plainText(LIMITS.message).nullable(),
  leftLinks: z.array(simpleLinkSchema).max(LIMITS.topbarLeftLinks),
  rightLinks: z.array(simpleLinkSchema).max(LIMITS.topbarRightLinks),
  showLanguage: z.boolean(),
  phone: z.string().trim().regex(/^[+0-9 ()-]{3,24}$/, "Phone may only contain digits, +, spaces, ( ) and -").nullable(),
  height: optionalPreset(HEIGHT_PRESETS),
});

export const navbarSchema = z.strictObject({
  variant: z.enum(NAVBAR_VARIANTS),
  sticky: z.boolean(),
  showSearch: z.boolean(),
  showCategoryMenu: z.boolean(),
  height: optionalPreset(HEIGHT_PRESETS),
});

export const drawerSchema = z.strictObject({
  variant: z.enum(DRAWER_VARIANTS),
  maxItems: int(4, 24),
});

export const navItemSchema = z.strictObject({
  id,
  label: requiredText(LIMITS.label),
  href,
  kind: z.enum(NAV_ITEM_KINDS),
  badge: plainText(LIMITS.badge).nullable(),
  children: z.array(simpleLinkSchema).max(LIMITS.navChildren),
});

const visibility = z.strictObject({ mobile: z.boolean(), tablet: z.boolean(), desktop: z.boolean() });

// enabled/visibility are optional so every Phase 1 config (and every published
// draft) stays valid; omitted means enabled and visible on all devices.
export const trustCardSchema = z.strictObject({
  id,
  icon: z.enum(TRUST_ICON_KEYS),
  title: requiredText(LIMITS.label),
  subtitle: plainText(LIMITS.subtitle),
  href: href.nullable(),
  tone: z.enum(TRUST_TONES),
  enabled: z.boolean().optional(),
  visibility: visibility.optional(),
});

const sectionBase = { id, enabled: z.boolean(), visibility };
const emptySettings = z.record(z.string(), z.never());

export const homeSectionSchema = z.discriminatedUnion("type", [
  z.strictObject({
    ...sectionBase,
    type: z.literal("hero"),
    variant: z.enum(HERO_VARIANTS),
    // arrows/dots/height are optional so Phase 1 hero sections stay valid;
    // omitted means today's behaviour (arrows + dots on, standard height).
    settings: z.strictObject({
      autoplay: z.boolean(),
      intervalMs: int(2000, 10000),
      arrows: z.boolean().optional(),
      dots: z.boolean().optional(),
      height: z.enum(HERO_HEIGHTS).optional(),
    }),
  }),
  z.strictObject({
    ...sectionBase,
    type: z.literal("categoryStrip"),
    variant: z.enum(CATEGORY_STRIP_VARIANTS),
    settings: z.strictObject({
      title: plainText(LIMITS.label).nullable(),
      subtitle: plainText(LIMITS.subtitle).nullable(),
      maxItems: int(4, 48),
      source: z.enum(CATEGORY_SOURCES).optional(),
      showProductCount: z.boolean().optional(),
      hideEmpty: z.boolean().optional(),
      // Optional explicit pick (Phase 4): ids are matched against the live
      // category list, so an id that no longer exists simply renders nothing.
      categoryIds: z.array(z.string().trim().min(1).max(64)).max(48).optional(),
    }),
  }),
  z.strictObject({
    ...sectionBase,
    type: z.literal("trustStrip"),
    variant: z.enum(TRUST_STRIP_VARIANTS),
    settings: z.strictObject({
      title: plainText(LIMITS.label).nullable(),
      columns: z.union([z.literal(3), z.literal(4), z.literal(5), z.literal(6)]),
    }),
  }),
  z.strictObject({
    ...sectionBase,
    type: z.literal("productGrid"),
    variant: z.enum(PRODUCT_GRID_VARIANTS),
    settings: z.strictObject({
      source: z.enum(PRODUCT_SOURCES),
      title: requiredText(LIMITS.label),
      subtitle: plainText(LIMITS.subtitle).nullable(),
      limit: int(1, 24),
      columns: z.strictObject({ mobile: int(1, 4), tablet: int(1, 8), desktop: int(1, 8) }),
      showSeeAll: z.boolean(),
    }),
  }),
  z.strictObject({
    ...sectionBase,
    type: z.literal("footer"),
    variant: z.enum(FOOTER_VARIANTS),
    settings: emptySettings,
  }),
]);

const uniqueIds = <T extends { id: string }>(items: T[], what: string) => {
  const seen = new Set<string>();
  for (let i = 0; i < items.length; i++) {
    if (seen.has(items[i].id)) return { path: [i, "id"] as (string | number)[], message: `Duplicate ${what} id "${items[i].id}"` };
    seen.add(items[i].id);
  }
  return null;
};

export const storefrontThemeConfigSchema = z
  .strictObject({
    schemaVersion: z.literal(STOREFRONT_THEME_SCHEMA_VERSION),
    header: z.strictObject({ topbar: topbarSchema, navbar: navbarSchema, drawer: drawerSchema }),
    navigation: z
      .strictObject({ items: z.array(navItemSchema).max(LIMITS.navTopLevel) })
      .superRefine((nav, ctx) => {
        const dupe = uniqueIds(nav.items, "navigation item");
        if (dupe) ctx.addIssue({ code: "custom", path: ["items", ...dupe.path], message: dupe.message });
      }),
    trustCards: z
      .array(trustCardSchema)
      .max(LIMITS.trustCards)
      .superRefine((cards, ctx) => {
        const dupe = uniqueIds(cards, "trust card");
        if (dupe) ctx.addIssue({ code: "custom", ...dupe });
      }),
    pages: z.strictObject({
      home: z
        .strictObject({ layout: z.enum(HOME_LAYOUTS), sections: z.array(homeSectionSchema).max(LIMITS.homeSections) })
        .superRefine((home, ctx) => {
          const dupe = uniqueIds(home.sections, "section");
          if (dupe) ctx.addIssue({ code: "custom", path: ["sections", ...dupe.path], message: dupe.message });
        }),
      productListing: z.strictObject({ layout: z.enum(PRODUCT_LISTING_LAYOUTS) }),
      product: z.strictObject({ layout: z.enum(PRODUCT_LAYOUTS) }),
      cart: z.strictObject({ layout: z.enum(CART_LAYOUTS) }),
      checkout: z.strictObject({ layout: z.enum(CHECKOUT_LAYOUTS), visualOnly: z.literal(true) }),
    }),
    theme: z.strictObject({
      paletteId: z.string().trim().min(1).max(64).nullable(),
    }),
    // Optional page geometry (Phase 4). Unknown preset values fall back to
    // undefined (= the published default); unknown key names stay rejected.
    layout: z
      .strictObject({
        container: optionalPreset(CONTAINER_WIDTHS),
        spacing: optionalPreset(SECTION_SPACINGS),
      })
      .optional(),
    layoutOverrides: z
      .strictObject({
        layout_1: layoutOverrideSchema().optional(),
        layout_2: layoutOverrideSchema().optional(),
        layout_3: layoutOverrideSchema().optional(),
      })
      .optional(),
  });

function layoutOverrideSchema() {
  return z.strictObject({
    header: z
      .strictObject({
        topbar: topbarSchema.optional(),
        navbar: navbarSchema.optional(),
        drawer: drawerSchema.optional(),
      })
      .optional(),
    home: z
      .strictObject({
        sections: z
          .array(homeSectionSchema)
          .max(LIMITS.homeSections)
          .superRefine((sections, ctx) => {
            const dupe = uniqueIds(sections, "section");
            if (dupe) ctx.addIssue({ code: "custom", path: dupe.path, message: dupe.message });
          })
          .optional(),
        container: optionalPreset(CONTAINER_WIDTHS),
        spacing: optionalPreset(SECTION_SPACINGS),
      })
      .optional(),
  });
}

export type StorefrontThemeConfigInput = z.infer<typeof storefrontThemeConfigSchema>;

/**
 * Parsed config, typed against the hand-written model so drift between
 * model.ts and this schema fails `tsc` rather than at runtime.
 */
export function parseStorefrontThemeConfig(raw: unknown): StorefrontThemeConfig {
  const parsed = storefrontThemeConfigSchema.parse(raw);
  const config: StorefrontThemeConfig = parsed;
  return config;
}

export interface StorefrontThemeValidationResult {
  ok: boolean;
  config?: StorefrontThemeConfig;
  code?: "UNSUPPORTED_SCHEMA_VERSION" | "INVALID_CONFIG";
  message?: string;
  issues?: { path: string; message: string }[];
}

/** Mirrors the backend validateStorefrontThemeConfig result shape. */
export function validateStorefrontThemeConfig(raw: unknown): StorefrontThemeValidationResult {
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      return { ok: false, code: "INVALID_CONFIG", message: "Configuration must be a JSON object" };
    }
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, code: "INVALID_CONFIG", message: "Configuration must be a JSON object" };
  }
  const version = (raw as { schemaVersion?: unknown }).schemaVersion;
  if (version !== STOREFRONT_THEME_SCHEMA_VERSION) {
    return {
      ok: false,
      code: "UNSUPPORTED_SCHEMA_VERSION",
      message: `Unsupported schemaVersion ${JSON.stringify(version ?? null)}; expected ${STOREFRONT_THEME_SCHEMA_VERSION}`,
    };
  }
  const parsed = storefrontThemeConfigSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      code: "INVALID_CONFIG",
      message: "Storefront theme configuration is invalid",
      issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    };
  }
  return { ok: true, config: parsed.data as StorefrontThemeConfig };
}

/** Any value → a renderable config; invalid input yields the given defaults. */
export function resolveStorefrontThemeConfig(
  raw: unknown,
  defaults: StorefrontThemeConfig,
): { config: StorefrontThemeConfig; usedFallback: boolean } {
  if (raw === undefined || raw === null) return { config: defaults, usedFallback: false };
  const result = validateStorefrontThemeConfig(raw);
  return result.ok && result.config ? { config: result.config, usedFallback: false } : { config: defaults, usedFallback: true };
}
