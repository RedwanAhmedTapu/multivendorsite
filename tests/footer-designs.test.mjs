// tests/footer-designs.test.mjs
//
// Pure-logic tests for the footer design system: design resolution per layout,
// section visibility defaults, and social/contact normalisation. No React, no
// network — these are the rules every design depends on.
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  DEFAULT_DESIGN_BY_LAYOUT,
  FOOTER_DESIGNS,
  FOOTER_DESIGN_IDS,
  FOOTER_SECTIONS,
  collectContactLines,
  collectSocialLinks,
  isFooterDesignId,
  isSectionVisible,
  resolveFooterDesign,
  visibleColumns,
  visibleSections,
} from "../src/components/footer/footer-designs.ts";
import { FOOTER_VARIANTS } from "../src/lib/storefront-theme/registry.ts";

// ── catalog ─────────────────────────────────────────────────────────────────

test("three footer designs exist with unique ids", () => {
  assert.equal(FOOTER_DESIGNS.length, 3);
  assert.equal(new Set(FOOTER_DESIGN_IDS).size, 3);
  assert.deepEqual([...FOOTER_DESIGN_IDS], ["standard", "editorial", "signature"]);
});

test("design ids stay in sync with the storefront registry", () => {
  // A design the registry rejects would be unrenderable after a config round-trip.
  assert.deepEqual([...FOOTER_DESIGN_IDS].sort(), [...FOOTER_VARIANTS].sort());
});

test("every design has a name, tagline and description", () => {
  for (const d of FOOTER_DESIGNS) {
    assert.ok(d.name.length > 0, `${d.id} name`);
    assert.ok(d.tagline.length > 0, `${d.id} tagline`);
    assert.ok(d.description.length > 20, `${d.id} description`);
  }
});

// ── resolution ──────────────────────────────────────────────────────────────

test("each layout has its own default design", () => {
  assert.equal(DEFAULT_DESIGN_BY_LAYOUT.layout_1, "standard");
  assert.equal(DEFAULT_DESIGN_BY_LAYOUT.layout_2, "editorial");
  assert.equal(DEFAULT_DESIGN_BY_LAYOUT.layout_3, "signature");
  // The whole point of the feature: no two layouts share a default.
  assert.equal(new Set(Object.values(DEFAULT_DESIGN_BY_LAYOUT)).size, 3);
});

test("a stored variant always wins over the layout default", () => {
  assert.equal(resolveFooterDesign("signature", "layout_1"), "signature");
  assert.equal(resolveFooterDesign("editorial", "layout_3"), "editorial");
  assert.equal(resolveFooterDesign("standard", "layout_2"), "standard");
});

test("missing or unknown variant falls back to the layout default", () => {
  assert.equal(resolveFooterDesign(null, "layout_2"), "editorial");
  assert.equal(resolveFooterDesign(undefined, "layout_3"), "signature");
  assert.equal(resolveFooterDesign("", "layout_2"), "editorial");
  assert.equal(resolveFooterDesign("bogus", "layout_3"), "signature");
});

test("unknown layout falls back to layout_1's design", () => {
  assert.equal(resolveFooterDesign(null, undefined), "standard");
  assert.equal(resolveFooterDesign("nope", null), "standard");
});

test("isFooterDesignId accepts only catalog ids", () => {
  for (const id of FOOTER_DESIGN_IDS) assert.equal(isFooterDesignId(id), true);
  for (const bad of ["", "Standard", "signature ", null, undefined, 3, {}]) {
    assert.equal(isFooterDesignId(bad), false);
  }
});

// ── sections ────────────────────────────────────────────────────────────────

test("null visibility means every section is visible", () => {
  const all = visibleSections(null);
  assert.equal(all.length, FOOTER_SECTIONS.length);
  assert.deepEqual(all, FOOTER_SECTIONS.map((s) => s.key));
});

test("absent keys stay visible while explicit false hides", () => {
  assert.equal(isSectionVisible(null, "brand"), true);
  assert.equal(isSectionVisible({}, "brand"), true);
  assert.equal(isSectionVisible({ brand: false }, "brand"), false);
  assert.equal(isSectionVisible({ brand: true }, "brand"), true);
  // Untouched keys are unaffected by a partial map.
  assert.equal(isSectionVisible({ brand: false }, "newsletter"), true);
});

test("non-boolean junk in the map is treated as visible", () => {
  assert.equal(isSectionVisible({ brand: "no" }, "brand"), true);
  assert.equal(isSectionVisible({ brand: 0 }, "brand"), true);
});

test("visibleSections preserves catalog order", () => {
  const keys = visibleSections({ columns: false, social: false });
  const expected = FOOTER_SECTIONS.filter((s) => s.key !== "columns" && s.key !== "social").map(
    (s) => s.key,
  );
  assert.deepEqual(keys, expected);
});

// ── social ──────────────────────────────────────────────────────────────────

test("social links keep a stable order and skip empty values", () => {
  const links = collectSocialLinks({
    facebookUrl: "https://fb.com/x",
    instagramUrl: null,
    twitterUrl: "  https://x.com/x  ",
    youtubeUrl: "",
    whatsappUrl: "https://wa.me/1",
  });
  assert.deepEqual(links.map((l) => l.key), ["facebook", "twitter", "whatsapp"]);
  assert.equal(links[1].url, "https://x.com/x", "urls are trimmed");
});

test("no social urls yields an empty list", () => {
  assert.deepEqual(collectSocialLinks({}), []);
  assert.deepEqual(collectSocialLinks({ facebookUrl: null, youtubeUrl: "   " }), []);
});

// ── contact ─────────────────────────────────────────────────────────────────

test("contact lines skip blanks and build proper hrefs", () => {
  const lines = collectContactLines({
    address: "Banani, Dhaka",
    email: "support@finixmart.com.bd",
    phone1: "+880 1700 000 000",
    phone2: null,
  });
  assert.equal(lines.length, 3);
  assert.equal(lines[0].kind, "address");
  assert.equal(lines[0].href, undefined);
  assert.equal(lines[1].href, "mailto:support@finixmart.com.bd");
  // tel: strips spaces but keeps the leading +.
  assert.equal(lines[2].href, "tel:+8801700000000");
});

test("empty contact block yields nothing to render", () => {
  assert.deepEqual(collectContactLines({ address: "", email: "  ", phone1: null }), []);
});

// ── columns ─────────────────────────────────────────────────────────────────

test("visibleColumns drops hidden columns and empty-after-filter columns", () => {
  const cols = [
    {
      id: "a",
      isVisible: true,
      elements: [
        { id: "a2", isVisible: true, displayOrder: 2 },
        { id: "a1", isVisible: true, displayOrder: 1 },
        { id: "a3", isVisible: false, displayOrder: 0 },
      ],
    },
    { id: "b", isVisible: false, elements: [{ id: "b1", isVisible: true, displayOrder: 0 }] },
    { id: "c", isVisible: true, elements: [{ id: "c1", isVisible: false, displayOrder: 0 }] },
  ];
  const out = visibleColumns(cols);
  assert.equal(out.length, 1, "hidden and emptied columns are removed");
  assert.equal(out[0].id, "a");
  assert.deepEqual(out[0].elements.map((e) => e.id), ["a1", "a2"], "sorted by displayOrder");
});

test("visibleColumns does not mutate the input", () => {
  const cols = [
    { id: "a", isVisible: true, elements: [{ id: "e", isVisible: true, displayOrder: 0 }] },
  ];
  visibleColumns(cols);
  assert.equal(cols[0].elements.length, 1);
});
