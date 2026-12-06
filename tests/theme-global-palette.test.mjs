// tests/theme-global-palette.test.mjs
//
// One global color palette for the whole application. Covers:
//   * preset catalog: 7 presets, brief-mandated names, default palette is the
//     exact production hex set, status colors shared across brand presets
//   * name ↔ preset id mapping (including the Part-1 seeded legacy names)
//   * selector options: presets first in display order, custom rows after,
//     archived custom rows hidden, preset rows matched by name
//   * active-state derivation: no assignment → default; assignment → its row
//   * apply plan: publish-if-draft, then exactly one assign per global scope
//   * reset plan: restore-default, then assign every global scope
//   * root CSS: default → "", otherwise a single :root rule carrying the
//     tokens plus the brand bridge vars; deterministic; injection-safe
//   * source guards: the root layout is the only injection point and the
//     admin surface is the single palette screen
//
// Pure logic, no dependencies beyond node:test:
//   node --test tests/theme-global-palette.test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  BRAND_BRIDGE_VARS,
  GLOBAL_THEME_SCOPES,
  PRIMARY_THEME_SCOPE,
  buildApplyPlan,
  buildGlobalPaletteCss,
  buildPaletteOptions,
  buildResetPlan,
  describeGlobalPalette,
  findDefaultPaletteRow,
  findGlobalAssignment,
  isOptionActive,
} from "../src/lib/palette/global.ts";
import {
  DARK_PRESET,
  EMERALD_PRESET,
  NEUTRAL_GRAY_PRESET,
  NEUTRAL_PRESET,
  OCEAN_PRESET,
  ORANGE_PRESET,
  PALETTE_PRESETS,
  PURPLE_PRESET,
  isDefaultPaletteName,
  presetFromName,
  presetIdFromName,
} from "../src/lib/palette/presets.ts";
import { resolvePaletteTokens } from "../src/lib/palette/tokens.ts";
import { TOKEN_TO_CSS_VAR } from "../src/lib/palette/css.ts";

// ── helpers ─────────────────────────────────────────────────────────────────

const src = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");

const row = (overrides = {}) => ({
  id: "pal_1",
  name: "Custom Sunset",
  description: null,
  kind: "CUSTOM",
  status: "PUBLISHED",
  version: 1,
  ...overrides,
});

const assignment = (name, overrides = {}) => ({
  paletteId: "pal_1",
  scope: PRIMARY_THEME_SCOPE,
  scopeId: "",
  palette: { id: "pal_1", name, status: "PUBLISHED", version: 3 },
  ...overrides,
});

const option = (overrides = {}) => {
  const tokens = resolvePaletteTokens(EMERALD_PRESET.tokens);
  assert.ok(tokens.ok, "Emerald preset must resolve");
  return {
    key: "preset:emerald",
    paletteId: "pal_emerald",
    name: "Modern Green",
    description: "",
    kind: "PRESET",
    tokens: tokens.tokens,
    status: "PUBLISHED",
    isDefault: false,
    ...overrides,
  };
};

// ── preset catalog ──────────────────────────────────────────────────────────

test("the catalog ships exactly the seven brief-mandated palettes", () => {
  assert.equal(PALETTE_PRESETS.length, 7);
  assert.deepEqual(
    PALETTE_PRESETS.map((p) => p.name),
    [
      "FinixMart Default Blue",
      "Modern Green",
      "Elegant Purple",
      "Ocean Blue",
      "Warm Orange",
      "Minimal Neutral",
      "Professional Dark",
    ],
  );
});

test("every preset resolves to a complete token set", () => {
  for (const preset of PALETTE_PRESETS) {
    const r = resolvePaletteTokens(preset.tokens);
    assert.ok(r.ok, `${preset.name} must resolve`);
    for (const [token] of TOKEN_TO_CSS_VAR) {
      assert.equal(typeof r.tokens[token], "string", `${preset.name} is missing ${token}`);
    }
  }
});

test("the default palette is the exact production hex set", () => {
  const expected = {
    background: "#F5F8FC",
    card: "#FFFFFF",
    primary: "#2495E8",
    primaryHover: "#1677C8",
    primaryTint: "#E9F2FC",
    text: "#172B45",
    textSecondary: "#71839A",
    border: "#E1EAF3",
    success: "#16A36A",
    warning: "#E9A23B",
    danger: "#E05252",
  };
  for (const [token, value] of Object.entries(expected)) {
    assert.equal(NEUTRAL_PRESET.tokens[token], value, `default ${token} must stay ${value}`);
  }
});

test("status colors are platform semantics, shared by every light palette", () => {
  const status = ["success", "warning", "danger", "info", "successForeground", "warningForeground", "dangerForeground", "infoForeground"];
  const reference = Object.fromEntries(status.map((k) => [k, NEUTRAL_PRESET.tokens[k]]));
  for (const preset of [EMERALD_PRESET, ORANGE_PRESET, PURPLE_PRESET, OCEAN_PRESET, NEUTRAL_GRAY_PRESET]) {
    for (const key of status) {
      assert.equal(preset.tokens[key], reference[key], `${preset.name}.${key} must match the shared status color`);
    }
  }
});

test("Professional Dark keeps the status HUE family but lifts it for contrast", () => {
  // Documented exception: a status color is platform-owned, not brand, so it
  // may never be re-tinted by a brand decision — but on a navy canvas the same
  // hex would be unreadable, so the dark palette ships lightened steps of the
  // SAME hues (green/amber/red/blue), with dark foregrounds on the light fill.
  const hue = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    if (max === min) return "gray";
    const d = max - min;
    const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? ((b - r) / d + 2) : ((r - g) / d + 4);
    return Math.round(h * 60 / 30) % 12; // 30° buckets: 12 families
  };
  const pairs = [
    ["success", "#16A36A"],
    ["warning", "#E9A23B"],
    ["danger", "#E05252"],
    ["info", "#2495E8"],
  ];
  for (const [key, light] of pairs) {
    const dark = DARK_PRESET.tokens[key];
    assert.equal(hue(dark), hue(light), `dark ${key} must stay in the same hue family (got ${dark} vs ${light})`);
    assert.notEqual(dark, light, `dark ${key} must be a lifted step, not the light value`);
  }
});

test("each brand preset has a distinct primary", () => {
  const primaries = PALETTE_PRESETS.map((p) => p.tokens.primary.toLowerCase());
  assert.equal(new Set(primaries).size, primaries.length, "two presets share a primary color");
});

// ── name ↔ preset id ────────────────────────────────────────────────────────

test("preset names and legacy seeded names map to the same preset", () => {
  assert.equal(presetIdFromName("FinixMart Default Blue"), "neutral");
  assert.equal(presetIdFromName("Neutral"), "neutral", "Part-1 seeded name must still match");
  assert.equal(presetIdFromName("Modern Green"), "emerald");
  assert.equal(presetIdFromName("Emerald"), "emerald");
  assert.equal(presetIdFromName("Warm Orange"), "orange");
  assert.equal(presetIdFromName("Orange"), "orange");
  assert.equal(presetIdFromName("Elegant Purple"), "purple");
  assert.equal(presetIdFromName("Ocean Blue"), "ocean");
  assert.equal(presetIdFromName("Minimal Neutral"), "neutralGray");
  assert.equal(presetIdFromName("Professional Dark"), "dark");
});

test("name matching is case- and whitespace-insensitive", () => {
  assert.equal(presetIdFromName("  modern   green "), "emerald");
  assert.equal(presetIdFromName("PROFESSIONAL DARK"), "dark");
});

test("custom palette names never resolve to a preset", () => {
  for (const name of ["", null, undefined, "My Brand", "Sunset 2026"]) {
    assert.equal(presetIdFromName(name), null, `${String(name)} must not resolve`);
    assert.equal(presetFromName(name), null);
  }
  assert.equal(isDefaultPaletteName("My Brand"), false);
});

test("only the default palette name counts as default", () => {
  assert.equal(isDefaultPaletteName("FinixMart Default Blue"), true);
  assert.equal(isDefaultPaletteName("Neutral"), true);
  assert.equal(isDefaultPaletteName("Modern Green"), false);
});

// ── selector options ────────────────────────────────────────────────────────

test("presets come first in display order, custom palettes after", () => {
  const options = buildPaletteOptions([row({ id: "c1", name: "Sunset" })], PALETTE_PRESETS);
  assert.equal(options.length, 8);
  assert.deepEqual(options.slice(0, 7).map((o) => o.name), PALETTE_PRESETS.map((p) => p.name));
  assert.equal(options[7].name, "Sunset");
  assert.equal(options[7].kind, "CUSTOM");
});

test("a preset row is matched by name, not by id", () => {
  const options = buildPaletteOptions(
    [row({ id: "pal_seeded", name: "Emerald", kind: "PRESET", status: "PUBLISHED" })],
    PALETTE_PRESETS,
  );
  const emerald = options.find((o) => o.name === "Modern Green");
  assert.equal(emerald.paletteId, "pal_seeded", "seeded row must be reused");
  assert.equal(emerald.key, "preset:emerald");
});

test("presets without a seeded row still appear (paletteId empty)", () => {
  const options = buildPaletteOptions([], PALETTE_PRESETS);
  assert.equal(options.length, 7);
  assert.ok(options.every((o) => o.paletteId === ""));
  assert.ok(options.every((o) => o.status === "PUBLISHED"));
});

test("archived custom palettes are hidden; preset rows are never treated as custom", () => {
  const options = buildPaletteOptions(
    [
      row({ id: "c_arch", name: "Old Look", status: "ARCHIVED" }),
      row({ id: "c_live", name: "Sunset", status: "PUBLISHED" }),
      row({ id: "p_em", name: "Modern Green", kind: "PRESET" }),
    ],
    PALETTE_PRESETS,
  );
  assert.equal(options.find((o) => o.name === "Old Look"), undefined);
  assert.ok(options.find((o) => o.name === "Sunset"));
  assert.equal(options.filter((o) => o.name === "Modern Green").length, 1, "no duplicate preset entry");
});

test("exactly one option is flagged as the default", () => {
  const options = buildPaletteOptions([], PALETTE_PRESETS);
  const defaults = options.filter((o) => o.isDefault);
  assert.equal(defaults.length, 1);
  assert.equal(defaults[0].name, "FinixMart Default Blue");
});

test("custom options carry resolved placeholder tokens so swatch rendering is total", () => {
  const options = buildPaletteOptions([row({ id: "c1", name: "Sunset" })], PALETTE_PRESETS);
  const custom = options.find((o) => o.kind === "CUSTOM");
  assert.equal(typeof custom.tokens.primary, "string");
  assert.equal(custom.description, "Custom palette", "null description gets a fallback");
});

// ── active state ────────────────────────────────────────────────────────────

test("no assignment means the default palette is active", () => {
  const state = describeGlobalPalette([]);
  assert.equal(state.assignment, null);
  assert.equal(state.isDefault, true);
  assert.equal(state.name, "FinixMart Default Blue");
  assert.equal(state.presetId, "neutral");
});

test("only the global (scopeId '') assignment defines the active palette", () => {
  const assignments = [
    assignment("Modern Green", { scope: "VENDOR_STOREFRONT", scopeId: "vendor_1", paletteId: "pal_vendor" }),
    assignment("Elegant Purple", { paletteId: "pal_purple", palette: { id: "pal_purple", name: "Elegant Purple", status: "PUBLISHED", version: 1 } }),
  ];
  const state = describeGlobalPalette(assignments);
  assert.equal(state.name, "Elegant Purple");
  assert.equal(state.isDefault, false);
  assert.equal(state.presetId, "purple");
  assert.equal(findGlobalAssignment(assignments)?.paletteId, "pal_purple");
});

test("an assignment to the default palette is still 'default'", () => {
  const state = describeGlobalPalette([assignment("FinixMart Default Blue")]);
  assert.equal(state.isDefault, true);
  assert.equal(state.presetId, "neutral");
});

test("an assignment to a custom palette has no preset id", () => {
  const state = describeGlobalPalette([assignment("Sunset")]);
  assert.equal(state.presetId, null);
  assert.equal(state.isDefault, false);
});

test("isOptionActive compares against the assigned row", () => {
  const options = buildPaletteOptions(
    [row({ id: "pal_emerald", name: "Modern Green", kind: "PRESET" })],
    PALETTE_PRESETS,
  );
  const emerald = options.find((o) => o.name === "Modern Green");
  const other = options.find((o) => o.name === "Ocean Blue");
  const active = describeGlobalPalette([
    assignment("Modern Green", { paletteId: "pal_emerald", palette: { id: "pal_emerald", name: "Modern Green", status: "PUBLISHED", version: 2 } }),
  ]);
  assert.equal(isOptionActive(emerald, active), true);
  assert.equal(isOptionActive(other, active), false);
});

test("with no assignment only the default option reads as active", () => {
  const options = buildPaletteOptions([], PALETTE_PRESETS);
  const state = describeGlobalPalette([]);
  assert.deepEqual(options.filter((o) => isOptionActive(o, state)).map((o) => o.name), ["FinixMart Default Blue"]);
});

// ── apply plan ──────────────────────────────────────────────────────────────

test("the global scope list covers storefront + every dashboard, never vendor storefront", () => {
  assert.deepEqual([...GLOBAL_THEME_SCOPES], [
    "PLATFORM_WEBSITE",
    "ADMIN_DASHBOARD",
    "VENDOR_DASHBOARD",
    "CUSTOMER_DEFAULT",
  ]);
  assert.ok(!GLOBAL_THEME_SCOPES.includes("VENDOR_STOREFRONT"), "vendor branding must not be overwritten");
});

test("applying a published palette is one assign per global scope, nothing else", () => {
  const plan = buildApplyPlan(option());
  assert.equal(plan.paletteId, "pal_emerald");
  assert.equal(plan.steps.length, GLOBAL_THEME_SCOPES.length);
  assert.ok(plan.steps.every((s) => s.kind === "assign"));
  assert.deepEqual(plan.steps.map((s) => s.scope), [...GLOBAL_THEME_SCOPES]);
  assert.ok(plan.steps.every((s) => s.paletteId === "pal_emerald"));
});

test("applying a draft publishes it before assigning", () => {
  const plan = buildApplyPlan(option({ status: "DRAFT" }));
  assert.equal(plan.steps[0].kind, "publish");
  assert.equal(plan.steps[0].paletteId, "pal_emerald");
  assert.equal(plan.steps.length, 1 + GLOBAL_THEME_SCOPES.length);
  assert.ok(plan.steps.slice(1).every((s) => s.kind === "assign"));
});

test("the confirm summary names the palette and the scope of the change", () => {
  const plan = buildApplyPlan(option());
  assert.ok(plan.summary.includes("Modern Green"));
  assert.ok(/storefront/i.test(plan.summary) && /dashboard/i.test(plan.summary));
});

test("applying a palette with no seeded row fails loudly instead of silently no-oping", () => {
  assert.throws(() => buildApplyPlan(option({ paletteId: "" })), /no row yet/i);
});

// ── reset plan ──────────────────────────────────────────────────────────────

test("the default row is found by name, including the legacy 'Neutral' name", () => {
  const palettes = [
    row({ id: "p_em", name: "Modern Green", kind: "PRESET" }),
    row({ id: "p_def", name: "FinixMart Default Blue", kind: "PRESET" }),
  ];
  assert.equal(findDefaultPaletteRow(palettes)?.id, "p_def");
  assert.equal(findDefaultPaletteRow([row({ id: "p_old", name: "Neutral", kind: "PRESET" })])?.id, "p_old");
  assert.equal(findDefaultPaletteRow([row({ id: "c1", name: "Sunset" })]), null);
});

test("reset restores the default tokens and re-applies them to every global scope", () => {
  const plan = buildResetPlan(row({ id: "p_def", name: "FinixMart Default Blue", kind: "PRESET" }));
  assert.equal(plan.paletteId, "p_def");
  assert.equal(plan.steps[0].kind, "publish", "restore-default must run first");
  assert.deepEqual(plan.steps.slice(1).map((s) => s.scope), [...GLOBAL_THEME_SCOPES]);
  assert.ok(plan.steps.slice(1).every((s) => s.kind === "assign" && s.paletteId === "p_def"));
});

test("reset copy promises no design changes", () => {
  const plan = buildResetPlan(row({ id: "p_def", name: "FinixMart Default Blue", kind: "PRESET" }));
  assert.ok(/layout, typography and component designs are not changed/i.test(plan.summary));
});

// ── root CSS ────────────────────────────────────────────────────────────────

test("the default palette emits no CSS (globals.css already carries it)", () => {
  const tokens = resolvePaletteTokens(NEUTRAL_PRESET.tokens);
  assert.ok(tokens.ok);
  assert.equal(buildGlobalPaletteCss(tokens.tokens, true), "");
});

test("a non-default palette emits exactly one :root rule", () => {
  const tokens = resolvePaletteTokens(EMERALD_PRESET.tokens);
  assert.ok(tokens.ok);
  const css = buildGlobalPaletteCss(tokens.tokens, false);
  assert.ok(css.startsWith(":root {"));
  assert.equal(css.match(/\{/g).length, 1, "only the :root rule");
  assert.ok(!css.includes(".dark"), "dark variants are out of scope for the global injection");
  assert.ok(css.includes(`--primary: ${tokens.tokens.primary};`));
});

test("every core token and every brand bridge var is emitted", () => {
  const tokens = resolvePaletteTokens(OCEAN_PRESET.tokens);
  assert.ok(tokens.ok);
  const css = buildGlobalPaletteCss(tokens.tokens, false);
  for (const [token, cssVar] of TOKEN_TO_CSS_VAR) {
    assert.ok(css.includes(`${cssVar}:`), `${cssVar} (from ${token}) must be emitted`);
  }
  for (const [name, value] of BRAND_BRIDGE_VARS) {
    assert.ok(css.includes(`${name}: ${value};`), `${name} bridge must be emitted`);
  }
});

test("bridge vars are var() references so they track the injected tokens", () => {
  for (const [name, value] of BRAND_BRIDGE_VARS) {
    assert.ok(/^var\(--[\w-]+\)$/.test(value), `${name} must reference a token var, got ${value}`);
  }
});

test("root CSS is deterministic and injection-safe", () => {
  const tokens = resolvePaletteTokens(DARK_PRESET.tokens);
  assert.ok(tokens.ok);
  const css = buildGlobalPaletteCss(tokens.tokens, false);
  assert.equal(css, buildGlobalPaletteCss(tokens.tokens, false));
  assert.ok(!/url\s*\(|expression\s*\(|<|>|@import|\/\*/i.test(css), "no structural content in emitted CSS");
});

// ── source guards ───────────────────────────────────────────────────────────

test("the root layout is the only palette injection point", () => {
  const layout = src("app/layout.tsx");
  assert.ok(layout.includes('id="fm-global-palette"'), "root layout must mount the palette tag");
  assert.ok(layout.includes("buildGlobalPaletteCss"), "root layout must use the pure builder");

  const page = src("app/page.tsx");
  assert.ok(!page.includes("fm-home-palette"), "homepage must not inject a second palette");
  assert.ok(!page.includes("fm-global-palette"), "homepage must not duplicate the root injection");
});

test("the admin theme surface is the single palette screen", () => {
  const page = src("app/admin-dashboard/@main/themes/page.tsx");
  assert.ok(page.includes("buildApplyPlan"), "must apply via the shared plan builder");
  assert.ok(page.includes("buildResetPlan"), "must reset via the shared plan builder");
  assert.ok(page.includes("GlobalPalettePreview"), "must show a palette preview");
  assert.ok(!page.includes("ColorField"), "individual color inputs must not come back");
  // No per-section color controls: the old surface exposed separate panels for
  // header / navbar / announcement / section colors.
  for (const legacy of ["headerColor", "navbarColor", "announcementColor", "sectionColor"]) {
    assert.ok(!page.includes(legacy), `section-based control ${legacy} must be gone`);
  }
});

test("revalidation exposes a palette scope", () => {
  const revalidate = src("lib/homepage-config/revalidate.ts");
  assert.ok(revalidate.includes('palette: "theme-palette"'), "palette cache tag expected");
  assert.ok(revalidate.includes('scope === "palette"'), "palette scope must be handled");
  const route = src("app/api/revalidate-homepage/route.ts");
  assert.ok(route.includes("palette"), "route must accept the palette scope");
});
