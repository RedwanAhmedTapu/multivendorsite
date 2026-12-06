// lib/storefront-theme/ids.ts
//
// Zod-free id normaliser shared by the header editor, the home (trust strip)
// editor and the suggestion picker. The contract regex is
// /^[a-z0-9][a-z0-9_-]{0,39}$/; ids derived from suggestion keys (`cat:<id>`)
// or free text must be folded into it before they reach a config.

export const ITEM_ID_MAX = 40;

/**
 * Lowercase, replace every invalid character with "-", collapse repeats, trim
 * the edges, cap the length, fall back to "link", then disambiguate against
 * ids already taken (-2, -3, …). Valid ids come back unchanged.
 */
export function normalizeItemId(raw: string, taken: Iterable<string> = []): string {
  const used = new Set(taken);
  let base = String(raw ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[-_]+/, "")
    .slice(0, ITEM_ID_MAX)
    .replace(/[-_]+$/, "");
  if (!base) base = "link";
  let candidate = base;
  for (let n = 2; used.has(candidate); n++) {
    const suffix = `-${n}`;
    candidate = `${base.slice(0, ITEM_ID_MAX - suffix.length).replace(/[-_]+$/, "")}${suffix}`;
  }
  return candidate;
}
