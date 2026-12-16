// src/utils/navSearch.ts
//
// Shared global-navigation-search index. Built ONLY from the
// permission-filtered sidebar sections each dashboard layout already
// computes (filterSectionsByPermission output), so search results can
// never surface a destination the current user isn't allowed to see.

import type { PermissionAwareSection } from "./permissionNav";

export type NavSearchItem = {
  title: string;
  href: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  /** Nearest meaningful parent (section or parent item) for display. */
  group?: string;
  keywords: string[];
  /** Open result in a new tab (e.g. the POS terminal). */
  openInNewTab?: boolean;
};

/** Extra query words that should also match common phrasings. Keys and
 *  values are matched against the lowercased query / keywords. */
const QUERY_ALIASES: Record<string, string[]> = {
  pay: ["payout", "payment", "wallet"],
  money: ["payout", "earning", "wallet"],
  sell: ["product", "catalog"],
  stock: ["inventory", "product"],
  ad: ["advertisement", "campaign", "promotion"],
  staff: ["employee", "hr", "team"],
  people: ["employee", "customer", "vendor"],
  shop: ["store", "settings"],
  bill: ["invoice", "accounting", "payment"],
  analytics: ["report", "business", "advisor", "stat"],
  coupon: ["offer", "promotion", "discount"],
  deal: ["offer", "promotion"],
  chat: ["message", "support", "live"],
  help: ["support", "contact"],
};

function wordsOf(text: string): string[] {
  return text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
}

function keywordsFor(title: string, parents: (string | undefined)[]): string[] {
  const parts = [title.toLowerCase(), ...wordsOf(title)];
  for (const p of parents) {
    if (!p) continue;
    parts.push(p.toLowerCase(), ...wordsOf(p));
  }
  return [...new Set(parts)];
}

/**
 * Flattens permission-filtered sections into a flat, deduped result list.
 * Items whose resolved href is "#" (empty groups) are dropped — they are
 * not navigable destinations.
 */
export function flattenNavSections(sections: PermissionAwareSection[]): NavSearchItem[] {
  const flat: NavSearchItem[] = [];
  const seen = new Set<string>();

  const push = (item: {
    title: string;
    href: string;
    icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
    group?: string;
    keywords: string[];
    openInNewTab?: boolean;
  }) => {
    if (!item.href || item.href === "#") return;
    const key = `${item.href}|${item.title.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    flat.push({ ...item });
  };

  sections.forEach((section) => {
    section.items.forEach((item) => {
      if (item.subItems && item.subItems.length > 0) {
        // The parent row navigates to its first child; each child is also
        // its own searchable result grouped under the parent title.
        const firstHref = item.subItems.find((s) => s.href && s.href !== "#")?.href;
        if (firstHref) {
          push({
            title: item.title,
            href: firstHref,
            icon: item.icon,
            group: section.title || item.title,
            keywords: keywordsFor(item.title, [section.title, item.title]),
            openInNewTab: item.openInNewTab,
          });
        }
        item.subItems.forEach((sub) => {
          push({
            title: sub.title,
            href: sub.href,
            icon: sub.icon || item.icon,
            group: item.title,
            keywords: keywordsFor(sub.title, [section.title, item.title]),
            openInNewTab: sub.openInNewTab,
          });
        });
      } else {
        push({
          title: item.title,
          href: item.href,
          icon: item.icon,
          group: section.title,
          keywords: keywordsFor(item.title, [section.title]),
          openInNewTab: item.openInNewTab,
        });
      }
    });
  });

  return flat;
}

/** Expands a raw query with alias terms so "pay" also matches "Payouts". */
export function expandQuery(query: string): string[] {
  const q = query.toLowerCase().trim();
  if (!q) return [];
  // Copy — never mutate the shared alias arrays.
  const extra = [...(QUERY_ALIASES[q] ?? [])];
  // Also expand when the query is a prefix of an alias key ("pa" → "pay").
  for (const key of Object.keys(QUERY_ALIASES)) {
    if (key.startsWith(q) || q.startsWith(key)) extra.push(...QUERY_ALIASES[key]);
  }
  return [...new Set([q, ...extra])];
}

/**
 * Scores a nav item against the query. Higher is better:
 * exact title > title prefix > title substring > keyword/alias > word prefix.
 */
export function scoreNavItem(item: NavSearchItem, query: string): number {
  const terms = expandQuery(query);
  if (terms.length === 0) return 0;
  const title = item.title.toLowerCase();
  let best = 0;

  for (const term of terms) {
    if (title === term) best = Math.max(best, 100);
    else if (title.startsWith(term)) best = Math.max(best, 60);
    else if (title.includes(term)) best = Math.max(best, 40);
    else if (item.keywords.some((k) => k.includes(term))) best = Math.max(best, 25);
    else if (wordsOf(item.title).some((w) => w.startsWith(term))) best = Math.max(best, 15);
    else if (item.group && item.group.toLowerCase().includes(term)) best = Math.max(best, 10);
  }
  return best;
}

export function searchNavItems(items: NavSearchItem[], query: string, limit = 10): NavSearchItem[] {
  const q = query.trim();
  if (!q) return [];
  return items
    .map((item) => ({ item, score: scoreNavItem(item, q) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title))
    .slice(0, limit)
    .map((r) => r.item);
}

export type HighlightSegment = { text: string; match: boolean };

/** Splits `text` around the first case-insensitive occurrence of `query`.
 *  Returns the whole string as one non-match segment when there's no hit. */
export function highlightSegments(text: string, query: string): HighlightSegment[] {
  const q = query.trim();
  if (!q) return [{ text, match: false }];
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return [{ text, match: false }];
  return [
    { text: text.slice(0, idx), match: false },
    { text: text.slice(idx, idx + q.length), match: true },
    { text: text.slice(idx + q.length), match: false },
  ].filter((s) => s.text.length > 0);
}
