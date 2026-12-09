// tests/storefront-editor-ux.test.mjs
//
// Phase 4, Step 3: editor UX. The visual pickers, per-breakpoint warnings and
// sticky preview rail are presentation-only — every choice still writes an
// enum already covered by the schema twins. These tests keep the pure risk
// rules honest and pin the source-level wiring (presets, categoryIds picker,
// hover/keyboard previews, preview rail) so the UI cannot quietly drift back
// to free-form inputs.
//
//   node --test tests/storefront-editor-ux.test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { register } from "node:module";

register("./support/tsx-loader.mjs", import.meta.url);

const here = dirname(fileURLToPath(import.meta.url));
const read = (relative) => readFileSync(resolve(here, "..", relative), "utf8");

const risks = await import("../src/lib/storefront-theme/risks.ts");
const layout = await import("../src/lib/storefront-home/layout.ts");
const defaults = await import("../src/lib/storefront-theme/defaults.ts");
const categories = await import("../src/lib/storefront-home/categories.ts");
const trust = await import("../src/lib/storefront-home/trust.ts");

const base = () => defaults.getDefaultStorefrontThemeConfig();

function withCategoryStrip(mutate = () => {}) {
  const config = categories.withCategoryStripSection(base());
  const strip = config.pages.home.sections.find((section) => section.type === "categoryStrip");
  mutate(strip, config);
  return config;
}

function withTrustStrip(mutate = () => {}) {
  const config = trust.withTrustStripSection(base());
  const strip = config.pages.home.sections.find((section) => section.type === "trustStrip");
  mutate(strip, config);
  return config;
}

// ── breakpoints + defaults ──────────────────────────────────────────────────

test("risk breakpoints match the preview rail widths", () => {
  assert.deepEqual(
    risks.RISK_BREAKPOINTS.map((breakpoint) => breakpoint.width),
    [390, 768, 1440],
  );
});

test("the built-in default config predicts no crowding", () => {
  assert.deepEqual(risks.analyzeStorefrontRisks(base(), []), []);
  assert.deepEqual(risks.groupRisksByBreakpoint([]), { mobile: [], tablet: [], desktop: [] });
});

test("comfortable top bar + navbar is flagged on mobile only", () => {
  const config = base();
  config.header.topbar.enabled = true;
  config.header.topbar.height = "comfortable";
  config.header.navbar.height = "comfortable";

  const warnings = risks.analyzeStorefrontRisks(config);
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].breakpoint, "mobile");
  assert.equal(warnings[0].severity, "warning");
  assert.match(warnings[0].message, /390px screen/);
});

test("long nav labels are flagged at tablet and desktop widths", () => {
  const labels = [
    "Washing machines and dryers",
    "Kitchen appliances and cookware",
    "Home furniture and decoration",
    "Mobile phones and accessories",
    "Computers and office equipment",
  ];
  const warnings = risks.analyzeStorefrontRisks(base(), labels);
  const breakpoints = warnings.map((risk) => risk.breakpoint);
  assert.ok(breakpoints.includes("tablet"));
  assert.ok(breakpoints.includes("desktop"));
  assert.ok(warnings.every((risk) => risk.severity === "warning"));
});

test("horizontal category strip over 6 items warns at 390px", () => {
  const config = withCategoryStrip((strip) => {
    strip.variant = "horizontal-nav";
    strip.settings.maxItems = 9;
  });
  const mobile = risks.analyzeStorefrontRisks(config).filter((risk) => risk.breakpoint === "mobile");
  assert.equal(mobile.length, 1);
  assert.match(mobile[0].message, /scrolls sideways at 390px/);
});

test("six trust columns with cards warn on mobile and tablet", () => {
  const config = withTrustStrip((strip) => {
    strip.variant = "cards";
    strip.settings.columns = 6;
  });
  const warnings = risks.analyzeStorefrontRisks(config);
  assert.ok(warnings.some((risk) => risk.breakpoint === "mobile" && /wrap card titles/.test(risk.message)));
  assert.ok(warnings.some((risk) => risk.breakpoint === "tablet" && /768px looks tight/.test(risk.message)));
});

test("unknown preset values never trigger a rule and never throw", () => {
  const config = base();
  config.header.navbar.height = "enormous";
  config.layout = { container: "sideways", spacing: "airy" };
  assert.doesNotThrow(() => risks.analyzeStorefrontRisks(config, ["Home"]));
  assert.deepEqual(risks.analyzeStorefrontRisks(config, []), []);
});

test("risks are grouped in rail order", () => {
  const config = withTrustStrip((strip) => {
    strip.variant = "cards";
    strip.settings.columns = 6;
  });
  const grouped = risks.groupRisksByBreakpoint(risks.analyzeStorefrontRisks(config));
  assert.deepEqual(Object.keys(grouped), ["mobile", "tablet", "desktop"]);
  assert.ok(grouped.mobile.length > 0);
});

// ── page-layout summary + picked categories ────────────────────────────────

test("layout summary uses the resolved default presets", () => {
  assert.deepEqual(layout.describeLayoutForPublish(base()), [
    "Page layout: Standard container · Standard spacing",
  ]);
  assert.deepEqual(layout.describeLayoutForPublish(null), [
    "Page layout: today's width and spacing — no theme published",
  ]);

  const narrow = base();
  narrow.layout = { container: "narrow", spacing: "spacious" };
  assert.deepEqual(layout.describeLayoutForPublish(narrow), [
    "Page layout: Narrow container · Spacious spacing",
  ]);
});

test("unknown saved geometry falls back to the standard summary", () => {
  const config = base();
  config.layout = { container: "gigantic", spacing: "floating" };
  assert.deepEqual(layout.describeLayoutForPublish(config), [
    "Page layout: Standard container · Standard spacing",
  ]);
});

test("publish summary names picked categories when any are selected", () => {
  const config = withCategoryStrip((strip) => {
    strip.settings.categoryIds = ["cat-a", "cat-b"];
  });
  const lines = categories.describeCategoriesForPublish(config);
  assert.equal(lines.at(-1), "Categories picked: 2 specific categories in your order");
});

// ── source-level wiring ────────────────────────────────────────────────────

test("header editor wires visual presets, warnings, smart linking and full preview modal", () => {
  const source = read("src/components/admin/theme-manager/StorefrontHeaderEditor.tsx");
  const lifecycle = read("src/components/admin/theme-manager/ThemeLifecycleBar.tsx");
  assert.match(lifecycle, /sticky top-0/);
  assert.match(source, /<SmartLinkingPanel/);
  assert.match(source, /<StorefrontPreviewModal/);
  assert.match(source, /analyzeStorefrontRisks\(local/);
  assert.match(source, /components.*OptionCards|OptionCards/);
  assert.match(source, /HEIGHT_PRESETS\.map/);
  assert.match(source, /c\.header\.navbar\.height = preset/);
  assert.match(source, /c\.header\.topbar\.height = preset/);
  assert.match(source, /<RiskWarnings/);
  // Smart Linking lives in a toggleable drawer opened from the lifecycle bar,
  // not a permanent sidebar column.
  assert.match(source, /smartLinkOpen/);
  assert.match(source, /role="dialog"/);
  assert.match(source, /onClose=\{\(\) => setSmartLinkOpen\(false\)\}/);
});

test("home editor wires page layout, category picker, smart linking and trust swatches/icons", () => {
  const source = read("src/components/admin/theme-manager/StorefrontHomeEditor.tsx");
  const lifecycle = read("src/components/admin/theme-manager/ThemeLifecycleBar.tsx");
  assert.match(lifecycle, /sticky top-0/);
  assert.match(source, /<SmartLinkingPanel/);
  assert.match(source, /<StorefrontPreviewModal/);
  assert.match(source, /analyzeStorefrontRisks\(local/);
  assert.match(source, /c\.layout = \{ \.\.\.c\.layout, container: width \}/);
  assert.match(source, /c\.layout = \{ \.\.\.c\.layout, spacing: value \}/);
  assert.match(source, /<CategoryPicker/);
  assert.match(source, /setCategorySetting\(\{ categoryIds: ids \}\)/);
  assert.match(source, /<ToneSwatches/);
  assert.match(source, /<IconGrid/);
  assert.match(source, /<RiskWarnings/);
  // Smart Linking lives in a toggleable drawer opened from the lifecycle bar,
  // not a permanent sidebar column.
  assert.match(source, /smartLinkOpen/);
  assert.match(source, /role="dialog"/);
  assert.match(source, /onClose=\{\(\) => setSmartLinkOpen\(false\)\}/);
});

test("category picker is capped at the twin-validator limit and reads live data", () => {
  const source = read("src/components/admin/theme-manager/CategoryPicker.tsx");
  assert.match(source, /CATEGORY_PICK_LIMIT = 48/);
  assert.match(source, /useGetStorefrontNavSuggestionsQuery/);
  assert.match(source, /suggestion\.id\.replace\(\/\^cat:\/, ""\)/);
  assert.match(source, /selected\.length >= CATEGORY_PICK_LIMIT/);
});

test("hover previews also appear on keyboard focus", () => {
  const source = read("src/components/admin/theme-manager/theme-editor-ui.tsx");
  assert.match(source, /group-hover:block group-focus-within:block/);
  assert.match(source, /export function HoverPreview/);
  assert.match(source, /export function OptionCards/);
  assert.match(source, /export function PresetPicker/);
  assert.match(source, /export function ToneSwatches/);
  assert.match(source, /export function IconGrid/);
  assert.match(source, /export function RiskWarnings/);
});

test("preview rail reuses the same-origin preview route and postMessage draft", () => {
  const source = read("src/components/admin/theme-manager/ThemePreviewRail.tsx");
  assert.match(source, /src="\/storefront-preview"/);
  assert.match(source, /STOREFRONT_PREVIEW_MESSAGE/);
  assert.match(source, /width: 390/);
  assert.match(source, /width: 768/);
  assert.match(source, /width: 1440/);
  assert.match(source, /pointer-events-none/);
});

test("layout 3 marketplace explorer replaces category sidebar and mobile pill slider", () => {
  const layout3 = read("src/components/homesections/CategoryLayout_3.tsx");
  assert.match(layout3, /data-fm-layout3="marketplace-explorer"/);
  assert.match(layout3, /Shop by Department/);
  assert.match(layout3, /Popular Marketplace Stores/);
  assert.doesNotMatch(layout3, /scrollbar-hide/);
  assert.doesNotMatch(layout3, /hidden md:flex/);
});

test("smart linking panel validates URLs and loads live storefront endpoints", () => {
  const linking = read("src/components/admin/theme-manager/SmartLinkingPanel.tsx");
  assert.match(linking, /useGetCategoriesQuery/);
  assert.match(linking, /useSearchProductsQuery/);
  assert.match(linking, /useGetVendorsQuery/);
  assert.match(linking, /useListCampaignsQuery/);
  assert.match(linking, /useGetStorefrontNavSuggestionsQuery/);
  assert.match(linking, /validateSmartLinkHref/);
});
