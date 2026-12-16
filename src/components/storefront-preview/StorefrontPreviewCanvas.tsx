"use client";

// Storefront preview canvas (Phase 1e header + Phase 2, Step E full page).
// Lives at /storefront-preview inside the normal root layout (the site navbar
// hides on this route) and is driven only by postMessage from the admin preview
// modal: the draft config is validated here before rendering, so an invalid
// draft can never be previewed.
//
// The page renders from the UNSAVED draft:
//   • a complete section list (it includes the footer) renders as stored,
//   • otherwise today's live layout renders, with the draft's hero / category /
//     trust settings applied — exactly what publishing would do at that point.
// Product and category data is fetched live in the admin session only; the
// draft itself is never written anywhere, and nothing is shown to customers.
// Admin-only: the route is public but content requires an ADMIN session.

import { Fragment, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Lock } from "lucide-react";
import type { HomeLayout, HomeSection, SectionVisibility, StorefrontThemeConfig } from "@/lib/storefront-theme/model";
import { resolveProductPageDesign } from "@/lib/storefront-theme/model";
import { getDefaultStorefrontThemeConfig } from "@/lib/storefront-theme/defaults";
import { validateStorefrontThemeConfig } from "@/lib/storefront-theme/schema";
import { resolveHeaderPlan } from "@/lib/storefront-theme/plan";
import {
  readPreviewMessage,
  STOREFRONT_PREVIEW_READY,
  type PreviewPaletteTokens,
} from "@/lib/storefront-theme/preview";
import { TOKEN_TO_CSS_VAR } from "@/lib/palette/css";
import {
  getDefaultHomepageConfig,
  normalizeLayoutId,
  visibilityClass as legacyVisibilityClass,
  type ProductCollectionSettings,
} from "@/lib/homepage-config/core";
import type { LegacyHomeSection } from "@/lib/storefront-home/sections";
import { productSettingsFromSection, resolveSectionsForLayout, sectionEnabled, themeSectionsAuthoritative } from "@/lib/storefront-home/sections";
import { resolveStorefrontLayout } from "@/lib/storefront-home/layout";
import type { ContainerWidth, SectionSpacing } from "@/lib/storefront-theme/model";
import { defaultHeroVariantForLayout, heroFromSection, resolveHeroPlan } from "@/lib/storefront-home/hero";
import { resolveTrustStripPlan, trustStripFromSection } from "@/lib/storefront-home/trust";
import { categoryFromSection, resolveCategoryPlan } from "@/lib/storefront-home/categories";
import { useNavbarState } from "@/components/publicnavbar/useNavbarState";
import ConfiguredHeader from "@/components/publicnavbar/ConfiguredHeader";
import ModernNavbar from "@/components/publicnavbar/variants/ModernNavbar";
import DefaultNavbar from "@/components/publicnavbar/variants/DefaultNavbar";
import ConfiguredHero, { HeroSideFallback } from "@/components/storefront-home/Hero";
import { visibilityClass } from "@/lib/storefront-home/visibility";
import TrustStrip from "@/components/storefront-home/TrustStrip";
import { CategoryStripView } from "@/components/storefront-home/CategoryStrip";
import AppPromoSection from "@/components/storefront-home/AppPromoSection";
import AppPromoSlot from "@/components/storefront-home/AppPromoSlot";
import { appPromoSectionForLayout, promoFlowSection, promoSlotsForLayout, promoSupportsHeroSide, PROMO_BUCKETS } from "@/lib/storefront-theme/promo-slots";
import HeroSlider from "@/components/homesections/HomeSection";
import CategorySection from "@/components/homesections/CategorySection";
import ProductSection from "@/components/homesections/ProductSection";
import BenefitsSection from "../../../public/svg/BenefitsSection";
import HorizontalCategoryNav from "@/components/homesections/CategoryLayout_2";
import CategoryLayout3 from "@/components/homesections/CategoryLayout_3";
import Footer from "@/components/footer/Footer";

// The product page is a large client component — load it only when the admin
// actually previews the Single Product page (dynamic import keeps the home
// preview bundle unchanged).
const SingleProductClient = dynamic(
  () => import("@/app/products/[id]/SingleProductClient"),
  { ssr: false },
);
import { useGetCategoriesByTagQuery, useGetCategoriesQuery } from "@/features/apiSlice";
import {
  useGetActiveHomeLayoutQuery,
  useGetLegacyHomepageConfigQuery,
  useGetPreviewProductsQuery,
} from "@/features/storefrontThemeApi";

type PreviewCategories = Parameters<typeof CategoryStripView>[0]["categories"];

const VISIBLE_EVERYWHERE: SectionVisibility = { mobile: true, tablet: true, desktop: true };

export default function StorefrontPreviewCanvas() {
  const nav = useNavbarState();
  const [draft, setDraft] = useState<StorefrontThemeConfig | null>(null);
  const [previewLayoutType, setPreviewLayoutType] = useState<HomeLayout | null>(null);
  const [paletteTokens, setPaletteTokens] = useState<PreviewPaletteTokens | undefined>(undefined);
  const [previewPage, setPreviewPage] = useState<"home" | "product">("home");
  const [productSlug, setProductSlug] = useState<string | null>(null);
  const [previewProduct, setPreviewProduct] = useState<any>(null);
  const [productState, setProductState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const isAdmin = nav.user?.role === "ADMIN";

  useEffect(() => {
    // The iframe announces readiness so the modal can (re)post the draft even
    // if it fired its first message before hydration finished.
    window.parent?.postMessage({ type: STOREFRONT_PREVIEW_READY }, window.location.origin);

    const onMessage = (event: MessageEvent) => {
      const msg = readPreviewMessage({
        origin: event.origin,
        expectedOrigin: window.location.origin,
        data: event.data,
      });
      if (!msg) return;
      const validation = validateStorefrontThemeConfig(msg.config);
      if (!validation.ok || !validation.config) {
        console.warn("Storefront preview: invalid draft ignored:", validation.message);
        return;
      }
      setDraft(validation.config);
      if (msg.layoutType) setPreviewLayoutType(msg.layoutType);
      setPaletteTokens(msg.palette);
      setPreviewPage(msg.page ?? "home");
      setProductSlug(msg.page === "product" ? (msg.productSlug ?? null) : null);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // Palette preview: override the storefront's :root color variables inside
  // this iframe only. The style element is created once and its text is
  // swapped per message; it is removed on unmount. Token values were already
  // sanitized by readPreviewMessage, and --fm-*/--color-* aliases resolve
  // through these vars, so every themed surface follows the palette.
  useEffect(() => {
    const style = document.createElement("style");
    style.id = "fm-preview-palette";
    document.head.appendChild(style);
    return () => style.remove();
  }, []);

  useEffect(() => {
    const style = document.getElementById("fm-preview-palette");
    if (!style) return;
    if (!paletteTokens) {
      style.textContent = "";
      return;
    }
    const lines = TOKEN_TO_CSS_VAR
      .map(([token, cssVar]) => [cssVar, paletteTokens[token]] as const)
      .filter((entry): entry is readonly [string, string] => typeof entry[1] === "string")
      .map(([cssVar, value]) => `  ${cssVar}: ${value};`);
    style.textContent = lines.length > 0 ? `:root {\n${lines.join("\n")}\n}` : "";
  }, [paletteTokens]);

  // Single-product draft preview: fetch the real public product payload so the
  // actual SingleProductClient renders with the draft's product design. The
  // fetch is admin-session only (same trust level as the rest of this canvas)
  // and hits the public product endpoint — no draft data is written anywhere.
  useEffect(() => {
    if (previewPage !== "product" || !productSlug) {
      setPreviewProduct(null);
      setProductState("idle");
      return;
    }
    let cancelled = false;
    setProductState("loading");
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/products/${encodeURIComponent(productSlug)}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
      .then((json) => {
        if (cancelled) return;
        if (json?.data) {
          setPreviewProduct(json.data);
          setProductState("ready");
        } else {
          setProductState("error");
        }
      })
      .catch(() => { if (!cancelled) setProductState("error"); });
    return () => { cancelled = true; };
  }, [previewPage, productSlug]);

  // Until the draft arrives the default config renders, so the canvas is never empty.
  const previewConfig = draft ?? getDefaultStorefrontThemeConfig();
  const activeLayoutQuery = useGetActiveHomeLayoutQuery(undefined, { skip: Boolean(previewLayoutType) });
  const effectiveLayoutId = normalizeLayoutId(previewLayoutType ?? activeLayoutQuery.data?.data?.layoutType ?? nav.activeLayoutType);
  const hasGlobalThemeSections = themeSectionsAuthoritative(previewConfig);
  const resolvedSections = resolveSectionsForLayout(previewConfig, effectiveLayoutId);
  const themeMode = resolvedSections !== null || hasGlobalThemeSections;
  const categoryPlan = resolveCategoryPlan(previewConfig);
  const needsFeatured = !themeMode && categoryPlan?.mode === "configured" && categoryPlan.strip.source === "featured";

  // Live data: categories for the strip views, today's layout only when the
  // draft doesn't carry a complete section list.
  const { data: categories } = useGetCategoriesQuery();
  const { data: featuredCategories } = useGetCategoriesByTagQuery("featured", { skip: !needsFeatured });
  const legacyConfigQuery = useGetLegacyHomepageConfigQuery(undefined, { skip: themeMode });
  const legacySections: LegacyHomeSection[] = (() => {
    const payload = legacyConfigQuery.data?.data;
    const raw = payload?.source === "published"
      ? payload.config?.layouts?.[effectiveLayoutId]?.sections
      : getDefaultHomepageConfig().layouts[effectiveLayoutId].sections;
    return Array.isArray(raw) ? (raw as unknown as LegacyHomeSection[]) : [];
  })();

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
        <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-6 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <Lock className="mx-auto h-6 w-6 text-slate-400" aria-hidden="true" />
          <h1 className="mt-3 text-sm font-semibold text-slate-800">Admin preview</h1>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            Sign in with an admin account to open the storefront preview.
          </p>
          <Link
            href="/login"
            className="mt-4 inline-flex h-8 items-center rounded border border-primary bg-primary px-3 text-[12px] font-semibold text-white hover:bg-primary-hover"
          >
            Go to sign in
          </Link>
        </div>
      </div>
    );
  }

  const plan = resolveHeaderPlan({ layoutType: effectiveLayoutId, published: previewConfig });
  const geometry = resolveStorefrontLayout(previewConfig, effectiveLayoutId) ?? { container: "standard", spacing: "standard" };
  const stripCategories = categoryPlan?.mode === "configured" && categoryPlan.strip.source === "featured"
    ? featuredCategories
    : categories;

  return (
    <div className="min-h-screen bg-slate-50">
      <div
        role="status"
        className="sticky top-0 z-50 border-b border-amber-200 bg-amber-50/95 px-3 py-1 text-center text-[11px] font-semibold uppercase tracking-wide text-amber-700"
      >
        Draft — not live · nothing here is published · {previewPage === "product" ? "single product" : "homepage"} · {effectiveLayoutId.replace("_", " ")}{draft ? "" : " · default draft"}
      </div>

      {plan.mode === "configured" ? (
        <ConfiguredHeader nav={nav} plan={plan} layoutType={effectiveLayoutId} />
      ) : plan.variant === "modern" ? (
        <ModernNavbar nav={nav} />
      ) : (
        <DefaultNavbar nav={nav} />
      )}

      {previewPage === "product" ? (
        <main aria-label="Single product preview">
          {productState === "ready" && previewProduct ? (
            <SingleProductClient
              initialProduct={previewProduct}
              productDesign={resolveProductPageDesign(previewConfig, effectiveLayoutId)}
            />
          ) : productState === "error" ? (
            <div className="mx-auto max-w-md px-6 py-16 text-center">
              <p className="text-sm font-semibold text-slate-800">Couldn&apos;t load the preview product</p>
              <p className="mt-1 text-xs text-slate-500">The product may have been removed, or the slug is unavailable.</p>
            </div>
          ) : (
            <div className="mx-auto max-w-md px-6 py-16 text-center" aria-busy="true">
              <p className="text-sm text-slate-500">Loading product preview…</p>
            </div>
          )}
        </main>
      ) : (
      <main aria-label="Homepage preview">
        {resolvedSections ? (
          <ThemeSections
            config={previewConfig}
            sections={resolvedSections.sections}
            layoutId={effectiveLayoutId}
            categories={stripCategories}
            containerWidth={geometry.container}
            spacing={geometry.spacing}
          />
        ) : (
          <LegacyLayout
            config={previewConfig}
            sections={legacySections}
            layoutId={effectiveLayoutId}
            categories={stripCategories}
            containerWidth={geometry.container}
          />
        )}
      </main>
      )}
    </div>
  );
}

// ── theme section list (complete draft) ────────────────────────────────────

function renderPreviewHeroForLayout(
  config: StorefrontThemeConfig,
  containerWidth: ContainerWidth,
  layoutId: HomeLayout,
  embedded: boolean = false,
) {
  const plan = resolveHeroPlan(config, layoutId);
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

function ThemeSections({ config, sections, layoutId, categories, containerWidth, spacing }: {
  config: StorefrontThemeConfig;
  sections: HomeSection[];
  layoutId: HomeLayout;
  categories: PreviewCategories;
  containerWidth: ContainerWidth;
  spacing: SectionSpacing;
}) {
  const body = sections.filter((section) => section.type !== "footer");
  const footer = sections.find((section) => section.type === "footer");
  const hasHero = body.some((section) => section.type === "hero");
  const hasExplicitLayout3Sections = Boolean(config.layoutOverrides?.layout_3?.home?.sections?.length);

  // App-promo placement slots — mirrors LayoutProvider so the preview matches
  // what publishing would render.
  const heroSection = body.find((section) => section.type === "hero");
  const renderedHero = heroSection && heroSection.type === "hero" ? heroFromSection(heroSection) : null;
  const promoHeroVariant = renderedHero?.variant ?? null;
  // Mirrors LayoutProvider: layout_1/2 heroes wrap panel-less variants in a
  // grid; layout_3's embedded hero keeps the panel-only rule.
  const heroSideWrap = layoutId !== "layout_3";
  const promoSlots = promoSlotsForLayout(config, layoutId, promoHeroVariant, { heroSideWrap });
  const heroSideBuckets = promoSlots ? PROMO_BUCKETS.filter((bucket) => promoSlots[bucket] === "hero-side") : [];
  const heroSideLive = heroSideBuckets.length > 0 && Boolean(appPromoSectionForLayout(config, layoutId));
  // Mirrors LayoutProvider: slider-panel keeps a legacy fallback on buckets
  // where hero-side is not the effective slot so the panel is never empty.
  const promoSideNode = heroSideLive ? (
    promoHeroVariant === "slider-panel" ? (
      <>
        <AppPromoSlot theme={config} layoutId={layoutId} slot="hero-side" heroVariant={promoHeroVariant} heroSideWrap={heroSideWrap} containerWidth={containerWidth} className="h-full" />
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
      <AppPromoSlot theme={config} layoutId={layoutId} slot="hero-side" heroVariant={promoHeroVariant} heroSideWrap={heroSideWrap} containerWidth={containerWidth} className="h-full" />
    )
  ) : undefined;
  const promoSlotNode = (slot: "above-hero" | "below-hero") => (
    <AppPromoSlot theme={config} layoutId={layoutId} slot={slot} heroVariant={promoHeroVariant} heroSideWrap={heroSideWrap} containerWidth={containerWidth} />
  );
  const heroIndex = body.findIndex((section) => section.type === "hero");

  return (
    <>
      {layoutId === "layout_2" ? (
        <HorizontalCategoryNav
          categories={(categories ?? []) as unknown as Parameters<typeof HorizontalCategoryNav>[0]["categories"]}
          containerWidth={containerWidth}
        />
      ) : null}
      {layoutId === "layout_3" && !hasHero ? (
        <CategoryLayout3
          categories={(categories ?? []) as unknown as Parameters<typeof CategoryLayout3>[0]["categories"]}
          containerWidth={containerWidth}
          heroNode={renderPreviewHeroForLayout(config, containerWidth, "layout_3", true)}
        />
      ) : null}
      {promoSlots && heroIndex < 0 ? promoSlotNode("above-hero") : null}
      {body.map((section, index) => {
        const wrapPromo = promoSlots !== null && index === heroIndex;
        let node: ReactNode = null;
        if (layoutId === "layout_3" && section.type === "hero") {
          const hero = heroFromSection(section);
          if (hero) {
            node = (
              <CategoryLayout3
                categories={(categories ?? []) as unknown as Parameters<typeof CategoryLayout3>[0]["categories"]}
                containerWidth={containerWidth}
                heroNode={<ConfiguredHero hero={hero} containerWidth={containerWidth} embedded sidePromo={promoSideNode} />}
              />
            );
          }
        } else if (!(layoutId === "layout_3" && section.type === "categoryStrip" && !hasExplicitLayout3Sections)) {
          node = renderThemeSection(section, config, categories, containerWidth, spacing, layoutId, promoSideNode, heroSideWrap);
        }
        return (
          <Fragment key={section.id}>
            {wrapPromo ? promoSlotNode("above-hero") : null}
            {node}
            {wrapPromo ? promoSlotNode("below-hero") : null}
          </Fragment>
        );
      })}
      {promoSlots && heroIndex < 0 ? promoSlotNode("below-hero") : null}
      {footer ? <Footer containerWidth={containerWidth} layoutId={layoutId} storefrontTheme={config} /> : null}
    </>
  );
}

function renderThemeSection(
  section: HomeSection,
  config: StorefrontThemeConfig,
  categories: PreviewCategories,
  containerWidth: ContainerWidth,
  spacing: SectionSpacing,
  layoutId: HomeLayout,
  promoSide?: ReactNode,
  heroSideWrap = false,
) {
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
        <CategoryStripView strip={strip} categories={categories} containerWidth={containerWidth} spacing={spacing} />
      ) : null;
    }
    case "trustStrip": {
      const strip = trustStripFromSection(section, config.trustCards ?? []);
      return strip ? <TrustStrip strip={strip} containerWidth={containerWidth} spacing={spacing} /> : null;
    }
    case "productGrid": {
      if (!sectionEnabled(section)) return null;
      return (
        <PreviewProductGrid
          settings={productSettingsFromSection(section)}
          visibility={section.visibility}
          containerWidth={containerWidth}
          spacing={spacing}
        />
      );
    }
    case "appPromo": {
      const flow = promoFlowSection(section, config, layoutId);
      if (!flow || !sectionEnabled(flow)) return null;
      return <AppPromoSection section={flow} containerWidth={containerWidth} />;
    }
    case "footer":
      return <Footer containerWidth={containerWidth} layoutId={layoutId} storefrontTheme={config} />;
    default:
      return null;
  }
}

// ── today's live layout (partial or empty draft) ───────────────────────────

function LegacyLayout({ config, sections, layoutId, categories, containerWidth }: {
  config: StorefrontThemeConfig;
  sections: LegacyHomeSection[];
  layoutId: HomeLayout;
  categories: PreviewCategories;
  containerWidth: ContainerWidth;
}) {
  const enabled = sections.filter((section) => section.enabled !== false);
  const hasPrimaryCatNav = enabled.some(
    (section) => section.type === "horizontalCategoryNav" || section.type === "categoryGrid",
  );
  const visibleSections = hasPrimaryCatNav
    ? enabled.filter((section) => section.type !== "categoryCircles")
    : enabled;

  return (
    <>
      {visibleSections.map((section) => {
        const className = legacyVisibilityClass(section.visibility ?? VISIBLE_EVERYWHERE);
        if (className === "never") return null;
        const node = renderLegacySection(section, config, layoutId, categories, containerWidth);
        const resolvedClass = section.type === "categoryGrid" ? null : className;
        return resolvedClass ? (
          <div key={section.id} className={resolvedClass}>{node}</div>
        ) : (
          <Fragment key={section.id}>{node}</Fragment>
        );
      })}
    </>
  );
}

function legacyProductSettings(section: LegacyHomeSection): ProductCollectionSettings {
  const settings = (section.settings ?? {}) as Partial<ProductCollectionSettings>;
  return {
    source: settings.source ?? "featured",
    title: settings.title ?? "Featured",
    subtitle: settings.subtitle ?? null,
    limit: settings.limit ?? 12,
    columns: settings.columns ?? { mobile: 2, tablet: 5, desktop: 6 },
    showSeeAll: settings.showSeeAll !== false,
  };
}

function renderLegacyHero(config: StorefrontThemeConfig, containerWidth: ContainerWidth) {
  const plan = resolveHeroPlan(config);
  if (plan === null) return <HeroSlider />;
  if (plan.mode === "hidden") return null;
  return <ConfiguredHero hero={plan.hero} containerWidth={containerWidth} />;
}

function renderLegacySection(
  section: LegacyHomeSection,
  config: StorefrontThemeConfig,
  layoutId: HomeLayout,
  categories: PreviewCategories,
  containerWidth: ContainerWidth,
) {
  switch (section.type) {
    case "hero": {
      const plan = resolveHeroPlan(config, layoutId);
      if (plan === null) return renderPreviewHeroForLayout(config, containerWidth, layoutId);
      if (plan.mode === "hidden") return null;
      return <ConfiguredHero hero={plan.hero} containerWidth={containerWidth} />;
    }
    case "benefits": {
      const plan = resolveTrustStripPlan(config);
      if (plan === null) return <BenefitsSection />;
      if (plan.mode === "hidden") return null;
      return <TrustStrip strip={plan.strip} containerWidth={containerWidth} />;
    }
    case "categoryCircles": {
      const plan = resolveCategoryPlan(config);
      if (plan === null) return <CategorySection />;
      if (plan.mode === "hidden") return null;
      return <CategoryStripView strip={plan.strip} categories={categories} containerWidth={containerWidth} />;
    }
    case "horizontalCategoryNav":
      return (
        <HorizontalCategoryNav
          categories={(categories ?? []) as unknown as Parameters<typeof HorizontalCategoryNav>[0]["categories"]}
          containerWidth={containerWidth}
        />
      );
    case "categoryGrid": {
      const heroNode = renderPreviewHeroForLayout(config, containerWidth, layoutId, true);
      return (
        <CategoryLayout3
          categories={(categories ?? []) as unknown as Parameters<typeof CategoryLayout3>[0]["categories"]}
          containerWidth={containerWidth}
          heroNode={heroNode}
        />
      );
    }
    case "productCollection":
      return <PreviewProductGrid settings={legacyProductSettings(section)} containerWidth={containerWidth} />;
    case "footer":
      return <Footer containerWidth={containerWidth} layoutId={layoutId} storefrontTheme={config} />;
    default:
      return null;
  }
}

// ── live product row (client fetch, one hook per row) ──────────────────────

function PreviewProductGrid({ settings, visibility, containerWidth, spacing }: {
  settings: ProductCollectionSettings;
  visibility?: SectionVisibility;
  containerWidth?: ContainerWidth;
  spacing?: SectionSpacing;
}) {
  const { data, isLoading } = useGetPreviewProductsQuery({ source: settings.source, limit: settings.limit });
  const products = Array.isArray(data?.data) ? data.data : [];
  const className = visibility ? legacyVisibilityClass(visibility) : null;

  return (
    <div className={className && className !== "never" ? className : undefined}>
      {isLoading ? (
        <div className="mx-auto max-w-7xl px-4 py-6">
          <div className="h-48 animate-pulse rounded-lg border border-slate-200 bg-white" />
        </div>
      ) : (
        <ProductSection
          title={settings.title}
          subtitle={settings.subtitle}
          showSeeAll={settings.showSeeAll}
          columns={settings.columns}
          products={products}
          containerWidth={containerWidth}
          spacing={spacing}
        />
      )}
    </div>
  );
}
