// components/storefront-home/TrustStrip.tsx
//
// Config-driven homepage trust strip (Phase 2, Step A). Server component: the
// published config arrives as props, no client JS. Four registry variants:
//   strip    — today's tinted row
//   cards    — separate bordered cards
//   compact  — icon + title on one line
//   gradient — gradient band with white glyphs
//
// Colours come from palette tokens only. Per-device visibility uses static
// responsive classes (visibilityClass) so Tailwind can see every class.

import type { ReactNode } from "react";
import Link from "next/link";
import { Container } from "@/components/Container";
import type { ContainerWidth, SectionSpacing, TrustCard, TrustTone } from "@/lib/storefront-theme/model";
import { sectionSpacingClass } from "@/lib/storefront-home/layout";
import { visibilityClass, type ConfiguredTrustStrip, type TrustColumns } from "@/lib/storefront-home/trust";
import { TRUST_ICON_COMPONENTS } from "./trust-icons";

const TONE_CHIP: Record<TrustTone, string> = {
  primary: "bg-primary/10 text-primary",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  danger: "bg-destructive/10 text-destructive",
  info: "bg-info/10 text-info",
  neutral: "bg-muted text-muted-foreground",
};

// Mobile starts at two columns so every variant works at 390px.
const GRID: Record<TrustColumns, string> = {
  3: "grid-cols-2 md:grid-cols-3",
  4: "grid-cols-2 md:grid-cols-4",
  5: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5",
  6: "grid-cols-2 sm:grid-cols-3 2xl:grid-cols-6",
};

function Glyph({ card, gradient, small }: { card: TrustCard; gradient?: boolean; small?: boolean }) {
  const Icon = TRUST_ICON_COMPONENTS[card.icon] ?? TRUST_ICON_COMPONENTS.star;
  const box = small ? "h-7 w-7" : "h-9 w-9";
  const glyph = small ? "h-4 w-4" : "h-5 w-5";
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full ${box} ${
        gradient ? "bg-white/15 text-white" : TONE_CHIP[card.tone] ?? TONE_CHIP.neutral
      }`}
    >
      <Icon className={glyph} />
    </span>
  );
}

function CardShell({ card, className, children }: { card: TrustCard; className: string; children: ReactNode }) {
  if (!card.href) return <div className={className}>{children}</div>;
  if (/^https:\/\//i.test(card.href)) {
    return (
      <a href={card.href} target="_blank" rel="noopener noreferrer" className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link href={card.href} className={className}>
      {children}
    </Link>
  );
}

function cardClass(base: string, card: TrustCard): string {
  return `${base} ${visibilityClass(card.visibility)}`.trim();
}

function StripBody({ strip }: { strip: ConfiguredTrustStrip }) {
  const gradient = strip.variant === "gradient";
  return (
    <div
      className={`grid ${GRID[strip.columns]} justify-items-center-safe gap-1 px-2 py-4 ${
        gradient ? "rounded-lg bg-gradient-to-r from-primary to-info shadow-sm" : "rounded-sm bg-primary-tint"
      }`}
    >
      {strip.cards.map((card) => (
        <CardShell
          key={card.id}
          card={card}
          className={cardClass("flex items-start gap-2 rounded-sm p-1.5 text-left", card)}
        >
          <Glyph card={card} gradient={gradient} />
          <div className="min-w-0 flex-1">
            <h3 className={`text-sm font-semibold ${gradient ? "text-white" : "text-foreground"}`}>{card.title}</h3>
            {card.subtitle ? (
              <p className={`text-xs leading-relaxed ${gradient ? "text-white/80" : "text-muted-foreground"}`}>{card.subtitle}</p>
            ) : null}
          </div>
        </CardShell>
      ))}
    </div>
  );
}

function CardsBody({ strip }: { strip: ConfiguredTrustStrip }) {
  return (
    <div className={`grid ${GRID[strip.columns]} gap-3`}>
      {strip.cards.map((card) => (
        <CardShell
          key={card.id}
          card={card}
          className={cardClass(
            "flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-primary/40",
            card,
          )}
        >
          <Glyph card={card} />
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-foreground">{card.title}</h3>
            {card.subtitle ? <p className="text-xs leading-relaxed text-muted-foreground">{card.subtitle}</p> : null}
          </div>
        </CardShell>
      ))}
    </div>
  );
}

function CompactBody({ strip }: { strip: ConfiguredTrustStrip }) {
  return (
    <div className="rounded-sm bg-primary-tint px-4 py-3">
      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
        {strip.cards.map((card) => (
          <CardShell key={card.id} card={card} className={cardClass("flex items-center gap-2", card)}>
            <Glyph card={card} small />
            <span className="text-sm font-medium text-foreground">{card.title}</span>
          </CardShell>
        ))}
      </div>
    </div>
  );
}

export default function TrustStrip({
  strip,
  containerWidth,
  spacing,
}: {
  strip: ConfiguredTrustStrip;
  /** Published-theme width; omitted keeps the legacy container. */
  containerWidth?: ContainerWidth;
  /** Published-theme vertical rhythm; omitted keeps today's per-variant padding. */
  spacing?: SectionSpacing;
}) {
  if (strip.cards.length === 0) return null;
  const title = strip.title?.trim();
  const wrapper = visibilityClass(strip.visibility, "block");

  const body =
    strip.variant === "cards" ? (
      <div className="py-4">
        <CardsBody strip={strip} />
      </div>
    ) : strip.variant === "compact" ? (
      <div className="py-4">
        <CompactBody strip={strip} />
      </div>
    ) : (
      <StripBody strip={strip} />
    );

  return (
    <section aria-label="Why shop with us" data-fm-trust-strip={strip.variant} className={wrapper || undefined}>
      <Container width={containerWidth} className={containerWidth ? undefined : "px-3 sm:px-0"}>
        {spacing ? (
          <div className={sectionSpacingClass(spacing)}>
            {title ? <h2 className="mb-2 text-center text-base font-semibold text-foreground">{title}</h2> : null}
            {body}
          </div>
        ) : (
          <>
            {title ? <h2 className="mb-2 mt-4 text-center text-base font-semibold text-foreground">{title}</h2> : null}
            {body}
          </>
        )}
      </Container>
    </section>
  );
}
