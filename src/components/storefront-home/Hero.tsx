// components/storefront-home/Hero.tsx
//
// Config-driven homepage hero (Phase 2, Step B). Client component because the
// banner data comes from the existing sliders endpoint; the variants only
// change presentation — banner content is still managed where it is today.
//   slider-panel — today's slider + DownloadApp panel
//   full-bleed   — edge-to-edge slides, no side panel
//   split-promo  — one large slide beside up to two stacked promo tiles
//
// Colour tokens only; heights and visibility use static classes so Tailwind
// generates every combination.

"use client";

import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Smartphone } from "lucide-react";
import { useGetSlidersQuery, type Slider } from "@/features/sliderApi";
import HomeSectionSkeleton from "../skeletons/HomeSectionSkeleton";
import DownloadApp from "../DownloadApp";
import { Container } from "../Container";
import type { ConfiguredHero } from "@/lib/storefront-home/hero";
import { visibilityClass } from "@/lib/storefront-home/visibility";
import type { ContainerWidth, HeroHeight } from "@/lib/storefront-theme/model";

const PANEL_HEIGHT: Record<HeroHeight, string> = {
  compact: "aspect-[21/9] w-full max-h-[38vh]",
  standard: "aspect-video w-full max-h-[50vh]",
  tall: "aspect-[16/10] w-full max-h-[62vh]",
};

const BLEED_HEIGHT: Record<HeroHeight, string> = {
  compact: "h-[220px] sm:h-[300px] md:h-[380px]",
  standard: "h-[260px] sm:h-[380px] md:h-[460px]",
  tall: "h-[300px] sm:h-[440px] md:h-[560px]",
};

function slideHref(slide: Slider): string | null {
  return slide.buttonLink || (slide.vendorId ? `/store/${slide.vendorId}` : null);
}

function Overlay({ slide, small, onButton }: { slide: Slider; small?: boolean; onButton?: () => void }) {
  return (
    <div
      className={`absolute inset-0 z-20 flex pointer-events-none ${
        small ? "items-end p-3" : "items-center p-4 sm:p-6 md:p-8 lg:p-10 xl:p-12"
      }`}
    >
      <div className={`text-white ${small ? "min-w-0" : "max-w-lg"}`}>
        {slide.title && (
          <p className={`font-semibold tracking-wider opacity-95 drop-shadow-lg ${small ? "text-[10px] sm:text-xs" : "text-xs sm:text-sm mb-2 md:mb-3"}`}>
            {slide.title}
          </p>
        )}
        {slide.subtitle && (
          small ? (
            <h3 className="text-sm sm:text-base font-bold leading-tight drop-shadow-lg">{slide.subtitle}</h3>
          ) : (
            <h1 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl xl:text-5xl font-bold mb-3 md:mb-4 lg:mb-5 leading-tight drop-shadow-lg">
              {slide.subtitle}
            </h1>
          )
        )}
        {!small && slide.description && (
          <p className="text-sm sm:text-base md:text-lg mb-4 md:mb-6 lg:mb-8 opacity-95 leading-relaxed max-w-md lg:max-w-lg drop-shadow-lg">
            {slide.description}
          </p>
        )}
        {!small && slide.buttonText && (
          <button
            type="button"
            onClick={onButton}
            className="pointer-events-auto bg-primary hover:bg-primary-hover text-primary-foreground px-4 py-2 sm:px-5 sm:py-2.5 md:px-6 md:py-3 rounded-lg font-semibold transition-colors duration-200 text-sm sm:text-base md:text-lg shadow-lg hover:shadow-xl"
          >
            {slide.buttonText}
          </button>
        )}
      </div>
    </div>
  );
}

function Slide({ slide, active, current, index, onClick }: {
  slide: Slider;
  active: boolean;
  current: number;
  index: number;
  onClick: () => void;
}) {
  const href = slideHref(slide);
  return (
    <div
      className={`absolute inset-0 transition-all duration-700 ease-in-out ${
        active ? "opacity-100 translate-x-0" : index < current ? "opacity-0 -translate-x-full" : "opacity-0 translate-x-full"
      }`}
    >
      <div
        className={`relative w-full h-full ${href ? "cursor-pointer" : ""}`}
        onClick={href ? onClick : undefined}
        role={href ? "link" : undefined}
        aria-label={href ? `Go to ${slide.title || "store"}` : undefined}
      >
        <Image
          src={slide.imageUrl}
          alt={slide.title || "slider image"}
          fill
          priority={index === 0}
          className="absolute inset-0 w-full h-full object-cover"
          quality={90}
        />
      </div>
      <Overlay slide={slide} onButton={onClick} />
    </div>
  );
}

function Controls({ hero, count, current, onPrev, onNext, onGo }: {
  hero: ConfiguredHero;
  count: number;
  current: number;
  onPrev: () => void;
  onNext: () => void;
  onGo: (index: number) => void;
}) {
  const showArrows = hero.arrows && count > 1;
  return (
    <>
      {showArrows && (
        <>
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous Slide"
            className="hidden sm:block absolute left-0 top-1/2 z-20 h-8 -translate-y-1/2 rounded-r-md bg-primary-dark p-1 text-primary-foreground shadow-2xl backdrop-blur-sm transition-all duration-200 hover:bg-primary-hover cursor-pointer"
          >
            <ChevronLeft size={24} />
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Next Slide"
            className="hidden sm:block absolute right-0 top-1/2 z-20 h-8 -translate-y-1/2 rounded-l-md bg-primary-dark p-1 text-primary-foreground shadow-2xl backdrop-blur-sm transition-all duration-200 hover:bg-primary-hover cursor-pointer"
          >
            <ChevronRight size={24} />
          </button>
        </>
      )}
      {hero.dots && count > 1 && (
        <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 gap-2">
          {Array.from({ length: count }, (_, index) => (
            <button
              key={index}
              type="button"
              onClick={() => onGo(index)}
              className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full transition-all duration-200 hover:scale-125 ${
                index === current ? "bg-white scale-125" : "bg-white/60 hover:bg-white/80"
              }`}
              aria-label={`Go to slide ${index + 1}`}
            />
          ))}
        </div>
      )}
    </>
  );
}

/**
 * Legacy panel content when no appPromo placement feeds the hero-side slot:
 * the full DownloadApp card on md+ and a compact app glyph below that, so the
 * narrow side panel never overflows at 280px.
 */
export function HeroSideFallback() {
  return (
    <>
      <div className="hidden h-full md:block">
        <DownloadApp responsive />
      </div>
      <div className="flex h-full flex-col items-center justify-center gap-1 text-primary md:hidden">
        <Smartphone className="h-7 w-7" aria-hidden="true" />
        <span className="text-[10px] font-semibold">Get the app</span>
      </div>
    </>
  );
}

export default function ConfiguredHero({
  hero,
  containerWidth,
  embedded = false,
  sidePromo,
}: {
  hero: ConfiguredHero;
  /** Published-theme width; omitted keeps the legacy container. */
  containerWidth?: ContainerWidth;
  /** True when rendered inside a parent section like CategoryLayout3. */
  embedded?: boolean;
  /**
   * App-promo placement slot ("hero-side"): rendered inside the side panel of
   * variants that have one (slider-panel / split-promo). Ignored elsewhere —
   * the caller falls back to an above-hero strip for panel-less variants.
   */
  sidePromo?: ReactNode;
}) {
  const router = useRouter();
  const [current, setCurrent] = useState(0);
  const [hovered, setHovered] = useState(false);
  const { data: slides = [], isLoading, isError } = useGetSlidersQuery({ type: "HOMEPAGE" });

  const count = slides.length;
  const playing = hero.autoplay && !hovered && count > 1;

  useEffect(() => {
    if (!playing) return;
    const interval = setInterval(() => setCurrent((prev) => (prev + 1) % count), hero.intervalMs);
    return () => clearInterval(interval);
  }, [playing, hero.intervalMs, count]);

  useEffect(() => {
    if (count === 0) setCurrent(0);
    else if (current >= count) setCurrent(count - 1);
  }, [count, current]);

  if (isLoading) return <HomeSectionSkeleton />;
  if (isError) return <div className="text-center py-8">Failed to load slider</div>;

  const go = (slide: Slider) => {
    const href = slideHref(slide);
    if (href) router.push(href);
  };
  const next = () => setCurrent((prev) => (count ? (prev + 1) % count : 0));
  const prev = () => setCurrent((prev) => (count ? (prev - 1 + count) % count : 0));
  const hoverProps = { onMouseEnter: () => setHovered(true), onMouseLeave: () => setHovered(false) };
  const wrapper = visibilityClass(hero.visibility, "block");

  const track = slides.map((slide, index) => (
    <Slide key={slide.id} slide={slide} index={index} current={current} active={index === current} onClick={() => go(slide)} />
  ));
  const controls = (
    <Controls hero={hero} count={count} current={current} onPrev={prev} onNext={next} onGo={setCurrent} />
  );

const COMPACT_HEIGHT: Record<HeroHeight, string> = {
  compact: "h-[180px] sm:h-[230px] md:h-[270px]",
  standard: "h-[200px] sm:h-[270px] md:h-[320px]",
  tall: "h-[240px] sm:h-[320px] md:h-[390px]",
};

const ROUNDED_HEIGHT: Record<HeroHeight, string> = {
  compact: "h-[210px] sm:h-[290px] md:h-[360px]",
  standard: "h-[240px] sm:h-[350px] md:h-[430px] lg:h-[460px]",
  tall: "h-[280px] sm:h-[420px] md:h-[520px]",
};

  if (hero.variant === "full-bleed") {
    const bleed = (
      <div className={`relative w-full overflow-hidden ${BLEED_HEIGHT[hero.height]}`} {...hoverProps}>
        {track}
        {controls}
      </div>
    );
    const framed = containerWidth && containerWidth !== "full";
    return (
      <section aria-label="Featured deals" data-fm-hero="full-bleed" className={wrapper || undefined}>
        {framed ? (
          <Container bare width={containerWidth} className="my-2">
            {bleed}
          </Container>
        ) : (
          bleed
        )}
      </section>
    );
  }

  if (hero.variant === "rounded-banner") {
    const inner = (
      <div
        className={`relative w-full overflow-hidden border border-border/60 shadow-sm ${
          embedded ? "rounded-none h-full min-h-[260px]" : `rounded-xl md:rounded-2xl ${ROUNDED_HEIGHT[hero.height]}`
        }`}
        {...hoverProps}
      >
        {track}
        {controls}
      </div>
    );
    return (
      <section aria-label="Featured deals" data-fm-hero="rounded-banner" className={`${embedded ? "h-full " : ""}${wrapper}`.trim() || undefined}>
        {embedded ? (
          inner
        ) : (
          <Container bare width={containerWidth ?? "standard"} className="py-3 md:py-4">
            {inner}
          </Container>
        )}
      </section>
    );
  }

  if (hero.variant === "compact-banner") {
    const inner = (
      <div
        className={`relative w-full overflow-hidden border border-border/60 shadow-xs ${
          embedded ? "rounded-none h-full min-h-[240px]" : `rounded-xl ${COMPACT_HEIGHT[hero.height]}`
        }`}
        {...hoverProps}
      >
        {track}
        {controls}
      </div>
    );
    return (
      <section aria-label="Featured deals" data-fm-hero="compact-banner" className={`${embedded ? "h-full " : ""}${wrapper}`.trim() || undefined}>
        {embedded ? (
          inner
        ) : (
          <Container bare width={containerWidth ?? "standard"} className="py-2">
            {inner}
          </Container>
        )}
      </section>
    );
  }

  if (hero.variant === "split-promo") {
    const promos = count > 1 ? [slides[(current + 1) % count], ...(count > 2 ? [slides[(current + 2) % count]] : [])] : [];
    const inner = (
      <div className={`grid grid-cols-1 gap-3 lg:grid-cols-3 lg:gap-4 ${embedded ? "h-full p-2 sm:p-3" : ""}`} {...hoverProps}>
        <div className={`relative overflow-hidden rounded-xl border border-border/60 ${promos.length || sidePromo ? "lg:col-span-2" : "lg:col-span-3"} ${PANEL_HEIGHT[hero.height]}`}>
          {track}
          {controls}
        </div>
        {(promos.length > 0 || sidePromo) && (
          <div className={`grid grid-cols-2 gap-3 lg:grid-cols-1 lg:gap-4 ${sidePromo ? "lg:auto-rows-fr" : "lg:grid-rows-2"}`}>
            {promos.map((slide) => {
              const href = slideHref(slide);
              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => go(slide)}
                  disabled={!href}
                  aria-label={href ? `Open ${slide.title || "promotion"}` : undefined}
                  className="relative aspect-[4/3] overflow-hidden rounded-xl border border-border/60 text-left disabled:cursor-default lg:aspect-auto lg:min-h-0"
                >
                  <Image
                    src={slide.imageUrl}
                    alt={slide.title || "promotion image"}
                    fill
                    className="object-cover"
                  />
                  <Overlay slide={slide} small />
                </button>
              );
            })}
            {sidePromo}
          </div>
        )}
      </div>
    );
    return (
      <section aria-label="Featured deals" data-fm-hero="split-promo" className={wrapper || undefined}>
        {embedded ? (
          inner
        ) : (
          <Container bare width={containerWidth ?? "standard"} className="py-3">
            {inner}
          </Container>
        )}
      </section>
    );
  }

  // slider-panel: the promo card stays in the SAME ROW as the slider at every
  // width (280px included) — flex + min-w-0 lets the slider shrink instead of
  // pushing the card below. The card is 96px on the smallest screens and
  // grows to ~300px on desktop; its content switches to a compact QR + icon
  // buttons below `md` (see AppPromoSideCard).
  const panelInner = (
    <div className={`flex items-stretch gap-3 ${embedded ? "p-2 sm:p-3" : ""}`} {...hoverProps}>
      <div className={`min-w-0 flex-1 relative overflow-hidden rounded-xl border border-border/60 ${PANEL_HEIGHT[hero.height]}`}>
        {track}
        {controls}
      </div>
      <div className="w-[96px] shrink-0 sm:w-[160px] md:w-[220px] lg:w-[300px]">
        <div className="h-full flex flex-col justify-center rounded-xl border border-border/60 bg-primary-tint">
          {sidePromo ?? <HeroSideFallback />}
        </div>
      </div>
    </div>
  );

  return (
    <section aria-label="Featured deals" data-fm-hero="slider-panel" className={wrapper || undefined}>
      {embedded ? panelInner : <Container bare width={containerWidth ?? "standard"} className="py-3">{panelInner}</Container>}
    </section>
  );
}
