// tests/storefront-home-sections.test.mjs
//
// Phase 2, Step D: homepage section manager.
//   node --test tests/storefront-home-sections.test.mjs
//
// Contract: the theme section list drives the homepage ONLY once it is a
// complete page (it includes a footer). Partial lists — e.g. a draft that only
// added a hero — keep today's layout, so nothing is silently dropped.

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve } from "node:path";
import { register } from "node:module";

register("./support/tsx-loader.mjs", import.meta.url);

const here = dirname(fileURLToPath(import.meta.url));

const sections = await import("../src/lib/storefront-home/sections.ts");
const defaults = await import("../src/lib/storefront-theme/defaults.ts");
const schema = await import("../src/lib/storefront-theme/schema.ts");

const backendRoot = resolve(here, "../../multivendorbackend/src");
const beValidatorPath = resolve(backendRoot, "validators/storefront-theme.validator.ts");
const hasBackend = existsSync(beValidatorPath);
const be = hasBackend ? { validator: await import(pathToFileURL(beValidatorPath).href) } : null;

const clone = (value) => JSON.parse(JSON.stringify(value));
const ID_RE = /^[a-z0-9][a-z0-9_-]{0,39}$/;
const ALL = { mobile: true, tablet: true, desktop: true };

function legacyLayout1() {
  return [
    { id: "hero", type: "hero", enabled: true, visibility: { ...ALL } },
    { id: "benefits", type: "benefits", enabled: true, visibility: { ...ALL } },
    { id: "category-circles", type: "categoryCircles", enabled: true, visibility: { ...ALL } },
    {
      id: "products-flash", type: "productCollection", enabled: false, visibility: { ...ALL },
      settings: { source: "flashSale", title: "Flash Sale", limit: 8, columns: { mobile: 2, tablet: 3, desktop: 4 }, showSeeAll: false },
    },
    {
      id: "products-featured", type: "productCollection", enabled: true, visibility: { ...ALL },
      settings: { source: "featured", title: "Featured", limit: 12, columns: { mobile: 2, tablet: 3, desktop: 5 } },
    },
    { id: "footer", type: "footer", enabled: true, visibility: { ...ALL } },
  ];
}

function completeConfig() {
  const config = defaults.getDefaultStorefrontThemeConfig();
  config.pages.home.sections = sections.seedThemeSections(legacyLayout1(), []);
  return config;
}

// ── authoritative gate ─────────────────────────────────────────────────────

test("authority requires a non-empty list that includes the footer", () => {
  const config = defaults.getDefaultStorefrontThemeConfig();
  assert.equal(sections.themeSectionsAuthoritative(null), false);
  assert.equal(sections.themeSectionsAuthoritative(config), false);
  config.pages.home.sections = [sections.seedThemeSections(legacyLayout1(), [])[0]]; // hero only
  assert.equal(sections.themeSectionsAuthoritative(config), false, "partial list keeps today's layout");
  config.pages.home.sections = sections.seedThemeSections(legacyLayout1(), []);
  assert.equal(sections.themeSectionsAuthoritative(config), true);
});

// ── limits ─────────────────────────────────────────────────────────────────

test("caps: one per singleton type, eight product rows, twenty in total", () => {
  assert.equal(sections.MAX_THEME_SECTIONS, 20);
  assert.equal(sections.SECTION_TYPE_CAPS.hero, 1);
  assert.equal(sections.SECTION_TYPE_CAPS.footer, 1);
  assert.equal(sections.SECTION_TYPE_CAPS.productGrid, sections.PRODUCT_SECTION_CAP);
  const full = sections.seedThemeSections(legacyLayout1(), []);
  assert.equal(sections.canAddSection(full, "hero"), false);
  assert.equal(sections.canAddSection(full, "footer"), false);
  assert.equal(sections.canAddSection(full, "productGrid"), true);

  const manyProducts = Array.from({ length: 8 }, (_, i) => ({
    id: `pg-${i}`, type: "productGrid", variant: "standard", enabled: true, visibility: { ...ALL },
    settings: { source: "featured", title: `Row ${i}`, subtitle: null, limit: 12, columns: { mobile: 2, tablet: 3, desktop: 4 }, showSeeAll: true },
  }));
  assert.equal(sections.canAddSection(manyProducts, "productGrid"), false);

  const twenty = Array.from({ length: 20 }, (_, i) => ({
    id: `pg-${i}`, type: "productGrid", variant: "standard", enabled: true, visibility: { ...ALL },
    settings: { source: "featured", title: `Row ${i}`, subtitle: null, limit: 12, columns: { mobile: 2, tablet: 3, desktop: 4 }, showSeeAll: true },
  }));
  assert.equal(sections.canAddSection(twenty, "categoryStrip"), false, "20-section cap");
});

test("normalize drops extra singletons, keeps one footer, pins it last", () => {
  const seeded = sections.seedThemeSections(legacyLayout1(), []);
  const messy = [
    ...seeded,
    { id: "hero-2", type: "hero", variant: "full-bleed", enabled: true, visibility: { ...ALL }, settings: { autoplay: true, intervalMs: 5000 } },
  ];
  const footer = messy.find((s) => s.type === "footer");
  const reordered = [footer, ...messy.filter((s) => s.type !== "footer")];
  const normalized = sections.normalizeThemeSections(reordered);
  assert.equal(normalized.filter((s) => s.type === "hero").length, 1);
  assert.equal(normalized.filter((s) => s.type === "footer").length, 1);
  assert.equal(normalized[normalized.length - 1].type, "footer");
});

// ── seeding / merging ──────────────────────────────────────────────────────

test("seeding maps today's layout in order with faithful product settings", () => {
  const seeded = sections.seedThemeSections(legacyLayout1(), []);
  assert.deepEqual(seeded.map((s) => s.type), [
    "hero", "trustStrip", "categoryStrip", "productGrid", "productGrid", "footer",
  ]);
  seeded.forEach((s) => assert.match(s.id, ID_RE));

  const [flash, featured] = seeded.filter((s) => s.type === "productGrid");
  assert.equal(flash.settings.source, "flashSale");
  assert.equal(flash.settings.title, "Flash Sale");
  assert.equal(flash.settings.limit, 8);
  assert.deepEqual(flash.settings.columns, { mobile: 2, tablet: 3, desktop: 4 });
  assert.equal(flash.settings.showSeeAll, false);
  assert.equal(flash.enabled, false, "today's disabled flash row stays disabled");
  assert.equal(featured.settings.showSeeAll, true, "omitted showSeeAll means shown");
  assert.equal(seeded[seeded.length - 1].type, "footer");
});

test("seeding is idempotent and keeps existing sections' identity/settings", () => {
  const first = sections.seedThemeSections(legacyLayout1(), []);
  assert.deepEqual(sections.seedThemeSections(legacyLayout1(), first), first);

  const draft = defaults.getDefaultStorefrontThemeConfig();
  draft.pages.home.sections = [{
    id: "home-hero", type: "hero", variant: "full-bleed", enabled: true, visibility: { ...ALL },
    settings: { autoplay: false, intervalMs: 8000, arrows: false, dots: true, height: "tall" },
  }];
  const merged = sections.seedThemeSections(legacyLayout1(), draft.pages.home.sections);
  const hero = merged.find((s) => s.type === "hero");
  assert.equal(hero.id, "home-hero");
  assert.equal(hero.variant, "full-bleed");
  assert.equal(merged[merged.length - 1].type, "footer", "completing adds the footer");
  assert.deepEqual(merged.map((s) => s.type), [
    "hero", "trustStrip", "categoryStrip", "productGrid", "productGrid", "footer",
  ]);
});

test("seeding skips layout 2/3-only types and flags them", () => {
  const legacy2 = [
    { id: "cat-nav", type: "horizontalCategoryNav", enabled: true, visibility: { ...ALL } },
    { id: "hero", type: "hero", enabled: true, visibility: { ...ALL } },
    { id: "footer", type: "footer", enabled: true, visibility: { ...ALL } },
  ];
  const seeded = sections.seedThemeSections(legacy2, []);
  assert.deepEqual(seeded.map((s) => s.type), ["hero", "footer"]);
  assert.deepEqual(sections.unmappableLegacyTypes(legacy2), ["Horizontal category nav (layout 2)"]);
  assert.deepEqual(sections.unmappableLegacyTypes(legacyLayout1()), []);
});

// ── editor transforms ──────────────────────────────────────────────────────

test("move swaps body sections but never the footer", () => {
  const seeded = sections.seedThemeSections(legacyLayout1(), []);
  const moved = sections.moveThemeSection(seeded, 1, -1); // trust strip up
  assert.equal(moved[0].type, "trustStrip");
  assert.equal(moved[1].type, "hero");
  assert.equal(sections.moveThemeSection(seeded, 0, -1), seeded, "no-op at the top");
  const footerIndex = seeded.length - 1;
  assert.equal(sections.moveThemeSection(seeded, footerIndex, -1), seeded, "footer stays last");
  assert.equal(sections.moveThemeSection(seeded, footerIndex - 1, 1), seeded, "cannot move into the footer slot");
  assert.equal(sections.moveThemeSection(seeded, 99, 1), seeded, "out of range is a no-op");
});

test("only product sections can be removed; the footer never", () => {
  const seeded = sections.seedThemeSections(legacyLayout1(), []);
  const footerIndex = seeded.length - 1;
  assert.equal(sections.removeThemeSection(seeded, footerIndex).length, seeded.length);
  assert.equal(sections.removeThemeSection(seeded, 0).length, seeded.length, "hero cannot be removed");
  const removed = sections.removeThemeSection(seeded, 3);
  assert.equal(removed.filter((s) => s.type === "productGrid").length, 1);
});

test("toggle flips enabled without touching the others", () => {
  const seeded = sections.seedThemeSections(legacyLayout1(), []);
  const next = sections.toggleThemeSection(seeded, 1, false);
  assert.equal(next[1].enabled, false);
  assert.equal(next[0], seeded[0]);
});

test("adding a product row inserts before the footer with a unique id", () => {
  const seeded = sections.seedThemeSections(legacyLayout1(), []);
  const added = sections.createProductSection(seeded);
  assert.equal(added.length, seeded.length + 1);
  assert.equal(added[added.length - 1].type, "footer", "footer stays last");
  assert.equal(added[added.length - 2].type, "productGrid");
  const ids = added.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length, "ids stay unique");
  ids.forEach((id) => assert.match(id, ID_RE));
});

test("product variants change column density, never below one", () => {
  const columns = { mobile: 2, tablet: 3, desktop: 4 };
  assert.deepEqual(sections.productColumnsForVariant(columns, "standard"), columns);
  assert.deepEqual(sections.productColumnsForVariant(columns, "dense"), { mobile: 2, tablet: 4, desktop: 6 });
  assert.deepEqual(sections.productColumnsForVariant({ mobile: 1, tablet: 2, desktop: 2 }, "showcase"), { mobile: 1, tablet: 1, desktop: 1 });
  assert.deepEqual(sections.productColumnsForVariant({ mobile: 2, tablet: 8, desktop: 8 }, "dense"), { mobile: 2, tablet: 8, desktop: 8 });
});

// ── publish summary ────────────────────────────────────────────────────────

test("publish summary lists the order, the hidden rows and a missing footer", () => {
  assert.deepEqual(sections.describeSectionsForPublish([]), [
    "Home sections: today's layout — no custom section list saved",
  ]);

  const seeded = sections.seedThemeSections(legacyLayout1(), []);
  const lines = sections.describeSectionsForPublish(seeded);
  assert.match(lines[0], /^Home order: Hero · /);
  assert.match(lines[0], /Footer · Standard$/);
  assert.match(lines[1], /^Hidden sections: /, "the disabled flash row is listed");

  const partial = seeded.filter((s) => s.type !== "footer");
  assert.match(
    sections.describeSectionsForPublish(partial).join(" "),
    /Footer: missing — the storefront keeps today's full layout/,
  );
});

// ── schema twins ───────────────────────────────────────────────────────────

test("both twins accept a seeded complete page", () => {
  const config = completeConfig();
  assert.equal(schema.validateStorefrontThemeConfig(clone(config)).ok, true);
  if (hasBackend) assert.equal(be.validator.validateStorefrontThemeConfig(clone(config)).ok, true);
});

// ── source-level wiring ────────────────────────────────────────────────────

const read = (relative) => readFileSync(resolve(here, "..", relative), "utf8");

test("homepage renders the theme list only when it is a complete page", () => {
  const layout = read("src/components/layout/LayoutProvider.tsx");
  assert.match(layout, /themeSectionsAuthoritative\(storefrontTheme\)/);
  assert.match(layout, /const footer = sections\.find\(\(section\) => section\.type === "footer"\)/);
  assert.match(layout, /productSettingsFromSection\(section\)/);
  assert.match(layout, /data-fm-section=\{section\.id\}/);
  assert.match(layout, /visibilityClass\(section\.visibility, "block"\)/);
  // Today's layout path is untouched behind the gate.
  assert.match(layout, /return <HeroSlider \/>; \/\/ today's hero, byte-identical/);
  assert.match(layout, /return <BenefitsSection \/>; \/\/ today's strip, byte-identical/);
  assert.match(layout, /return <CategorySection \/>; \/\/ today's circles, byte-identical/);
});

test("editor wires seeding, reorder, limits and the publish summary", () => {
  const source = read("src/components/admin/theme-manager/StorefrontHomeEditor.tsx");
  assert.ok(source.includes("seedThemeSections(legacySections, c.pages.home.sections)"));
  assert.ok(source.includes("moveThemeSection(c.pages.home.sections, index, dir)"));
  assert.ok(source.includes("removeThemeSection(c.pages.home.sections, index)"));
  assert.ok(source.includes("toggleThemeSection(c.pages.home.sections, index, enabled)"));
  assert.ok(source.includes("createProductSection(c.pages.home.sections)"));
  assert.ok(source.includes("describeSectionsForPublish(local.pages.home.sections)"));
  assert.ok(source.includes("Move ${meta.label} up"));
  assert.ok(source.includes("Move ${meta.label} down"));
  assert.ok(source.includes("Import today"));
  assert.ok(source.includes("cannot be removed"));
});

test("section adders insert before the footer", () => {
  for (const file of [
    "src/lib/storefront-home/hero.ts",
    "src/lib/storefront-home/categories.ts",
    "src/lib/storefront-home/trust.ts",
  ]) {
    const source = read(file);
    assert.match(source, /findIndex\(\(section\) => section\.type === "footer"\)/, file);
    assert.match(source, /next\.splice\(footerIndex/, file);
  }
});

test("reorderThemeSections supports drag-and-drop while keeping footer pinned last", () => {
  const c = completeConfig();
  const reordered = sections.reorderThemeSections(c.pages.home.sections, 0, 2);
  assert.equal(reordered[2].id, c.pages.home.sections[0].id);
  assert.equal(reordered[reordered.length - 1].type, "footer");

  // Moving footer or onto footer is ignored.
  const footerIdx = c.pages.home.sections.length - 1;
  assert.deepEqual(sections.reorderThemeSections(c.pages.home.sections, footerIdx, 0), c.pages.home.sections);
  assert.deepEqual(sections.reorderThemeSections(c.pages.home.sections, 0, footerIdx), c.pages.home.sections);
});

test("resolveSectionsForLayout prefers valid layoutOverrides and falls back to global", () => {
  const c = completeConfig();
  const base = sections.resolveSectionsForLayout(c, "layout_1");
  assert.equal(base?.isLayoutOverridden, false);
  assert.equal(base?.sections.length, c.pages.home.sections.length);

  const l2Override = sections.reorderThemeSections(c.pages.home.sections, 0, 1);
  c.layoutOverrides = { layout_2: { home: { sections: l2Override } } };
  const l2 = sections.resolveSectionsForLayout(c, "layout_2");
  const l1 = sections.resolveSectionsForLayout(c, "layout_1");
  assert.equal(l2?.isLayoutOverridden, true);
  assert.equal(l2?.sections[0].id, l2Override[0].id);
  assert.equal(l1?.isLayoutOverridden, false);
  assert.equal(l1?.sections[0].id, c.pages.home.sections[0].id);
});
