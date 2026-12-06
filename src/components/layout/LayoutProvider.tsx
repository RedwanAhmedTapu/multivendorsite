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
import { Fragment, type ReactNode } from 'react';
import Footer from "@/components/footer/Footer";
import CategorySection from "@/components/homesections/CategorySection";
import HeroSlider from "@/components/homesections/HomeSection";
import ProductCollectionSection from "@/components/homesections/ProductCollectionSection";
import BenefitsSection from "../../../public/svg/BenefitsSection";
import HorizontalCategoryNav from "@/components/homesections/CategoryLayout_2";
import CategoryLayout3 from "@/components/homesections/CategoryLayout_3";
import TrustStrip from "@/components/storefront-home/TrustStrip";
import ConfiguredHero from "@/components/storefront-home/Hero";
import ConfiguredCategoryStrip from "@/components/storefront-home/CategoryStrip";
import { resolveTrustStripPlan, trustStripFromSection } from "@/lib/storefront-home/trust";
import { defaultHeroVariantForLayout, heroFromSection, resolveHeroPlan } from "@/lib/storefront-home/hero";
import { categoryFromSection, resolveCategoryPlan } from "@/lib/storefront-home/categories";
import { productSettingsFromSection, resolveSectionsForLayout, sectionEnabled, themeSectionsAuthoritative } from "@/lib/storefront-home/sections";
import { resolveStorefrontLayout } from "@/lib/storefront-home/layout";
import { visibilityClass } from "@/lib/storefront-home/visibility";
import type {
  ContainerWidth,
  HomeLayout,
  HomeSection,
  SectionSpacing,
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
): ReactNode {
  switch (section.type) {
    case "hero": {
      const hero = heroFromSection(section);
      return hero ? <ConfiguredHero hero={hero} containerWidth={containerWidth} /> : null;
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
    case "footer":
      return <Footer containerWidth={containerWidth} />;
    default:
      return null;
  }
}

function renderThemeSections(
  storefrontTheme: StorefrontThemeConfig,
  sections: HomeSection[],
  categories: any[],
  layoutId: HomeLayout,
  geometry: { container: ContainerWidth; spacing: SectionSpacing },
): ReactNode {
  const body = sections.filter((section) => section.type !== "footer");
  const footer = sections.find((section) => section.type === "footer");
  const hasHero = body.some((section) => section.type === "hero");
  const hasExplicitLayout3Sections = Boolean(storefrontTheme.layoutOverrides?.layout_3?.home?.sections?.length);

  return (
    <>
      {layoutId === "layout_2" ? <HorizontalCategoryNav categories={categories} containerWidth={geometry.container} /> : null}
      {layoutId === "layout_3" && !hasHero ? (
        <CategoryLayout3
          categories={categories}
          containerWidth={geometry.container}
          heroNode={renderHeroForLayout(storefrontTheme, geometry.container, "layout_3", true)}
        />
      ) : null}
      {body.map((section) => {
        if (layoutId === "layout_3" && section.type === "hero") {
          const hero = heroFromSection(section);
          if (!hero) return null;
          return (
            <Fragment key={section.id}>
              <CategoryLayout3
                categories={categories}
                containerWidth={geometry.container}
                heroNode={<ConfiguredHero hero={hero} containerWidth={geometry.container} embedded />}
              />
            </Fragment>
          );
        }
        if (layoutId === "layout_3" && section.type === "categoryStrip" && !hasExplicitLayout3Sections) {
          return null;
        }
        return (
          <Fragment key={section.id}>
            {renderThemeSection(section, categories, storefrontTheme, geometry.container, geometry.spacing, layoutId)}
          </Fragment>
        );
      })}
      {footer ? (
        <Fragment key={footer.id}>
          {renderThemeSection(footer, categories, storefrontTheme, geometry.container, geometry.spacing, layoutId)}
        </Fragment>
      ) : null}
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
      return <Footer containerWidth={containerWidth} layoutId={layoutId} />;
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