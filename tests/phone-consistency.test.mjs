// tests/phone-consistency.test.mjs
//
// Phone-consistency regression guards (no rendering):
//   1. pure: src/lib/phone.ts mirrors the backend canonical policy
//      (01[3-9]XXXXXXXX) — accepted inputs, rejections, no truncation;
//   2. source guards: both login UIs submit only the ACTIVE tab's identifier,
//      clear the inactive field on tab switch, send the canonical phone, and
//      no longer truncate input with slice(0, 10);
//   3. source guards: register / address / vendor-register / forgot-password /
//      vendorauth phone inputs use the shared normalizer and inputMode.
//   node --test tests/phone-consistency.test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";

register("./support/tsx-loader.mjs", import.meta.url);
const P = await import("../src/lib/phone.ts");

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

// ---------------------------------------------------------------------------
// 1. shared normalizer — same contract as multivendorbackend/src/lib/phone.ts
// ---------------------------------------------------------------------------

test("normalizeBdPhone: every accepted form → canonical 01XXXXXXXXX", () => {
  const cases = [
    ["1712345678", "01712345678"],   // 10-digit NSN
    ["01712345678", "01712345678"],  // canonical
    ["+8801712345678", "01712345678"],
    ["8801712345678", "01712345678"],
    ["+880 17-1234 5678", "01712345678"],
    ["0171 2345 678", "01712345678"], // wait: this is 11 digits w/ spaces → canonical
    ["  01812345678 ", "01812345678"],
  ];
  for (const [input, expected] of cases) {
    assert.equal(P.normalizeBdPhone(input), expected, `input: ${input}`);
  }
});

test("normalizeBdPhone: the courier-failing 10-digit value normalizes", () => {
  // "1995912718" was stored raw in order_addresses and rejected by Pathao.
  assert.equal(P.normalizeBdPhone("1995912718"), "01995912718");
});

test("normalizeBdPhone: invalid inputs → null (never truncated/invented)", () => {
  for (const bad of [
    "", "   ", "12345", "0171234567",        // too short / incomplete NSN
    "017123456789",                          // 12 digits
    "01123456789",                           // invalid prefix (011…)
    "1012345678",                            // invalid NSN prefix
    "+14155552671",                          // non-BD international
    "abc", "01712345abc", "+", "++8801712345678",
    null, undefined, 123,
  ]) {
    assert.equal(P.normalizeBdPhone(bad), null, `input: ${String(bad)}`);
  }
});

test("isValidBdPhone / requireBdPhone / digitsOnly behave", () => {
  assert.equal(P.isValidBdPhone("01712345678"), true);
  assert.equal(P.isValidBdPhone("0171234567"), false);
  assert.equal(P.requireBdPhone("1712345678"), "01712345678");
  assert.throws(() => P.requireBdPhone("bad"), /01XXXXXXXXX/);
  assert.equal(P.digitsOnly("+880 17-1234 5678"), "8801712345678");
  assert.equal(P.digitsOnly("01712345678"), "01712345678");
});

// ---------------------------------------------------------------------------
// 2. login UIs — modal + page must behave identically
// ---------------------------------------------------------------------------

for (const [name, path] of [
  ["login modal", "components/loginmodal/loginModal.tsx"],
  ["login page", "app/login/page.tsx"],
]) {
  test(`${name}: submits only the active tab's identifier, canonically`, () => {
    const s = src(path);
    // Payload is built from the active tab — no "both fields" guard remains.
    assert.match(s, /email:\s*useEmail \? credentials\.email : undefined/);
    assert.match(s, /phone:\s*canonicalPhone \?\? undefined/);
    assert.match(s, /normalizeBdPhone\(credentials\.phone\)/);
    assert.doesNotMatch(s, /`0\$\{credentials\.phone\}`/, "no manual 0-prepend");
    assert.doesNotMatch(s, /provide either email or phone, but not both/i);
  });

  test(`${name}: tab switch clears the inactive identifier and errors`, () => {
    const s = src(path);
    // Email tab clears phone; phone tab clears email.
    assert.match(s, /setUseEmail\(true\)[\s\S]{0,400}phone:\s*""/);
    assert.match(s, /setUseEmail\(false\)[\s\S]{0,400}email:\s*""/);
    assert.match(s, /setPhoneError\(""\)/);
  });

  test(`${name}: phone input is digits-only, untruncated, numeric keyboard`, () => {
    const s = src(path);
    assert.match(s, /digitsOnly\(value\)/);
    assert.doesNotMatch(s, /slice\(0,\s*10\)/, "silent 10-digit truncation removed");
    assert.match(s, /inputMode="numeric"/);
    assert.match(s, /isValidBdPhone\(numbersOnly\)/);
  });
}

// ---------------------------------------------------------------------------
// 3. registration / addresses / vendor flows
// ---------------------------------------------------------------------------

test("register page: canonical phone sent to register + verify-otp, digits-only input", () => {
  const s = src("app/register/page.tsx");
  assert.match(s, /normalizeBdPhone\(formData\.phone\)/);
  assert.match(s, /phone:\s*canonicalPhone/);
  assert.match(s, /digitsOnly\(value\)/);
  assert.match(s, /inputMode="numeric"/);
});

test("checkout AddressForm: BD validation + canonical submit + digits-only", () => {
  const s = src("components/addressmodalcart/AddressForm.tsx");
  assert.match(s, /isValidBdPhone\(formData\.phone\)/);
  assert.match(s, /phone:\s*normalizeBdPhone\(formData\.phone\) \?\? formData\.phone/);
  assert.match(s, /digitsOnly\(value\)/);
  assert.doesNotMatch(s, /\[\\\+\]\?\[\(\]\?\[0-9\]/, "generic intl regex replaced");
});

test("user-dashboard address page: same contract for add AND edit", () => {
  const s = src("app/user-dashboard/@main/address/page.tsx");
  assert.match(s, /isValidBdPhone\(form\.phone\)/);
  assert.match(s, /phone:\s*normalizeBdPhone\(form\.phone\) \?\? form\.phone/);
  assert.match(s, /name === "phone" \? digitsOnly\(value\)/);
});

test("vendor registration form: canonical OTP payload + digits-only input", () => {
  const s = src("components/vendorregistrationform/VendorRegistrationForm.tsx");
  assert.match(s, /phone:\s*canonicalPhone/);
  assert.match(s, /setPhone\(digitsOnly\(e\.target\.value\)\)/);
  assert.match(s, /inputMode="numeric"/);
});

test("forgot-password modal: canonical payloads + correct +880 display", () => {
  const s = src("components/auth/ForgotPasswordModal.tsx");
  assert.equal((s.match(/canonicalPhone\(\)/g) || []).length >= 3, true,
    "all three phone payloads use the canonical form");
  assert.match(s, /displayPhone\(verifiedPhone\)/, "+880 display strips the trunk 0");
  assert.doesNotMatch(s, /`\+880\$\{verifiedPhone\}`/, "no double-zero display");
});

test("vendorauth: shared normalizer on login/register/verify + no silent truncation", () => {
  const s = src("app/vendorauth/page.tsx");
  assert.match(s, /isValidBdPhone\(phone\)/);
  assert.doesNotMatch(s, /slice\(0,\s*11\)/, "silent truncation removed");
  assert.ok((s.match(/normalizeBdPhone\(fields\.phone\)/g) || []).length >= 3,
    "login, register and verify-otp all send canonical");
});

test("profile phone-change: canonical request + digits-only input", () => {
  const s = src("app/user-dashboard/@main/profile/page.tsx");
  assert.match(s, /requestPhoneChange\(\{ newPhone: canonical \}\)/);
  assert.match(s, /setNewPhone\(digitsOnly\(e\.target\.value\)\)/);
});
