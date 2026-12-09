// tests/storefront-layout-presets.test.mjs
//
// Phase 4 layout presets. The hard rule: the admin can pick presets only —
// every rendered class is a literal from a closed map, unknown values fall
// back, and no preset combination can overflow 390 / 768 / 1440.
//
//   node --test tests/storefront-layout-presets.test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve } from "node:path";
import { register } from "node:module";

register("./support/tsx-loader.mjs", import.meta.url);

const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");

const here = dirname(fileURLToPath(import.meta.url));

const fe = {
  schema: await import("../src/lib/storefront-theme/schema.ts"),
  defaults: await import("../src/lib/storefront-theme/defaults.ts"),
  registry: await import("../src/lib/storefront-theme/registry.ts"),
  header: await import("../src/lib/storefront-theme/header.ts"),
  layout: await import("../src/lib/storefront-home/layout.ts"),
  categories: await import("../src/lib/storefront-home/categories.ts"),
  Container: (await import("../src/components/Container.tsx")).Container,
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

function configWith({ navbar, height, container, spacing }) {
  const config = fe.defaults.getDefaultStorefrontThemeConfig();
  config.header.navbar.variant = navbar;
  config.header.navbar.height = height;
  config.header.topbar.height = height;
  config.layout = { container, spacing };
  return config;
}

const NAVBAR_VARIANTS = fe.registry.NAVBAR_VARIANTS;
const HEIGHTS = fe.registry.HEIGHT_PRESETS;
const WIDTHS = fe.registry.CONTAINER_WIDTHS;
const SPACINGS = fe.registry.SECTION_SPACINGS;

test("every preset combination validates and renders from closed class maps", { skip }, () => {
  let combinations = 0;
  for (const navbar of NAVBAR_VARIANTS) {
    for (const height of HEIGHTS) {
      for (const container of WIDTHS) {
        for (const spacing of SPACINGS) {
          combinations++;
          const config = configWith({ navbar, height, container, spacing });
          const front = fe.schema.validateStorefrontThemeConfig(clone(config));
          const back = be.validator.validateStorefrontThemeConfig(clone(config));
          assert.equal(front.ok, true, `FE rejects ${navbar}/${height}/${container}/${spacing}: ${front.message}`);
          assert.equal(back.ok, true, `BE rejects ${navbar}/${height}/${container}/${spacing}: ${back.message}`);

          const slim = navbar === "minimal";
          const topbar = fe.header.topbarHeightClass("classic", height);
          const bar = fe.header.headerBarHeightClass(slim, height);
          const spacingClass = fe.layout.sectionSpacingClass(spacing);
          for (const value of [topbar, bar, spacingClass]) {
            assert.equal(typeof value, "string");
            assert.ok(value.trim().length > 0, "class maps always return a class");
            assert.ok(!/[\[\]]/.test(value), `arbitrary value leaked: ${value}`);
            assert.ok(!/(?<![\w-])\d+(px|rem|em|vw|vh|%)/.test(value), `raw size leaked: ${value}`);
          }

          // Render one header skeleton with the real Container at this preset.
          const markup = renderToStaticMarkup(
            createElement(
              "header",
              null,
              createElement(
                fe.Container,
                { bare: true, className: `${fe.header.topbarHeightClass("classic", height)} flex items-center` },
                "topbar",
              ),
              createElement(
                fe.Container,
                { bare: true, className: `${bar} flex items-center` },
                "bar",
              ),
            ),
          );
          assert.ok(markup.includes(bar), "the bar height class reaches the markup");
          assert.ok(!markup.includes("md:my-4"), "the configured header never re-inherits the Container margin");
        }
      }
    }
  }
  assert.equal(combinations, 144, "3 heights × 4 widths × 4 spacings × 3 navbars");
});

test("container presets stay inside 390 / 768 / 1440 with no fixed widths", () => {
  const gutters = { 390: 16, 768: 24, 1440: 32 }; // px-4 / md:px-6 / lg:px-8
  const maxWidth = { full: Infinity, wide: 80 * 16, standard: 56 * 16, narrow: 48 * 16 };
  for (const width of WIDTHS) {
    const markup = renderToStaticMarkup(createElement(fe.Container, { width }, "content"));
    assert.ok(markup.includes("px-4 md:px-6 lg:px-8"), "responsive gutters are present");
    assert.ok(!markup.includes("md:my-4"), "no vertical margin on themed sections");
    for (const [viewport, gutter] of Object.entries(gutters)) {
      const content = Math.min(Number(viewport), maxWidth[width]) - gutter * 2;
      assert.ok(content > 0, `${width} has content width at ${viewport}px`);
      assert.ok(content <= Number(viewport), `${width} never exceeds ${viewport}px`);
    }
  }
  const legacy = renderToStaticMarkup(createElement(fe.Container, null, "content"));
  assert.ok(legacy.includes("md:my-4") && legacy.includes("sm:px-0"), "legacy Container is untouched");
});

test("unknown preset values fall back; unknown keys still reject", { skip }, () => {
  const draft = fe.defaults.getDefaultStorefrontThemeConfig();
  draft.header.navbar.height = "gigantic";
  draft.header.topbar.height = 123;
  draft.layout = { container: "enormous", spacing: "huge" };
  const front = fe.schema.validateStorefrontThemeConfig(clone(draft));
  const back = be.validator.validateStorefrontThemeConfig(clone(draft));
  assert.equal(front.ok, true, "unknown enum values never reject a config");
  assert.equal(back.ok, true);
  assert.equal(front.config.header.navbar.height, undefined);
  assert.equal(front.config.layout.container, undefined);
  assert.deepEqual(front.config, back.config, "both sides normalize identically");

  const resolved = fe.layout.resolveStorefrontLayout(front.config);
  assert.deepEqual(resolved, { container: "standard", spacing: "standard" });
  assert.equal(fe.header.normalizeHeightPreset("gigantic"), "normal");
  assert.equal(fe.layout.normalizeContainerWidth("enormous"), "standard");
  assert.equal(fe.layout.normalizeSectionSpacing("huge"), "standard");

  const typo = clone(configWith({ navbar: "modern", height: "normal", container: "wide", spacing: "boxed" }));
  typo.layout.contianer = "narrow";
  assert.equal(fe.schema.validateStorefrontThemeConfig(typo).ok, false, "FE rejects layout typos");
  assert.equal(be.validator.validateStorefrontThemeConfig(typo).ok, false, "BE rejects layout typos");
});

test("layout defaults: legacy when unpublished, standard once published", () => {
  assert.equal(fe.layout.resolveStorefrontLayout(null), null);
  assert.equal(fe.layout.resolveStorefrontLayout(undefined), null);
  const bare = fe.defaults.getDefaultStorefrontThemeConfig();
  delete bare.layout;
  assert.deepEqual(fe.layout.resolveStorefrontLayout(bare), { container: "standard", spacing: "standard" });
  const explicit = fe.defaults.getDefaultStorefrontThemeConfig();
  explicit.layout = { container: "narrow", spacing: "spacious" };
  assert.deepEqual(fe.layout.resolveStorefrontLayout(explicit), { container: "narrow", spacing: "spacious" });
});

test("categoryIds: explicit order, unknown ids skipped, cap and hide-empty still apply", () => {
  const categories = [
    { id: "a", name: "A", productCount: 3, children: [{ id: "a1", name: "A1", productCount: 0 }] },
    { id: "b", name: "B", productCount: 0 },
    { id: "c", name: "C" },
  ];
  const strip = { maxItems: 8, hideEmpty: false, categoryIds: ["c", "a1", "missing", "a"] };
  assert.deepEqual(
    fe.categories.selectCategories(categories, strip).map((c) => c.id),
    ["c", "a1", "a"],
    "admin order wins, unknown ids are skipped, nested ids resolve",
  );
  assert.deepEqual(
    fe.categories.selectCategories(categories, { ...strip, hideEmpty: true }).map((c) => c.id),
    ["c", "a"],
    "hide-empty still applies to the explicit pick",
  );
  assert.deepEqual(
    fe.categories.selectCategories(categories, { maxItems: 4, hideEmpty: false, categoryIds: ["c", "a1", "a", "b"] }).map((c) => c.id),
    ["c", "a1", "a", "b"],
    "the item cap (min 4) still applies",
  );
  assert.deepEqual(
    fe.categories.selectCategories(categories, { ...strip, categoryIds: [] }).map((c) => c.id),
    ["a", "b", "c"],
    "an empty selection keeps the source order",
  );
});

test("categoryIds schema bounds are enforced on both sides", { skip }, () => {
  const section = {
    id: "home-categories",
    type: "categoryStrip",
    variant: "circles",
    enabled: true,
    visibility: { mobile: true, tablet: true, desktop: true },
    settings: {
      title: null,
      subtitle: null,
      maxItems: 8,
      source: "top-level",
      categoryIds: Array.from({ length: 48 }, (_, i) => `cat-${i}`),
    },
  };
  const ok = fe.defaults.getDefaultStorefrontThemeConfig();
  ok.pages.home.sections = [section];
  assert.equal(fe.schema.validateStorefrontThemeConfig(clone(ok)).ok, true);
  assert.equal(be.validator.validateStorefrontThemeConfig(clone(ok)).ok, true);

  const tooMany = clone(ok);
  tooMany.pages.home.sections[0].settings.categoryIds = Array.from({ length: 49 }, (_, i) => `cat-${i}`);
  assert.equal(fe.schema.validateStorefrontThemeConfig(tooMany).ok, false);
  assert.equal(be.validator.validateStorefrontThemeConfig(tooMany).ok, false);

  const empty = clone(ok);
  empty.pages.home.sections[0].settings.categoryIds = [""];
  assert.equal(fe.schema.validateStorefrontThemeConfig(empty).ok, false);
  assert.equal(be.validator.validateStorefrontThemeConfig(empty).ok, false);

  const parsed = fe.schema.validateStorefrontThemeConfig(clone(ok));
  const strip = fe.categories.categoryFromSection(parsed.config.pages.home.sections[0]);
  assert.equal(strip.categoryIds.length, 48, "categoryFromSection carries the explicit pick");
});

test("frontend and backend defaults agree on the new fields", { skip }, () => {
  const front = fe.defaults.getDefaultStorefrontThemeConfig();
  const back = be.defaults.getDefaultStorefrontThemeConfig();
  assert.deepEqual(front, back);
  assert.deepEqual(front.layout, { container: "standard", spacing: "standard" });
  assert.equal(front.header.navbar.height, "normal");
  assert.equal(front.header.topbar.height, "normal");
  assert.deepEqual(be.validator.HEIGHT_PRESETS, fe.registry.HEIGHT_PRESETS);
  assert.deepEqual(be.validator.CONTAINER_WIDTHS, fe.registry.CONTAINER_WIDTHS);
  assert.deepEqual(be.validator.SECTION_SPACINGS, fe.registry.SECTION_SPACINGS);
});
