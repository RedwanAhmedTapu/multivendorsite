// tests/storefront-header-editor.test.mjs
//
// Phase 1g: pure logic behind the admin header editor — draft diffing, API
// error mapping, save/publish/restore workflows, the publish summary naming
// what goes live, and suggestion→nav conversion.
//   node --test tests/storefront-header-editor.test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register("./support/tsx-loader.mjs", import.meta.url);

const editor = await import("../src/lib/storefront-theme/editor.ts");
const defaults = await import("../src/lib/storefront-theme/defaults.ts");

const config = () => defaults.getDefaultStorefrontThemeConfig();

// ── diffing ────────────────────────────────────────────────────────────────

test("dirty checks compare the whole config", () => {
  const a = config();
  const b = config();
  assert.equal(editor.sameThemeConfig(a, b), true);
  b.header.navbar.variant = "minimal";
  assert.equal(editor.sameThemeConfig(a, b), false);
});

// ── error mapping ──────────────────────────────────────────────────────────

test("api errors map to header-specific messages", () => {
  assert.equal(editor.describeThemeApiError({ status: 403 }).kind, "forbidden");
  assert.match(editor.describeThemeApiError({ status: 403 }).message, /storefront header/);
  assert.equal(editor.describeThemeApiError({ status: 409, data: { code: "DRAFT_CONFLICT" } }).kind, "conflict");
  assert.equal(editor.describeThemeApiError({ status: 409, data: { code: "NO_DRAFT" } }).kind, "noDraft");
  assert.equal(editor.describeThemeApiError({ status: 404, data: { code: "NO_PREVIOUS" } }).kind, "noPrevious");
  assert.equal(editor.describeThemeApiError({ status: 401 }).kind, "auth");
  assert.equal(editor.describeThemeApiError({}).kind, "network");
  assert.equal(editor.describeThemeApiError({ status: 500, data: { error: "boom" } }).kind, "server");
});

test("validation errors carry field paths from API issues", () => {
  const error = editor.describeThemeApiError({
    status: 422,
    data: {
      error: "Storefront theme configuration is invalid",
      issues: [
        { path: ["navigation", "items", 0, "label"], message: "Required" },
        { path: ["header", "topbar", "message"], message: "Too long" },
      ],
    },
  });
  assert.equal(error.kind, "validation");
  assert.equal(error.fieldErrors["navigation.items.0.label"], "Required");
  assert.equal(error.fieldErrors["header.topbar.message"], "Too long");
});

// ── publish summary names what goes live ──────────────────────────────────

test("publish summary names navbar, topbar, drawer and links", () => {
  const c = config();
  c.header.navbar.variant = "minimal";
  c.header.navbar.sticky = false;
  c.header.topbar = { ...c.header.topbar, enabled: true, variant: "announcement", message: "Free delivery over ৳2,000" };
  c.header.drawer = { variant: "accordion", maxItems: 8 };
  c.navigation.items = [
    { id: "a", label: "Home", href: "/", kind: "page", badge: null, children: [] },
    { id: "b", label: "Electronics", href: "/category/electronics", kind: "category", badge: "New", children: [] },
  ];

  const lines = editor.describeHeaderForPublish(c);
  assert.equal(lines[0], "Navbar: Minimal (slim) · static");
  assert.equal(lines[1], "Top bar: Announcement band — “Free delivery over ৳2,000”");
  assert.equal(lines[2], "Mobile drawer: Accordion (from left) · first 8 links, then “Show all”");
  assert.equal(lines[3], "Links (2): Home, Electronics");
});

test("publish summary handles the default header (topbar off, no links)", () => {
  const lines = editor.describeHeaderForPublish(config());
  assert.equal(lines[1], "Top bar: off");
  assert.equal(lines[3], "Links (0): no header links");
});

// ── suggestions → nav items ────────────────────────────────────────────────

test("picked suggestions append as nav items and skip existing hrefs", () => {
  const existing = [{ id: "home", label: "Home", href: "/", kind: "page", badge: null, children: [] }];
  const picked = [
    { id: "cat:c1", kind: "category", label: "Electronics", href: "/category/electronics" },
    { id: "brand:b1", kind: "brand", label: "Acme", href: "/products?brands=Acme" },
    { id: "dup", kind: "page", label: "Home again", href: "/" },
    { id: "cat:c1-dup", kind: "category", label: "Electronics again", href: "/category/electronics" },
  ];
  const items = editor.addSuggestionsToNav(existing, picked);
  assert.deepEqual(items.map((i) => i.href), ["/", "/category/electronics", "/products?brands=Acme"]);
  assert.equal(items[1].id, "cat-c1");
  assert.equal(items[1].kind, "category");
  assert.equal(items[1].badge, null);
  assert.deepEqual(items[1].children, []);
});

// ── workflows ──────────────────────────────────────────────────────────────

test("save validates locally and never calls the API with an invalid config", async () => {
  let called = false;
  const bad = config();
  bad.pages.checkout.visualOnly = false;
  const outcome = await editor.saveThemeDraftWorkflow(async () => { called = true; return { data: {} }; }, bad, null);
  assert.equal(called, false);
  assert.equal(outcome.ok, false);
  assert.equal(outcome.error.code, "CLIENT_VALIDATION");
});

test("save maps a 409 draft conflict instead of reporting success", async () => {
  const outcome = await editor.saveThemeDraftWorkflow(
    async () => { throw { status: 409, data: { code: "DRAFT_CONFLICT" } }; },
    config(),
    "2026-01-01T00:00:00.000Z",
  );
  assert.equal(outcome.ok, false);
  assert.equal(outcome.error.kind, "conflict");
});

test("publish distinguishes unchanged, success and conflict", async () => {
  const unchanged = await editor.publishThemeWorkflow(async () => ({ data: { unchanged: true } }), null);
  assert.equal(unchanged.ok, true);
  assert.equal(unchanged.tone, "info");

  // No cache refresh available → the 5-minute safety net is the honest message.
  const published = await editor.publishThemeWorkflow(async () => ({ data: { unchanged: false } }), null);
  assert.equal(published.ok, true);
  assert.equal(published.tone, "warning");
  assert.match(published.message, /5 minutes/);

  // Refresh succeeds → live immediately.
  let refreshed = 0;
  const live = await editor.publishThemeWorkflow(
    async () => ({ data: { unchanged: false } }),
    null,
    async () => { refreshed += 1; return true; },
  );
  assert.equal(live.tone, "success");
  assert.match(live.message, /Live now/);
  assert.equal(refreshed, 1);

  // Unchanged publish skips the refresh call.
  refreshed = 0;
  await editor.publishThemeWorkflow(
    async () => ({ data: { unchanged: true } }),
    null,
    async () => { refreshed += 1; return true; },
  );
  assert.equal(refreshed, 0);

  const conflict = await editor.publishThemeWorkflow(
    async () => { throw { status: 409, data: { code: "DRAFT_CONFLICT" } }; },
    null,
  );
  assert.equal(conflict.ok, false);
  assert.equal(conflict.error.kind, "conflict");
});

test("restore / discard workflows report server failures", async () => {
  const restored = await editor.restoreThemeWorkflow(async () => ({ data: { reversible: true } }));
  assert.equal(restored.ok, true);

  const failed = await editor.draftThemeActionWorkflow(
    async () => { throw { status: 500, data: { error: "Server exploded" } }; },
    "Draft discarded.",
  );
  assert.equal(failed.ok, false);
  assert.equal(failed.error.message, "Server exploded");
});

test("the built-in default header passes the shared validator", async () => {
  const schema = await import("../src/lib/storefront-theme/schema.ts");
  const validation = schema.validateStorefrontThemeConfig(config());
  assert.equal(validation.ok, true);
  assert.ok(editor.describeHeaderForPublish(config()).length >= 4);
});
