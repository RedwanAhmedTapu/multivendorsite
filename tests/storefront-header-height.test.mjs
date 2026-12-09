// tests/storefront-header-height.test.mjs
//
// The configured header used to inherit Container's md:my-4, which inflated
// the fixed header and left the spacer too short (sections slid underneath).
// These tests pin the exact spacer math, the margin-free containers and the
// untouched legacy headers.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";

register("./support/tsx-loader.mjs", import.meta.url);

const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { Container } = await import("../src/components/Container.tsx");
const header = await import("../src/lib/storefront-theme/header.ts");

const src = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("the fixed spacer is exactly the fixed bar height", () => {
  assert.equal(header.headerBarHeightClass(false), "h-16 md:h-20");
  assert.equal(header.headerBarHeightClass(true), "h-14 md:h-16");
  assert.equal(header.fixedHeaderSpacerClass(false), header.headerBarHeightClass(false));
  assert.equal(header.fixedHeaderSpacerClass(true), header.headerBarHeightClass(true));
});

test("bare Container drops md:my-4; the default keeps today's behaviour", () => {
  const bare = renderToStaticMarkup(createElement(Container, { bare: true, className: "h-9" }, "x"));
  assert.ok(bare.includes("h-9"));
  assert.ok(!bare.includes("md:my-4"));
  const normal = renderToStaticMarkup(createElement(Container, { className: "h-9" }, "x"));
  assert.ok(normal.includes("md:my-4"), "legacy callers keep the margin");
});

test("the configured header renders every container bare and caps the logo", () => {
  const file = src("../src/components/publicnavbar/ConfiguredHeader.tsx");
  assert.equal((file.match(/<Container\b/g) ?? []).length, 4);
  assert.equal((file.match(/<Container bare\b/g) ?? []).length, 4);
  assert.ok(file.includes("fixedHeaderSpacerClass(slim, navbar.height)"));
  assert.ok(file.includes("headerBarHeightClass(slim, navbar.height)"));
  assert.ok(file.includes("fixedHeaderSpacerClass") && file.includes('data-fm-header-spacer=""'));
  const logo = file.split("\n").find((line) => line.includes("IMG_3794.PNG") && line.includes("slim ? 80 : 90")) ?? "";
  for (const token of ["max-h-8", "md:max-h-9", "w-auto"]) assert.ok(logo.includes(token), `logo has ${token}`);
  assert.ok(!file.includes('"h-14 md:h-16"') && !file.includes('"h-16 md:h-20"'), "heights live only in header.ts");
  for (const key of ["announcement", "classic", "contact"]) {
    assert.ok(file.includes(`topbarHeightClass("${key}", effectiveTopbar.height)`), `${key} topbar height comes from header.ts`);
  }
});

test("height presets: normal is today, unknown falls back to normal", () => {
  assert.equal(header.headerBarHeightClass(false, "normal"), "h-16 md:h-20");
  assert.equal(header.headerBarHeightClass(true, "normal"), "h-14 md:h-16");
  assert.equal(header.topbarHeightClass("announcement", "normal"), "h-9");
  assert.equal(header.topbarHeightClass("classic", "normal"), "h-10");
  // Every preset must be strictly shorter/taller than normal as advertised.
  assert.notEqual(header.headerBarHeightClass(false, "compact"), header.headerBarHeightClass(false, "normal"));
  assert.notEqual(header.headerBarHeightClass(false, "comfortable"), header.headerBarHeightClass(false, "normal"));
  assert.equal(header.normalizeHeightPreset("gigantic"), "normal");
  assert.equal(header.normalizeHeightPreset(undefined), "normal");
  assert.equal(
    header.fixedHeaderSpacerClass(false, "comfortable"),
    header.headerBarHeightClass(false, "comfortable"),
    "the spacer follows the chosen preset",
  );
});

test("legacy headers keep their own untouched heights", () => {
  const modern = src("../src/components/publicnavbar/variants/ModernNavbar.tsx");
  assert.ok(modern.includes("h-14 md:h-24"));
  assert.ok(modern.includes("h-28 md:h-36"));
  const fallback = src("../src/components/publicnavbar/variants/DefaultNavbar.tsx");
  assert.ok(fallback.includes("h-12"));
  assert.ok(fallback.includes("h-20"));
  assert.ok(fallback.includes("h-[80px]"));
});
