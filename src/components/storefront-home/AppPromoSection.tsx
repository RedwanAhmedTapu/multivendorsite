// components/storefront-home/AppPromoSection.tsx
//
// Config-driven "app promotion" homepage section (QR / app download CTA).
// Server component: the published config arrives as props, no client JS.
// Three registry variants:
//   card    — bordered card, promo image beside title + store buttons
//   compact — slim single-row strip
//   banner  — full-width tinted band, centred content
//
// Colours come from palette tokens only (bg-card / border-border / primary /
// foreground / muted-foreground). Per-device visibility uses static
// responsive classes (visibilityClass); component-level spacing overrides
// are applied by the LayoutProvider wrapper via --fm-sec-* vars.

import type { ReactNode } from "react";
import { Container } from "@/components/Container";
import { visibilityClass } from "@/lib/storefront-home/visibility";
import type { AppPromoOrientation, AppPromoVariant, ContainerWidth, HomeSection } from "@/lib/storefront-theme/model";

export type AppPromoSectionConfig = Extract<HomeSection, { type: "appPromo" }>;

// Same dark store-button treatment as components/DownloadApp.tsx, rebuilt on
// tokens (no hardcoded hex).
const STORE_BUTTON =
  "inline-flex items-center gap-2 rounded-lg bg-foreground px-3.5 py-2 text-background transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function AppleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
    </svg>
  );
}

export function PlayIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M3 20.5v-17c0-.83.94-1.3 1.6-.8l14.2 8.5c.6.36.6 1.24 0 1.6l-14.2 8.5c-.66.5-1.6.03-1.6-.8z" />
    </svg>
  );
}

export function StoreButtons({ section }: { section: AppPromoSectionConfig }) {
  const { iosUrl, androidUrl, showButtons } = section.settings;
  if (!showButtons) return null;
  const ios = iosUrl?.trim();
  const android = androidUrl?.trim();
  if (!ios && !android) return null; // text-only promo

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {ios ? (
        <a href={ios} target="_blank" rel="noopener noreferrer" className={STORE_BUTTON}>
          <AppleIcon className="h-4 w-4 shrink-0" />
          <span className="text-left leading-tight">
            <span className="block text-[9px] font-medium uppercase tracking-wider opacity-70">Download on the</span>
            <span className="block text-xs font-bold">App Store</span>
          </span>
        </a>
      ) : null}
      {android ? (
        <a href={android} target="_blank" rel="noopener noreferrer" className={STORE_BUTTON}>
          <PlayIcon className="h-4 w-4 shrink-0" />
          <span className="text-left leading-tight">
            <span className="block text-[9px] font-medium uppercase tracking-wider opacity-70">Get it on</span>
            <span className="block text-xs font-bold">Google Play</span>
          </span>
        </a>
      ) : null}
    </div>
  );
}

export function hasPromoImage(section: AppPromoSectionConfig): boolean {
  return section.settings.showQr && Boolean(section.settings.imageUrl?.trim());
}

export function PromoImage({
  section,
  className,
  sizes,
}: {
  section: AppPromoSectionConfig;
  className?: string;
  sizes?: string;
}) {
  const { imageUrl, showQr } = section.settings;
  const src = imageUrl?.trim();
  if (!showQr || !src) return null;
  // QR / promo art: plain <img> like DownloadApp — arbitrary https hosts and
  // internal paths both work without next/image domain config.
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      sizes={sizes}
      className={className ?? "h-24 w-24 rounded-lg border border-border bg-card object-contain sm:h-28 sm:w-28"}
    />
  );
}

function TitleBlock({ section, align = "left" }: { section: AppPromoSectionConfig; align?: "left" | "center" }) {
  const { title, subtitle } = section.settings;
  return (
    <div className={`min-w-0 flex-1 ${align === "center" ? "text-center" : ""}`}>
      <h2 className="text-base font-semibold text-foreground sm:text-lg">{title}</h2>
      {subtitle ? (
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{subtitle}</p>
      ) : null}
      {align === "center" ? (
        <div className="flex justify-center">
          <StoreButtons section={section} />
        </div>
      ) : (
        <StoreButtons section={section} />
      )}
    </div>
  );
}

function CardBody({ section }: { section: AppPromoSectionConfig }) {
  const orientation: AppPromoOrientation = section.settings.orientation ?? "horizontal";
  // Mobile-first: image stacks above the text; horizontal orientation puts it
  // beside the copy from `sm` up. Vertical stays stacked at every width.
  const rowClass = orientation === "vertical" ? "flex-col" : "flex-col sm:flex-row sm:items-center";
  return (
    <div className="rounded-xl border border-border bg-card p-4 sm:p-6">
      <div className={`flex ${rowClass} items-center gap-4 sm:gap-6`}>
        {hasPromoImage(section) ? (
          <div className="shrink-0 self-center">
            <PromoImage section={section} />
          </div>
        ) : null}
        <TitleBlock section={section} align={orientation === "vertical" ? "center" : "left"} />
      </div>
    </div>
  );
}

function CompactBody({ section }: { section: AppPromoSectionConfig }) {
  const { title, subtitle } = section.settings;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border border-border bg-card px-4 py-3">
      <div className="flex min-w-0 items-center gap-3">
        {hasPromoImage(section) ? (
          <PromoImage
            section={section}
            className="h-10 w-10 shrink-0 rounded-md border border-border bg-card object-contain"
          />
        ) : null}
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-foreground">{title}</h2>
          {subtitle ? <p className="truncate text-xs text-muted-foreground">{subtitle}</p> : null}
        </div>
      </div>
      <StoreButtons section={section} />
    </div>
  );
}

function BannerBody({ section }: { section: AppPromoSectionConfig }) {
  return (
    <div className="rounded-xl bg-gradient-to-r from-primary/10 via-primary/5 to-info/10 px-4 py-6 sm:px-6">
      <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
        {hasPromoImage(section) ? (
          <PromoImage section={section} className="h-20 w-20 shrink-0 rounded-lg border border-border bg-card object-contain" />
        ) : null}
        <TitleBlock section={section} align="center" />
      </div>
    </div>
  );
}

/** Compact single-row card — reused by the chrome placement slots. */
export function AppPromoCompact({ section }: { section: AppPromoSectionConfig }) {
  return <CompactBody section={section} />;
}

/** Bare image + title + buttons row (no card chrome) for tight panels. */
export function AppPromoRow({ section }: { section: AppPromoSectionConfig }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      {hasPromoImage(section) ? (
        <PromoImage
          section={section}
          className="h-10 w-10 shrink-0 rounded-md border border-border bg-card object-contain"
        />
      ) : null}
      <TitleBlock section={section} />
    </div>
  );
}

/**
 * Hero side-panel card ("hero-side" slot). The panel is a fixed-width column
 * beside the slider at EVERY width (96px → 300px), so below `md` it collapses
 * to QR + title + icon-only store links; `md` and up shows the full row with
 * labelled store buttons.
 */
export function AppPromoSideCard({ section }: { section: AppPromoSectionConfig }) {
  const { iosUrl, androidUrl } = section.settings;
  const ios = iosUrl?.trim();
  const android = androidUrl?.trim();
  return (
    <div className="flex h-full min-h-0 flex-col items-center justify-center gap-2 rounded-xl border border-border bg-card p-2 text-center">
      {hasPromoImage(section) ? (
        <PromoImage
          section={section}
          className="h-16 w-16 shrink-0 rounded-lg border border-border bg-card object-contain sm:h-20 sm:w-20 md:h-24 md:w-24"
        />
      ) : null}
      <p className="w-full truncate text-[11px] font-semibold leading-tight text-foreground sm:text-xs">
        {section.settings.title}
      </p>
      {section.settings.subtitle ? (
        <p className="hidden w-full truncate text-[10px] text-muted-foreground md:block">
          {section.settings.subtitle}
        </p>
      ) : null}
      {section.settings.showButtons && (ios || android) ? (
        <>
          <div className="hidden w-full md:block">
            <StoreButtons section={section} />
          </div>
          <div className="flex items-center gap-1.5 md:hidden">
            {ios ? (
              <a
                href={ios}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Download on the App Store"
                className="flex h-8 w-8 items-center justify-center rounded-md bg-foreground text-background transition-opacity hover:opacity-90"
              >
                <AppleIcon className="h-4 w-4" />
              </a>
            ) : null}
            {android ? (
              <a
                href={android}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Get it on Google Play"
                className="flex h-8 w-8 items-center justify-center rounded-md bg-foreground text-background transition-opacity hover:opacity-90"
              >
                <PlayIcon className="h-4 w-4" />
              </a>
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  );
}

const BODIES: Record<AppPromoVariant, (props: { section: AppPromoSectionConfig }) => ReactNode> = {
  card: CardBody,
  compact: CompactBody,
  banner: BannerBody,
};

export default function AppPromoSection({
  section,
  containerWidth,
  compactOnMobile = false,
}: {
  section: AppPromoSectionConfig;
  containerWidth: ContainerWidth;
  /** Chrome strips (below topbar/navbar): slim single-row on mobile. */
  compactOnMobile?: boolean;
}) {
  const Body = BODIES[section.variant] ?? CardBody;
  const wrapper = visibilityClass(section.visibility, "block");
  return (
    <section
      aria-label="Download our app"
      data-fm-app-promo={section.variant}
      className={wrapper || undefined}
    >
      <Container width={containerWidth}>
        <div className="py-3 sm:py-4">
          {compactOnMobile ? (
            <>
              <div className="md:hidden">
                <CompactBody section={section} />
              </div>
              <div className="hidden md:block">
                <Body section={section} />
              </div>
            </>
          ) : (
            <Body section={section} />
          )}
        </div>
      </Container>
    </section>
  );
}
