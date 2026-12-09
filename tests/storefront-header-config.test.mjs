// tests/storefront-header-config.test.mjs
//
// Phase 1d: configured header selection. Invalid or missing config must fall
// back to today's rendering (selectPublishedStorefrontTheme → null → legacy
// plan), and the config-driven bits (topbar variant, sticky, drawer slicing)
// must follow the published values exactly.
//   node --test tests/storefront-header-config.test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { register } from "node:module";

register("./support/tsx-loader.mjs", import.meta.url);

const here = dirname(fileURLToPath(import.meta.url));
const active = await import("../src/lib/storefront-theme/active.ts");
const plan = await import("../src/lib/storefront-theme/plan.ts");
const defaults = await import("../src/lib/storefront-theme/defaults.ts");

const read = (rel) => readFileSync(resolve(here, "..", rel), "utf8");
const valid = () => defaults.getDefaultStorefrontThemeConfig();

// ── fallback selection ──────────────────────────────────────────────────────

test("unpublished sources fall back to today's header", () => {
  for (const source of ["default", "fallback", undefined]) {
    const payload = { success: true, data: { config: valid(), source } };
    assert.equal(active.selectPublishedStorefrontTheme(payload), null, String(source));
  }
  assert.equal(active.selectPublishedStorefrontTheme(null), null);
  assert.equal(active.selectPublishedStorefrontTheme({}), null);
  assert.equal(active.selectPublishedStorefrontTheme({ data: null }), null);
});

test("a published-but-invalid config falls back instead of rendering", () => {
  const badCheckout = valid();
  badCheckout.pages.checkout.visualOnly = false;
  assert.equal(
    active.selectPublishedStorefrontTheme({ data: { config: badCheckout, source: "published" } }),
    null,
  );

  const badVersion = valid();
  badVersion.schemaVersion = 2;
  assert.equal(
    active.selectPublishedStorefrontTheme({ data: { config: badVersion, source: "published" } }),
    null,
  );

  assert.equal(
    active.selectPublishedStorefrontTheme({ data: { source: "published" } }),
    null,
  );
});

test("a valid published payload is applied verbatim", () => {
  const config = valid();
  config.header.navbar.variant = "minimal";
  const selected = active.selectPublishedStorefrontTheme({
    success: true,
    data: { config, source: "published" },
  });
  assert.notEqual(selected, null);
  assert.deepEqual(selected, config);
});

// ── config-driven header ────────────────────────────────────────────────────

test("topbar variants pass through; disabled topbar renders nothing", () => {
  const config = valid();
  for (const variant of ["classic", "announcement", "contact"]) {
    config.header.topbar = { ...config.header.topbar, enabled: true, variant, message: "hi" };
    const p = plan.resolveHeaderPlan({ layoutType: "layout_1", published: config });
    assert.equal(p.mode, "configured");
    assert.equal(p.topbar.variant, variant, variant);
  }
  config.header.topbar = { ...config.header.topbar, enabled: false };
  const p = plan.resolveHeaderPlan({ layoutType: "layout_1", published: config });
  assert.equal(p.topbar, null);
});

test("sticky comes from the config, not the legacy navbar", () => {
  const config = valid();
  config.header.navbar = { ...config.header.navbar, sticky: false };
  const p = plan.resolveHeaderPlan({ layoutType: "layout_2", published: config });
  assert.equal(p.config.header.navbar.sticky, false);
});

test("drawer shows maxItems links until show-all, then all with zero hidden", () => {
  const items = Array.from({ length: 5 }, (_, i) => ({
    id: `i${i}`, label: `L${i}`, href: `/l${i}`, kind: "page", badge: null, children: [],
  }));

  const sliced = plan.visibleDrawerItems(items, { variant: "slide", maxItems: 3 }, false);
  assert.deepEqual(sliced.visible.map((i) => i.id), ["i0", "i1", "i2"]);
  assert.equal(sliced.hiddenCount, 2);

  const all = plan.visibleDrawerItems(items, { variant: "slide", maxItems: 3 }, true);
  assert.equal(all.visible.length, 5);
  assert.equal(all.hiddenCount, 0);

  assert.deepEqual(plan.visibleDrawerItems([], { variant: "slide", maxItems: 3 }, false), {
    visible: [],
    hiddenCount: 0,
  });
});

// ── wiring snapshot ─────────────────────────────────────────────────────────

test("the shell wires the published theme into the plan and the configured header", () => {
  const shell = read("src/components/publicnavbar/Navbar.tsx");
  assert.ok(shell.includes("storefrontTheme"));
  assert.ok(shell.includes("published: storefrontTheme"));
  assert.ok(shell.includes('<ConfiguredHeader nav={nav} plan={plan} />'));
  assert.ok(shell.includes("plan.mode === \"configured\""));

  const layout = read("src/app/layout.tsx");
  assert.ok(layout.includes("getPublishedStorefrontTheme"));
  assert.ok(layout.includes("<Navbar storefrontTheme={storefrontTheme} />"));
});

test("configured header renders every topbar/navbar/drawer variant", () => {
  const src = read("src/components/publicnavbar/ConfiguredHeader.tsx");
  for (const s of [
    'effectiveTopbar.variant === "announcement"', 'effectiveTopbar.variant === "contact"', "// classic",
    'plan.variant === "modern"', 'plan.variant === "minimal"',
    'drawer.variant === "fullscreen"', 'drawer.variant === "accordion"',
    "visibleDrawerItems", "Show all {plan.items.length} links",
  ]) assert.ok(src.includes(s), `ConfiguredHeader missing: ${s}`);
});
