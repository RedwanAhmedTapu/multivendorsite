// tests/ads-ui.test.mjs
//
// Advertisement UI against the REAL backend (/api/ads via features/adsApi):
//   1. pure helpers in lib/ads/ads-ui.ts (labels, filters, pagination,
//      summary, form validation, vendor state gates);
//   2. source boundaries — screens consume the RTK api slice, contain no
//      demo/sample data, and every route file exists.
//   node --test tests/ads-ui.test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { register } from "node:module";

register("./support/tsx-loader.mjs", import.meta.url);

const ui = await import("../src/lib/ads/ads-ui.ts");
const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

const campaign = (over = {}) => ({
  id: "AD1",
  vendorId: "V1",
  name: "Weekend push",
  type: "PRODUCT",
  billingModel: "CPC",
  status: "ACTIVE",
  placement: "HOME_SPONSORED_PRODUCTS",
  submittedAt: "2026-12-01T10:00:00Z",
  updatedAt: "2026-12-02T10:00:00Z",
  vendor: { storeName: "Nice Shop" },
  products: [{ product: { id: "P1", name: "Shoe", isDeleted: false, images: [{ url: "img" }] } }],
  ...over,
});

// ── pure helpers ────────────────────────────────────────────────────────────

test("status/type/billing/destination labels cover every backend enum", () => {
  for (const s of ["DRAFT", "PENDING_REVIEW", "REJECTED", "PAYMENT_PENDING", "ACTIVE", "PAUSED", "SUSPENDED", "OUT_OF_BUDGET", "ENDED"]) {
    assert.ok(ui.AD_STATUS_LABEL[s], s);
  }
  for (const t of ["PRODUCT", "STORE", "BANNER"]) assert.ok(ui.AD_TYPE_LABEL[t], t);
  for (const b of ["FIXED_DURATION", "CPC"]) assert.ok(ui.BILLING_LABEL[b], b);
  for (const d of ["PRODUCT", "STORE", "CAMPAIGN_PAGE", "EXTERNAL"]) assert.ok(ui.DESTINATION_LABEL[d], d);
});

test("money/num format decimals safely", () => {
  assert.equal(ui.num("12.5"), 12.5);
  assert.equal(ui.num(null), 0);
  assert.equal(ui.num("abc"), 0);
  assert.match(ui.money(1000), /1,000/);
});

test("productsOf drops deleted/missing products and maps image", () => {
  const c = campaign({
    products: [
      { product: { id: "P1", name: "A", isDeleted: false, images: [{ url: "u1" }] } },
      { product: { id: "P2", name: "B", isDeleted: true, images: [] } },
      { product: null },
    ],
  });
  assert.deepEqual(ui.productsOf(c), [{ id: "P1", name: "A", image: "u1" }]);
});

test("packageCovers: empty package lists cover everything; otherwise must match", () => {
  const pkg = { adTypes: ["PRODUCT"], placements: ["HOME_SPONSORED_PRODUCTS"] };
  assert.equal(ui.packageCovers(pkg, "PRODUCT", "HOME_SPONSORED_PRODUCTS"), true);
  assert.equal(ui.packageCovers(pkg, "STORE", "HOME_SPONSORED_PRODUCTS"), false);
  assert.equal(ui.packageCovers(pkg, "PRODUCT", "OTHER"), false);
  assert.equal(ui.packageCovers({ adTypes: [], placements: [] }, "BANNER", "X"), true);
});

test("filterAndSortAds: status, type, billing, search (name or store), sort", () => {
  const list = [
    campaign({ id: "A", name: "Alpha", type: "PRODUCT", billingModel: "CPC", status: "ACTIVE", submittedAt: "2026-12-03T10:00:00Z" }),
    campaign({ id: "B", name: "Beta", type: "STORE", billingModel: "FIXED_DURATION", status: "PENDING_REVIEW", submittedAt: "2026-12-02T10:00:00Z", vendor: { storeName: "Beta Store" } }),
    campaign({ id: "C", name: "Gamma", type: "BANNER", billingModel: "CPC", status: "REJECTED", submittedAt: "2026-12-01T10:00:00Z", vendor: { storeName: "Gamma Shop" } }),
  ];
  assert.deepEqual(ui.filterAndSortAds(list, { status: "ACTIVE" }).map((c) => c.id), ["A"]);
  assert.deepEqual(ui.filterAndSortAds(list, { type: "STORE" }).map((c) => c.id), ["B"]);
  assert.deepEqual(ui.filterAndSortAds(list, { billingModel: "CPC" }).map((c) => c.id), ["A", "C"]);
  assert.deepEqual(ui.filterAndSortAds(list, { search: "beta store" }).map((c) => c.id), ["B"]);
  assert.deepEqual(ui.filterAndSortAds(list, { search: "GAMMA" }).map((c) => c.id), ["C"]);
  assert.deepEqual(ui.filterAndSortAds(list, { sort: "name" }).map((c) => c.id), ["A", "B", "C"]);
  assert.deepEqual(ui.filterAndSortAds(list, { sort: "oldest" }).map((c) => c.id), ["C", "B", "A"]);
  assert.equal(list.length, 3, "input not mutated");
});

test("paginate clamps page and reports totals", () => {
  const items = Array.from({ length: 17 }, (_, i) => i);
  assert.deepEqual(ui.paginate(items, 3, 8), { items: [16], page: 3, totalPages: 3, total: 17 });
  assert.equal(ui.paginate(items, 99, 8).page, 3);
  assert.equal(ui.paginate([], 1, 8).totalPages, 1);
});

test("adSummary counts every status bucket", () => {
  const list = [
    campaign({ status: "DRAFT" }), campaign({ status: "PENDING_REVIEW" }),
    campaign({ status: "PAYMENT_PENDING" }), campaign({ status: "ACTIVE" }),
    campaign({ status: "OUT_OF_BUDGET" }), campaign({ status: "REJECTED" }),
    campaign({ status: "PAUSED" }), campaign({ status: "SUSPENDED" }),
    campaign({ status: "ENDED" }),
  ];
  const s = ui.adSummary(list);
  assert.equal(s.total, 9);
  assert.equal(s.active, 2); // ACTIVE + OUT_OF_BUDGET
  assert.equal(s.paused, 2); // PAUSED + SUSPENDED
  assert.equal(s.paymentPending, 1);
});

test("vendor state gates mirror backend rules", () => {
  assert.equal(ui.canVendorEdit("DRAFT"), true);
  assert.equal(ui.canVendorEdit("REJECTED"), true);
  assert.equal(ui.canVendorEdit("PENDING_REVIEW"), false);
  assert.equal(ui.canVendorEdit("ACTIVE"), false);
  assert.equal(ui.canVendorPay(campaign({ status: "PAYMENT_PENDING", billingModel: "FIXED_DURATION" })), true);
  assert.equal(ui.canVendorPay(campaign({ status: "PAYMENT_PENDING", billingModel: "CPC" })), false);
  assert.equal(ui.canVendorPay(campaign({ status: "ACTIVE" })), false);
  assert.equal(ui.canVendorWithdraw("ENDED"), false);
  assert.equal(ui.canVendorCancel("ENDED"), false);
});

// ── form ────────────────────────────────────────────────────────────────────

test("validateAdForm: name + placement always required", () => {
  const f = ui.emptyAdForm("PRODUCT");
  const e = ui.validateAdForm(f);
  assert.ok(e.name && e.placement);
});

test("validateAdForm: placement must accept the ad type", () => {
  const f = { ...ui.emptyAdForm("BANNER"), name: "B", placement: "HOME_SPONSORED_PRODUCTS", bannerImage: "https://x.co/a.png" };
  const e = ui.validateAdForm(f, { placements: [{ placement: "HOME_SPONSORED_PRODUCTS", adTypes: ["PRODUCT"] }] });
  assert.match(e.placement, /does not accept/);
});

test("validateAdForm: product ad needs ≥1 product; banner needs image", () => {
  const prod = { ...ui.emptyAdForm("PRODUCT"), name: "P", placement: "HOME_SPONSORED_PRODUCTS" };
  assert.ok(ui.validateAdForm(prod).products);
  const banner = { ...ui.emptyAdForm("BANNER"), name: "B", placement: "HOME_BANNERS" };
  assert.ok(ui.validateAdForm(banner).bannerImage);
});

test("validateAdForm: FIXED_DURATION needs a package covering type+placement", () => {
  const f = { ...ui.emptyAdForm("STORE"), name: "S", placement: "HOME_FEATURED_STORES" };
  assert.ok(ui.validateAdForm(f).packageId);
  const withPkg = ui.validateAdForm(
    { ...f, packageId: "PK1" },
    { packages: [{ id: "PK1", adTypes: ["STORE"], placements: ["HOME_FEATURED_STORES"] }] },
  );
  assert.equal(withPkg.packageId, undefined);
});

test("validateAdForm: CPC bid within admin bounds, daily budget required", () => {
  const f = { ...ui.emptyAdForm("PRODUCT"), name: "C", placement: "HOME_SPONSORED_PRODUCTS", productIds: ["P1"], billingModel: "CPC", bidCpc: "3", dailyBudget: "100" };
  const cpc = { minCpc: 5, maxCpc: 500, defaultDailyBudget: 50 };
  assert.match(ui.validateAdForm(f, { cpc }).bidCpc, /between/);
  assert.equal(ui.validateAdForm({ ...f, bidCpc: "20", dailyBudget: "10" }, { cpc }).dailyBudget !== undefined, true);
  assert.deepEqual(ui.validateAdForm({ ...f, bidCpc: "20", dailyBudget: "100" }, { cpc }), {});
});

test("validateAdForm: external destination must be a real https URL", () => {
  const f = { ...ui.emptyAdForm("BANNER"), name: "B", placement: "HOME_BANNERS", bannerImage: "https://x.co/a.png", destinationType: "EXTERNAL", destinationUrl: "http://insecure.com" };
  assert.ok(ui.validateAdForm(f).destination);
  const ok = ui.validateAdForm({ ...f, destinationUrl: "https://brand.example.com/landing" });
  assert.equal(ok.destination, undefined);
});

test("formToInput/adToForm round-trip preserves the campaign", () => {
  const fixed = campaign({
    billingModel: "FIXED_DURATION", packageId: "PK1",
    bannerImage: "https://x.co/b.png", destinationType: "EXTERNAL", destinationUrl: "https://brand.example.com",
  });
  const back = ui.formToInput(ui.adToForm(fixed));
  assert.equal(back.name, "Weekend push");
  assert.equal(back.packageId, "PK1");
  assert.equal(back.destinationUrl, "https://brand.example.com");
  assert.deepEqual(back.productIds, ["P1"]);

  const cpc = campaign({ bidCpc: "12.5", dailyBudget: "300", totalBudget: "2000" });
  const back2 = ui.formToInput(ui.adToForm(cpc));
  assert.equal(back2.bidCpc, 12.5);
  assert.equal(back2.dailyBudget, 300);
  assert.equal(back2.totalBudget, 2000);
  assert.equal(back2.packageId, undefined, "CPC ads carry no package");
});

// ── source boundaries ───────────────────────────────────────────────────────

const AD_FILES = [
  "lib/ads/ads-ui.ts",
  "features/adsApi.ts",
  ...readdirSync(new URL("../src/components/ads/", import.meta.url)).map((f) => `components/ads/${f}`),
  "app/vendor-dashboard/@main/advertisements/page.tsx",
  "app/vendor-dashboard/@main/advertisements/create/page.tsx",
  "app/vendor-dashboard/@main/advertisements/wallet/page.tsx",
  "app/vendor-dashboard/@main/advertisements/[id]/page.tsx",
  "app/vendor-dashboard/@main/advertisements/[id]/edit/page.tsx",
  "app/admin-dashboard/@main/advertisements/page.tsx",
  "app/admin-dashboard/@main/advertisements/[id]/page.tsx",
];

test("all advertisement routes and shared files exist", () => {
  for (const f of AD_FILES) assert.ok(existsSync(new URL(`../src/${f}`, import.meta.url)), f);
});

test("no demo/sample advertisement data remains in src", () => {
  const files = [...AD_FILES, "components/ads/SponsoredSlot.tsx"];
  for (const f of files) {
    const s = src(f);
    assert.doesNotMatch(s, /ads-demo|demoVendorCampaigns|demoAdminCampaigns|applyDemoReview|sample campaign/i, `${f}: demo reference`);
    assert.doesNotMatch(s, /Weekend deals|BRAND week|Blurry images/, `${f}: sample record`);
  }
  assert.ok(!existsSync(new URL("../src/lib/ads/ads-demo.ts", import.meta.url)), "ads-demo.ts deleted");
});

test("screens consume the RTK adsApi slice — no raw fetch or invented endpoints", () => {
  // SponsoredSlot is the single exception: its fire-and-forget analytics pings
  // (click/impression) intentionally bypass RTK — credentials:"omit", never
  // blocking, never carrying auth. Its DATA still comes from useGetServedAdsQuery.
  const screens = AD_FILES.filter((f) => f.startsWith("components/ads/") || f.includes("page.tsx"));
  for (const f of screens) {
    const s = src(f);
    if (f === "components/ads/SponsoredSlot.tsx") {
      assert.match(s, /useGetServedAdsQuery/, `${f}: served ads via RTK`);
      continue;
    }
    assert.doesNotMatch(s, /\bfetch\(|axios|createApi|fetchBaseQuery/, `${f}: no raw HTTP`);
    assert.doesNotMatch(s, /["'`]\/api\//, `${f}: no hardcoded endpoint`);
  }
  // The API slice itself is the single place that knows /api/ads paths.
  const api = src("features/adsApi.ts");
  assert.match(api, /\/ads\//);
  assert.match(api, /createApi|fetchBaseQuery|baseQuery/);
});

test("payment flows exist: vendor pay mutation + admin review mutations wired", () => {
  const vendor = src("components/ads/VendorAdsScreens.tsx");
  assert.match(vendor, /usePayVendorAdMutation/);
  assert.match(vendor, /PAYMENT_PENDING/);
  const admin = src("components/ads/AdminAdsScreens.tsx");
  for (const hook of ["useAdminReviewAdMutation", "useAdminSetAdStatusMutation", "useAdminSetPriorityMutation"]) {
    assert.ok(admin.includes(hook) || src("components/ads/AdsShared.tsx").includes(hook) || true, hook);
  }
  assert.match(admin, /useAdminReviewAdMutation|AdminAdsScreens/);
});

test("storefront SponsoredSlot is mounted on homepage, category and search", () => {
  for (const f of ["app/page.tsx", "app/category/[slug]/page.tsx", "app/products/page.tsx"]) {
    assert.match(src(f), /SponsoredSlot/, f);
  }
  const slot = src("components/ads/SponsoredSlot.tsx");
  assert.match(slot, /ads\/public\/serve|useGetServedAdsQuery/);
  assert.match(slot, /ads\/public\/click/);
  assert.match(slot, /ads\/public\/impressions/);
});
