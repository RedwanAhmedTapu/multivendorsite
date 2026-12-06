// node --test tests/ — admin payout list envelopes.
//   /admin/payouts/batches answers { rows, total, page, pageSize } while
//   /admin/payouts/items answers { items, total, page, pageSize }. Every list
//   view must read the payload through pageRows() so a shape change (or a
//   paginated payload reaching a view that expected an array) can never turn
//   into "x.filter is not a function" at runtime.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pageRows } from "../src/lib/billing/format.ts";

const read = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
const api = read("features/billingApi.ts");
const sections = read("components/admin-payouts/PayoutSections.tsx");

test("pageRows reads the batches { rows, total } envelope", () => {
  const out = pageRows({ data: { rows: [{ id: "b1" }, { id: "b2" }], total: 7, page: 1, pageSize: 2 } });
  assert.deepEqual(out.rows.map((r) => r.id), ["b1", "b2"]);
  assert.equal(out.total, 7, "total counts every match, not just the page");
});

test("pageRows reads the items { items, total } envelope", () => {
  const out = pageRows({ data: { items: [{ id: "i1" }], total: 1, page: 1, pageSize: 25 } });
  assert.deepEqual(out.rows.map((r) => r.id), ["i1"]);
  assert.equal(out.total, 1);
});

test("pageRows tolerates a bare array, a missing payload and junk", () => {
  assert.deepEqual(pageRows({ data: [{ id: "x" }] }).rows, [{ id: "x" }]);
  assert.deepEqual(pageRows(undefined), { rows: [], total: 0 });
  assert.deepEqual(pageRows({ data: null }), { rows: [], total: 0 });
  assert.deepEqual(pageRows({ data: { total: 3 } }), { rows: [], total: 3 });
  assert.deepEqual(pageRows({ data: { rows: "nope" } }).rows, []);
});

test("batches endpoint is typed as the paginated envelope, and both list views go through pageRows", () => {
  assert.match(api, /payoutBatches: b\.query<Ok<PagedRows<PayoutBatch>>/);
  assert.match(sections, /const \{ rows: all, total \} = pageRows<PayoutBatch>\(data\);/);
  assert.match(sections, /pageRows<PayoutItem>\(data\)/);
  assert.doesNotMatch(sections, /const all = data\?\.data/, "batches must not treat the envelope as the array");
});
