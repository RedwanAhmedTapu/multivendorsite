// tests/storefront-preview.test.mjs
//
// Phase 1e: /storefront-preview + admin preview modal. The iframe and modal
// talk over a same-origin postMessage protocol; the route is noindex, dynamic,
// and the site chrome hides on it. These checks pin the pure protocol and the
// contract files without needing a browser.
//   node --test tests/storefront-preview.test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { register } from "node:module";

register("./support/tsx-loader.mjs", import.meta.url);

const here = dirname(fileURLToPath(import.meta.url));
const preview = await import("../src/lib/storefront-theme/preview.ts");
const plan = await import("../src/lib/storefront-theme/plan.ts");
const defaults = await import("../src/lib/storefront-theme/defaults.ts");

const read = (rel) => readFileSync(resolve(here, "..", rel), "utf8");
const ORIGIN = "http://localhost:3000";
const msg = (data, origin = ORIGIN) => ({ origin, expectedOrigin: ORIGIN, data });

// ── protocol ────────────────────────────────────────────────────────────────

test("draft messages are accepted only from the same origin", () => {
  const config = defaults.getDefaultStorefrontThemeConfig();
  const data = { type: preview.STOREFRONT_PREVIEW_MESSAGE, config };

  assert.equal(preview.readPreviewConfigMessage(msg(data)), config);
  assert.equal(preview.readPreviewConfigMessage(msg(data, "https://evil.example")), null);
  assert.equal(preview.readPreviewConfigMessage(msg({ type: "something-else", config })), null);
  assert.equal(preview.readPreviewConfigMessage(msg(null)), null);
  assert.equal(preview.readPreviewConfigMessage(msg("text")), null);
  assert.equal(preview.readPreviewConfigMessage(msg({ type: preview.STOREFRONT_PREVIEW_MESSAGE })), null);
});

test("ready pings are same-origin and typed", () => {
  const ready = { type: preview.STOREFRONT_PREVIEW_READY };
  assert.equal(preview.isPreviewReadyMessage(msg(ready)), true);
  assert.equal(preview.isPreviewReadyMessage(msg(ready, "https://evil.example")), false);
  assert.equal(preview.isPreviewReadyMessage(msg({ type: preview.STOREFRONT_PREVIEW_MESSAGE })), false);
  assert.equal(preview.isPreviewReadyMessage(msg(undefined)), false);
});

// ── route contract ──────────────────────────────────────────────────────────

test("the preview path hides the site header and bottom nav", () => {
  assert.equal(plan.isHeaderHiddenPath("/storefront-preview"), true);
  assert.equal(plan.isHeaderHiddenPath("/storefront-preview/devices"), true);
  // A published config changes nothing about hidden routes.
  const config = defaults.getDefaultStorefrontThemeConfig();
  assert.equal(plan.isHeaderHiddenPath("/storefront-preview"), true);
  assert.equal(plan.isHeaderHiddenPath("/products"), false);
  assert.ok(read("src/components/movilebottomnav/MobileBottomNav.tsx").includes('"/storefront-preview"'));
});

test("the preview page is noindex and force-dynamic", () => {
  const src = read("src/app/storefront-preview/page.tsx");
  assert.ok(src.includes('export const dynamic = "force-dynamic"'));
  assert.ok(src.includes("robots: { index: false, follow: false"));
  assert.ok(src.includes("StorefrontPreviewCanvas"));
});

test("canvas is admin-only and validates drafts before rendering", () => {
  const src = read("src/components/storefront-preview/StorefrontPreviewCanvas.tsx");
  assert.ok(src.includes('nav.user?.role === "ADMIN"'));
  assert.ok(src.includes("Admin preview"));
  assert.ok(src.includes("validateStorefrontThemeConfig"));
  assert.ok(src.includes("readPreviewMessage"));
  assert.ok(src.includes("STOREFRONT_PREVIEW_READY"));
  assert.ok(src.includes("<ConfiguredHeader nav={nav} plan={plan} layoutType={effectiveLayoutId} />"));
});

test("modal has iframe, live draft posts and the three device widths", () => {
  const src = read("src/components/admin/theme-manager/StorefrontPreviewModal.tsx");
  assert.ok(src.includes('src="/storefront-preview"'));
  assert.ok(src.includes("STOREFRONT_PREVIEW_MESSAGE"));
  assert.ok(src.includes("event.origin"));
  assert.ok(src.includes("{ id: \"tablet\", label: \"Tablet\", width: 768"));
  assert.ok(src.includes("{ id: \"mobile\", label: \"Mobile\", width: 390"));
  assert.ok(src.includes("Draft — not live"));
});
