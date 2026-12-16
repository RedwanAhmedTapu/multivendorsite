// components/layout/LayoutProvider.tsx
//
// Renders the active homepage layout from the published configuration.
// Section types map to a FIXED registry of trusted components below; a config
// can only choose which of these render, in what order, on which breakpoints,
// and with which validated settings. With the built-in defaults the output is
// the same components in the same order as the original hardcoded layouts:
//   layout_1: Hero → Benefits → Categories → Products → Footer
//   layout_2: HorizontalCategoryNav → Hero → Benefits → Categories → Products → Footer
//   layout_3: CategoryLayout3 → Benefits → Categories → Products → Footer
//
// Not rendered yet (validated and stored, applied in later phases): section
// appearance (colors / alignment / width / spacing), categoryCircles title /
// subtitle / maxItems, theme settings. Product card design is a separate
// global setting (not part of the homepage config).
import { Fragment, type CSSProperties, type ReactNode } from 'react';
import Footer from "@/components/footer/Footer";
import PageContainer from "@/components/layout/PageContainer";
import AppPromoSection from "@/components/storefront-home/AppPromoSection";
import AppPromoSlot from "@/components/storefront-home/AppPromoSlot";
import {
  appPromoSectionForLayout,
  promoFlowSection,
  promoSlotsForLayout,
  promoSupportsHeroSide,
  PROMO_BUCKETS,
} from "@/lib/storefront-theme/promo-slots";
import CategorySection from "@/components/homesections/CategorySection";
import HeroSlider from "@/components/homesections/HomeSection";
import ProductCollectionSection from "@/components/homesections/ProductCollectionSection";
import BenefitsSection from "../../../public/svg/BenefitsSection";
import HorizontalCategoryNav from "@/components/homesections/CategoryLayout_2";
import CategoryLayout3 from "@/components/homesections/CategoryLayout_3";
import TrustStrip from "@/components/storefront-home/TrustStrip";
import ConfiguredHero, { HeroSideFallback } from "@/components/storefront-home/Hero";
import ConfiguredCategoryStrip from "@/components/storefront-home/CategoryStrip";
import { resolveTrustStripPlan, trustStripFromSection } from "@/lib/storefront-home/trust";
import { defaultHeroVariantForLayout, heroFromSection, resolveHeroPlan } from "@/lib/storefront-home/hero";
import { categoryFromSection, resolveCategoryPlan } from "@/lib/storefront-home/categories";
import { productSettingsFromSection, resolveSectionsForLayout, sectionEnabled, themeSectionsAuthoritative } from "@/lib/storefront-home/sections";
import { resolveStorefrontLayout } from "@/lib/storefront-home/layout";
import {
  gridCssVars,
  hasSectionSpacingOverride,
  resolveLayoutGrid,
  sectionSpacingCss,
  spacingScaleHasValues,
} from "@/lib/storefront-home/spacing";
import { visibilityClass } from "@/lib/storefront-home/visibility";
import type {
  ContainerWidth,
  HomeLayout,
  HomeSection,
  LayoutGrid,
  SectionSpacing,
  SectionSpacingOverride,
  StorefrontThemeConfig,
} from "@/lib/storefront-theme/model";
import {
  getDefaultHomepageConfig,
  getRenderableSections,
  normalizeLayoutId,
  type HomepageConfig,
  type HomepageSection,
} from "@/lib/homepage-config/core";

type LayoutType = 'layout_1' | 'layout_2' | 'layout_3';

interface LayoutProviderProps {
  layoutType: LayoutType;
  categories: any[];
  /** Published homepage configuration; defaults (today's homepage) when omitted. */
  config?: HomepageConfig;
  /** Published storefront theme; null/omitted keeps every section's legacy rendering. */
  storefrontTheme?: StorefrontThemeConfig | null;
}

function renderHero(
  storefrontTheme: StorefrontThemeConfig | null | undefined,
  containerWidth?: ContainerWidth,
): ReactNode {
  const plan = resolveHeroPlan(storefrontTheme);
  if (plan === null) return <HeroSlider />; // today's hero, byte-identical
  if (plan.mode === "hidden") return null;
  return <ConfiguredHero hero={plan.hero} containerWidth={containerWidth} />;
}

function renderHeroForLayout(
  storefrontTheme: StorefrontThemeConfig | null | undefined,
  containerWidth: ContainerWidth | undefined,
  layoutId: HomeLayout,
  embedded: boolean = false,
): ReactNode {
  const plan = resolveHeroPlan(storefrontTheme, layoutId);
  if (plan === null) {
    return (
      <ConfiguredHero
        hero={{
          variant: defaultHeroVariantForLayout(layoutId),
          autoplay: true,
          intervalMs: 5000,
          arrows: true,
          dots: true,
          height: layoutId === "layout_3" ? "compact" : "standard",
          visibility: { mobile: true, tablet: true, desktop: true },
        }}
        containerWidth={containerWidth}
        embedded={embedded}
      />
    );
  }
  if (plan.mode === "hidden") return null;
  return <ConfiguredHero hero={plan.hero} containerWidth={containerWidth} embedded={embedded} />;
}

function renderTrustStrip(
  storefrontTheme: StorefrontThemeConfig | null | undefined,
  containerWidth?: ContainerWidth,
  spacing?: SectionSpacing,
): ReactNode {
  const plan = resolveTrustStripPlan(storefrontTheme);
  if (plan === null) return <BenefitsSection />; // today's strip, byte-identical
  if (plan.mode === "hidden") return null;
  return <TrustStrip strip={plan.strip} containerWidth={containerWidth} spacing={spacing} />;
}

function renderCategoryStrip(
  categories: any[],
  storefrontTheme: StorefrontThemeConfig | null | undefined,
  containerWidth?: ContainerWidth,
  spacing?: SectionSpacing,
): ReactNode {
  const plan = resolveCategoryPlan(storefrontTheme);
  if (plan === null) return <CategorySection />; // today's circles, byte-identical
  if (plan.mode === "hidden") return null;
  return (
    <ConfiguredCategoryStrip
      strip={plan.strip}
      categories={categories}
      containerWidth={containerWidth}
      spacing={spacing}
    />
  );
}

// ── theme-driven section list (Phase 2, Step D) ───────────────────────────
//
// Once the published theme lists sections, that list is authoritative: the
// stored order renders verbatim, the footer is pinned last exactly once, and
// every section resolves through the same rules as the single-section plans.

function renderThemeSection(
  section: HomeSection,
  categories: any[],
  storefrontTheme: StorefrontThemeConfig,
  containerWidth: ContainerWidth,
  spacing: SectionSpacing,
  layoutId: HomeLayout,
  promoSide?: ReactNode,
  heroSideWrap = false,
): ReactNode {
  switch (section.type) {
    case "hero": {
      const hero = heroFromSection(section);
      if (!hero) return null;
      const hasPanel = promoSupportsHeroSide(hero.variant);
      const node = (
        <ConfiguredHero
          hero={hero}
          containerWidth={containerWidth}
          sidePromo={hasPanel ? promoSide : undefined}
        />
      );
      // Panel-less hero variants still honour "hero-side": hero + promo stay
      // in ONE flex row at every width (slider flex-1 min-w-0, card shrink-0
      // responsive width) so the promo never drops below the slider.
      if (promoSide && heroSideWrap && !hasPanel) {
        return (
          <div className="flex items-stretch gap-3" data-fm-hero-side="">
            <div className="min-w-0 flex-1">{node}</div>
            <div className="w-[96px] shrink-0 sm:w-[160px] md:w-[220px] lg:w-[280px]">{promoSide}</div>
          </div>
        );
      }
      return node;
    }
    case "categoryStrip": {
      const strip = categoryFromSection(section);
      return strip ? (
        <ConfiguredCategoryStrip strip={strip} categories={categories} containerWidth={containerWidth} spacing={spacing} />
      ) : null;
    }
    case "trustStrip": {
      const strip = trustStripFromSection(section, storefrontTheme.trustCards ?? []);
      return strip ? <TrustStrip strip={strip} containerWidth={containerWidth} spacing={spacing} /> : null;
    }
    case "productGrid": {
      if (!sectionEnabled(section)) return null;
      const className = visibilityClass(section.visibility, "block");
      return (
        <div className={className || undefined} data-fm-section={section.id}>
          <ProductCollectionSection
            settings={productSettingsFromSection(section)}
            containerWidth={containerWidth}
            spacing={spacing}
          />
        </div>
      );
    }
    case "appPromo": {
      // promoFlowSection returns null when a chrome placement claims the
      // promo on every bucket — the slot renderer owns it then.
      const flow = promoFlowSection(section, storefrontTheme, layoutId);
      if (!flow || !sectionEnabled(flow)) return null;
      return <AppPromoSection section={flow} containerWidth={containerWidth} />;
    }
    case "footer":
      return <Footer containerWidth={containerWidth} layoutId={layoutId} storefrontTheme={storefrontTheme} />;
    default:
      return null;
  }
}

// ── spacing-grid consumption (theme path only) ─────────────────────────────
//
// `grid` is the layout-resolved spacing grid (global layout.grid merged with
// this layout's page-level override). When it is null — no published theme or
// no grid configured — none of the wrappers/vars below are emitted and the
// theme path renders exactly as before.
//
//   • gridCssVars(grid)        → :root custom properties (+ media queries)
//   • sectionSpacingCss(id)    → per-section --fm-sec-* rules for overrides
//   • PageContainer            → padding-inline: var(--fm-grid-page-x, 0px)
//   • data-fm-spacing-sections → flex column gap: var(--fm-grid-section-gap-y)
//   • per-section wrapper      → --fm-sec-*/--fm-grid-section-pad-y padding
//   • footer                   → margin-top: var(--fm-grid-footer-gap-y) inside
//                                Footer.tsx (applies on every page the var is
//                                defined, e.g. via GlobalSpacingStyle)

/** Inline style consuming the spacing vars for one theme-path section. */
function themeSectionSpacingStyle(
  section: HomeSection,
  gridHasSectionPadY: boolean,
): CSSProperties | null {
  const sectionSpacing: SectionSpacingOverride | null = hasSectionSpacingOverride(section.spacing)
    ? section.spacing
    : null;
  if (!sectionSpacing && !gridHasSectionPadY) return null;

  const style: CSSProperties = {
    // Section override wins; otherwise the page grid's sectionPaddingY;
    // 0px keeps the section's own inner padding untouched.
    paddingBlock: sectionSpacing
      ? "var(--fm-sec-pad-y, var(--fm-grid-section-pad-y, 0px))"
      : "var(--fm-grid-section-pad-y, 0px)",
  };
  if (sectionSpacing) {
    style.paddingInline = "var(--fm-sec-pad-x, 0px)";
    // Only meaningful because the wrapper is `flex flex-col`.
    style.gap = "var(--fm-sec-gap, 0px)";
  }
  return style;
}

function renderThemeSections(
  storefrontTheme: StorefrontThemeConfig,
  sections: HomeSection[],
  categories: any[],
  layoutId: HomeLayout,
  geometry: { container: ContainerWidth; spacing: SectionSpacing },
  grid: LayoutGrid | null,
): ReactNode {
  const body = sections.filter((section) => section.type !== "footer");
  const footer = sections.find((section) => section.type === "footer");
  const hasHero = body.some((section) => section.type === "hero");
  const hasExplicitLayout3Sections = Boolean(storefrontTheme.layoutOverrides?.layout_3?.home?.sections?.length);

  const gridHasSectionPadY = Boolean(grid?.sectionPaddingY && spacingScaleHasValues(grid.sectionPaddingY));
  const gridHasSectionGapY = Boolean(grid?.sectionGapY && spacingScaleHasValues(grid.sectionGapY));

  // App-promo placement slots (chrome). The hero variant decides whether
  // "hero-side" has a real panel; without one it degrades to "above-hero".
  const heroSection = body.find((section) => section.type === "hero");
  const renderedHero = heroSection && heroSection.type === "hero" ? heroFromSection(heroSection) : null;
  const promoHeroVariant = renderedHero?.variant ?? null;
  // layout_1/2 heroes render standalone → ANY variant can host hero-side via a
  // responsive grid wrapper. layout_3's hero is embedded inside
  // CategoryLayout3 → only real side-panel variants qualify (else above-hero).
  const heroSideWrap = layoutId !== "layout_3";
  const promoSlots = promoSlotsForLayout(storefrontTheme, layoutId, promoHeroVariant, { heroSideWrap });
  const heroSideBuckets = promoSlots ? PROMO_BUCKETS.filter((bucket) => promoSlots[bucket] === "hero-side") : [];
  const heroSideLive = heroSideBuckets.length > 0 && Boolean(appPromoSectionForLayout(storefrontTheme, layoutId));
  // slider-panel keeps a legacy fallback on the buckets where hero-side is
  // not the effective slot, so the side panel is never left empty. With no
  // appPromo section at all, promoSideNode stays undefined and Hero renders
  // its own HeroSideFallback.
  const promoSideNode = heroSideLive ? (
    promoHeroVariant === "slider-panel" ? (
      <>
        <AppPromoSlot
          theme={storefrontTheme}
          layoutId={layoutId}
          slot="hero-side"
          heroVariant={promoHeroVariant}
          heroSideWrap={heroSideWrap}
          containerWidth={geometry.container}
          className="h-full"
        />
        <div
          className={
            visibilityClass(
              {
                mobile: !heroSideBuckets.includes("mobile"),
                tablet: !heroSideBuckets.includes("tablet"),
                desktop: !heroSideBuckets.includes("desktop"),
              },
              "block",
            ) || "block"
          }
        >
          <HeroSideFallback />
        </div>
      </>
    ) : (
      <AppPromoSlot
        theme={storefrontTheme}
        layoutId={layoutId}
        slot="hero-side"
        heroVariant={promoHeroVariant}
        heroSideWrap={heroSideWrap}
        containerWidth={geometry.container}
        className="h-full"
      />
    )
  ) : undefined;
  const promoSlotNode = (slot: "above-hero" | "below-hero") => (
    <AppPromoSlot
      theme={storefrontTheme}
      layoutId={layoutId}
      slot={slot}
      heroVariant={promoHeroVariant}
      heroSideWrap={heroSideWrap}
      containerWidth={geometry.container}
    />
  );

  interface Entry {
    key: string;
    section: HomeSection | null;
    node: ReactNode;
  }
  const entries: Entry[] = [];

  if (layoutId === "layout_2") {
    entries.push({
      key: "chrome-category-nav",
      section: null,
      node: <HorizontalCategoryNav categories={categories} containerWidth={geometry.container} />,
    });
  }
  if (layoutId === "layout_3" && !hasHero) {
    entries.push({
      key: "chrome-category-grid",
      section: null,
      node: (
        <CategoryLayout3
          categories={categories}
          containerWidth={geometry.container}
          heroNode={renderHeroForLayout(storefrontTheme, geometry.container, "layout_3", true)}
        />
      ),
    });
  }
  for (const section of body) {
    if (layoutId === "layout_3" && section.type === "hero") {
      const hero = heroFromSection(section);
      if (!hero) continue;
      entries.push({
        key: section.id,
        section,
        node: (
          <CategoryLayout3
            categories={categories}
            containerWidth={geometry.container}
            heroNode={
              <ConfiguredHero hero={hero} containerWidth={geometry.container} embedded sidePromo={promoSideNode} />
            }
          />
        ),
      });
      continue;
    }
    if (layoutId === "layout_3" && section.type === "categoryStrip" && !hasExplicitLayout3Sections) {
      continue;
    }
    const node = renderThemeSection(section, categories, storefrontTheme, geometry.container, geometry.spacing, layoutId, promoSideNode, heroSideWrap);
    if (node !== null) entries.push({ key: section.id, section, node });
  }

  // Hero-adjacent promo slots: above/below the hero entry (or the page edges
  // when the list has no hero). AppPromoSlot self-hides per device bucket.
  if (promoSlots) {
    const heroIndex = entries.findIndex((entry) => entry.section?.type === "hero");
    if (heroIndex >= 0) {
      entries.splice(heroIndex, 0, { key: "promo-above-hero", section: null, node: promoSlotNode("above-hero") });
      entries.splice(heroIndex + 2, 0, { key: "promo-below-hero", section: null, node: promoSlotNode("below-hero") });
    } else {
      entries.unshift({ key: "promo-above-hero", section: null, node: promoSlotNode("above-hero") });
      entries.push({ key: "promo-below-hero", section: null, node: promoSlotNode("below-hero") });
    }
  }

  const content = entries.map((entry) => {
    const style = entry.section ? themeSectionSpacingStyle(entry.section, gridHasSectionPadY) : null;
    if (!style) return <Fragment key={entry.key}>{entry.node}</Fragment>;
    return (
      <div
        key={entry.key}
        data-fm-section={entry.section!.id}
        className="flex flex-col"
        style={style}
      >
        {entry.node}
      </div>
    );
  });

  // CSS: grid vars on :root (only when a grid is configured) plus per-section
  // --fm-sec-* rules for every section spacing override — overrides work even
  // when no grid exists, so they are computed independently of `grid`.
  const spacingCss =
    (grid ? gridCssVars(grid) : "") +
    body
      .filter((section) => hasSectionSpacingOverride(section.spacing))
      .map((section) => sectionSpacingCss(section.id, section.spacing as SectionSpacingOverride))
      .join("");

  return (
    <>
      {spacingCss ? <style dangerouslySetInnerHTML={{ __html: spacingCss }} /> : null}
      <PageContainer>
        {gridHasSectionGapY ? (
          <div data-fm-spacing-sections="" className="flex flex-col" style={{ rowGap: "var(--fm-grid-section-gap-y, 0px)" }}>
            {content}
          </div>
        ) : (
          content
        )}
        {footer ? (
          <Fragment key={footer.id}>
            {renderThemeSection(footer, categories, storefrontTheme, geometry.container, geometry.spacing, layoutId)}
          </Fragment>
        ) : null}
      </PageContainer>
    </>
  );
}

function renderSection(
  section: HomepageSection,
  categories: any[],
  storefrontTheme: StorefrontThemeConfig | null | undefined,
  containerWidth?: ContainerWidth,
  layoutId?: HomeLayout,
): ReactNode {
  switch (section.type) {
    case 'hero':
      return renderHero(storefrontTheme, containerWidth);
    case 'horizontalCategoryNav':
      return <HorizontalCategoryNav categories={categories} containerWidth={containerWidth} />;
    case 'categoryGrid': {
      const heroNode = renderHeroForLayout(storefrontTheme, containerWidth, layoutId ?? "layout_3", true);
      return <CategoryLayout3 categories={categories} containerWidth={containerWidth} heroNode={heroNode} />;
    }
    case 'benefits':
      return renderTrustStrip(storefrontTheme, containerWidth);
    case 'categoryCircles':
      return renderCategoryStrip(categories, storefrontTheme, containerWidth);
    case 'productCollection':
      return <ProductCollectionSection settings={section.settings} containerWidth={containerWidth} />;
    case "footer":
      return <Footer containerWidth={containerWidth} layoutId={layoutId} storefrontTheme={storefrontTheme} />;
    default:
      return null; // unknown types never render
  }
}

export default function LayoutProvider({ layoutType, categories, config, storefrontTheme }: LayoutProviderProps) {
  const layoutId = normalizeLayoutId(layoutType);
  const geometry = resolveStorefrontLayout(storefrontTheme, layoutId);
  const hasGlobalThemeSections = themeSectionsAuthoritative(storefrontTheme);
  const resolvedSections = resolveSectionsForLayout(storefrontTheme, layoutId);

  if (storefrontTheme && (resolvedSections || hasGlobalThemeSections)) {
    return renderThemeSections(
      storefrontTheme,
      resolvedSections?.sections ?? storefrontTheme.pages.home.sections,
      categories,
      layoutId,
      geometry ?? { container: "standard", spacing: "standard" },
      resolveLayoutGrid(storefrontTheme, layoutId),
    );
  }

  const allSections = getRenderableSections(config ?? getDefaultHomepageConfig(), layoutId);
  const hasPrimaryCatNav = allSections.some(
    ({ section }) => section.type === "horizontalCategoryNav" || section.type === "categoryGrid",
  );
  // Eliminate duplicate category browsing strip when Layout 2 (HorizontalCategoryNav)
  // or Layout 3 (Category Sidebar) already provides top-level category discovery.
  const sections = hasPrimaryCatNav
    ? allSections.filter(({ section }) => section.type !== "categoryCircles")
    : allSections;

  return (
    <>
      {sections.map(({ section, wrapperClass }) => {
        const node = section.type === "hero"
          ? renderHeroForLayout(storefrontTheme, geometry?.container, layoutId)
          : renderSection(section, categories, storefrontTheme, geometry?.container, layoutId);
        // For categoryGrid (Layout 3), render on all breakpoints so mobile horizontal pills + hero render cleanly.
        const resolvedWrapper = section.type === "categoryGrid" ? null : wrapperClass;
        return resolvedWrapper ? (
          <div key={section.id} className={resolvedWrapper} data-fm-section={section.id}>
            {node}
          </div>
        ) : (
          <Fragment key={section.id}>{node}</Fragment>
        );
      })}
    </>
  );
}