// tests/storefront-home-categories.test.mjs
//
// Phase 2, Step C: config-driven category strip variants.
//   node --test tests/storefront-home-categories.test.mjs
//
// Fallback contract: no categoryStrip section → today's <CategorySection />
// untouched. Category data is not part of the config; the section only picks
// presentation, source (tree / `featured` tag), a cap and two data flags.

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve } from "node:path";
import { register } from "node:module";

register("./support/tsx-loader.mjs", import.meta.url);

const here = dirname(fileURLToPath(import.meta.url));

const categories = await import("../src/lib/storefront-home/categories.ts");
const defaults = await import("../src/lib/storefront-theme/defaults.ts");
const schema = await import("../src/lib/storefront-theme/schema.ts");
const registry = await import("../src/lib/storefront-theme/registry.ts");

const backendRoot = resolve(here, "../../multivendorbackend/src");
const hasBackend = existsSync(resolve(backendRoot, "validators/storefront-theme.validator.ts"));
const skip = !hasBackend && "backend repo not found next to the frontend";
const be = hasBackend
  ? { validator: await import(pathToFileURL(resolve(backendRoot, "validators/storefront-theme.validator.ts")).href) }
  : null;

const clone = (value) => JSON.parse(JSON.stringify(value));
const ID_RE = /^[a-z0-9][a-z0-9_-]{0,39}$/;

function configured() {
  const input = defaults.getDefaultStorefrontThemeConfig();
  input.pages.home.sections = [categories.createCategoryStripSection()];
  return input;
}

// ── resolver ───────────────────────────────────────────────────────────────

test("no category section → null plan so today's circle row keeps rendering", () => {
  assert.equal(categories.findCategoryStripSection(defaults.getDefaultStorefrontThemeConfig()), null);
  assert.equal(categories.resolveCategoryPlan(defaults.getDefaultStorefrontThemeConfig()), null);
  assert.equal(categories.resolveCategoryPlan(null), null);
});

test("config-driven strip resolves the editor defaults", () => {
  const plan = categories.resolveCategoryPlan(configured());
  assert.equal(plan.mode, "configured");
  assert.deepEqual(plan.strip, {
    variant: "circles",
    source: "top-level",
    maxItems: 8,
    showProductCount: false,
    hideEmpty: false,
    title: null,
    subtitle: null,
    visibility: { mobile: true, tablet: true, desktop: true },
    categoryIds: [],
  });
});

test("omitted source and flags behave like today", () => {
  const input = configured();
  delete input.pages.home.sections[0].settings.source;
  delete input.pages.home.sections[0].settings.showProductCount;
  delete input.pages.home.sections[0].settings.hideEmpty;
  const plan = categories.resolveCategoryPlan(input);
  assert.equal(plan.strip.source, "top-level");
  assert.equal(plan.strip.showProductCount, false);
  assert.equal(plan.strip.hideEmpty, false);
});

test("invalid variant, source and cap fall back to defaults", () => {
  const input = configured();
  input.pages.home.sections[0].variant = "carousel";
  input.pages.home.sections[0].settings.source = "trending";
  input.pages.home.sections[0].settings.maxItems = 999;
  const plan = categories.resolveCategoryPlan(input);
  assert.equal(plan.strip.variant, "circles");
  assert.equal(plan.strip.source, "top-level");
  assert.equal(plan.strip.maxItems, 12); // clamped into the editor range
  assert.equal(categories.resolveCategoryMaxItems("8"), 8);
});

test("disabled strip or no visible devices → hidden", () => {
  const disabled = configured();
  disabled.pages.home.sections[0].enabled = false;
  assert.equal(categories.resolveCategoryPlan(disabled).mode, "hidden");

  const noDevices = configured();
  noDevices.pages.home.sections[0].visibility = { mobile: false, tablet: false, desktop: false };
  assert.equal(categories.resolveCategoryPlan(noDevices).mode, "hidden");
});

// ── selection ──────────────────────────────────────────────────────────────

const sample = [
  { id: "a", name: "Electronics", productCount: 12 },
  { id: "b", name: "Fashion", productCount: 0 },
  { id: "c", name: "Books" }, // older backend: count unknown
  { id: "d", name: "Toys", productCount: 3 },
];

test("hideEmpty only hides categories whose count is known to be zero", () => {
  const shown = categories.selectCategories(sample, { maxItems: 12, hideEmpty: true });
  assert.deepEqual(shown.map((c) => c.id), ["a", "c", "d"]);
  const all = categories.selectCategories(sample, { maxItems: 12, hideEmpty: false });
  assert.deepEqual(all.map((c) => c.id), ["a", "b", "c", "d"]);
});

test("selectCategories caps and tolerates missing data", () => {
  assert.equal(categories.selectCategories(sample, { maxItems: 4, hideEmpty: false }).length, 4);
  assert.deepEqual(categories.selectCategories(sample, { maxItems: 5, hideEmpty: false }).map((c) => c.id), ["a", "b", "c", "d"]);
  // Caps below the editor minimum are clamped up, never trusted blindly.
  assert.equal(categories.selectCategories(sample, { maxItems: 2, hideEmpty: false }).length, 4);
  assert.deepEqual(categories.selectCategories(null, { maxItems: 8, hideEmpty: false }), []);
  assert.deepEqual(categories.selectCategories(undefined, { maxItems: 8, hideEmpty: true }), []);
});

// ── editor transforms ──────────────────────────────────────────────────────

test("createCategoryStripSection is valid, uniquely identified and matches today's preset", () => {
  const first = categories.createCategoryStripSection();
  assert.match(first.id, ID_RE);
  assert.equal(first.variant, "circles");
  assert.equal(first.enabled, true);
  assert.deepEqual(first.settings, {
    title: null,
    subtitle: null,
    maxItems: 8,
    source: "top-level",
    showProductCount: false,
    hideEmpty: false,
  });
  const second = categories.createCategoryStripSection([first]);
  assert.notEqual(second.id, first.id);
  assert.match(second.id, ID_RE);
});

test("with/without category section keep identity when nothing changes", () => {
  const empty = defaults.getDefaultStorefrontThemeConfig();
  const added = categories.withCategoryStripSection(empty);
  assert.equal(added.pages.home.sections.length, 1);
  assert.equal(categories.withCategoryStripSection(added), added);
  const removed = categories.withoutCategoryStripSections(added);
  assert.equal(removed.pages.home.sections.length, 0);
  assert.equal(categories.withoutCategoryStripSections(removed), removed);
});

test("publish summary describes the categories in plain words", () => {
  assert.deepEqual(categories.describeCategoriesForPublish(defaults.getDefaultStorefrontThemeConfig()), [
    "Categories: today's circle strip — no custom categories saved",
  ]);

  const off = configured();
  off.pages.home.sections[0].enabled = false;
  assert.deepEqual(categories.describeCategoriesForPublish(off), ["Categories: hidden (turned off)"]);

  const on = configured();
  on.pages.home.sections[0].variant = "tiles";
  on.pages.home.sections[0].settings = {
    title: "Shop by category",
    subtitle: null,
    maxItems: 5,
    source: "featured",
    showProductCount: true,
    hideEmpty: true,
  };
  const lines = categories.describeCategoriesForPublish(on);
  assert.equal(lines[0], "Categories: Tiles — “Shop by category” · up to 5 items");
  assert.equal(lines[1], "Categories source: categories tagged “featured” · shows product counts · hides empty categories");
  assert.equal(lines[2], "Categories devices: all devices");
});

// ── schema twins ───────────────────────────────────────────────────────────

test("both twins accept new and legacy category settings", () => {
  const modern = configured();
  modern.pages.home.sections[0].variant = "mosaic";
  modern.pages.home.sections[0].settings = {
    title: "Shop by category",
    subtitle: null,
    maxItems: 10,
    source: "featured",
    showProductCount: true,
    hideEmpty: true,
  };
  assert.equal(schema.validateStorefrontThemeConfig(clone(modern)).ok, true);
  if (hasBackend) assert.equal(be.validator.validateStorefrontThemeConfig(clone(modern)).ok, true);

  const legacy = configured();
  legacy.pages.home.sections[0].settings = { title: null, subtitle: null, maxItems: 8 };
  assert.equal(schema.validateStorefrontThemeConfig(clone(legacy)).ok, true);
  if (hasBackend) assert.equal(be.validator.validateStorefrontThemeConfig(clone(legacy)).ok, true);
});

test("both twins reject invalid category variants, sources, caps and extra keys", () => {
  const cases = [
    (c) => { c.pages.home.sections[0].variant = "carousel"; },
    (c) => { c.pages.home.sections[0].settings.source = "trending"; },
    (c) => { c.pages.home.sections[0].settings.maxItems = 3; },
    (c) => { c.pages.home.sections[0].settings.maxItems = 49; },
    (c) => { c.pages.home.sections[0].settings.showProductCount = "yes"; },
    (c) => { c.pages.home.sections[0].settings.hideEmpty = 1; },
    (c) => { c.pages.home.sections[0].settings.sortBy = "name"; },
  ];
  for (const mutate of cases) {
    const input = configured();
    mutate(input);
    assert.equal(schema.validateStorefrontThemeConfig(clone(input)).ok, false, String(mutate));
    if (hasBackend) assert.equal(be.validator.validateStorefrontThemeConfig(clone(input)).ok, false, String(mutate));
  }
});

test("registry exposes the same category variants and sources on both contracts", { skip }, () => {
  assert.deepEqual([...registry.CATEGORY_STRIP_VARIANTS], ["circles", "tiles", "horizontal-nav", "mosaic"]);
  assert.deepEqual([...registry.CATEGORY_SOURCES], ["top-level", "featured"]);
  assert.deepEqual([...be.validator.CATEGORY_STRIP_VARIANTS], [...registry.CATEGORY_STRIP_VARIANTS]);
  assert.deepEqual([...be.validator.CATEGORY_SOURCES], [...registry.CATEGORY_SOURCES]);
});

// ── source-level wiring ────────────────────────────────────────────────────

const read = (relative) => readFileSync(resolve(here, "..", relative), "utf8");

test("homepage still renders today's CategorySection when the plan is null", () => {
  const layout = read("src/components/layout/LayoutProvider.tsx");
  assert.match(layout, /if \(plan === null\) return <CategorySection \/>/);
  assert.match(layout, /case 'categoryCircles':\s*\n\s*return renderCategoryStrip\(categories, storefrontTheme, containerWidth\)/);
});

test("configured strip is server-rendered from live data with palette tokens", () => {
  const source = read("src/components/storefront-home/CategoryStrip.tsx");
  assert.doesNotMatch(source, /"use client"/, "server component");
  assert.match(source, /getFeaturedCategoriesServer/);
  assert.match(source, /data-fm-category-strip=/);
  assert.doesNotMatch(source, /#[0-9a-fA-F]{3,8}\b/, "no hex colours");
  assert.doesNotMatch(source, /style=\{\{/, "no inline colour styles");
  assert.match(source, /visibilityClass\(strip\.visibility, "block"\)/);
});

test("featured source uses the existing public tag endpoint", () => {
  const api = read("src/lib/api-utils.ts");
  assert.match(api, /categories\/tag\/featured/);
});

test("category reads expose public product counts additively", () => {
  const servicePath = resolve(here, "../../multivendorbackend/src/services/category.service.ts");
  if (!existsSync(servicePath)) return; // backend repo not present
  const service = readFileSync(servicePath, "utf8");
  assert.match(service, /publicProductWhere\(\)/);
  assert.match(service, /productCount/);
  assert.match(service, /_count/);
});
