// tests/storefront-home-trust.test.mjs
//
// Phase 2, Step A: the config-driven homepage trust strip.
//   node --test tests/storefront-home-trust.test.mjs
//
// Covers the pure resolver/editor rules, the FE/BE schema twins for the new
// optional per-card fields, the visibility class map, the publish summary and
// source-level wiring that keeps today's <BenefitsSection /> untouched when no
// trustStrip section exists.

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve } from "node:path";
import { register } from "node:module";

register("./support/tsx-loader.mjs", import.meta.url);

const here = dirname(fileURLToPath(import.meta.url));

const trust = await import("../src/lib/storefront-home/trust.ts");
const ids = await import("../src/lib/storefront-theme/ids.ts");
const schema = await import("../src/lib/storefront-theme/schema.ts");
const defaults = await import("../src/lib/storefront-theme/defaults.ts");

const backendRoot = resolve(here, "../../multivendorbackend/src");
const hasBackend = existsSync(resolve(backendRoot, "validators/storefront-theme.validator.ts"));
const skip = !hasBackend && "backend repo not found next to the frontend";
const be = hasBackend
  ? { validator: await import(pathToFileURL(resolve(backendRoot, "validators/storefront-theme.validator.ts")).href) }
  : null;

const clone = (value) => JSON.parse(JSON.stringify(value));
const ID_RE = /^[a-z0-9][a-z0-9_-]{0,39}$/;

/** Defaults + one trustStrip section (valid unless a test edits it). */
function configured() {
  const input = defaults.getDefaultStorefrontThemeConfig();
  input.pages.home.sections = [trust.createTrustStripSection()];
  return input;
}

// ── resolver: fallback contract ────────────────────────────────────────────

test("no section → null plan so the homepage keeps today's strip", () => {
  assert.equal(trust.resolveTrustStripPlan(null), null);
  assert.equal(trust.resolveTrustStripPlan(undefined), null);
  assert.equal(trust.resolveTrustStripPlan(defaults.getDefaultStorefrontThemeConfig()), null);
  assert.equal(trust.findTrustStripSection(defaults.getDefaultStorefrontThemeConfig()), null);
});

test("configured section resolves with the six default cards", () => {
  const plan = trust.resolveTrustStripPlan(configured());
  assert.equal(plan.mode, "configured");
  assert.equal(plan.strip.variant, "strip");
  assert.equal(plan.strip.columns, 6);
  assert.equal(plan.strip.title, null);
  assert.equal(plan.strip.cards.length, 6);
  assert.deepEqual(plan.strip.visibility, trust.VISIBLE_EVERYWHERE);
});

test("invalid variant and column count fall back to the type defaults", () => {
  const input = configured();
  input.pages.home.sections[0].variant = "bogus";
  input.pages.home.sections[0].settings.columns = 7;
  const plan = trust.resolveTrustStripPlan(input);
  assert.equal(plan.mode, "configured");
  assert.equal(plan.strip.variant, "strip");
  assert.equal(plan.strip.columns, 6);
});

test("disabled section, no devices or no enabled cards → hidden", () => {
  const disabled = configured();
  disabled.pages.home.sections[0].enabled = false;
  assert.equal(trust.resolveTrustStripPlan(disabled).mode, "hidden");

  const noDevices = configured();
  noDevices.pages.home.sections[0].visibility = { mobile: false, tablet: false, desktop: false };
  assert.equal(trust.resolveTrustStripPlan(noDevices).mode, "hidden");

  const noCards = configured();
  noCards.trustCards = noCards.trustCards.map((card) => ({ ...card, enabled: false }));
  assert.equal(trust.resolveTrustStripPlan(noCards).mode, "hidden");
});

test("per-card flags: omitted means enabled and visible everywhere; disabled cards are filtered", () => {
  const input = configured();
  assert.equal(trust.trustCardEnabled(input.trustCards[0]), true);
  assert.deepEqual(trust.trustCardVisibility(input.trustCards[0]), trust.VISIBLE_EVERYWHERE);
  input.trustCards[0].enabled = false;
  input.trustCards[1].visibility = { mobile: true, tablet: false, desktop: false };
  const plan = trust.resolveTrustStripPlan(input);
  assert.equal(plan.strip.cards.length, 5);
  assert.equal(plan.strip.cards.some((card) => card.id === input.trustCards[0].id), false);
  assert.deepEqual(trust.trustCardVisibility(input.trustCards[1]), { mobile: true, tablet: false, desktop: false });
});

test("title is passed through and columns 3–6 are honoured", () => {
  const input = configured();
  input.pages.home.sections[0].settings.title = "Why shop with us";
  for (const columns of trust.TRUST_COLUMNS) {
    input.pages.home.sections[0].settings.columns = columns;
    const plan = trust.resolveTrustStripPlan(input);
    assert.equal(plan.strip.columns, columns);
    assert.equal(plan.strip.title, "Why shop with us");
  }
});

// ── visibility → static classes ────────────────────────────────────────────

test("every device combination maps to a static class (flex and block)", () => {
  const combos = [
    [false, false, false, "hidden", "hidden"],
    [true, false, false, "flex md:hidden", "block md:hidden"],
    [false, true, false, "hidden md:flex lg:hidden", "hidden md:block lg:hidden"],
    [false, false, true, "hidden lg:flex", "hidden lg:block"],
    [true, true, false, "flex lg:hidden", "block lg:hidden"],
    [true, false, true, "flex md:hidden lg:flex", "block md:hidden lg:block"],
    [false, true, true, "hidden md:flex", "hidden md:block"],
    [true, true, true, "", ""],
  ];
  for (const [mobile, tablet, desktop, flex, block] of combos) {
    const visibility = { mobile, tablet, desktop };
    assert.equal(trust.visibilityClass(visibility, "flex"), flex);
    assert.equal(trust.visibilityClass(visibility, "block"), block);
  }
  assert.equal(trust.visibilityClass(undefined), "");
});

// ── editor transforms ──────────────────────────────────────────────────────

test("createTrustStripSection produces a valid, uniquely identified section", () => {
  const first = trust.createTrustStripSection();
  assert.match(first.id, ID_RE);
  assert.equal(first.type, "trustStrip");
  assert.equal(first.variant, "strip");
  assert.equal(first.enabled, true);
  assert.deepEqual(first.visibility, trust.VISIBLE_EVERYWHERE);
  assert.deepEqual(first.settings, { title: null, columns: 6 });

  const second = trust.createTrustStripSection([first]);
  assert.notEqual(second.id, first.id);
  assert.match(second.id, ID_RE);
});

test("with/without trust strip section keep identity when nothing changes", () => {
  const empty = defaults.getDefaultStorefrontThemeConfig();
  const added = trust.withTrustStripSection(empty);
  assert.equal(added.pages.home.sections.length, 1);
  assert.equal(trust.withTrustStripSection(added), added, "existing section → same object");

  const removed = trust.withoutTrustStripSections(added);
  assert.equal(removed.pages.home.sections.length, 0);
  assert.equal(trust.withoutTrustStripSections(removed), removed, "no section → same object");

  const other = clone(added);
  other.pages.home.sections.push({
    id: "hero-1", type: "hero", variant: "slider-panel", enabled: true,
    visibility: { mobile: true, tablet: true, desktop: true },
    settings: { autoplay: true, intervalMs: 5000 },
  });
  const kept = trust.withoutTrustStripSections(other);
  assert.equal(kept.pages.home.sections.length, 1);
  assert.equal(kept.pages.home.sections[0].type, "hero");
});

test("addTrustCard creates a valid card and stops at the 8-card cap", () => {
  let cards = trust.addTrustCard([]);
  assert.equal(cards.length, 1);
  assert.match(cards[0].id, ID_RE);
  assert.equal(cards[0].icon, "star");
  assert.equal(cards[0].tone, "primary");
  assert.equal(cards[0].title, "New benefit");
  assert.equal(cards[0].enabled, true);
  assert.deepEqual(cards[0].visibility, trust.VISIBLE_EVERYWHERE);

  for (let i = 0; i < 10; i++) cards = trust.addTrustCard(cards);
  assert.equal(cards.length, trust.MAX_TRUST_CARDS);
  assert.equal(trust.addTrustCard(cards), cards, "over the cap → same array");
});

test("card ids are normalised, unique and safe for the contract regex", () => {
  const cards = trust.repairTrustCardIds(
    ["Shopping Cart", "shopping cart", "cat:1", "", "UPPER!!!", "valid-id"].map((id, i) => ({
      id, icon: "star", title: `Card ${i}`, subtitle: "", href: null, tone: "neutral",
    })),
  );
  const used = cards.map((card) => card.id);
  assert.equal(new Set(used).size, used.length);
  for (const id of used) assert.match(id, ID_RE, `${id} must pass the contract regex`);
  assert.equal(trust.repairTrustCardIds([{ ...cards[0] }])[0].id, cards[0].id, "valid ids keep identity");
});

test("moveTrustCard reorders and refuses out-of-range moves", () => {
  const cards = [
    { id: "a" }, { id: "b" }, { id: "c" },
  ].map((card) => ({ ...card, icon: "star", title: card.id, subtitle: "", href: null, tone: "neutral" }));
  assert.deepEqual(trust.moveTrustCard(cards, 0, 1).map((c) => c.id), ["b", "a", "c"]);
  assert.deepEqual(trust.moveTrustCard(cards, 2, -1).map((c) => c.id), ["a", "c", "b"]);
  assert.equal(trust.moveTrustCard(cards, 0, -1), cards);
  assert.equal(trust.moveTrustCard(cards, 2, 1), cards);
  assert.deepEqual(trust.removeTrustCard(cards, "b").map((c) => c.id), ["a", "c"]);
});

test("normaliseItemId collapses invalid characters and dedupes with suffixes", () => {
  assert.equal(ids.normalizeItemId("  Hello, World!! "), "hello-world");
  assert.equal(ids.normalizeItemId("cat:123"), "cat-123");
  assert.equal(ids.normalizeItemId(""), "link");
  assert.equal(ids.normalizeItemId("--"), "link");
  assert.equal(ids.normalizeItemId("shopping", ["shopping"]), "shopping-2");
  assert.equal(ids.normalizeItemId("shopping", ["shopping", "shopping-2"]), "shopping-3");
});

// ── schema twins (frontend + backend) ──────────────────────────────────────

test("both twins accept a configured trust strip with per-card flags", () => {
  const input = configured();
  input.trustCards[0] = {
    ...input.trustCards[0],
    enabled: false,
    visibility: { mobile: true, tablet: false, desktop: true },
  };
  input.pages.home.sections[0].visibility = { mobile: true, tablet: true, desktop: false };
  const frontend = schema.validateStorefrontThemeConfig(clone(input));
  assert.equal(frontend.ok, true);
  if (hasBackend) {
    const backend = be.validator.validateStorefrontThemeConfig(clone(input));
    assert.equal(backend.ok, true);
    assert.deepEqual(frontend.config, backend.config);
  }
});

test("both twins reject invalid trust variants, icons, tones, columns and links", () => {
  const cases = [
    (c) => { c.pages.home.sections[0].variant = "carousel"; },
    (c) => { c.pages.home.sections[0].settings.columns = 7; },
    (c) => { c.trustCards[0].icon = "rocket"; },
    (c) => { c.trustCards[0].tone = "rainbow"; },
    (c) => { c.trustCards[0].href = "javascript:alert(1)"; },
    (c) => { c.trustCards[0].enabled = "yes"; },
    (c) => { c.trustCards[0].visibility = { mobile: true, tablet: true }; },
    (c) => { c.pages.home.sections[0].extra = true; },
  ];
  for (const mutate of cases) {
    const input = configured();
    mutate(input);
    assert.equal(schema.validateStorefrontThemeConfig(clone(input)).ok, false, String(mutate));
    if (hasBackend) {
      assert.equal(be.validator.validateStorefrontThemeConfig(clone(input)).ok, false, String(mutate));
    }
  }
});

test("defaults stay valid on both twins (Phase 1 configs unchanged)", { skip }, () => {
  const input = defaults.getDefaultStorefrontThemeConfig();
  assert.equal(schema.validateStorefrontThemeConfig(input).ok, true);
  assert.equal(be.validator.validateStorefrontThemeConfig(clone(input)).ok, true);
});

// ── publish summary ────────────────────────────────────────────────────────

test("publish summary describes the home page in plain words", () => {
  assert.deepEqual(trust.describeHomeForPublish(defaults.getDefaultStorefrontThemeConfig()), [
    "Home page: today's layout — no custom trust strip saved",
  ]);

  const off = configured();
  off.pages.home.sections[0].enabled = false;
  assert.deepEqual(trust.describeHomeForPublish(off), ["Trust strip: hidden (turned off)"]);

  const on = configured();
  on.pages.home.sections[0].variant = "gradient";
  on.pages.home.sections[0].settings.title = "Why shop with us";
  on.pages.home.sections[0].visibility = { mobile: true, tablet: false, desktop: false };
  on.trustCards[0].enabled = false;
  const lines = trust.describeHomeForPublish(on);
  assert.match(lines[0], /^Trust strip: Gradient band/);
  assert.match(lines[0], /Why shop with us/);
  assert.match(lines[1], /^Trust items \(5\): /);
  assert.equal(lines[2], "Trust strip devices: mobile");
});

// ── source-level wiring: fallback must stay byte-identical ────────────────

const read = (relative) => readFileSync(resolve(here, "..", relative), "utf8");

test("homepage still renders BenefitsSection when the plan is null", () => {
  const layout = read("src/components/layout/LayoutProvider.tsx");
  assert.match(layout, /if \(plan === null\) return <BenefitsSection \/>/);
  assert.match(layout, /case 'benefits':\s*\n\s*return renderTrustStrip\(storefrontTheme, containerWidth\)/);
  const page = read("src/app/page.tsx");
  assert.match(page, /getPublishedStorefrontTheme\(\)/);
  assert.match(page, /storefrontTheme=\{storefrontTheme\}/);
});

test("TrustStrip uses palette tokens only (no arbitrary colours or styles)", () => {
  const source = read("src/components/storefront-home/TrustStrip.tsx");
  assert.doesNotMatch(source, /#[0-9a-fA-F]{3,8}\b/, "no hex colours");
  assert.doesNotMatch(source, /style=\{\{/, "no inline colour styles");
  assert.match(source, /bg-primary-tint/);
  assert.match(source, /text-muted-foreground/);
  assert.match(source, /from-primary to-info/);
});
