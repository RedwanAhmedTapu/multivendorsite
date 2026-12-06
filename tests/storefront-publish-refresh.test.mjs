// tests/storefront-publish-refresh.test.mjs
//
// After Publish / Restore-previous the editor expires the storefront SSR cache
// tags through /api/revalidate-homepage. These tests pin the request shape,
// the success/failure messages and the unchanged legacy fallback.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register("./support/tsx-loader.mjs", import.meta.url);

const { expireStorefrontThemeCaches } = await import("../src/lib/storefront-theme/refresh.ts");
const editor = await import("../src/lib/storefront-theme/editor.ts");
const { selectPublishedStorefrontTheme, STOREFRONT_THEME_CACHE_TAG } = await import("../src/lib/storefront-theme/active.ts");
const { tagsForScope } = await import("../src/lib/homepage-config/revalidate.ts");

const okFetch = (calls, body = { success: true, revalidated: ["storefront-theme"] }) =>
  async (url, init) => {
    calls.push({ url, init });
    return { ok: true, status: 200, json: async () => body };
  };

test("refresh posts the ALL scope with the admin bearer token", async () => {
  const calls = [];
  assert.equal(await expireStorefrontThemeCaches("token-1", okFetch(calls)), true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "/api/revalidate-homepage");
  assert.equal(calls[0].init.method, "POST");
  assert.equal(calls[0].init.headers.Authorization, "Bearer token-1");
  assert.equal(calls[0].init.cache, "no-store");
  assert.deepEqual(JSON.parse(calls[0].init.body), { scope: "all" });
  assert.ok(tagsForScope("all").includes(STOREFRONT_THEME_CACHE_TAG), "ALL scope expires the theme tag");
});

test("refresh reports failure without throwing", async () => {
  const calls = [];
  assert.equal(await expireStorefrontThemeCaches(null, okFetch(calls)), false);
  assert.equal(calls.length, 0, "no request without a token");
  assert.equal(await expireStorefrontThemeCaches("t", async () => ({ ok: false, status: 401, json: async () => ({}) })), false);
  assert.equal(await expireStorefrontThemeCaches("t", async () => ({ ok: true, status: 200, json: async () => ({ success: false }) })), false);
  assert.equal(await expireStorefrontThemeCaches("t", async () => { throw new Error("offline"); }), false);
});

test("restore refreshes the caches and says whether it is live", async () => {
  let restored = 0;
  const live = await editor.restoreThemeWorkflow(
    async () => { restored += 1; return { data: { reversible: true } }; },
    async () => true,
  );
  assert.equal(live.ok, true);
  assert.equal(live.tone, "success");
  assert.match(live.message, /Live now/);
  assert.equal(restored, 1);

  const pending = await editor.restoreThemeWorkflow(async () => ({ data: { reversible: true } }), async () => false);
  assert.equal(pending.tone, "warning");
  assert.match(pending.message, /up to 5 minutes/);
});

test("a failed publish refresh never turns the publish into a failure", async () => {
  const outcome = await editor.publishThemeWorkflow(
    async () => ({ data: { unchanged: false } }),
    "2026-01-01T00:00:00.000Z",
    async () => false,
  );
  assert.equal(outcome.ok, true);
  assert.equal(outcome.tone, "warning");
  assert.match(outcome.message, /up to 5 minutes/);
});

test("nothing published keeps the legacy header and homepage", () => {
  assert.equal(selectPublishedStorefrontTheme(undefined), null);
  assert.equal(selectPublishedStorefrontTheme({ data: { source: "draft", config: { schemaVersion: 1 } } }), null);
  assert.equal(selectPublishedStorefrontTheme({ data: { source: "default", config: {} } }), null);
});
