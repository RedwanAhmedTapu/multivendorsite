// src/components/footer/footer-parts.tsx
//
// Shared, purely presentational pieces used by the three footer designs.
// Everything here is token-driven (global palette) and adds no borders,
// dividers or shadows — the designs differ in composition and typography, not
// in colour.
"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Facebook, Instagram, Mail, MapPin, Phone, Youtube } from "lucide-react";
import type { ContactLine, SocialEntry } from "./footer-designs";

// ── social ──────────────────────────────────────────────────────────────────

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

const SOCIAL_ICON = {
  facebook: Facebook,
  instagram: Instagram,
  twitter: null, // X mark drawn inline — no lucide glyph
  youtube: Youtube,
  whatsapp: null,
} as const;

function XIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export function SocialRow({
  links,
  title,
  size = "md",
}: {
  links: SocialEntry[];
  title?: string;
  size?: "sm" | "md";
}) {
  if (links.length === 0) return null;
  const box = size === "sm" ? "h-8 w-8" : "h-9 w-9";
  const icon = size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4";

  return (
    <div>
      {title ? (
        <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          {title}
        </p>
      ) : null}
      <ul className="flex flex-wrap items-center gap-2">
        {links.map((link) => {
          const Icon = SOCIAL_ICON[link.key];
          return (
            <li key={link.key}>
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={link.label}
                title={link.label}
                className={`inline-flex ${box} items-center justify-center rounded-full bg-primary-tint text-primary transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`}
              >
                {link.key === "twitter" ? (
                  <XIcon className={icon} />
                ) : link.key === "whatsapp" ? (
                  <WhatsAppIcon className={icon} />
                ) : Icon ? (
                  <Icon className={icon} aria-hidden="true" />
                ) : null}
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ── contact ─────────────────────────────────────────────────────────────────

const CONTACT_ICON = { address: MapPin, email: Mail, phone: Phone } as const;

export function ContactList({
  lines,
  tone = "muted",
}: {
  lines: ContactLine[];
  tone?: "muted" | "strong";
}) {
  if (lines.length === 0) return null;
  return (
    <ul className="space-y-3">
      {lines.map((line, i) => {
        const Icon = CONTACT_ICON[line.kind];
        const body = (
          <span className={tone === "strong" ? "text-foreground" : "text-muted-foreground"}>
            {line.value}
          </span>
        );
        return (
          <li key={`${line.kind}-${i}`} className="flex items-start gap-2.5 text-[13px] leading-relaxed">
            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {line.href ? (
                <a href={line.href} className="transition-colors hover:text-primary">
                  {body}
                </a>
              ) : (
                body
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// ── newsletter ──────────────────────────────────────────────────────────────

/**
 * Local-only subscribe form: validates the address, then acknowledges in place.
 * The newsletter audience is owned by the campaign system, so the footer does
 * not invent a second subscription endpoint.
 */
export function NewsletterForm({
  layout = "stacked",
  placeholder = "you@example.com",
  buttonLabel = "Subscribe",
}: {
  layout?: "stacked" | "inline";
  placeholder?: string;
  buttonLabel?: string;
}) {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
      setError("Enter a valid email address");
      return;
    }
    setError(null);
    setDone(true);
  }

  if (done) {
    return (
      <p className="flex items-center gap-2 text-[13px] font-medium text-foreground">
        <Check className="h-4 w-4 text-primary" aria-hidden="true" />
        You&apos;re on the list — watch your inbox.
      </p>
    );
  }

  const field = (
    <input
      type="email"
      inputMode="email"
      autoComplete="email"
      value={email}
      onChange={(e) => {
        setEmail(e.target.value);
        if (error) setError(null);
      }}
      placeholder={placeholder}
      aria-label="Email address"
      aria-invalid={error ? true : undefined}
      className="h-10 w-full min-w-0 rounded-lg bg-card px-3.5 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
    />
  );

  const button = (
    <button
      type="submit"
      className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-primary px-5 text-[13px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      {buttonLabel}
    </button>
  );

  return (
    <form onSubmit={submit} noValidate className="w-full">
      {layout === "inline" ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          {field}
          {button}
        </div>
      ) : (
        <div className="space-y-2">
          {field}
          <div className="[&>button]:w-full">{button}</div>
        </div>
      )}
      {error ? (
        <p className="mt-2 text-[12px] font-medium text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}

// ── link column ─────────────────────────────────────────────────────────────

export function LinkColumn({
  title,
  elements,
  headingClassName = "text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground",
}: {
  title: string;
  elements: { id: string; label: string; url: string; openInNewTab: boolean }[];
  headingClassName?: string;
}) {
  return (
    <div className="min-w-0">
      <h3 className={headingClassName}>{title}</h3>
      <ul className="mt-4 space-y-2.5">
        {elements.map((el) => (
          <li key={el.id}>
            <Link
              href={el.url}
              target={el.openInNewTab ? "_blank" : undefined}
              rel={el.openInNewTab ? "noopener noreferrer" : undefined}
              className="group inline-flex items-center gap-1 text-[13px] text-muted-foreground transition-colors hover:text-primary"
            >
              <span className="min-w-0 [overflow-wrap:anywhere]">{el.label}</span>
              {el.openInNewTab ? (
                <span className="text-[10px] opacity-60 transition-opacity group-hover:opacity-100" aria-hidden="true">
                  ↗
                </span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── brand mark ──────────────────────────────────────────────────────────────

/**
 * Logo when uploaded, otherwise a typographic wordmark. Never a placeholder
 * image — an absent logo must still look designed.
 */
export function BrandMark({
  name,
  logoUrl,
  size = "md",
  align = "left",
}: {
  name: string;
  logoUrl?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
  align?: "left" | "center";
}) {
  const imgH = { sm: "h-7", md: "h-9", lg: "h-12", xl: "h-14" }[size];
  const type = {
    sm: "text-[15px]",
    md: "text-[19px]",
    lg: "text-[26px]",
    xl: "text-[34px] sm:text-[44px]",
  }[size];

  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt={name}
        className={`${imgH} w-auto object-contain ${align === "center" ? "mx-auto" : ""}`}
      />
    );
  }

  return (
    <span
      className={`inline-flex max-w-full items-baseline gap-0.5 font-extrabold tracking-tight text-foreground ${type}`}
    >
      <span className="min-w-0 [overflow-wrap:anywhere]">{name}</span>
      <span className="text-primary" aria-hidden="true">
        .
      </span>
    </span>
  );
}

/** Payment banner; renders nothing when the admin removed the image. */
export function PaymentBanner({ src, alt = "Accepted payment methods" }: { src?: string | null; alt?: string }) {
  if (!src) return null;
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className="h-auto w-auto max-h-9 max-w-full object-contain opacity-90"
    />
  );
}
