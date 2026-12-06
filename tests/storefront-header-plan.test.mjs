// tests/storefront-header-plan.test.mjs
//
// Phase 1c: the navbar was split into a shell + state hook + variant
// components without changing behaviour. This suite pins the fallback rules
// (no published storefront theme ⇒ today's rendering) and snapshots the
// distinctive legacy markup into the right files so a later edit cannot
// silently restyle the storefront.
//   node --test tests/storefront-header-plan.test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { register } from "node:module";

register("./support/tsx-loader.mjs", import.meta.url);

const here = dirname(fileURLToPath(import.meta.url));
const plan = await import("../src/lib/storefront-theme/plan.ts");
const model = await import("../src/lib/storefront-theme/model.ts");
const defaults = await import("../src/lib/storefront-theme/defaults.ts");

const read = (rel) => readFileSync(resolve(here, "..", rel), "utf8");

// ── fallback: no published config ───────────────────────────────────────────

test("no published config reproduces today's variant mapping", () => {
  const r = (layoutType) => plan.resolveHeaderPlan({ layoutType, published: null });
  assert.deepEqual(r("layout_1"), { mode: "legacy", variant: "modern" });
  assert.deepEqual(r("layout_2"), { mode: "legacy", variant: "default" });
  assert.deepEqual(r("layout_3"), { mode: "legacy", variant: "default" });
  assert.deepEqual(r(null), { mode: "legacy", variant: "default" });
  assert.deepEqual(r(undefined), { mode: "legacy", variant: "default" });
});

test("the legacy top strip still appears only on the default header", () => {
  for (const layout of ["layout_1", "layout_2", "layout_3", null]) {
    const variant = model.legacyNavbarVariant(layout);
    assert.equal(model.legacyTopbarVisible(layout), variant === "default", String(layout));
  }
});

test("sticky threshold and hidden-route rules are unchanged", () => {
  assert.equal(plan.NAVBAR_STICKY_SCROLL_RATIO, 0.7);
  for (const p of [
    "/admin-dashboard", "/admin-dashboard/themes",
    "/vendor-dashboard", "/vendor-dashboard/products",
    "/user-dashboard", "/register", "/reset-password", "/login",
    "/accounting", "/vendor-store-decoration", "/store-editor",
    "/hrm", "/hrm/employees", "/pos", "/pos/billing",
  ]) {
    assert.equal(plan.isHeaderHiddenPath(p), true, p);
  }
  for (const p of ["/", "/products", "/category/men", "/cart", "/checkout", "/store/V1", "/wishlist"]) {
    assert.equal(plan.isHeaderHiddenPath(p), false, p);
  }
  // Same substring semantics as before (a path merely containing "login" is hidden).
  assert.equal(plan.isHeaderHiddenPath("/login-help"), true);
});

// ── configured plan (consumed in Phase 1d) ─────────────────────────────────

test("a published config turns the plan into the configured header", () => {
  const config = defaults.getDefaultStorefrontThemeConfig();
  config.header.navbar.variant = "minimal";
  config.header.drawer = { variant: "fullscreen", maxItems: 8 };
  config.navigation.items.push({ id: "men", label: "Men", href: "/category/men", kind: "category", badge: null, children: [] });

  // Even with layout_1 (legacy modern), a published config wins.
  const p = plan.resolveHeaderPlan({ layoutType: "layout_1", published: config });
  assert.equal(p.mode, "configured");
  assert.equal(p.variant, "minimal");
  assert.equal(p.topbar, null, "disabled topbar is not rendered");
  assert.deepEqual(p.drawer, { variant: "fullscreen", maxItems: 8 });
  assert.deepEqual(p.items.map((i) => i.id), ["men"]);

  config.header.topbar.enabled = true;
  const withTopbar = plan.resolveHeaderPlan({ layoutType: "layout_2", published: config });
  assert.equal(withTopbar.topbar.enabled, true);
  assert.equal(withTopbar.topbar.variant, "classic");
});

test("resolveHeaderForLayout adapts untouched defaults per layout and honors layoutOverrides", () => {
  const untouched = defaults.getDefaultStorefrontThemeConfig();
  assert.equal(plan.resolveHeaderPlan({ layoutType: "layout_1", published: untouched }).variant, "modern");
  assert.equal(plan.resolveHeaderPlan({ layoutType: "layout_1", published: untouched }).topbar, null);

  const l2 = plan.resolveHeaderPlan({ layoutType: "layout_2", published: untouched });
  assert.equal(l2.variant, "default");
  assert.equal(l2.topbar?.enabled, true);

  const l3 = plan.resolveHeaderPlan({ layoutType: "layout_3", published: untouched });
  assert.equal(l3.variant, "default");
  assert.equal(l3.topbar?.enabled, true);

  // Explicit per-layout override takes precedence over global settings.
  const withOverride = defaults.getDefaultStorefrontThemeConfig();
  withOverride.header.navbar.variant = "modern";
  withOverride.layoutOverrides = {
    layout_2: {
      header: {
        navbar: { ...withOverride.header.navbar, variant: "minimal", sticky: false },
        topbar: { ...withOverride.header.topbar, enabled: true, message: "Layout 2 promo" },
      },
    },
  };
  const l1Plan = plan.resolveHeaderPlan({ layoutType: "layout_1", published: withOverride });
  const l2Plan = plan.resolveHeaderPlan({ layoutType: "layout_2", published: withOverride });
  assert.equal(l1Plan.variant, "modern");
  assert.equal(l2Plan.variant, "minimal");
  assert.equal(l2Plan.topbar?.message, "Layout 2 promo");
});

// ── legacy markup snapshot ─────────────────────────────────────────────────

test("legacy markup lives in the variant files, byte-for-byte distinct per variant", () => {
  const modern = read("src/components/publicnavbar/variants/ModernNavbar.tsx");
  const def = read("src/components/publicnavbar/variants/DefaultNavbar.tsx");
  const parts = read("src/components/publicnavbar/parts.tsx");
  const shell = read("src/components/publicnavbar/Navbar.tsx");

  // Modern (layout_1) header specifics.
  for (const s of [
    "bg-[var(--fm-accent-dark,#172B45)]",
    "h-28 md:h-36",
    "min-w-[100px]",
    "bg-[var(--fm-accent,#2495E8)]",
    "w-8 h-8 hover:opacity-80",
  ]) assert.ok(modern.includes(s), `modern missing: ${s}`);

  // Default header specifics, including today's static top strip.
  for (const s of [
    "h-[80px]",
    '["About Us", "Contact Us", "Help Center", "Find Stores", "Gift Cards"]',
    "bg-[var(--fm-accent,#2495E8)]",
    "bg-[var(--fm-cart,#2495E8)]",
  ]) assert.ok(def.includes(s), `default missing: ${s}`);

  // Shared chrome.
  for (const s of [
    "bg-[var(--fm-danger,#E05252)]",
    "border-t-[var(--fm-accent-light,#2495E8)]",
    "hover:bg-[var(--fm-accent-tint,#E9F2FC)]",
  ]) assert.ok(parts.includes(s), `parts missing: ${s}`);

  // The shell must not duplicate header markup.
  assert.ok(!shell.includes("bg-[var(--fm-accent-dark,#172B45)]"));
  assert.ok(!shell.includes("bg-[var(--fm-cart,#2495E8)]"));
  assert.ok(shell.includes("resolveHeaderPlan"));
});
