// tests/storefront-nav-ids.test.mjs
//
// "Add selected" used to copy namespaced suggestion keys (cat:<cuid>) straight
// into navigation.items.N.id, which the contract rejects. These tests pin the
// normaliser, the draft repair and the label-aware error copy.
//   node --test tests/storefront-nav-ids.test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register("./support/tsx-loader.mjs", import.meta.url);

const editor = await import("../src/lib/storefront-theme/editor.ts");
const defaults = await import("../src/lib/storefront-theme/defaults.ts");
const schema = await import("../src/lib/storefront-theme/schema.ts");

const ID = /^[a-z0-9][a-z0-9_-]{0,39}$/;
const suggestion = (id, kind, label, href) => ({ id, kind, label, href });
const navItem = (id, label, href = "/products") => ({ id, label, href, kind: "page", badge: null, children: [] });

test("category/brand/offer/page suggestion keys become contract ids", () => {
  const items = editor.addSuggestionsToNav([], [
    suggestion("cat:cmf3k2x9v0001ABCD1234efgh", "category", "Laptops", "/category/laptops"),
    suggestion("brand:cmf7a1b2c0003zzzz5678ijkl", "brand", "Samsung", "/products?brands=Samsung"),
    suggestion("offer:Winter Sale.2026", "offer", "Winter Sale", "/products?sale=winter"),
    suggestion("page-home", "page", "Home", "/"),
  ]);
  assert.deepEqual(items.map((i) => i.id), [
    "cat-cmf3k2x9v0001abcd1234efgh",
    "brand-cmf7a1b2c0003zzzz5678ijkl",
    "offer-winter-sale-2026",
    "page-home",
  ]);
  for (const item of items) assert.match(item.id, ID);
});

test("dots, colons, spaces and unicode are replaced and collapses are trimmed", () => {
  assert.equal(editor.normalizeNavItemId("A..B::C  D"), "a-b-c-d");
  assert.equal(editor.normalizeNavItemId("  --Hello__ "), "hello");
  assert.equal(editor.normalizeNavItemId("cat:Café.Menu"), "cat-caf-menu");
  assert.equal(editor.normalizeNavItemId("offer:ফ্ল্যাশ সেল"), "offer");
});

test("empty and unicode-only ids fall back to link and stay unique", () => {
  assert.equal(editor.normalizeNavItemId(""), "link");
  assert.equal(editor.normalizeNavItemId(":::"), "link");
  assert.equal(editor.normalizeNavItemId("ল্যাপটপ"), "link");
  assert.equal(editor.normalizeNavItemId("", ["link"]), "link-2");
  assert.equal(editor.normalizeNavItemId("", ["link", "link-2"]), "link-3");
});

test("duplicates get -2/-3 and the 40-char cap holds with a suffix", () => {
  const first = editor.normalizeNavItemId("cat:abc");
  const second = editor.normalizeNavItemId("cat:abc", [first]);
  const third = editor.normalizeNavItemId("cat:abc", [first, second]);
  assert.deepEqual([first, second, third], ["cat-abc", "cat-abc-2", "cat-abc-3"]);

  const long = "x".repeat(60);
  const longA = editor.normalizeNavItemId(long);
  const longB = editor.normalizeNavItemId(long, [longA]);
  assert.equal(longA.length, 40);
  assert.equal(longB.length, 40);
  assert.match(longB, /-2$/);
  assert.match(longA, ID);
  assert.match(longB, ID);
});

test("addSuggestionsToNav also avoids ids already used by the draft", () => {
  const existing = [navItem("cat-abc", "Existing")];
  const [added] = editor
    .addSuggestionsToNav(existing, [suggestion("cat:abc", "category", "Laptops", "/category/laptops")])
    .slice(1);
  assert.equal(added.id, "cat-abc-2");
});

test("dedupe by href still skips links that already exist", () => {
  const existing = [navItem("nav-1", "Laptops", "/category/laptops")];
  const result = editor.addSuggestionsToNav(existing, [
    suggestion("cat:one", "category", "Laptops", "/category/laptops"),
    suggestion("cat:two", "category", "Phones", "/category/phones"),
    suggestion("cat:three", "category", "Phones again", "/category/phones"),
  ]);
  assert.equal(result.length, 2);
  assert.equal(result[1].id, "cat-two");
});

test("repairNavigationIds fixes an unsaved draft and keeps valid ids", () => {
  const broken = [
    { ...navItem("cat:cmf3k2x9v0001ABCD1234efgh", "Laptops"), children: [
      { id: "brand:Bad Child", label: "Dell", href: "/products?brands=Dell" },
    ] },
    navItem("page-home", "Home", "/"),
    navItem("CAT:cmf3k2x9v0001ABCD1234efgh", "Laptops copy"),
  ];
  const repaired = editor.repairNavigationIds(broken);
  assert.deepEqual(repaired.map((i) => i.id), [
    "cat-cmf3k2x9v0001abcd1234efgh",
    "page-home",
    "cat-cmf3k2x9v0001abcd1234efgh-2",
  ]);
  assert.equal(repaired[0].children[0].id, "brand-bad-child");
  for (const item of repaired) {
    assert.match(item.id, ID);
    for (const child of item.children) assert.match(child.id, ID);
  }
  assert.deepEqual(editor.repairNavigationIds(repaired).map((i) => i.id), repaired.map((i) => i.id));
  assert.equal(editor.repairNavigationIds(broken)[1], broken[1]);
});

test("suggestion-built and repaired configs round trip through the validator", () => {
  const built = defaults.getDefaultStorefrontThemeConfig();
  built.navigation.items = editor.addSuggestionsToNav([], [
    suggestion("cat:cmf3k2x9v0001ABCD1234efgh", "category", "ল্যাপটপ", "/category/laptops"),
    suggestion("cat:cmf3k2x9v0001abcd1234efgh", "category", "Laptops dup", "/category/laptops-2"),
    suggestion("brand:cmf7a1b2c0003zzzz5678ijkl", "brand", "Samsung", "/products?brands=Samsung"),
    suggestion("offer:Winter Sale.2026", "offer", "Winter Sale", "/products?sale=winter"),
  ]);
  assert.equal(built.navigation.items.length, 4);
  const builtResult = schema.validateStorefrontThemeConfig(built);
  assert.equal(builtResult.ok, true, JSON.stringify(builtResult.issues));

  const repairedConfig = defaults.getDefaultStorefrontThemeConfig();
  repairedConfig.navigation.items = editor.repairNavigationIds([
    navItem("cat:cmf3k2x9v0001ABCD1234efgh", "Laptops"),
    navItem("brand:cmf7a1b2c0003zzzz5678ijkl", "Samsung"),
  ]);
  const repairedResult = schema.validateStorefrontThemeConfig(repairedConfig);
  assert.equal(repairedResult.ok, true, JSON.stringify(repairedResult.issues));
});

test("id errors name the link instead of the raw path", () => {
  const items = [
    { ...navItem("x", "Laptops"), children: [{ id: "y", label: "Dell", href: "/products" }] },
  ];
  const relabelled = editor.relabelNavigationIdErrors(
    {
      "navigation.items.0.id": "Invalid input",
      "navigation.items.0.children.0.id": "Invalid input",
      "navigation.items.0.href": "Use a relative path (/…)",
      "header.drawer.maxItems": "Too small",
    },
    items,
  );
  assert.equal(relabelled["navigation.items.0.id"], "Link 'Laptops': internal id is invalid");
  assert.equal(
    relabelled["navigation.items.0.children.0.id"],
    "Dropdown link 'Dell' under 'Laptops': internal id is invalid",
  );
  assert.equal(relabelled["navigation.items.0.href"], "Use a relative path (/…)");
  assert.equal(relabelled["header.drawer.maxItems"], "Too small");

  const unnamed = editor.relabelNavigationIdErrors({ "navigation.items.0.id": "x" }, [navItem("a", "  ")]);
  assert.equal(unnamed["navigation.items.0.id"], "Link 'Untitled link': internal id is invalid");
});
