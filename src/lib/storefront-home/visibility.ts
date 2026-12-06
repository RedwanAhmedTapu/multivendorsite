// lib/storefront-home/visibility.ts
//
// Per-device visibility → static responsive classes shared by every config-
// driven homepage section. Tailwind only generates classes it can see as
// literals, so each combination is a fixed string.
//   mobile = < 768px, tablet = 768–1023px, desktop = ≥ 1024px

import type { SectionVisibility } from "@/lib/storefront-theme/model";

export const VISIBLE_EVERYWHERE: SectionVisibility = { mobile: true, tablet: true, desktop: true };

const FLEX_VISIBILITY: Record<string, string> = {
  "000": "hidden",
  "100": "flex md:hidden",
  "010": "hidden md:flex lg:hidden",
  "001": "hidden lg:flex",
  "110": "flex lg:hidden",
  "101": "flex md:hidden lg:flex",
  "011": "hidden md:flex",
  "111": "",
};

const BLOCK_VISIBILITY: Record<string, string> = {
  "000": "hidden",
  "100": "block md:hidden",
  "010": "hidden md:block lg:hidden",
  "001": "hidden lg:block",
  "110": "block lg:hidden",
  "101": "block md:hidden lg:block",
  "011": "hidden md:block",
  "111": "",
};

export function visibilityClass(visibility: SectionVisibility | undefined, display: "flex" | "block" = "flex"): string {
  const vis = { ...VISIBLE_EVERYWHERE, ...(visibility ?? {}) };
  const key = `${vis.mobile ? 1 : 0}${vis.tablet ? 1 : 0}${vis.desktop ? 1 : 0}`;
  return (display === "block" ? BLOCK_VISIBILITY : FLEX_VISIBILITY)[key];
}
