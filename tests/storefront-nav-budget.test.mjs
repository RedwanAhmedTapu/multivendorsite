// tests/storefront-nav-budget.test.mjs
//
// Phase 1f: nav suggestion budgets. Pure estimates that warn before saving:
// per-breakpoint link budgets, wrap estimates, and the zero-product filter.
//   node --test tests/storefront-nav-budget.test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { register } from "node:module";

register("./support/tsx-loader.mjs", import.meta.url);

const here = dirname(fileURLToPath(import.meta.url));
const budget = await import("../src/lib/storefront-theme/nav-budget.ts");

const read = (rel) => readFileSync(resolve(here, "..", rel), "utf8");
const labels = (n, len = 6) => Array.from({ length: n }, () => "x".repeat(len));

test("breakpoints match the header: 8 desktop / 6 tablet / 12 drawer", () => {
  assert.deepEqual(
    budget.NAV_BREAKPOINTS.map((b) => [b.id, b.budget]),
    [["desktop", 8], ["tablet", 6], ["mobile", 12]],
  );
});

test("count budgets flag over-count per breakpoint", () => {
  const eight = budget.analyzeNavBudget(labels(8));
  assert.equal(eight.find((b) => b.id === "desktop").overCount, false);
  assert.equal(eight.find((b) => b.id === "tablet").overCount, true);
  assert.equal(
    eight.find((b) => b.id === "tablet").warnings.filter((w) => w.includes("budget")).length,
    1,
  );

  const thirteen = budget.analyzeNavBudget(labels(13));
  assert.equal(thirteen.find((b) => b.id === "mobile").overCount, true);
  assert.equal(thirteen.find((b) => b.id === "desktop").overCount, true);
});

test("width estimates warn about wrapping, never in the mobile drawer", () => {
  const long = budget.analyzeNavBudget(labels(6, 40));
  const desktop = long.find((b) => b.id === "desktop");
  const tablet = long.find((b) => b.id === "tablet");
  const mobile = long.find((b) => b.id === "mobile");

  assert.equal(desktop.wraps, true);
  assert.equal(tablet.wraps, true);
  assert.ok(desktop.warnings.some((w) => w.includes("wrap")));
  assert.equal(mobile.wraps, false, "drawer is vertical; width cannot wrap");
  assert.equal(mobile.estimatedWidth, desktop.estimatedWidth);
});

test("an empty selection is warning-free", () => {
  for (const b of budget.analyzeNavBudget([])) {
    assert.equal(b.count, 0);
    assert.equal(b.warnings.length, 0);
    assert.equal(b.overCount, false);
    assert.equal(b.wraps, false);
  }
});

test("zero-product categories/brands are hidden; pages and unknown counts stay", () => {
  const list = [
    { id: "c1", kind: "category", productCount: 5 },
    { id: "c2", kind: "category", productCount: 0 },
    { id: "b1", kind: "brand", productCount: 0 },
    { id: "b2", kind: "brand", productCount: null },
    { id: "p1", kind: "page", productCount: null },
  ];
  assert.deepEqual(budget.hideEmptySuggestions(list).map((s) => s.id), ["c1", "b2", "p1"]);
});

test("the panel is suggest-only and forwards picks through onAdd", () => {
  const src = read("src/components/admin/theme-manager/NavSuggestionsPanel.tsx");
  assert.ok(src.includes("useGetStorefrontNavSuggestionsQuery"));
  assert.ok(src.includes("hideEmptySuggestions"));
  assert.ok(src.includes("analyzeNavBudget"));
  assert.ok(src.includes("onAdd(picked)"));
  assert.ok(src.includes("type=\"checkbox\""));
  assert.ok(src.includes("suggest only"));
});
