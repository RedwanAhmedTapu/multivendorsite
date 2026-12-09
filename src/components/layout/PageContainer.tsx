// components/layout/PageContainer.tsx
//
// Server-safe horizontal page gutter for the published spacing grid. It is a
// plain block wrapper — safe to render from server components — that adds
// `padding-inline: var(--fm-grid-page-x, 0px)`:
//
//   • var defined   → admin-configured pagePaddingX applies (responsive via
//                     the media-query rules emitted by gridCssVars)
//   • var missing   → 0px, i.e. pixel-identical to having no wrapper padding
//
// Only the theme-driven homepage path mounts this (LayoutProvider); other
// pages keep their existing containers and can opt in later. Per-element
// containers that should REPLACE their own padding instead of adding to it
// opt in with `data-fm-page-x` (see lib/storefront-home/spacing.ts).

import type { CSSProperties, ReactNode } from "react";

export default function PageContainer({
  children,
  className,
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      className={className}
      style={{ paddingInline: "var(--fm-grid-page-x, 0px)", ...style }}
    >
      {children}
    </div>
  );
}
