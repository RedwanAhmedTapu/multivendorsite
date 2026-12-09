// src/components/footer/designs/EditorialFooter.tsx
//
// Design 2 — EDITORIAL.
// Magazine-like: an oversized wordmark and a two-column masthead (statement on
// the left, newsletter lead on the right), then the link columns as a wide,
// rule-free grid. Typography carries the hierarchy — the wordmark is far
// larger than anything else, and column headings are small caps.
"use client";

import Link from "next/link";
import type { FooterDesignProps } from "./types";
import { footerWidthClass } from "../footer-designs";
import { BrandMark, ContactList, LinkColumn, NewsletterForm, PaymentBanner, SocialRow } from "../footer-parts";

export default function EditorialFooter({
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
  const widthClass = footerWidthClass(containerWidth);

  return (
    <footer className="bg-background text-foreground">
      <div data-fm-page-x className={`${widthClass} px-4 pt-16 pb-10 md:px-6 lg:px-8 lg:pt-24`}>
        {/* Masthead: oversized wordmark + newsletter lead */}
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="min-w-0 lg:col-span-7">
            {showBrand ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                <Link href="/" className="inline-block" aria-label={`${settings.companyName} home`}>
                  <BrandMark name={settings.companyName} logoUrl={settings.logoUrl} size="xl" />
                </Link>
                {brandPromo}
              </div>
            ) : null}
            {settings.tagline ? (
              <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
                {settings.tagline}
              </p>
            ) : null}
            {showSocial ? <div className="mt-7"><SocialRow links={social} size="md" /></div> : null}
          </div>

          {showNewsletter ? (
            <div className="min-w-0 lg:col-span-5 lg:pl-10">
              <h3 className="text-[17px] font-semibold leading-snug text-foreground">
                {settings.newsletterTitle}
              </h3>
              {settings.newsletterDescription ? (
                <p className="mt-2 mb-5 text-[13.5px] leading-relaxed text-muted-foreground">
                  {settings.newsletterDescription}
                </p>
              ) : null}
              <NewsletterForm layout="inline" />
              <p className="mt-3 text-[11px] text-muted-foreground">
                No spam. Unsubscribe with one click.
              </p>
            </div>
          ) : null}
        </div>

        {/* Link columns — wide grid, generous vertical air, no rules */}
        {showColumns ? (
          <div className="mt-16 grid grid-cols-1 gap-x-8 gap-y-10 min-[400px]:grid-cols-2 sm:grid-cols-3 lg:mt-20 lg:grid-cols-4">
            {columns.map((col) => (
              <LinkColumn
                key={col.id}
                title={col.title}
                elements={col.elements}
                headingClassName="text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground/70"
              />
            ))}

            {showContact ? (
              <div className="min-w-0">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground/70">
                  Contact
                </h3>
                <div className="mt-4">
                  <ContactList lines={contact} />
                </div>
              </div>
            ) : null}
          </div>
        ) : showContact ? (
          <div className="mt-16 max-w-sm">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground/70">
              Contact
            </h3>
            <div className="mt-4">
              <ContactList lines={contact} />
            </div>
          </div>
        ) : null}

        {/* Colophon: legal + payment, set as fine print */}
        {showLegal || showPayments ? (
          <div className="mt-16 flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:justify-between">
            {showLegal ? (
              <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                {settings.copyrightText}
                {settings.dbidNumber ? (
                  <span className="ml-2 opacity-70">· {settings.dbidNumber}</span>
                ) : null}
              </p>            ) : (
              <span />
            )}
            {showPayments ? <PaymentBanner src={settings.paymentBannerImage} /> : null}
          </div>
        ) : null}
      </div>
    </footer>
  );
}
