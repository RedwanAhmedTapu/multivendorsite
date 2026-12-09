// src/components/footer/designs/StructuredFooter.tsx
//
// Design 1 — STRUCTURED.
// Clean, elegant, multi-column. A brand block anchors the left, link columns
// sit in the middle on a predictable grid, and contact + newsletter form a
// calm right rail. No rules, no borders, no shadows: separation comes from
// column rhythm and a slightly larger type step on the brand block.
"use client";

import Link from "next/link";
import type { FooterDesignProps } from "./types";
import { footerWidthClass } from "../footer-designs";
import { BrandMark, ContactList, LinkColumn, NewsletterForm, PaymentBanner, SocialRow } from "../footer-parts";

export default function StructuredFooter({
  settings,
  columns,
  social,
  contact,
  sections,
  containerWidth,
  brandPromo,
}: FooterDesignProps) {
  const has = (k: (typeof sections)[number]) => sections.includes(k);
  const showBrand = has("brand");
  const showColumns = has("columns") && columns.length > 0;
  const showContact = has("contact") && contact.length > 0;
  const showNewsletter = has("newsletter");
  const showSocial = has("social") && social.length > 0;
  const showPayments = has("payments");
  const showLegal = has("legal");

  const columnCount = (showBrand ? 1 : 0) + (showColumns ? columns.length : 0) + (showNewsletter || showContact ? 1 : 0);

  // Brand + columns + rail. On lg the grid gets one track per link column so
  // the rhythm stays even no matter how many columns the admin keeps.
  const lgCols =
    columnCount <= 3 ? "lg:grid-cols-3" : columnCount === 4 ? "lg:grid-cols-4" : "lg:grid-cols-5";
  const widthClass = footerWidthClass(containerWidth);

  return (
    <footer className="bg-card text-foreground">
      <div data-fm-page-x className={`${widthClass} px-4 py-14 md:px-6 lg:px-8 lg:py-20`}>
        <div className={`grid grid-cols-1 items-start gap-x-8 gap-y-10 sm:grid-cols-2 lg:gap-x-10 ${lgCols}`}>
          {/* Brand */}
          {showBrand ? (
            <div className="min-w-0 sm:col-span-2 lg:col-span-1">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <Link href="/" className="inline-block" aria-label={`${settings.companyName} home`}>
                  <BrandMark name={settings.companyName} logoUrl={settings.logoUrl} size="lg" />
                </Link>
                {brandPromo}
              </div>
              {settings.tagline ? (
                <p className="mt-4 max-w-xs text-[13px] leading-relaxed text-muted-foreground">
                  {settings.tagline}
                </p>
              ) : null}
              {settings.dbidNumber || settings.tradeLicense ? (
                <dl className="mt-6 space-y-1 text-[11px] text-muted-foreground">
                  {settings.dbidNumber ? (
                    <div className="flex gap-1.5">
                      <dt className="font-semibold text-foreground/80">DBID</dt>
                      <dd>{settings.dbidNumber}</dd>
                    </div>
                  ) : null}
                  {settings.tradeLicense ? (
                    <div className="flex gap-1.5">
                      <dt className="font-semibold text-foreground/80">Trade licence</dt>
                      <dd>{settings.tradeLicense}</dd>
                    </div>
                  ) : null}
                </dl>
              ) : null}

              {/* Social lives with the brand so the footer has no dead space
                  between the columns and the bottom bar. */}
              {showSocial ? (
                <div className="mt-7">
                  <SocialRow links={social} title={settings.socialMediaTitle || undefined} size="sm" />
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Link columns */}
          {showColumns
            ? columns.map((col) => (
                <LinkColumn key={col.id} title={col.title} elements={col.elements} />
              ))
            : null}

          {/* Right rail: newsletter over contact */}
          {(showNewsletter || showContact) ? (
            <div className="min-w-0 space-y-8 sm:col-span-2 lg:col-span-1">
              {showNewsletter ? (
                <div>
                  <h3 className="text-[13px] font-semibold text-foreground">
                    {settings.newsletterTitle}
                  </h3>
                  {settings.newsletterDescription ? (
                    <p className="mt-2 mb-4 text-[13px] leading-relaxed text-muted-foreground">
                      {settings.newsletterDescription}
                    </p>
                  ) : null}
                  <NewsletterForm />
                </div>
              ) : null}

              {showContact ? (
                <div>
                  <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Get in touch
                  </h3>
                  <ContactList lines={contact} />
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {/* Bottom bar — no rule, just a change of surface + type weight. */}
      {showLegal || showPayments ? (
        <div className="bg-muted/50">
          <div data-fm-page-x className={`${widthClass} flex flex-col items-center gap-4 px-4 py-6 text-center md:flex-row md:justify-between md:px-6 md:text-left lg:px-8`}>
            {showLegal ? (
              <p className="text-[12px] text-muted-foreground">
                {settings.copyrightText}
              </p>
            ) : (
              <span />
            )}
            {showPayments ? <PaymentBanner src={settings.paymentBannerImage} /> : null}
          </div>
        </div>
      ) : null}
    </footer>
  );
}
