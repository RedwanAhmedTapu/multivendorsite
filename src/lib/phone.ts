/**
 * Canonical Bangladesh mobile number handling — single source of truth for
 * the storefront. Mirrors multivendorbackend/src/lib/phone.ts exactly so the
 * client and server agree on what is a valid BD mobile.
 *
 * Canonical stored/submitted form: 01[3-9]XXXXXXXX (11 digits, trunk 0).
 * Accepted inputs: 1XXXXXXXXX, 01XXXXXXXXX, +8801XXXXXXXXX, 8801XXXXXXXXX,
 * with harmless spaces, hyphens and parentheses.
 * Never truncates, never invents digits, never accepts malformed prefixes.
 */

const BD_CANONICAL_RE = /^01[3-9]\d{8}$/;
const BD_NSN_RE = /^1[3-9]\d{8}$/;

/** Normalize a user-supplied phone to canonical `01XXXXXXXXX`, or null. */
export function normalizeBdPhone(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  // Strip everything that is not a digit or a leading "+".
  let v = raw.trim().replace(/[\s\-()]/g, "");
  v = v.replace(/^\+/, "");
  if (!/^\d+$/.test(v)) return null;
  // International prefix: 880… → local 0…
  if (v.startsWith("880") && v.length === 13) v = `0${v.slice(3)}`;
  // 10-digit NSN → prepend trunk 0
  if (BD_NSN_RE.test(v)) v = `0${v}`;
  return BD_CANONICAL_RE.test(v) ? v : null;
}

/** True when the input normalizes to a canonical BD mobile. */
export function isValidBdPhone(raw: string | null | undefined): boolean {
  return normalizeBdPhone(raw) !== null;
}

/** Throwing variant for form submit boundaries that must reject bad input. */
export function requireBdPhone(raw: string | null | undefined, field = "phone"): string {
  const normalized = normalizeBdPhone(raw);
  if (!normalized) {
    throw new Error(`${field} must be a valid Bangladeshi mobile number (01XXXXXXXXX)`);
  }
  return normalized;
}

/**
 * Filter raw phone-input keystrokes/paste to digits only. Does NOT truncate —
 * the normalizer is the authority on validity; inputs cap length separately.
 */
export function digitsOnly(input: string): string {
  return input.replace(/\D/g, "");
}
