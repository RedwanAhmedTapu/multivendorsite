// tests/storefront-theme-contract.test.mjs
//
// Phase 0: the storefront theme contract is duplicated on purpose (frontend
// schema/defaults + backend validator/defaults). This suite proves the two
// copies cannot drift and that the safety rules hold:
//   node --test tests/storefront-theme-contract.test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve } from "node:path";
import { register } from "node:module";

register("./support/tsx-loader.mjs", import.meta.url);

const here = dirname(fileURLToPath(import.meta.url));

const fe = {
  schema: await import("../src/lib/storefront-theme/schema.ts"),
  defaults: await import("../src/lib/storefront-theme/defaults.ts"),
  model: await import("../src/lib/storefront-theme/model.ts"),
  registry: await import("../src/lib/storefront-theme/registry.ts"),
};

const backendRoot = resolve(here, "../../multivendorbackend/src");
const hasBackend = existsSync(resolve(backendRoot, "validators/storefront-theme.validator.ts"));
const skip = !hasBackend && "backend repo not found next to the frontend";

const be = hasBackend
  ? {
      validator: await import(pathToFileURL(resolve(backendRoot, "validators/storefront-theme.validator.ts")).href),
      defaults: await import(pathToFileURL(resolve(backendRoot, "constants/storefront-theme.defaults.ts")).href),
    }
  : null;

const clone = (value) => JSON.parse(JSON.stringify(value));
const custom = () => {
  const c = fe.defaults.getDefaultStorefrontThemeConfig();
  c.header.topbar = {
    enabled: true,
    variant: "announcement",
    message: "Eid sale — up to 60% off",
    leftLinks: [{ id: "about", label: "About Us", href: "/about" }],
    rightLinks: [{ id: "track", label: "Track Order", href: "/track" }],
    showLanguage: true,
    phone: "+880 1700-000000",
  };
  c.header.navbar = { variant: "minimal", sticky: false, showSearch: true, showCategoryMenu: false };
  c.header.drawer = { variant: "accordion", maxItems: 16 };
  c.navigation.items = [
    {
      id: "electronics",
      label: "Electronics",
      href: "/category/electronics",
      kind: "category",
      badge: "New",
      children: [{ id: "phones", label: "Phones", href: "/category/phones" }],
    },
  ];
  c.trustCards[0] = { ...c.trustCards[0], href: "https://example.com/offer", tone: "info" };
  c.pages.home = { layout: "layout_3", sections: [] };
  c.pages.productListing = { layout: "compact" };
  c.pages.product = { layout: "sticky-buybox" };
  c.pages.cart = { layout: "single-column" };
  c.pages.checkout = { layout: "two-column", visualOnly: true };
  c.theme.paletteId = "pal_123";
  return c;
};

test("frontend and backend defaults are identical", { skip }, () => {
  const frontend = fe.defaults.getDefaultStorefrontThemeConfig();
  const backend = be.defaults.getDefaultStorefrontThemeConfig();
  assert.deepEqual(frontend, backend);
  assert.equal(frontend.schemaVersion, 1);
});

test("both sides normalize the same custom config identically", { skip }, () => {
  const input = custom();
  const frontend = fe.schema.validateStorefrontThemeConfig(input);
  const backend = be.validator.validateStorefrontThemeConfig(clone(input));
  assert.equal(frontend.ok, true);
  assert.equal(backend.ok, true);
  assert.deepEqual(frontend.config, backend.config);
});

test("each side accepts the other's defaults", { skip }, () => {
  const frontendDefaults = fe.defaults.getDefaultStorefrontThemeConfig();
  const backendDefaults = be.defaults.getDefaultStorefrontThemeConfig();
  assert.equal(fe.schema.validateStorefrontThemeConfig(backendDefaults).ok, true);
  assert.equal(be.validator.validateStorefrontThemeConfig(frontendDefaults).ok, true);
});

test("defaults are valid and sections may legitimately be empty until Phase 2", { skip }, () => {
  const defaults = fe.defaults.getDefaultStorefrontThemeConfig();
  assert.equal(defaults.pages.home.sections.length, 0);
  assert.equal(fe.schema.validateStorefrontThemeConfig(defaults).ok, true);
  assert.equal(be.validator.validateStorefrontThemeConfig(defaults).ok, true);
});

test("javascript: and protocol-relative links are rejected on both sides", { skip }, () => {
  for (const bad of ["javascript:alert(1)", "//evil.example/x", "data:text/html,x"]) {
    const input = custom();
    input.navigation.items[0].href = bad;
    assert.equal(fe.schema.validateStorefrontThemeConfig(input).ok, false, `frontend rejects ${bad}`);
    assert.equal(be.validator.validateStorefrontThemeConfig(input).ok, false, `backend rejects ${bad}`);
  }
});

test("unknown keys, wrong versions and duplicate ids are rejected on both sides", { skip }, () => {
  const unknown = custom();
  unknown.header.navbar.background = "#000000";
  assert.equal(fe.schema.validateStorefrontThemeConfig(unknown).ok, false);
  assert.equal(be.validator.validateStorefrontThemeConfig(unknown).ok, false);

  const version = custom();
  version.schemaVersion = 2;
  assert.equal(fe.schema.validateStorefrontThemeConfig(version).code, "UNSUPPORTED_SCHEMA_VERSION");
  assert.equal(be.validator.validateStorefrontThemeConfig(version).code, "UNSUPPORTED_SCHEMA_VERSION");

  const duplicate = custom();
  duplicate.navigation.items.push({ ...duplicate.navigation.items[0], label: "Dup" });
  assert.equal(fe.schema.validateStorefrontThemeConfig(duplicate).ok, false);
  assert.equal(be.validator.validateStorefrontThemeConfig(duplicate).ok, false);
});

test("navigation and trust-card caps match and are enforced", { skip }, () => {
  assert.deepEqual(fe.registry.LIMITS, {
    topbarLeftLinks: be.validator.STOREFRONT_THEME_LIMITS.topbarLeftLinks,
    topbarRightLinks: be.validator.STOREFRONT_THEME_LIMITS.topbarRightLinks,
    navTopLevel: be.validator.STOREFRONT_THEME_LIMITS.navTopLevel,
    navChildren: be.validator.STOREFRONT_THEME_LIMITS.navChildren,
    trustCards: be.validator.STOREFRONT_THEME_LIMITS.trustCards,
    homeSections: be.validator.STOREFRONT_THEME_LIMITS.homeSections,
    label: be.validator.STOREFRONT_THEME_LIMITS.label,
    subtitle: be.validator.STOREFRONT_THEME_LIMITS.subtitle,
    message: be.validator.STOREFRONT_THEME_LIMITS.message,
    badge: be.validator.STOREFRONT_THEME_LIMITS.badge,
    phone: be.validator.STOREFRONT_THEME_LIMITS.phone,
    href: be.validator.STOREFRONT_THEME_LIMITS.href,
    idLength: 40,
  });

  const tooMany = custom();
  tooMany.navigation.items = Array.from({ length: 13 }, (_, i) => ({
    id: `item-${i}`, label: `Item ${i}`, href: `/p/${i}`, kind: "page", badge: null, children: [],
  }));
  assert.equal(fe.schema.validateStorefrontThemeConfig(tooMany).ok, false);
  assert.equal(be.validator.validateStorefrontThemeConfig(tooMany).ok, false);

  const nineCards = custom();
  nineCards.trustCards = Array.from({ length: 9 }, (_, i) => ({
    id: `card-${i}`, icon: "star", title: `Card ${i}`, subtitle: "", href: null, tone: "neutral",
  }));
  assert.equal(fe.schema.validateStorefrontThemeConfig(nineCards).ok, false);
  assert.equal(be.validator.validateStorefrontThemeConfig(nineCards).ok, false);
});

test("checkout layout cannot carry logic keys", { skip }, () => {
  const input = custom();
  input.pages.checkout = { layout: "two-column", visualOnly: true, deliveryCharge: 0 };
  assert.equal(fe.schema.validateStorefrontThemeConfig(input).ok, false);
  assert.equal(be.validator.validateStorefrontThemeConfig(input).ok, false);
});

test("fallback rules: only a published source is applied", () => {
  assert.equal(fe.model.shouldApplyStorefrontTheme({ data: { source: "published", config: {} } }), true);
  assert.equal(fe.model.shouldApplyStorefrontTheme({ data: { source: "default", config: {} } }), false);
  assert.equal(fe.model.shouldApplyStorefrontTheme({ data: { source: "fallback", config: {} } }), false);
  assert.equal(fe.model.shouldApplyStorefrontTheme(null), false);
  assert.equal(fe.model.shouldApplyStorefrontTheme({ data: null }), false);
});

test("legacy header mapping matches today's navbar selection", () => {
  assert.equal(fe.model.legacyNavbarVariant("layout_1"), "modern");
  assert.equal(fe.model.legacyNavbarVariant("layout_2"), "default");
  assert.equal(fe.model.legacyNavbarVariant("layout_3"), "default");
  assert.equal(fe.model.legacyNavbarVariant(null), "default");
  assert.equal(fe.model.legacyTopbarVisible("layout_1"), false);
  assert.equal(fe.model.legacyTopbarVisible("layout_2"), true);
  assert.equal(fe.model.legacyTopbarVisible("layout_3"), true);
});

test("twin validators accept and reject layoutOverrides identically", () => {
  const withOverride = fe.defaults.getDefaultStorefrontThemeConfig();
  withOverride.layoutOverrides = {
    layout_2: {
      header: {
        navbar: { ...withOverride.header.navbar, variant: "minimal", sticky: false },
      },
      home: {
        container: "wide",
        spacing: "airy",
      },
      product: { metaRow: "stacked", density: "spacious" },
    },
  };
  withOverride.pages.product.design = { metaRow: "split", density: "compact" };
  assert.equal(fe.schema.validateStorefrontThemeConfig(withOverride).ok, true);
  assert.equal(be.validator.validateStorefrontThemeConfig(withOverride).ok, true);

  // Unknown product design presets fall back instead of rejecting the config.
  const badPreset = fe.defaults.getDefaultStorefrontThemeConfig();
  badPreset.layoutOverrides = { layout_1: { product: { metaRow: " diagonal ", density: "huge" } } };
  const feBad = fe.schema.validateStorefrontThemeConfig(badPreset);
  const beBad = be.validator.validateStorefrontThemeConfig(badPreset);
  assert.equal(feBad.ok, true);
  assert.equal(beBad.ok, true);
  assert.deepEqual(feBad.config.layoutOverrides.layout_1.product, beBad.config.layoutOverrides.layout_1.product);

  const invalidLayoutKey = {
    ...fe.defaults.getDefaultStorefrontThemeConfig(),
    layoutOverrides: { layout_99: { home: { container: "wide" } } },
  };
  assert.equal(fe.schema.validateStorefrontThemeConfig(invalidLayoutKey).ok, false);
  assert.equal(be.validator.validateStorefrontThemeConfig(invalidLayoutKey).ok, false);
});

test("resolveProductPageDesign: compact default, global design, per-layout override", () => {
  const { resolveProductPageDesign, DEFAULT_PRODUCT_PAGE_DESIGN } = fe.model;
  // No theme at all → compact default (the new default look).
  assert.deepEqual(resolveProductPageDesign(null, "layout_1"), DEFAULT_PRODUCT_PAGE_DESIGN);
  assert.deepEqual(DEFAULT_PRODUCT_PAGE_DESIGN, { metaRow: "split", density: "compact" });

  const config = fe.defaults.getDefaultStorefrontThemeConfig();
  // Layout override wins per-field; unset fields inherit the global design.
  config.pages.product.design = { metaRow: "stacked", density: "spacious" };
  config.layoutOverrides = { layout_2: { product: { density: "compact" } } };
  assert.deepEqual(resolveProductPageDesign(config, "layout_2"), { metaRow: "stacked", density: "compact" });
  assert.deepEqual(resolveProductPageDesign(config, "layout_1"), { metaRow: "stacked", density: "spacious" });
  // Unknown layout id / missing theme → global design still applies.
  assert.deepEqual(resolveProductPageDesign(config, "layout_99"), { metaRow: "stacked", density: "spacious" });
});
