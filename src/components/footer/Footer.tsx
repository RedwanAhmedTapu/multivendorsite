// src/components/footer/Footer.tsx
//
// Footer dispatcher. Resolves the footer settings ONCE (visibility, ordering,
// social + contact normalisation) and hands the result to one of three designs:
//
//   structured (standard)  → layout_1 default
//   editorial              → layout_2 default
//   signature              → layout_3 default
//
// The design is chosen by the `variant` stored on the footer settings row, so
// the admin can assign any design to any layout. Colours come exclusively from
// the global palette tokens (see app/layout.tsx) — the footer has no palette of
// its own.
"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useGetFooterSettingsQuery } from "@/features/footerSettingsApi";
import type { ContainerWidth, HomeLayout } from "@/lib/storefront-theme/model";
import {
  collectContactLines,
  collectSocialLinks,
  resolveFooterDesign,
  visibleColumns,
  visibleSections,
} from "./footer-designs";
import StructuredFooter from "./designs/StructuredFooter";
import EditorialFooter from "./designs/EditorialFooter";
import SignatureFooter from "./designs/SignatureFooter";
import type { FooterDesignProps } from "./designs/types";

const DESIGNS = {
  standard: StructuredFooter,
  editorial: EditorialFooter,
  signature: SignatureFooter,
} as const;

const Footer = ({
  containerWidth,
  layoutId,
}: { containerWidth?: ContainerWidth; layoutId?: HomeLayout } = {}) => {
  const { data, isLoading, error } = useGetFooterSettingsQuery();
  const settings = data?.data;

  if (isLoading) {
    return (
      <footer className="bg-card">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6 lg:px-8">
          <div className="h-3 w-40 animate-pulse rounded bg-muted" />
          <div className="mt-6 grid grid-cols-2 gap-6 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="space-y-3">
                <div className="h-2.5 w-20 animate-pulse rounded bg-muted" />
                <div className="h-2 w-full animate-pulse rounded bg-muted/70" />
                <div className="h-2 w-4/5 animate-pulse rounded bg-muted/70" />
                <div className="h-2 w-3/5 animate-pulse rounded bg-muted/70" />
              </div>
            ))}
          </div>
        </div>
      </footer>
    );
  }

  // Fail soft: a broken footer payload must never take the page down, and a
  // silent empty footer looks like a bug — show a minimal, honest fallback.
  if (error || !settings) {
    return (
      <footer className="bg-card">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center gap-3 px-4 py-10 text-center md:px-6 lg:px-8">
          <p className="text-[13px] text-muted-foreground">
            We couldn&apos;t load the footer right now.
          </p>
          <Button asChild size="sm" variant="outline">
            <Link href="/help-center">Visit the Help Center</Link>
          </Button>
        </div>
      </footer>
    );
  }

  const design = resolveFooterDesign(settings.variant, layoutId);
  const Design = DESIGNS[design];

  const props: FooterDesignProps = {
    settings,
    columns: visibleColumns(settings.columns ?? []),
    social: collectSocialLinks(settings),
    contact: collectContactLines(settings),
    sections: visibleSections(settings.sectionVisibility),
    containerWidth,
  };

  return <Design {...props} />;
};

export default Footer;
