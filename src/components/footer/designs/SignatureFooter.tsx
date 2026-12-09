// src/components/footer/designs/SignatureFooter.tsx
//
// Design 3 — SIGNATURE.
// Premium and brand-first: the footer opens with a centred brand statement on
// a tinted surface (primary-tint), then a centred newsletter panel, and only
// afterwards the link columns in a symmetric grid. The composition is centred
// rather than left-aligned, which is what makes it read as "signature" rather
// than "another footer". All colour comes from the global palette.
"use client";

import Link from "next/link";
import type { FooterDesignProps } from "./types";
import { footerWidthClass } from "../footer-designs";
import { BrandMark, ContactList, LinkColumn, NewsletterForm, PaymentBanner, SocialRow } from "../footer-parts";

export default function SignatureFooter({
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
    <footer className="bg-card text-foreground">
      {/* Centred brand statement on a tinted band */}
      {showBrand ? (
        <div className="bg-primary-tint/60">
          <div data-fm-page-x className={`${widthClass} px-4 py-14 text-center md:px-6 lg:px-8 lg:py-20`}>
            <div className="flex flex-col items-center gap-4">
              <Link href="/" className="inline-block" aria-label={`${settings.companyName} home`}>
                <BrandMark
                  name={settings.companyName}
                  logoUrl={settings.logoUrl}
                  size="xl"
                  align="center"
                />
              </Link>
              {brandPromo}
            </div>
            {settings.tagline ? (
              <p className="mx-auto mt-5 max-w-lg text-[14.5px] leading-relaxed text-muted-foreground">
                {settings.tagline}
              </p>
            ) : null}

            {showNewsletter ? (
              <div className="mx-auto mt-9 w-full max-w-md rounded-2xl bg-card p-6 text-left">
                <h3 className="text-[15px] font-semibold text-foreground">
                  {settings.newsletterTitle}
                </h3>
                {settings.newsletterDescription ? (
                  <p className="mt-1.5 mb-4 text-[12.5px] leading-relaxed text-muted-foreground">
                    {settings.newsletterDescription}
                  </p>
                ) : null}
                <NewsletterForm layout="inline" buttonLabel="Join" />
              </div>
            ) : null}

            {showSocial ? (
              <div className="mt-8 flex justify-center">
                <SocialRow links={social} size="md" />
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Symmetric link grid + contact, centred headings */}
      {(showColumns || showContact) ? (
        <div data-fm-page-x className={`${widthClass} px-4 py-14 md:px-6 lg:px-8`}>
          <div
            className={`grid grid-cols-1 gap-x-8 gap-y-10 text-center min-[400px]:grid-cols-2 sm:grid-cols-3 ${
              showContact ? "lg:grid-cols-4" : "lg:grid-cols-3"
            }`}
          >
            {showColumns
              ? columns.map((col) => (
                  <div key={col.id} className="min-w-0">
                    <LinkColumn
                      key={col.id}
                      title={col.title}
                      elements={col.elements}
                      headingClassName="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground"
                    />
                  </div>
                ))
              : null}

            {showContact ? (
              <div className="min-w-0">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  Contact
                </h3>
                <div className="mt-4 inline-block text-left">
                  <ContactList lines={contact} />
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Fine print */}
      {showLegal || showPayments ? (
        <div className="bg-muted/40">
          <div data-fm-page-x className={`${widthClass} flex flex-col items-center gap-4 px-4 py-6 text-center md:flex-row md:justify-between md:px-6 md:text-left lg:px-8`}>
            {showLegal ? (
              <p className="text-[12px] text-muted-foreground">{settings.copyrightText}</p>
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
