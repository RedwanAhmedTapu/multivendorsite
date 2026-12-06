// tests/storefront-home-hero.test.mjs
//
// Phase 2, Step B: config-driven hero variants.
//   node --test tests/storefront-home-hero.test.mjs
//
// Fallback contract: no hero section → today's <HeroSlider /> untouched.
// Banner data is not part of the config; only presentation changes.

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve } from "node:path";
import { register } from "node:module";

register("./support/tsx-loader.mjs", import.meta.url);

const here = dirname(fileURLToPath(import.meta.url));

const hero = await import("../src/lib/storefront-home/hero.ts");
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
  input.pages.home.sections = [hero.createHeroSection()];
  return input;
}

// ── resolver ───────────────────────────────────────────────────────────────

test("no hero section → null plan so today's slider keeps rendering", () => {
  assert.equal(hero.findHeroSection(defaults.getDefaultStorefrontThemeConfig()), null);
  assert.equal(hero.resolveHeroPlan(defaults.getDefaultStorefrontThemeConfig()), null);
  assert.equal(hero.resolveHeroPlan(null), null);
});

test("config-driven hero resolves the editor defaults", () => {
  const plan = hero.resolveHeroPlan(configured());
  assert.equal(plan.mode, "configured");
  assert.deepEqual(plan.hero, {
    variant: "slider-panel",
    autoplay: true,
    intervalMs: 5000,
    arrows: true,
    dots: true,
    height: "standard",
    visibility: { mobile: true, tablet: true, desktop: true },
  });
});

test("omitted arrows/dots/height behave like today", () => {
  const input = configured();
  delete input.pages.home.sections[0].settings.arrows;
  delete input.pages.home.sections[0].settings.dots;
  delete input.pages.home.sections[0].settings.height;
  const plan = hero.resolveHeroPlan(input);
  assert.equal(plan.hero.arrows, true);
  assert.equal(plan.hero.dots, true);
  assert.equal(plan.hero.height, "standard");
});

test("invalid variant, height and interval fall back to the defaults", () => {
  const input = configured();
  input.pages.home.sections[0].variant = "carousel";
  input.pages.home.sections[0].settings.height = "giant";
  input.pages.home.sections[0].settings.intervalMs = 150;
  const plan = hero.resolveHeroPlan(input);
  assert.equal(plan.hero.variant, "slider-panel");
  assert.equal(plan.hero.height, "standard");
  assert.equal(plan.hero.intervalMs, 5000);
});

test("autoplay, arrows and dots can be switched off", () => {
  const input = configured();
  input.pages.home.sections[0].settings.autoplay = false;
  input.pages.home.sections[0].settings.arrows = false;
  input.pages.home.sections[0].settings.dots = false;
  const plan = hero.resolveHeroPlan(input);
  assert.equal(plan.hero.autoplay, false);
  assert.equal(plan.hero.arrows, false);
  assert.equal(plan.hero.dots, false);
});

test("disabled hero or no visible devices → hidden", () => {
  const disabled = configured();
  disabled.pages.home.sections[0].enabled = false;
  assert.equal(hero.resolveHeroPlan(disabled).mode, "hidden");

  const noDevices = configured();
  noDevices.pages.home.sections[0].visibility = { mobile: false, tablet: false, desktop: false };
  assert.equal(hero.resolveHeroPlan(noDevices).mode, "hidden");
});

// ── editor transforms ──────────────────────────────────────────────────────

test("createHeroSection is valid, uniquely identified and matches today's preset", () => {
  const first = hero.createHeroSection();
  assert.match(first.id, ID_RE);
  assert.equal(first.variant, "slider-panel");
  assert.equal(first.enabled, true);
  assert.deepEqual(first.settings, {
    autoplay: true, intervalMs: 5000, arrows: true, dots: true, height: "standard",
  });
  const second = hero.createHeroSection([first]);
  assert.notEqual(second.id, first.id);
  assert.match(second.id, ID_RE);
});

test("with/without hero section keep identity when nothing changes", () => {
  const empty = defaults.getDefaultStorefrontThemeConfig();
  const added = hero.withHeroSection(empty);
  assert.equal(added.pages.home.sections.length, 1);
  assert.equal(hero.withHeroSection(added), added);
  const removed = hero.withoutHeroSections(added);
  assert.equal(removed.pages.home.sections.length, 0);
  assert.equal(hero.withoutHeroSections(removed), removed);
});

test("publish summary describes the hero in plain words", () => {
  assert.deepEqual(hero.describeHeroForPublish(defaults.getDefaultStorefrontThemeConfig()), [
    "Hero: today's slider — no custom hero saved",
  ]);

  const off = configured();
  off.pages.home.sections[0].enabled = false;
  assert.deepEqual(hero.describeHeroForPublish(off), ["Hero: hidden (turned off)"]);

  const on = configured();
  on.pages.home.sections[0].variant = "full-bleed";
  on.pages.home.sections[0].settings.height = "tall";
  on.pages.home.sections[0].settings.autoplay = false;
  on.pages.home.sections[0].settings.dots = false;
  const lines = hero.describeHeroForPublish(on);
  assert.equal(lines[0], "Hero: Full bleed · Tall height");
  assert.equal(lines[1], "Hero behaviour: autoplay off · arrows");
  assert.equal(lines[2], "Hero devices: all devices");
});

// ── schema twins ───────────────────────────────────────────────────────────

test("both twins accept new and legacy hero settings", () => {
  const modern = configured();
  modern.pages.home.sections[0].variant = "split-promo";
  modern.pages.home.sections[0].settings = {
    autoplay: false, intervalMs: 8000, arrows: false, dots: true, height: "compact",
  };
  assert.equal(schema.validateStorefrontThemeConfig(clone(modern)).ok, true);
  if (hasBackend) assert.equal(be.validator.validateStorefrontThemeConfig(clone(modern)).ok, true);

  const legacy = configured();
  legacy.pages.home.sections[0].settings = { autoplay: true, intervalMs: 5000 };
  assert.equal(schema.validateStorefrontThemeConfig(clone(legacy)).ok, true);
  if (hasBackend) assert.equal(be.validator.validateStorefrontThemeConfig(clone(legacy)).ok, true);
});

test("both twins reject invalid hero variants, heights, intervals and extra keys", () => {
  const cases = [
    (c) => { c.pages.home.sections[0].variant = "carousel"; },
    (c) => { c.pages.home.sections[0].settings.height = "giant"; },
    (c) => { c.pages.home.sections[0].settings.intervalMs = 150; },
    (c) => { c.pages.home.sections[0].settings.intervalMs = 20000; },
    (c) => { c.pages.home.sections[0].settings.autoplay = "yes"; },
    (c) => { c.pages.home.sections[0].settings.loop = true; },
  ];
  for (const mutate of cases) {
    const input = configured();
    mutate(input);
    assert.equal(schema.validateStorefrontThemeConfig(clone(input)).ok, false, String(mutate));
    if (hasBackend) assert.equal(be.validator.validateStorefrontThemeConfig(clone(input)).ok, false, String(mutate));
  }
});

test("registry exposes the hero heights and variants on both contracts", { skip }, () => {
  assert.deepEqual([...registry.HERO_HEIGHTS], ["compact", "standard", "tall"]);
  assert.deepEqual([...be.validator.HERO_HEIGHTS], [...registry.HERO_HEIGHTS]);
  assert.deepEqual([...be.validator.HERO_VARIANTS], [...registry.HERO_VARIANTS]);
  for (const variant of ["rounded-banner", "compact-banner"]) {
    assert.ok(registry.HERO_VARIANTS.includes(variant));
    const sample = configured();
    sample.pages.home.sections[0].variant = variant;
    assert.equal(schema.validateStorefrontThemeConfig(clone(sample)).ok, true);
    assert.equal(be.validator.validateStorefrontThemeConfig(clone(sample)).ok, true);
  }
});

test("resolveHeroPlan supports per-layout overrides and layout-aware defaults", () => {
  assert.equal(hero.defaultHeroVariantForLayout("layout_1"), "rounded-banner");
  assert.equal(hero.defaultHeroVariantForLayout("layout_2"), "slider-panel");
  assert.equal(hero.defaultHeroVariantForLayout("layout_3"), "split-promo");

  const cfg = configured();
  cfg.pages.home.sections[0].variant = "slider-panel";
  cfg.layoutOverrides = {
    layout_1: {
      home: {
        sections: [{ ...cfg.pages.home.sections[0], id: "l1-hero", variant: "rounded-banner" }],
      },
    },
  };
  assert.equal(hero.resolveHeroPlan(cfg, "layout_1")?.hero.variant, "rounded-banner");
  assert.equal(hero.resolveHeroPlan(cfg, "layout_2")?.hero.variant, "slider-panel");
});

// ── source-level wiring ────────────────────────────────────────────────────

const read = (relative) => readFileSync(resolve(here, "..", relative), "utf8");

test("homepage still renders today's HeroSlider when the plan is null", () => {
  const layout = read("src/components/layout/LayoutProvider.tsx");
  assert.match(layout, /if \(plan === null\) return <HeroSlider \/>/);
  assert.match(layout, /case 'hero':\s*\n\s*return renderHero\(storefrontTheme, containerWidth\)/);
});

test("configured hero keeps using the live slider endpoint and palette tokens", () => {
  const source = read("src/components/storefront-home/Hero.tsx");
  assert.match(source, /useGetSlidersQuery\(\{ type: "HOMEPAGE" \}\)/);
  assert.match(source, /data-fm-hero=/);
  assert.doesNotMatch(source, /#[0-9a-fA-F]{3,8}\b/, "no hex colours");
  assert.doesNotMatch(source, /style=\{\{/, "no inline colour styles");
  assert.match(source, /visibilityClass\(hero\.visibility, "block"\)/);
});
