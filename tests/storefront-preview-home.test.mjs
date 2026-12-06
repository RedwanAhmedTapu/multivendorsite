// tests/storefront-preview-home.test.mjs
//
// Phase 2, Step E: full-homepage draft preview.
//   node --test tests/storefront-preview-home.test.mjs
//
// Contract: the admin modal streams the UNSAVED draft to the iframe over
// same-origin postMessage. The canvas validates it, renders the complete
// section list when the draft has one (and today's live layout otherwise),
// pulls live data only in the admin session, and writes the draft nowhere.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { register } from "node:module";

register("./support/tsx-loader.mjs", import.meta.url);

const here = dirname(fileURLToPath(import.meta.url));

const sections = await import("../src/lib/storefront-home/sections.ts");
const hero = await import("../src/lib/storefront-home/hero.ts");
const trust = await import("../src/lib/storefront-home/trust.ts");
const categories = await import("../src/lib/storefront-home/categories.ts");
const defaults = await import("../src/lib/storefront-theme/defaults.ts");
const schema = await import("../src/lib/storefront-theme/schema.ts");
const preview = await import("../src/lib/storefront-theme/preview.ts");
const plan = await import("../src/lib/storefront-theme/plan.ts");

const canvasSrc = readFileSync(resolve(here, "../src/components/storefront-preview/StorefrontPreviewCanvas.tsx"), "utf8");
const modalSrc = readFileSync(resolve(here, "../src/components/admin/theme-manager/StorefrontPreviewModal.tsx"), "utf8");
const apiSrc = readFileSync(resolve(here, "../src/features/storefrontThemeApi.ts"), "utf8");

const ALL = { mobile: true, tablet: true, desktop: true };

function legacyLayout() {
  return [
    { id: "hero", type: "hero", enabled: true, visibility: { ...ALL } },
    { id: "benefits", type: "benefits", enabled: true, visibility: { ...ALL } },
    { id: "category-circles", type: "categoryCircles", enabled: true, visibility: { ...ALL } },
    {
      id: "products-featured", type: "productCollection", enabled: true, visibility: { ...ALL },
      settings: { source: "featured", title: "Featured", limit: 12, columns: { mobile: 2, tablet: 3, desktop: 5 } },
    },
    { id: "footer", type: "footer", enabled: true, visibility: { ...ALL } },
  ];
}

function completeConfig() {
  const config = defaults.getDefaultStorefrontThemeConfig();
  config.pages.home.sections = sections.seedThemeSections(legacyLayout(), []);
  return config;
}

// ── mode gating: complete draft vs today's layout ──────────────────────────

test("a draft without a complete section list previews today's layout", () => {
  const config = defaults.getDefaultStorefrontThemeConfig();
  assert.equal(config.pages.home.sections.length, 0);
  assert.equal(sections.themeSectionsAuthoritative(config), false);
});

test("a seeded complete draft switches the preview to theme sections", () => {
  const config = completeConfig();
  assert.equal(sections.themeSectionsAuthoritative(config), true);
  assert.ok(config.pages.home.sections.some((s) => s.type === "footer"));
});

test("a partial list without a footer still previews today's layout", () => {
  const config = defaults.getDefaultStorefrontThemeConfig();
  config.pages.home.sections = [
    { id: "home-hero", type: "hero", enabled: true, visibility: { ...ALL }, variant: "split", settings: {} },
  ];
  assert.equal(sections.themeSectionsAuthoritative(config), false);
});

// ── postMessage protocol ───────────────────────────────────────────────────

test("the draft message is accepted only from the same origin and with a config", () => {
  const config = completeConfig();
  const ok = preview.readPreviewConfigMessage({
    origin: "https://shop.test",
    expectedOrigin: "https://shop.test",
    data: { type: preview.STOREFRONT_PREVIEW_MESSAGE, config },
  });
  assert.equal(ok, config);

  assert.equal(
    preview.readPreviewConfigMessage({
      origin: "https://evil.test",
      expectedOrigin: "https://shop.test",
      data: { type: preview.STOREFRONT_PREVIEW_MESSAGE, config },
    }),
    null,
  );
  assert.equal(
    preview.readPreviewConfigMessage({
      origin: "https://shop.test",
      expectedOrigin: "https://shop.test",
      data: { type: "something-else", config },
    }),
    null,
  );
  assert.equal(
    preview.readPreviewConfigMessage({
      origin: "https://shop.test",
      expectedOrigin: "https://shop.test",
      data: { type: preview.STOREFRONT_PREVIEW_MESSAGE },
    }),
    null,
  );
});

test("the ready ping is same-origin only", () => {
  assert.equal(
    preview.isPreviewReadyMessage({
      origin: "https://shop.test",
      expectedOrigin: "https://shop.test",
      data: { type: preview.STOREFRONT_PREVIEW_READY },
    }),
    true,
  );
  assert.equal(
    preview.isPreviewReadyMessage({
      origin: "https://evil.test",
      expectedOrigin: "https://shop.test",
      data: { type: preview.STOREFRONT_PREVIEW_READY },
    }),
    false,
  );
});

// ── draft validation before render ─────────────────────────────────────────

test("the canvas validates the draft and ignores an invalid one", () => {
  const bad = { schemaVersion: 999, pages: { home: { sections: [] } } };
  const result = schema.validateStorefrontThemeConfig(bad);
  assert.equal(result.ok, false);
  assert.equal(result.config, undefined);
});

test("a complete seeded draft passes canvas validation", () => {
  const result = schema.validateStorefrontThemeConfig(completeConfig());
  assert.equal(result.ok, true);
  assert.ok(result.config);
});

// ── section renderers used by the preview ──────────────────────────────────

test("each theme section type maps to a preview renderer", () => {
  const config = completeConfig();
  for (const section of config.pages.home.sections) {
    if (section.type === "hero") assert.ok(hero.heroFromSection(section));
    if (section.type === "trustStrip") assert.ok(trust.trustStripFromSection(section, config.trustCards ?? []));
    if (section.type === "categoryStrip") assert.ok(categories.categoryFromSection(section));
    if (section.type === "productGrid") assert.ok(sections.productSettingsFromSection(section).source);
    assert.ok(sections.sectionLabel(section).length > 0);
  }
  assert.ok(canvasSrc.includes("case \"hero\""));
  assert.ok(canvasSrc.includes("case \"categoryStrip\""));
  assert.ok(canvasSrc.includes("case \"trustStrip\""));
  assert.ok(canvasSrc.includes("case \"productGrid\""));
  assert.match(canvasSrc, /case "footer":\s*\n\s*return <Footer(?:\s+containerWidth=\{containerWidth\})?\s*\/>;/);
});

test("legacy preview falls back to today's components when no plan exists", () => {
  const config = defaults.getDefaultStorefrontThemeConfig();
  assert.equal(hero.resolveHeroPlan(config), null);
  assert.ok(canvasSrc.includes("return <HeroSlider />"));
  assert.ok(canvasSrc.includes("<BenefitsSection />"));
  assert.ok(canvasSrc.includes("<CategorySection />"));
});

test("theme-mode headers and product rows drive from the draft", () => {
  assert.ok(canvasSrc.includes("themeSectionsAuthoritative(previewConfig)"));
  assert.ok(canvasSrc.includes("resolveSectionsForLayout(previewConfig, effectiveLayoutId)"));
  assert.ok(canvasSrc.includes("<ThemeSections"));
  assert.ok(canvasSrc.includes("<LegacyLayout"));
  assert.ok(canvasSrc.includes("<HorizontalCategoryNav"));
  assert.ok(canvasSrc.includes("<CategoryLayout3"));
  assert.ok(canvasSrc.includes("productSettingsFromSection"));
  assert.ok(canvasSrc.includes("useGetPreviewProductsQuery"));
  assert.ok(canvasSrc.includes("resolveHeaderPlan"));
});

// ── live data only in the admin session, no draft persistence ──────────────

test("live data hooks are skipped when the preview mode does not need them", () => {
  assert.match(canvasSrc, /skip: !needsFeatured/);
  assert.match(canvasSrc, /useGetActiveHomeLayoutQuery\(undefined, \{ skip: Boolean\(previewLayoutType\) \}\)/);
  assert.match(canvasSrc, /useGetLegacyHomepageConfigQuery\(undefined, \{ skip: themeMode \}\)/);
  assert.ok(canvasSrc.includes("useGetCategoriesQuery()"));
});

test("preview product data is never cached between rows", () => {
  assert.match(apiSrc, /keepUnusedDataFor:\s*0/);
  assert.ok(apiSrc.includes("PREVIEW_PRODUCT_ENDPOINTS"));
  assert.ok(apiSrc.includes("getPreviewProducts"));
});

test("the canvas never writes or publishes the draft", () => {
  for (const forbidden of ["saveDraft", "publishTheme", "publishDraft", "callSaveThemeDraft", "callPublish", "PUT", "POST", "PATCH"]) {
    assert.equal(canvasSrc.includes(forbidden), false, `canvas must not contain ${forbidden}`);
  }
});

// ── badge + admin gate ─────────────────────────────────────────────────────

test("the canvas shows the draft badge and gates on an admin session", () => {
  assert.ok(canvasSrc.includes("Draft — not live · nothing here is published"));
  assert.ok(canvasSrc.includes("role=\"status\""));
  assert.ok(canvasSrc.includes('nav.user?.role === "ADMIN"'));
  assert.ok(canvasSrc.includes("Admin preview"));
});

test("the modal streams the draft and resizes to real breakpoints", () => {
  assert.ok(modalSrc.includes('src="/storefront-preview"'));
  assert.ok(modalSrc.includes("STOREFRONT_PREVIEW_MESSAGE"));
  assert.ok(modalSrc.includes("isPreviewReadyMessage"));
  assert.match(modalSrc, /width:\s*390/);
  assert.match(modalSrc, /width:\s*768/);
  assert.ok(modalSrc.includes("Draft — not live"));
});
