"use client";

// components/admin/theme-manager/StorefrontHomeEditor.tsx
//
// ADMIN editor for the homepage (Phase 2, Steps A–D): the section manager
// (order, enable/disable, per-device visibility, variants), plus the hero,
// category-strip and trust-strip settings. Shares the draft lifecycle with the
// header editor (useThemeDraftEditor), so both pages edit the same
// storefront-theme draft. The section list drives the live page once it
// includes the footer and is published; until then today's layout renders.

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, ChevronDown, ChevronUp, Eye, GripVertical, Info, Layers, Link2, Plus, RefreshCw, Smartphone, Trash2 } from "lucide-react";
import type { AppPromoOrientation, HomeLayout, HomeSection, PromoPlacement, PromoSlot, StorefrontThemeConfig, TrustCard } from "@/lib/storefront-theme/model";
import {
  CATEGORY_STRIP_VARIANTS, CONTAINER_WIDTHS, HERO_HEIGHTS, HERO_VARIANTS, HOME_LAYOUTS, PROMO_SLOT_GROUPS,
  PROMO_SLOT_LABELS, PROMO_SLOTS, SECTION_REGISTRY,
  SECTION_SPACINGS, TRUST_STRIP_VARIANTS,
  type ContainerWidth, type SectionSpacing,
} from "@/lib/storefront-theme/registry";
import { analyzeStorefrontRisks } from "@/lib/storefront-theme/risks";
import {
  CONTAINER_WIDTH_LABEL, describeLayoutForPublish, resolveStorefrontLayout, SECTION_SPACING_LABEL,
} from "@/lib/storefront-home/layout";
import {
  createHeroSection, describeHeroForPublish, HERO_HEIGHT_LABEL, withHeroSection, withoutHeroSections, type HeroSection,
} from "@/lib/storefront-home/hero";
import {
  CATEGORY_MAX_ITEMS, CATEGORY_MIN_ITEMS, describeCategoriesForPublish, isCategorySource,
  withCategoryStripSection, withoutCategoryStripSections, type CategoryStripSection,
} from "@/lib/storefront-home/categories";
import {
  addTrustCard, describeHomeForPublish, MAX_TRUST_CARDS, moveTrustCard, removeTrustCard,
  repairTrustCardIds, resolveTrustStripPlan, TRUST_COLUMNS, trustCardEnabled, trustCardVisibility,
  withTrustStripSection, withoutTrustStripSections, type TrustColumns, type TrustStripSection,
} from "@/lib/storefront-home/trust";
import {
  MAX_THEME_SECTIONS, canAddSection, createProductSection, describeSectionsForPublish, moveThemeSection,
  PRODUCT_SECTION_CAP, removeThemeSection, reorderThemeSections, resolveSectionsForLayout,
  sectionEnabled, sectionLabel, seedThemeSections, toggleThemeSection, unmappableLegacyTypes,
  type LegacyHomeSection,
} from "@/lib/storefront-home/sections";
import { getDefaultHomepageConfig, normalizeLayoutId } from "@/lib/homepage-config/core";
import { normalizeItemId } from "@/lib/storefront-theme/ids";
import { VISIBLE_EVERYWHERE } from "@/lib/storefront-home/visibility";
import { useGetActiveHomeLayoutQuery, useGetLegacyHomepageConfigQuery } from "@/features/storefrontThemeApi";
import { TRUST_ICON_COMPONENTS } from "@/components/storefront-home/trust-icons";
import TrustStrip from "@/components/storefront-home/TrustStrip";
import CategoryPicker from "./CategoryPicker";
import LayoutTargetBar, { LAYOUT_LABELS, type EditScope } from "./LayoutTargetBar";
import SmartLinkingPanel, { type SmartLinkTarget } from "./SmartLinkingPanel";
import { SectionSpacingEditor } from "./SpacingScaleInputs";
import StorefrontPreviewModal from "./StorefrontPreviewModal";
import ThemeConfirmDialog from "./ThemeConfirmDialog";
import ThemeLifecycleBar from "./ThemeLifecycleBar";
import {
  BTN_PRIMARY, BTN_SECONDARY, CARD, CheckRow, DeviceVisibilityFields, Field, IconGrid, INPUT,
  OptionCards, PresetPicker, RiskWarnings, SectionCard, SELECT, ToneSwatches,
} from "./theme-editor-ui";
import { useThemeDraftEditor } from "./useThemeDraftEditor";

const TRUST_META = SECTION_REGISTRY.trustStrip;

type AppPromoSection = Extract<HomeSection, { type: "appPromo" }>;

/** Editor-side cap for app-promo sections; the contract only bounds the total count. */
const APP_PROMO_CAP = 4;

function appPromoCount(sections: HomeSection[]): number {
  return sections.filter((s) => s.type === "appPromo").length;
}

function canAddAppPromoSection(sections: HomeSection[]): boolean {
  return sections.length < MAX_THEME_SECTIONS && appPromoCount(sections) < APP_PROMO_CAP;
}

/** Insert an app-promo section before the pinned footer (mirrors createProductSection). */
function createAppPromoSection(sections: HomeSection[]): HomeSection[] {
  if (!canAddAppPromoSection(sections)) return sections;
  const taken = new Set(sections.map((s) => s.id));
  const section: AppPromoSection = {
    id: normalizeItemId(`app-promo-${appPromoCount(sections) + 1}`, taken),
    type: "appPromo",
    variant: "card",
    enabled: true,
    visibility: { ...VISIBLE_EVERYWHERE },
    settings: {
      title: "Get the app",
      subtitle: null,
      imageUrl: null,
      iosUrl: null,
      androidUrl: null,
      showQr: true,
      showButtons: true,
    },
  };
  const footerIndex = sections.findIndex((s) => s.type === "footer");
  if (footerIndex < 0) return [...sections, section];
  const next = [...sections];
  next.splice(footerIndex, 0, section);
  return next;
}

function ensureHomeOverride(c: StorefrontThemeConfig, layout: HomeLayout) {
  c.layoutOverrides = c.layoutOverrides ?? {};
  c.layoutOverrides[layout] = c.layoutOverrides[layout] ?? {};
  c.layoutOverrides[layout]!.home = c.layoutOverrides[layout]!.home ?? {};
  return c.layoutOverrides[layout]!.home!;
}

export default function StorefrontHomeEditor() {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [editScope, setEditScope] = useState<EditScope>("global");
  const [previewLayout, setPreviewLayout] = useState<HomeLayout>("layout_1");
  const [activeTrustTarget, setActiveTrustTarget] = useState<string | null>(null);
  const [smartLinkOpen, setSmartLinkOpen] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const layoutInitialized = useRef(false);

  useEffect(() => {
    if (!smartLinkOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSmartLinkOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [smartLinkOpen]);

  const editor = useThemeDraftEditor({
    // Drafts may hold ids with characters the contract rejects (imports,
    // hand-edited values). Repairing locally makes them dirty instead of
    // blocking save; the admin only has to save.
    repair: (config) => {
      const cards = config.trustCards;
      const repaired = repairTrustCardIds(cards);
      if (repaired.every((card, i) => card === cards[i])) return config;
      return { ...config, trustCards: repaired };
    },
    discardMessage: "Draft discarded — the homepage now matches the live configuration.",
    resetMessage: "Draft reset to the built-in defaults. Publish it to make it live.",
  });
  const {
    isLoading, isError, refetch, baseline, local, dirty, confirm, setConfirm,
    busy, fieldErrors, hasFieldErrors, update, handleReload,
  } = editor;

  // Read-only reference for the section manager: today's live layout, used to
  // seed/complete the theme section list. Neither query writes anything.
  const activeLayoutQuery = useGetActiveHomeLayoutQuery();
  const legacyConfigQuery = useGetLegacyHomepageConfigQuery();
  const activeLayoutId = normalizeLayoutId(activeLayoutQuery.data?.data?.layoutType ?? "layout_1");
  const legacyLayoutId = editScope === "global" ? activeLayoutId : editScope;

  useEffect(() => {
    if (layoutInitialized.current) return;
    if (typeof window !== "undefined") {
      const param = new URLSearchParams(window.location.search).get("layout");
      if (param && (HOME_LAYOUTS as readonly string[]).includes(param)) {
        const picked = param as HomeLayout;
        setEditScope(picked);
        setPreviewLayout(picked);
        layoutInitialized.current = true;
        return;
      }
    }
    if (activeLayoutQuery.isSuccess || activeLayoutQuery.isError) {
      setPreviewLayout(activeLayoutId);
      layoutInitialized.current = true;
    }
  }, [activeLayoutId, activeLayoutQuery.isSuccess, activeLayoutQuery.isError]);

  const legacySections = useMemo<LegacyHomeSection[]>(() => {
    const payload = legacyConfigQuery.data?.data;
    const raw = payload?.source === "published"
      ? payload.config?.layouts?.[legacyLayoutId]?.sections
      : getDefaultHomepageConfig().layouts[legacyLayoutId].sections;
    return Array.isArray(raw) ? (raw as unknown as LegacyHomeSection[]) : [];
  }, [legacyConfigQuery.data, legacyLayoutId]);
  const legacyReady = legacyConfigQuery.isSuccess || legacyConfigQuery.isError;

  if (isLoading && !baseline) {
    return (
      <div className="px-6 py-5" aria-busy="true" aria-label="Loading storefront home draft">
        <div className="animate-pulse space-y-3">
          {[0, 1, 2].map((i) => <div key={i} className="h-28 rounded-lg border border-slate-200 bg-white" />)}
        </div>
      </div>
    );
  }

  if (isError || !local || !baseline) {
    return (
      <div className="px-6 py-5">
        <div className={`${CARD} p-8 text-center`}>
          <AlertTriangle className="mx-auto h-5 w-5 text-rose-500" aria-hidden="true" />
          <h2 className="mt-2 text-sm font-semibold text-slate-800">Couldn&apos;t load the home draft</h2>
          <p className="mt-1 text-xs text-slate-500">The draft service didn&apos;t respond. Try again.</p>
          <button type="button" onClick={refetch} className={`${BTN_SECONDARY} mt-4`}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Retry
          </button>
        </div>
      </div>
    );
  }

  const scopeOverride = editScope === "global" ? null : local.layoutOverrides?.[editScope]?.home;
  const resolvedSectionsInfo = editScope === "global"
    ? null
    : resolveSectionsForLayout(local, editScope);
  const sections = editScope === "global"
    ? local.pages.home.sections
    : (resolvedSectionsInfo?.sections ?? local.pages.home.sections);

  const sectionListPrefix = editScope === "global" ? "pages.home.sections" : `layoutOverrides.${editScope}.home.sections`;
  const heroIndex = sections.findIndex((s) => s.type === "hero");
  const heroEntry = heroIndex >= 0 ? sections[heroIndex] : null;
  const hero: HeroSection | null = heroEntry && heroEntry.type === "hero" ? heroEntry : null;
  const heroPrefix = `${sectionListPrefix}.${heroIndex}.`;

  const categoryIndex = sections.findIndex((s) => s.type === "categoryStrip");
  const categoryEntry = categoryIndex >= 0 ? sections[categoryIndex] : null;
  const categorySection: CategoryStripSection | null =
    categoryEntry && categoryEntry.type === "categoryStrip" ? categoryEntry : null;
  const categoryPrefix = `${sectionListPrefix}.${categoryIndex}.`;

  const sectionIndex = sections.findIndex((s) => s.type === "trustStrip");
  const entry = sectionIndex >= 0 ? sections[sectionIndex] : null;
  const section: TrustStripSection | null = entry && entry.type === "trustStrip" ? entry : null;
  const cards = local.trustCards;
  const plan = resolveTrustStripPlan(local);
  const sectionListComplete = sections.some((s) => s.type === "footer");
  const unmappable = unmappableLegacyTypes(legacySections);
  const canAddPromo = canAddAppPromoSection(sections);
  const publishLines = [
    ...describeLayoutForPublish(local),
    ...describeSectionsForPublish(local.pages.home.sections),
    ...describeHeroForPublish(local),
    ...describeCategoriesForPublish(local),
    ...describeHomeForPublish(local),
    ...(local.pages.home.promoPlacement
      ? [`App promo slot: ${PROMO_SLOT_LABELS[local.pages.home.promoPlacement.slot] ?? local.pages.home.promoPlacement.slot}${local.pages.home.promoPlacement.enabled === false ? " (hidden)" : ""}`]
      : []),
  ];
  const sectionPrefix = `${sectionListPrefix}.${sectionIndex}.`;
  // App-promo placement (chrome slots): global pages.home.promoPlacement or
  // the per-layout layoutOverrides[scope].home.promoPlacement override.
  const scopePromoPlacement = editScope === "global"
    ? local.pages.home.promoPlacement
    : local.layoutOverrides?.[editScope]?.home?.promoPlacement;
  const hasAppPromoSection = sections.some((s) => s.type === "appPromo");
  const promoPathPrefix = editScope === "global"
    ? "pages.home.promoPlacement."
    : `layoutOverrides.${editScope}.home.promoPlacement.`;
  const patchPromoPlacement = (fn: (current: PromoPlacement | undefined) => PromoPlacement | null) => update((c) => {
    const home = editScope === "global" ? c.pages.home : ensureHomeOverride(c, editScope);
    const next = fn(home.promoPlacement);
    if (next === null) {
      delete home.promoPlacement;
      // Drop a per-layout home override left completely empty by the removal.
      if (editScope !== "global") {
        const ov = c.layoutOverrides?.[editScope]?.home;
        if (ov && !ov.sections?.length && !ov.container && !ov.spacing && !ov.grid && !ov.promoPlacement) {
          delete c.layoutOverrides![editScope]!.home;
          if (!c.layoutOverrides![editScope]!.header && !c.layoutOverrides![editScope]!.product) delete c.layoutOverrides![editScope];
          if (Object.keys(c.layoutOverrides!).length === 0) delete c.layoutOverrides;
        }
      }
    } else {
      home.promoPlacement = next;
    }
  });
  const promoPlacementOrDefault = (patch: Partial<PromoPlacement>): PromoPlacement => ({
    slot: scopePromoPlacement?.slot ?? "between-sections",
    ...(scopePromoPlacement?.responsive ? { responsive: { ...scopePromoPlacement.responsive } } : {}),
    ...(scopePromoPlacement?.visibility ? { visibility: { ...scopePromoPlacement.visibility } } : {}),
    ...(scopePromoPlacement?.compactPosition ? { compactPosition: scopePromoPlacement.compactPosition } : {}),
    ...patch,
  });
  const resolvedGeometry = editScope === "global"
    ? local.layout
    : resolveStorefrontLayout(local, editScope);
  const container = resolvedGeometry?.container ?? "standard";
  const spacing = resolvedGeometry?.spacing ?? "standard";
  const risks = analyzeStorefrontRisks(local, local.navigation.items.map((item) => item.label));

  const getMutableScopeSections = (c: StorefrontThemeConfig): HomeSection[] => {
    if (editScope === "global") return c.pages.home.sections;
    const ov = ensureHomeOverride(c, editScope);
    if (!ov.sections || ov.sections.length === 0) {
      ov.sections = c.pages.home.sections.length > 0
        ? JSON.parse(JSON.stringify(c.pages.home.sections)) as HomeSection[]
        : seedThemeSections(legacySections, []);
    }
    return ov.sections;
  };

  const mutateScopeSections = (fn: (list: HomeSection[]) => HomeSection[]) => update((c) => {
    if (editScope === "global") {
      c.pages.home.sections = fn(c.pages.home.sections);
    } else {
      const ov = ensureHomeOverride(c, editScope);
      const base = getMutableScopeSections(c);
      ov.sections = fn(base);
    }
  });

  const resetHomeOverride = (layout: HomeLayout) => update((c) => {
    if (!c.layoutOverrides?.[layout]?.home) return;
    delete c.layoutOverrides[layout]!.home;
    if (!c.layoutOverrides[layout]!.header && !c.layoutOverrides[layout]!.product) delete c.layoutOverrides[layout];
    if (Object.keys(c.layoutOverrides).length === 0) delete c.layoutOverrides;
  });

  const seedSections = () => update((c) => {
    if (editScope === "global") {
      c.pages.home.sections = seedThemeSections(legacySections, c.pages.home.sections);
    } else {
      const ov = ensureHomeOverride(c, editScope);
      const base = ov.sections && ov.sections.length > 0 ? ov.sections : c.pages.home.sections;
      ov.sections = seedThemeSections(legacySections, base);
    }
  });

  const patchSection = (index: number, patch: Record<string, unknown>) => mutateScopeSections((list) => {
    const target = list[index];
    if (!target) return list;
    const merged = { ...target, ...patch } as Record<string, unknown>;
    // Undefined patch values (e.g. a cleared spacing override) remove the key
    // outright so the stored config stays minimal.
    for (const key of Object.keys(merged)) {
      if (merged[key] === undefined) delete merged[key];
    }
    const next = [...list];
    next[index] = merged as unknown as HomeSection;
    return next;
  });

  const setHero = (patch: Record<string, unknown>) => mutateScopeSections((list) => {
    const index = list.findIndex((s) => s.type === "hero");
    if (index < 0) return list;
    const next = [...list];
    next[index] = { ...next[index], ...patch } as HomeSection;
    return next;
  });

  const setHeroSetting = (patch: Record<string, unknown>) => mutateScopeSections((list) => {
    const index = list.findIndex((s) => s.type === "hero");
    const target = index >= 0 ? list[index] : null;
    if (!target || target.type !== "hero") return list;
    const next = [...list];
    next[index] = { ...target, settings: { ...target.settings, ...patch } } as HomeSection;
    return next;
  });

  const setCategory = (patch: Record<string, unknown>) => mutateScopeSections((list) => {
    const index = list.findIndex((s) => s.type === "categoryStrip");
    if (index < 0) return list;
    const next = [...list];
    next[index] = { ...next[index], ...patch } as HomeSection;
    return next;
  });

  const setCategorySetting = (patch: Record<string, unknown>) => mutateScopeSections((list) => {
    const index = list.findIndex((s) => s.type === "categoryStrip");
    const target = index >= 0 ? list[index] : null;
    if (!target || target.type !== "categoryStrip") return list;
    const next = [...list];
    next[index] = { ...target, settings: { ...target.settings, ...patch } } as HomeSection;
    return next;
  });

  const setSection = (patch: Record<string, unknown>) => mutateScopeSections((list) => {
    const index = list.findIndex((s) => s.type === "trustStrip");
    if (index < 0) return list;
    const next = [...list];
    next[index] = { ...next[index], ...patch } as HomeSection;
    return next;
  });

  const scopeBadgeFor = (isOverridden: boolean) =>
    editScope === "global" ? (
      <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
        Global default
      </span>
    ) : isOverridden ? (
      <span className="rounded-full border border-border-strong bg-primary-tint px-2 py-0.5 text-[10px] font-semibold text-primary">
        Overridden for {LAYOUT_LABELS[editScope].name}
      </span>
    ) : (
      <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
        Inherited ({LAYOUT_LABELS[editScope].name})
      </span>
    );

  return (
    <div className="space-y-4 px-3 pb-10 sm:px-6">
      <ThemeLifecycleBar
        editor={editor}
        publish={{
          title: "Publish this storefront home page?",
          description: "This replaces the live homepage — its sections, order, hero, categories and trust strip — for every visitor. The current live configuration is kept as the restore point.",
          confirmLabel: "Publish home",
        }}
        publishLines={publishLines}
        onPreview={() => setPreviewOpen(true)}
        actions={
          <button
            type="button"
            onClick={() => setSmartLinkOpen((open) => !open)}
            aria-pressed={smartLinkOpen}
            title="Browse live destinations and copy verified storefront routes"
            className={smartLinkOpen ? BTN_PRIMARY : BTN_SECONDARY}
          >
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" /> Smart Linking
          </button>
        }
      />

      <LayoutTargetBar
        editScope={editScope}
        onEditScopeChange={setEditScope}
        previewLayout={previewLayout}
        onPreviewLayoutChange={setPreviewLayout}
        activeLayout={activeLayoutId}
        draft={local}
        area="home"
        onResetOverride={resetHomeOverride}
      />

      <div className="space-y-4">
        <div className="min-w-0 space-y-4">
          <SectionCard
            title="Page layout"
            description="One edge and one vertical rhythm for the published homepage: header, hero, categories, trust strip and product rows."
            badge={scopeBadgeFor(Boolean(scopeOverride?.container || scopeOverride?.spacing))}
          >
            <PresetPicker
              label="Content width"
              value={container}
              columns={4}
              hint="Standard is the published default and lines every section up with the header. Sizes are presets only — no raw values."
              options={CONTAINER_WIDTHS.map((width) => ({
                value: width,
                label: CONTAINER_WIDTH_LABEL[width],
                preview: <WidthMock width={width} />,
              }))}
              onChange={(width: ContainerWidth) => update((c) => {
                if (editScope === "global") {
                  c.layout = { ...c.layout, container: width };
                } else {
                  ensureHomeOverride(c, editScope).container = width;
                }
              })}
            />
            <PresetPicker
              label="Section spacing"
              value={spacing}
              columns={4}
              hint="Applies to the category strip, trust strip and product rows. The hero stays flush under the header."
              options={SECTION_SPACINGS.map((value) => ({
                value,
                label: SECTION_SPACING_LABEL[value],
                preview: <SpacingMock spacing={value} />,
              }))}
              onChange={(value: SectionSpacing) => update((c) => {
                if (editScope === "global") {
                  c.layout = { ...c.layout, spacing: value };
                } else {
                  ensureHomeOverride(c, editScope).spacing = value;
                }
              })}
            />
            <p className="text-[10px] leading-4 text-slate-400">
              A published theme always uses one of these presets; with nothing published the homepage keeps today&apos;s
              pixel-identical layout.
            </p>
          </SectionCard>

          <SectionCard
            title="Home sections"
            description="Drag rows or use arrows to reorder, toggle visibility, or add product collections. Layout 2 horizontal bar & Layout 3 category sidebar remain intact per layout."
            badge={scopeBadgeFor(Boolean(scopeOverride?.sections?.length))}
          >
            {sections.length === 0 ? (
              <>
                <p className="text-[11px] leading-4 text-slate-500">
                  The homepage currently renders today&apos;s full layout: hero, categories, service promises, the product rows and the
                  footer. Importing lists those sections here so you can reorder, hide or restyle them. Nothing changes until you publish.
                </p>
                <button
                  type="button"
                  onClick={seedSections}
                  disabled={legacyConfigQuery.isLoading}
                  className={BTN_PRIMARY}
                >
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" /> Import today&apos;s sections
                </button>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] text-slate-500">
                    {sections.length} of {MAX_THEME_SECTIONS} sections used · up to {PRODUCT_SECTION_CAP} product rows
                  </p>
                  {!sectionListComplete && (
                    <button
                      type="button"
                      onClick={seedSections}
                      disabled={legacyConfigQuery.isLoading}
                      className={BTN_SECONDARY}
                    >
                      <Layers className="h-3.5 w-3.5" aria-hidden="true" /> Complete from today&apos;s layout
                    </button>
                  )}
                </div>
                {!sectionListComplete && (
                  <p className="flex items-start gap-1.5 rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-700">
                    <Info className="mt-0.5 h-3 w-3 flex-shrink-0" aria-hidden="true" />
                    The footer is missing. Publishing this list will not change the homepage — the storefront keeps today&apos;s full layout until a Footer section is included.
                  </p>
                )}
                {unmappable.length > 0 && (
                  <p className="flex items-start gap-1.5 rounded border border-border-strong bg-primary-tint/60 px-2.5 py-1.5 text-[11px] text-primary-hover">
                    <Info className="mt-0.5 h-3 w-3 flex-shrink-0" aria-hidden="true" />
                    Layout-specific {unmappable.join(" and ")} structure stays automatically anchored when Layout 2 or Layout 3 is active.
                  </p>
                )}
                <ul className="space-y-2">
                  {sections.map((item, index) => (
                    <SectionRow
                      key={item.id}
                      item={item}
                      index={index}
                      sections={sections}
                      isDragged={draggedIndex === index}
                      isDragOver={dragOverIndex === index && draggedIndex !== index}
                      onDragStart={() => setDraggedIndex(index)}
                      onDragOver={() => {
                        if (draggedIndex !== null && draggedIndex !== index) setDragOverIndex(index);
                      }}
                      onDrop={() => {
                        if (draggedIndex !== null && draggedIndex !== index) {
                          mutateScopeSections((list) => reorderThemeSections(list, draggedIndex, index));
                        }
                        setDraggedIndex(null);
                        setDragOverIndex(null);
                      }}
                      onDragEnd={() => {
                        setDraggedIndex(null);
                        setDragOverIndex(null);
                      }}
                      onPatch={(patch) => patchSection(index, patch)}
                      errors={fieldErrors}
                      pathPrefix={`${sectionListPrefix}.${index}.`}
                      onToggle={(enabled) => update((c) => {
                        if (editScope === "global") {
                          c.pages.home.sections = toggleThemeSection(c.pages.home.sections, index, enabled);
                        } else {
                          const ov = ensureHomeOverride(c, editScope);
                          const base = getMutableScopeSections(c);
                          ov.sections = toggleThemeSection(base, index, enabled);
                        }
                      })}
                      onMove={(dir) => update((c) => {
                        if (editScope === "global") {
                          c.pages.home.sections = moveThemeSection(c.pages.home.sections, index, dir);
                        } else {
                          const ov = ensureHomeOverride(c, editScope);
                          const base = getMutableScopeSections(c);
                          ov.sections = moveThemeSection(base, index, dir);
                        }
                      })}
                      onRemove={() => setConfirm({
                        title: `Remove “${sectionLabel(item)}”?`,
                        description: "This removes the section from the saved draft. The live page only changes after you publish.",
                        confirmLabel: "Remove section",
                        destructive: true,
                        run: async () => {
                          update((c) => {
                            if (editScope === "global") {
                              c.pages.home.sections = removeThemeSection(c.pages.home.sections, index);
                            } else {
                              const ov = ensureHomeOverride(c, editScope);
                              const base = getMutableScopeSections(c);
                              ov.sections = removeThemeSection(base, index);
                            }
                          });
                        },
                      })}
                    />
                  ))}
                </ul>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => update((c) => {
                      if (editScope === "global") {
                        c.pages.home.sections = createProductSection(c.pages.home.sections);
                      } else {
                        const ov = ensureHomeOverride(c, editScope);
                        const base = getMutableScopeSections(c);
                        ov.sections = createProductSection(base);
                      }
                    })}
                    disabled={!canAddSection(sections, "productGrid")}
                    title={canAddSection(sections, "productGrid") ? undefined : "Up to 8 product rows and 20 sections."}
                    className={BTN_SECONDARY}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add product row
                  </button>
                  <button
                    type="button"
                    onClick={() => update((c) => {
                      if (editScope === "global") {
                        c.pages.home.sections = createAppPromoSection(c.pages.home.sections);
                      } else {
                        const ov = ensureHomeOverride(c, editScope);
                        const base = getMutableScopeSections(c);
                        ov.sections = createAppPromoSection(base);
                      }
                    })}
                    disabled={!canAddPromo}
                    title={canAddPromo ? undefined : `Up to ${APP_PROMO_CAP} app promo sections and ${MAX_THEME_SECTIONS} sections total.`}
                    className={BTN_SECONDARY}
                  >
                    <Smartphone className="h-3.5 w-3.5" aria-hidden="true" /> Add app promo
                  </button>
                </div>
              </>
            )}
          </SectionCard>

          <SectionCard
            title="App promo placement"
            description="Position the app promo into an approved storefront slot — header, hero, sections list or footer. Content always comes from the app promo section in Home sections; the scope selector above targets Global or a single layout."
            badge={scopeBadgeFor(Boolean(scopeOverride?.promoPlacement))}
          >
            {!hasAppPromoSection && (
              <p className="flex items-start gap-1.5 rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-700">
                <Info className="mt-0.5 h-3 w-3 flex-shrink-0" aria-hidden="true" />
                No app promo section yet — use “Add app promo” in Home sections first. Every slot renders that section&apos;s title, QR, links and buttons.
              </p>
            )}
            <CheckRow
              label="Show the app promo"
              checked={scopePromoPlacement ? scopePromoPlacement.enabled !== false : true}
              onChange={(v) => patchPromoPlacement(() => promoPlacementOrDefault({ enabled: v }))}
            />
            <Field
              label="Placement slot"
              hint="“In the sections list” keeps today's position in the section order. Cramped slots (topbar, navbar, hero-side) fall back to a compact strip below the navbar on small screens unless overridden below."
              error={fieldErrors[`${promoPathPrefix}slot`]}
            >
              <select
                className={SELECT}
                value={scopePromoPlacement?.slot ?? ""}
                onChange={(e) => {
                  const value = e.target.value;
                  if (!value) {
                    patchPromoPlacement(() => null);
                    return;
                  }
                  patchPromoPlacement(() => {
                    const next = promoPlacementOrDefault({ slot: value as PromoSlot });
                    // A manual slot pick replaces the compactPosition shortcut.
                    delete next.compactPosition;
                    return next;
                  });
                }}
              >
                <option value="">In the sections list (default)</option>
                {PROMO_SLOT_GROUPS.map((group) => (
                  <optgroup key={group.label} label={group.label}>
                    {group.slots.map((slot) => (
                      <option key={slot} value={slot}>{PROMO_SLOT_LABELS[slot]}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </Field>
            <Field
              label="Compact position"
              hint="Layouts 1 & 3 only: pin the promo to a tiny QR chip beside the navbar logo or the footer logo instead of a full card. Works on every screen size down to 280px; tapping the chip opens the QR and store links. Leave on “Use placement slot” for any other position."
              error={fieldErrors[`${promoPathPrefix}compactPosition`]}
            >
              <select
                className={SELECT}
                value={scopePromoPlacement?.compactPosition ?? ""}
                onChange={(e) => {
                  const value = e.target.value;
                  patchPromoPlacement(() => {
                    const base = promoPlacementOrDefault({});
                    const next: PromoPlacement = { ...base };
                    if (value === "navbar" || value === "footer") {
                      next.compactPosition = value;
                      next.slot = value === "navbar" ? "navbar-left" : "footer-brand";
                    } else {
                      delete next.compactPosition;
                    }
                    return next;
                  });
                }}
              >
                <option value="">Use placement slot</option>
                <option value="navbar">Beside navbar logo</option>
                <option value="footer">Beside footer logo</option>
              </select>
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label="Mobile slot"
                hint="Defaults to a compact strip below the navbar for cramped slots."
                error={fieldErrors[`${promoPathPrefix}responsive.mobile`]}
              >
                <select
                  className={SELECT}
                  value={scopePromoPlacement?.responsive?.mobile ?? ""}
                  onChange={(e) => {
                    const value = e.target.value;
                    patchPromoPlacement(() => {
                      const base = promoPlacementOrDefault({});
                      const responsive = { ...base.responsive };
                      if (value) responsive.mobile = value as PromoSlot; else delete responsive.mobile;
                      const next: PromoPlacement = { ...base };
                      if (Object.keys(responsive).length) next.responsive = responsive; else delete next.responsive;
                      return next;
                    });
                  }}
                >
                  <option value="">Same as desktop</option>
                  {PROMO_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>{PROMO_SLOT_LABELS[slot]}</option>
                  ))}
                </select>
              </Field>
              <Field
                label="Tablet slot"
                hint="Defaults to the desktop slot."
                error={fieldErrors[`${promoPathPrefix}responsive.tablet`]}
              >
                <select
                  className={SELECT}
                  value={scopePromoPlacement?.responsive?.tablet ?? ""}
                  onChange={(e) => {
                    const value = e.target.value;
                    patchPromoPlacement(() => {
                      const base = promoPlacementOrDefault({});
                      const responsive = { ...base.responsive };
                      if (value) responsive.tablet = value as PromoSlot; else delete responsive.tablet;
                      const next: PromoPlacement = { ...base };
                      if (Object.keys(responsive).length) next.responsive = responsive; else delete next.responsive;
                      return next;
                    });
                  }}
                >
                  <option value="">Same as desktop</option>
                  {PROMO_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>{PROMO_SLOT_LABELS[slot]}</option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-slate-600">Promo visibility</p>
              <DeviceVisibilityFields
                idPrefix="App promo"
                value={scopePromoPlacement?.visibility ?? VISIBLE_EVERYWHERE}
                onChange={(visibility) => patchPromoPlacement(() => {
                  const all = visibility.mobile && visibility.tablet && visibility.desktop;
                  const base = promoPlacementOrDefault({});
                  const next: PromoPlacement = { ...base };
                  if (all) delete next.visibility; else next.visibility = visibility;
                  return next;
                })}
              />
            </div>
          </SectionCard>

          {hasFieldErrors && (
            <div className="rounded border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-700">
              <p className="font-semibold">Fix these settings before saving:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                {Object.entries(fieldErrors).slice(0, 6).map(([path, message]) => (
                  <li key={path}><span className="font-medium">{path}</span>: {message}</li>
                ))}
              </ul>
            </div>
          )}

          <SectionCard
            title="Hero slider"
            description="Presentation only — banners stay managed in the existing slider admin. Select a layout above to customize its slider independently."
            badge={scopeBadgeFor(Boolean(scopeOverride?.sections?.some((s) => s.type === "hero")))}
          >
            {!hero ? (
              <>
                <p className="text-[11px] leading-4 text-slate-500">
                  {editScope === "global"
                    ? "The storefront uses layout-aware defaults (Layout 1 rounded banner, Layout 2 QR/app panel, Layout 3 split promo). Customize here to pick a specific presentation."
                    : `No custom hero override is saved for ${LAYOUT_LABELS[editScope].name} yet. Customize to configure ${LAYOUT_LABELS[editScope].name}'s slider without affecting other layouts.`}
                </p>
                <button
                  type="button"
                  onClick={() => update((c) => {
                    if (editScope === "global") {
                      const next = withHeroSection(c);
                      c.pages.home.sections = next.pages.home.sections;
                    } else {
                      const list = getMutableScopeSections(c);
                      if (!list.some((s) => s.type === "hero")) {
                        const footerIdx = list.findIndex((s) => s.type === "footer");
                        const created = createHeroSection([], editScope);
                        list.splice(footerIdx < 0 ? 0 : footerIdx, 0, created);
                      }
                    }
                  })}
                  className={BTN_PRIMARY}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Customize the hero
                </button>
              </>
            ) : (
              <>
                {fieldErrors[`${heroPrefix}variant`] && (
                  <p className="text-[10px] font-medium text-rose-600">{fieldErrors[`${heroPrefix}variant`]}</p>
                )}
                <OptionCards
                  label="Hero variant"
                  value={hero.variant}
                  columns={3}
                  hoverPreview
                  options={HERO_VARIANTS.map((variant) => ({
                    value: variant,
                    label: SECTION_REGISTRY.hero.variants[variant].label,
                    description: SECTION_REGISTRY.hero.variants[variant].description,
                    preview: <HeroMock variant={variant} />,
                  }))}
                  onChange={(variant) => setHero({ variant })}
                />
                <PresetPicker
                  label="Hero height"
                  value={hero.settings.height ?? "standard"}
                  columns={3}
                  options={HERO_HEIGHTS.map((height) => ({
                    value: height,
                    label: HERO_HEIGHT_LABEL[height],
                    preview: <HeroHeightMock height={height} />,
                  }))}
                  onChange={(height) => setHeroSetting({ height })}
                />
                {fieldErrors[`${heroPrefix}settings.height`] && (
                  <p className="text-[10px] font-medium text-rose-600">{fieldErrors[`${heroPrefix}settings.height`]}</p>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <CheckRow label="Autoplay" checked={hero.settings.autoplay} onChange={(v) => setHeroSetting({ autoplay: v })} />
                  <Field label="Slide interval" error={fieldErrors[`${heroPrefix}settings.intervalMs`]}>
                    <select
                      className={SELECT}
                      value={hero.settings.intervalMs}
                      onChange={(e) => setHeroSetting({ intervalMs: Number(e.target.value) })}
                      disabled={!hero.settings.autoplay}
                    >
                      {[2000, 3000, 4000, 5000, 6000, 8000, 10000].map((ms) => (
                        <option key={ms} value={ms}>{ms / 1000} seconds</option>
                      ))}
                    </select>
                  </Field>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <CheckRow label="Arrows" checked={hero.settings.arrows !== false} onChange={(v) => setHeroSetting({ arrows: v })} />
                  <CheckRow label="Dots" checked={hero.settings.dots !== false} onChange={(v) => setHeroSetting({ dots: v })} />
                </div>
                <button
                  type="button"
                  onClick={() => setConfirm({
                    title: "Revert to today's hero?",
                    description: "The saved draft will show today's slider and app-download panel again. The live storefront only changes after you publish.",
                    confirmLabel: "Revert hero",
                    destructive: true,
                    run: async () => {
                      update((c) => {
                        if (editScope === "global") {
                          const next = withoutHeroSections(c);
                          c.pages.home.sections = next.pages.home.sections;
                        } else if (c.layoutOverrides?.[editScope]?.home?.sections) {
                          c.layoutOverrides[editScope]!.home!.sections = c.layoutOverrides[editScope]!.home!.sections!.filter((s) => s.type !== "hero");
                        }
                      });
                    },
                  })}
                  className={BTN_SECONDARY}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Revert to today&apos;s hero
                </button>
              </>
            )}
          </SectionCard>

          <SectionCard
            title="Categories"
            description="Today's round category row (for Layout 1). Layout 2 horizontal nav and Layout 3 category sidebar handle top navigation automatically."
            badge={scopeBadgeFor(Boolean(scopeOverride?.sections?.some((s) => s.type === "categoryStrip")))}
          >
            {!categorySection ? (
              <>
                <p className="text-[11px] leading-4 text-slate-500">
                  The homepage currently shows today&apos;s circle row of every top-level category. Customizing lets you pick a
                  variant, the source, a cap and whether to show product counts. Nothing changes until you customize it and publish.
                </p>
                <button
                  type="button"
                  onClick={() => update((c) => {
                    if (editScope === "global") {
                      const next = withCategoryStripSection(c);
                      c.pages.home.sections = next.pages.home.sections;
                    } else {
                      const list = getMutableScopeSections(c);
                      if (!list.some((s) => s.type === "categoryStrip")) {
                        const tmp = withCategoryStripSection({ ...c, pages: { ...c.pages, home: { ...c.pages.home, sections: list } } });
                        ensureHomeOverride(c, editScope).sections = tmp.pages.home.sections;
                      }
                    }
                  })}
                  className={BTN_PRIMARY}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Customize the categories
                </button>
              </>
            ) : (
              <>
                <CheckRow
                  label="Show the category strip on the storefront"
                  checked={categorySection.enabled}
                  onChange={(v) => setCategory({ enabled: v })}
                />
                {fieldErrors[`${categoryPrefix}variant`] && (
                  <p className="text-[10px] font-medium text-rose-600">{fieldErrors[`${categoryPrefix}variant`]}</p>
                )}
                <OptionCards
                  label="Category strip variant"
                  value={categorySection.variant}
                  columns={2}
                  hoverPreview
                  options={CATEGORY_STRIP_VARIANTS.map((variant) => ({
                    value: variant,
                    label: SECTION_REGISTRY.categoryStrip.variants[variant].label,
                    description: SECTION_REGISTRY.categoryStrip.variants[variant].description,
                    preview: <CategoryMock variant={variant} />,
                  }))}
                  onChange={(variant) => setCategory({ variant })}
                />
                <Field
                  label="Source"
                  hint={isCategorySource(categorySection.settings.source) && categorySection.settings.source === "featured"
                    ? "Categories tagged “featured” in the existing category admin."
                    : "Top-level categories from the live category tree."}
                  error={fieldErrors[`${categoryPrefix}settings.source`]}
                >
                  <select
                    className={SELECT}
                    value={isCategorySource(categorySection.settings.source) ? categorySection.settings.source : "top-level"}
                    onChange={(e) => setCategorySetting({ source: e.target.value })}
                  >
                    <option value="top-level">Top-level categories</option>
                    <option value="featured">Featured (tagged “featured”)</option>
                  </select>
                </Field>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Maximum categories" error={fieldErrors[`${categoryPrefix}settings.maxItems`]}>
                    <select
                      className={SELECT}
                      value={categorySection.settings.maxItems}
                      onChange={(e) => setCategorySetting({ maxItems: Number(e.target.value) })}
                    >
                      {Array.from({ length: CATEGORY_MAX_ITEMS - CATEGORY_MIN_ITEMS + 1 }, (_, i) => CATEGORY_MIN_ITEMS + i).map((n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                    </select>
                  </Field>
                  <div className="space-y-1.5 pt-1">
                    <CheckRow
                      label="Show product counts"
                      checked={categorySection.settings.showProductCount === true}
                      onChange={(v) => setCategorySetting({ showProductCount: v })}
                    />
                    <CheckRow
                      label="Hide categories with no live products"
                      checked={categorySection.settings.hideEmpty === true}
                      onChange={(v) => setCategorySetting({ hideEmpty: v })}
                    />
                  </div>
                </div>
                <div className="space-y-1.5 border-t border-slate-100 pt-2">
                  <p className="text-[11px] font-semibold text-slate-600">Specific categories (optional)</p>
                  <CategoryPicker
                    selected={categorySection.settings.categoryIds ?? []}
                    variant={categorySection.variant}
                    disabled={!categorySection.enabled}
                    onChange={(ids) => setCategorySetting({ categoryIds: ids })}
                  />
                  {(categorySection.settings.categoryIds?.length ?? 0) > categorySection.settings.maxItems && (
                    <p className="text-[10px] leading-4 text-amber-700">
                      Only the first {categorySection.settings.maxItems} picked categories render — raise the cap or
                      remove some.
                    </p>
                  )}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Title (optional)" error={fieldErrors[`${categoryPrefix}settings.title`]}>
                    <input
                      className={INPUT}
                      value={categorySection.settings.title ?? ""}
                      placeholder="Shop by category"
                      onChange={(e) => setCategorySetting({ title: e.target.value.trim() || null })}
                    />
                  </Field>
                  <Field label="Subtitle (optional)" error={fieldErrors[`${categoryPrefix}settings.subtitle`]}>
                    <input
                      className={INPUT}
                      value={categorySection.settings.subtitle ?? ""}
                      placeholder="No subtitle"
                      onChange={(e) => setCategorySetting({ subtitle: e.target.value.trim() || null })}
                    />
                  </Field>
                </div>
                <p className="text-[10px] leading-4 text-slate-400">
                  Counts and the empty-category filter read the public category API; when it doesn&apos;t return a count for a
                  category, that number is simply not shown.
                </p>
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-slate-600">Section visibility</p>
                  <DeviceVisibilityFields
                    idPrefix="Category strip"
                    value={categorySection.visibility}
                    onChange={(visibility) => setCategory({ visibility })}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setConfirm({
                    title: "Revert to today's categories?",
                    description: "The saved draft will show today's circle row again. The live storefront only changes after you publish.",
                    confirmLabel: "Revert categories",
                    destructive: true,
                    run: async () => {
                      update((c) => {
                        if (editScope === "global") {
                          const next = withoutCategoryStripSections(c);
                          c.pages.home.sections = next.pages.home.sections;
                        } else if (c.layoutOverrides?.[editScope]?.home?.sections) {
                          c.layoutOverrides[editScope]!.home!.sections = c.layoutOverrides[editScope]!.home!.sections!.filter((s) => s.type !== "categoryStrip");
                        }
                      });
                    },
                  })}
                  className={BTN_SECONDARY}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Revert to today&apos;s categories
                </button>
              </>
            )}
          </SectionCard>

          <SectionCard
            title="Trust strip"
            description="Today's six service promises. Customizing lets you choose a variant, edit the items and target devices."
            badge={scopeBadgeFor(Boolean(scopeOverride?.sections?.some((s) => s.type === "trustStrip")))}
          >
            {!section ? (
              <>
                <p className="text-[11px] leading-4 text-slate-500">
                  The homepage currently shows the built-in strip (“Competitive Price”, “Authentic Products”, …, “Expert Service”).
                  Nothing changes until you customize it and publish.
                </p>
                <button
                  type="button"
                  onClick={() => update((c) => {
                    if (editScope === "global") {
                      const next = withTrustStripSection(c);
                      c.pages.home.sections = next.pages.home.sections;
                    } else {
                      const list = getMutableScopeSections(c);
                      if (!list.some((s) => s.type === "trustStrip")) {
                        const tmp = withTrustStripSection({ ...c, pages: { ...c.pages, home: { ...c.pages.home, sections: list } } });
                        ensureHomeOverride(c, editScope).sections = tmp.pages.home.sections;
                      }
                    }
                  })}
                  className={BTN_PRIMARY}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Customize the trust strip
                </button>
              </>
            ) : (
              <>
                <CheckRow
                  label="Show the trust strip on the storefront"
                  checked={section.enabled}
                  onChange={(v) => setSection({ enabled: v })}
                />
                {fieldErrors[`${sectionPrefix}variant`] && (
                  <p className="text-[10px] font-medium text-rose-600">{fieldErrors[`${sectionPrefix}variant`]}</p>
                )}
                <OptionCards
                  label="Trust strip variant"
                  value={section.variant}
                  columns={2}
                  hoverPreview
                  options={TRUST_STRIP_VARIANTS.map((variant) => ({
                    value: variant,
                    label: TRUST_META.variants[variant].label,
                    description: TRUST_META.variants[variant].description,
                    preview: <TrustMock variant={variant} />,
                  }))}
                  onChange={(variant) => setSection({ variant })}
                />
                <PresetPicker
                  label="Columns"
                  hint="Mobile always starts at two columns."
                  value={String(section.settings.columns)}
                  columns={4}
                  options={TRUST_COLUMNS.map((n) => ({
                    value: String(n),
                    label: `${n} columns`,
                  }))}
                  onChange={(value) => setSection({ settings: { ...section.settings, columns: Number(value) as TrustColumns } })}
                />
                {fieldErrors[`${sectionPrefix}settings.columns`] && (
                  <p className="text-[10px] font-medium text-rose-600">{fieldErrors[`${sectionPrefix}settings.columns`]}</p>
                )}
                <Field label="Title (optional)" error={fieldErrors[`${sectionPrefix}settings.title`]}>
                  <input
                    className={INPUT}
                    value={section.settings.title ?? ""}
                    placeholder="No title"
                    onChange={(e) => setSection({ settings: { ...section.settings, title: e.target.value.trim() || null } })}
                  />
                </Field>
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-slate-600">Section visibility</p>
                  <DeviceVisibilityFields
                    idPrefix="Trust strip"
                    value={section.visibility}
                    onChange={(visibility) => setSection({ visibility })}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setConfirm({
                    title: "Revert to the built-in trust strip?",
                    description: "The saved draft will show today's built-in strip again. The live storefront only changes after you publish.",
                    confirmLabel: "Revert strip",
                    destructive: true,
                    run: async () => {
                      update((c) => {
                        if (editScope === "global") {
                          const next = withoutTrustStripSections(c);
                          c.pages.home.sections = next.pages.home.sections;
                        } else if (c.layoutOverrides?.[editScope]?.home?.sections) {
                          c.layoutOverrides[editScope]!.home!.sections = c.layoutOverrides[editScope]!.home!.sections!.filter((s) => s.type !== "trustStrip");
                        }
                      });
                    },
                  })}
                  className={BTN_SECONDARY}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Revert to today&apos;s strip
                </button>
              </>
            )}
          </SectionCard>

          <SectionCard
            title={`Trust items (${cards.length}/${MAX_TRUST_CARDS})`}
            description="Icon, text, optional link and device visibility per item. Unticked items stay saved but are not shown."
          >
            {section?.enabled === false && (
              <p className="flex items-start gap-1.5 rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-700">
                <Info className="mt-0.5 h-3 w-3 flex-shrink-0" aria-hidden="true" />
                The trust strip is turned off — these items are not shown on the storefront.
              </p>
            )}
            {cards.length === 0 && (
              <p className="text-[11px] text-slate-500">No trust items yet. Add one below.</p>
            )}
            {cards.map((card, index) => (
              <TrustCardEditor
                key={card.id}
                card={card}
                index={index}
                count={cards.length}
                errors={fieldErrors}
                isTargeting={activeTrustTarget === `trust-${card.id}`}
                onToggleTarget={() => {
                  const id = `trust-${card.id}`;
                  if (activeTrustTarget === id) {
                    setActiveTrustTarget(null);
                  } else {
                    setActiveTrustTarget(id);
                    setSmartLinkOpen(true);
                  }
                }}
                onPatch={(patch) => update((c) => { Object.assign(c.trustCards[index], patch); })}
                onMove={(dir) => update((c) => { c.trustCards = moveTrustCard(c.trustCards, index, dir); })}
                onRemove={() => update((c) => { c.trustCards = removeTrustCard(c.trustCards, card.id); })}
              />
            ))}
            <button
              type="button"
              onClick={() => update((c) => { c.trustCards = addTrustCard(c.trustCards); })}
              disabled={cards.length >= MAX_TRUST_CARDS}
              title={cards.length >= MAX_TRUST_CARDS ? `Up to ${MAX_TRUST_CARDS} trust items.` : undefined}
              className={BTN_SECONDARY}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add trust item
            </button>
          </SectionCard>
        </div>

        <div className="min-w-0 space-y-4">
          <section className={`${CARD} p-4`}>
            <h2 className="text-[12px] font-semibold text-slate-900">Crowding check</h2>
            <p className="mt-0.5 text-[11px] leading-4 text-slate-500">
              Predicted from the current presets, section variants and link labels at 390 / 768 / 1440. Nothing is
              measured or live.
            </p>
            <RiskWarnings className="mt-2" risks={risks} />
          </section>

          <section className={`${CARD} p-4`}>
            <h2 className="text-[12px] font-semibold text-slate-900">Trust strip preview</h2>
            <p className="mt-0.5 text-[11px] leading-4 text-slate-500">
              Your current editor state{dirty ? " (including unsaved changes)" : ""}. Nothing is live until you publish.
            </p>
            <div className="mt-2 overflow-hidden rounded-md border border-slate-200 bg-white p-2">
              {plan === null ? (
                <p className="px-1 py-6 text-center text-[11px] text-slate-500">
                  Today&apos;s built-in trust strip renders here once you customize it.
                </p>
              ) : plan.mode === "hidden" ? (
                <p className="px-1 py-6 text-center text-[11px] text-slate-500">
                  The trust strip is hidden{section && section.enabled !== false ? " on every device or has no enabled items" : ""}.
                </p>
              ) : (
                <TrustStrip strip={plan.strip} />
              )}
            </div>
            <button type="button" onClick={() => setPreviewOpen(true)} className={`${BTN_PRIMARY} mt-2 w-full`}>
              <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Open storefront preview
            </button>
          </section>

          <section className={`${CARD} p-4`}>
            <h2 className="text-[12px] font-semibold text-slate-900">What goes live when you publish</h2>
            <ul className="mt-2 space-y-1 text-[11px] leading-4 text-slate-600">
              {publishLines.map((line) => (
                <li key={line} className="flex items-start gap-1.5">
                  <span aria-hidden="true" className="mt-1.5 h-1 w-1 flex-shrink-0 rounded-full bg-primary" />
                  {line}
                </li>
              ))}
            </ul>
            {dirty && <p className="mt-2 text-[10px] font-medium text-amber-700">Publishing uses the SAVED draft — save your edits first.</p>}
          </section>

          <section className={`${CARD} p-4`}>
            <h2 className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-900">
              <Info className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" /> Editor scope
            </h2>
            <p className="mt-1 text-[11px] leading-4 text-slate-500">
              Switch the Editing scope above to customize Hero sliders, widths, spacing, or sections per layout without affecting other layouts. Header edits share this same draft.
            </p>
          </section>
        </div>
      </div>

      {smartLinkOpen && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Smart linking">
          <div className="absolute inset-0 bg-slate-900/30" onClick={() => setSmartLinkOpen(false)} aria-hidden="true" />
          <div className="absolute inset-y-0 right-0 flex w-full max-w-[400px] flex-col border-l border-slate-200 bg-slate-50 shadow-2xl">
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              <SmartLinkingPanel
                mode="field"
                targets={cards.map((card, index): SmartLinkTarget => ({
                  id: `trust-${card.id}`,
                  label: `Trust Item ${index + 1}${card.title ? ` · ${card.title}` : ""}`,
                  currentLabel: card.title,
                  currentHref: card.href,
                }))}
                activeTargetId={activeTrustTarget}
                onSelectTarget={setActiveTrustTarget}
                onApplyToTarget={(dest) => {
                  if (!activeTrustTarget) return;
                  const cardId = activeTrustTarget.replace(/^trust-/, "");
                  update((c) => {
                    const item = c.trustCards.find((t) => t.id === cardId);
                    if (!item) return;
                    item.href = dest.href;
                  });
                }}
                onClose={() => setSmartLinkOpen(false)}
              />
            </div>
          </div>
        </div>
      )}

      {local && (
        <StorefrontPreviewModal
          open={previewOpen}
          onClose={() => setPreviewOpen(false)}
          draft={local}
          layoutType={previewLayout}
          onLayoutChange={setPreviewLayout}
        />
      )}

      <ThemeConfirmDialog confirm={confirm} busy={busy} onClose={() => setConfirm(null)} />
    </div>
  );
}

// ─── static option previews ────────────────────────────────────────────────

const WIDTH_MOCK = { full: "w-full", wide: "w-4/5", standard: "w-3/5", narrow: "w-2/5" } as const;

function WidthMock({ width }: { width: ContainerWidth }) {
  return (
    <span aria-hidden="true" className="block rounded bg-slate-100 p-1">
      <span className={`mx-auto block h-4 rounded-sm bg-slate-400 ${WIDTH_MOCK[width]}`} />
    </span>
  );
}

const SPACING_MOCK = {
  compact: "gap-0.5 p-0.5",
  standard: "gap-1 p-1",
  spacious: "gap-2 p-1.5",
  boxed: "gap-1 p-1 rounded border border-slate-300 bg-white",
} as const;

function SpacingMock({ spacing }: { spacing: SectionSpacing }) {
  return (
    <span aria-hidden="true" className="block rounded bg-slate-100 p-1">
      <span className={`flex h-8 flex-col justify-center rounded bg-slate-100 ${SPACING_MOCK[spacing]}`}>
        <span className="block h-0.5 w-full rounded-full bg-slate-300" />
        <span className="block h-0.5 w-4/5 rounded-full bg-slate-300" />
        <span className="block h-0.5 w-3/5 rounded-full bg-slate-300" />
      </span>
    </span>
  );
}

function HeroMock({ variant }: { variant: (typeof HERO_VARIANTS)[number] }) {
  if (variant === "full-bleed") {
    return <span aria-hidden="true" className="block h-9 w-full rounded-sm bg-slate-300" />;
  }
  if (variant === "rounded-banner") {
    return (
      <span aria-hidden="true" className="flex h-9 items-center justify-center rounded bg-slate-100 px-1.5">
        <span className="h-7 w-full rounded-lg bg-primary/30 ring-1 ring-primary/40" />
      </span>
    );
  }
  if (variant === "compact-banner") {
    return (
      <span aria-hidden="true" className="flex h-9 flex-col justify-between rounded bg-slate-100 p-1">
        <span className="h-4 w-full rounded-md bg-slate-400" />
        <span className="grid grid-cols-4 gap-0.5">
          {[0, 1, 2, 3].map((i) => <span key={i} className="h-2 rounded-sm bg-slate-200" />)}
        </span>
      </span>
    );
  }
  if (variant === "split-promo") {
    return (
      <span aria-hidden="true" className="flex h-9 gap-0.5">
        <span className="h-full w-2/3 rounded-sm bg-slate-300" />
        <span className="flex h-full w-1/3 flex-col gap-0.5">
          <span className="h-1/2 rounded-sm bg-slate-200" />
          <span className="h-1/2 rounded-sm bg-slate-200" />
        </span>
      </span>
    );
  }
  return (
    <span aria-hidden="true" className="flex h-9 gap-0.5">
      <span className="h-full w-3/4 rounded-sm bg-slate-300" />
      <span className="h-full w-1/4 rounded-sm bg-primary-tint ring-1 ring-border-strong" />
    </span>
  );
}

const HERO_HEIGHT_MOCK = { compact: "h-3", standard: "h-5", tall: "h-7" } as const;

function HeroHeightMock({ height }: { height: (typeof HERO_HEIGHTS)[number] }) {
  return (
    <span aria-hidden="true" className="flex h-9 items-center justify-center rounded bg-slate-100 px-2">
      <span className={`w-full rounded-sm bg-slate-400 ${HERO_HEIGHT_MOCK[height]}`} />
    </span>
  );
}

function CategoryMock({ variant }: { variant: (typeof CATEGORY_STRIP_VARIANTS)[number] }) {
  if (variant === "tiles") {
    return (
      <span aria-hidden="true" className="grid grid-cols-4 gap-0.5">
        {[0, 1, 2, 3].map((i) => <span key={i} className="h-4 rounded-sm bg-slate-300" />)}
      </span>
    );
  }
  if (variant === "horizontal-nav") {
    return (
      <span aria-hidden="true" className="flex flex-wrap gap-0.5">
        {[0, 1, 2].map((i) => <span key={i} className="h-3 w-8 rounded-full bg-slate-300" />)}
      </span>
    );
  }
  if (variant === "mosaic") {
    return (
      <span aria-hidden="true" className="flex h-9 gap-0.5">
        <span className="h-full w-1/2 rounded-sm bg-slate-400" />
        <span className="grid h-full w-1/2 grid-cols-2 gap-0.5">
          {[0, 1, 2, 3].map((i) => <span key={i} className="rounded-sm bg-slate-300" />)}
        </span>
      </span>
    );
  }
  return (
    <span aria-hidden="true" className="flex items-center justify-around py-0.5">
      {[0, 1, 2, 3].map((i) => <span key={i} className="h-5 w-5 rounded-full bg-slate-300" />)}
    </span>
  );
}

function TrustMock({ variant }: { variant: (typeof TRUST_STRIP_VARIANTS)[number] }) {
  if (variant === "cards") {
    return (
      <span aria-hidden="true" className="grid grid-cols-3 gap-0.5">
        {[0, 1, 2].map((i) => <span key={i} className="h-6 rounded-sm border border-slate-200 bg-white" />)}
      </span>
    );
  }
  if (variant === "compact") {
    return (
      <span aria-hidden="true" className="space-y-0.5">
        {[0, 1, 2].map((i) => <span key={i} className="block h-1 w-full rounded-full bg-slate-300" />)}
      </span>
    );
  }
  if (variant === "gradient") {
    return (
      <span aria-hidden="true" className="flex items-center justify-around rounded-sm bg-slate-700 py-1">
        {[0, 1, 2].map((i) => <span key={i} className="h-3 w-3 rounded-full bg-white/70" />)}
      </span>
    );
  }
  return (
    <span aria-hidden="true" className="flex items-center justify-around rounded-sm bg-primary-tint py-1">
      {[0, 1, 2].map((i) => <span key={i} className="h-3 w-3 rounded-full bg-[#4FA9EC]" />)}
    </span>
  );
}

// ─── section row ───────────────────────────────────────────────────────────

function SectionRow({ item, index, sections, isDragged, isDragOver, errors, pathPrefix, onDragStart, onDragOver, onDrop, onDragEnd, onPatch, onToggle, onMove, onRemove }: {
  item: HomeSection;
  index: number;
  sections: HomeSection[];
  isDragged: boolean;
  isDragOver: boolean;
  errors: Record<string, string>;
  /** Dot-path of this section inside the config, e.g. "pages.home.sections.0.". */
  pathPrefix: string;
  onDragStart: () => void;
  onDragOver: () => void;
  onDrop: () => void;
  onDragEnd: () => void;
  onPatch: (patch: Record<string, unknown>) => void;
  onToggle: (enabled: boolean) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}) {
  const meta = SECTION_REGISTRY[item.type];
  const variants = Object.entries(meta.variants);
  const isFooter = item.type === "footer";
  const upBlocked = index === 0 || isFooter || sections[index - 1]?.type === "footer";
  const downBlocked = index === sections.length - 1 || isFooter || sections[index + 1]?.type === "footer";
  const iconButton = "inline-flex h-6 w-6 items-center justify-center rounded border border-slate-200 text-slate-500 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <li
      draggable={!isFooter}
      onDragStart={isFooter ? undefined : onDragStart}
      onDragOver={isFooter ? undefined : (e) => { e.preventDefault(); onDragOver(); }}
      onDrop={isFooter ? undefined : (e) => { e.preventDefault(); onDrop(); }}
      onDragEnd={onDragEnd}
      className={`rounded-md border px-2.5 py-2 transition-colors ${
        isDragOver
          ? "border-primary bg-primary-tint/50"
          : isDragged
            ? "border-slate-300 bg-slate-50 opacity-60"
            : "border-slate-200 bg-white"
      } ${sectionEnabled(item) ? "" : "opacity-70"}`}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {!isFooter && (
          <span title="Drag to reorder" aria-hidden="true" className="cursor-grab text-slate-300 hover:text-slate-500">
            <GripVertical className="h-3.5 w-3.5" />
          </span>
        )}
        <span className="inline-flex h-5 w-5 flex-shrink-0 items-center justify-center rounded bg-slate-100 text-[10px] font-semibold text-slate-500">
          {index + 1}
        </span>
        <span className="text-[12px] font-semibold text-slate-800">{sectionLabel(item)}</span>
        <span className="rounded bg-primary-tint px-1.5 py-0.5 text-[10px] font-medium text-primary-hover">{meta.label}</span>
        {!sectionEnabled(item) && (
          <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">hidden</span>
        )}
        <span className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => onMove(-1)}
            disabled={upBlocked}
            aria-label={`Move ${meta.label} up`}
            title="Move up"
            className={iconButton}
          >
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onMove(1)}
            disabled={downBlocked}
            aria-label={`Move ${meta.label} down`}
            title="Move down"
            className={iconButton}
          >
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          {(item.type === "productGrid" || item.type === "appPromo") && (
            <button
              type="button"
              onClick={onRemove}
              aria-label={`Remove ${meta.label}`}
              title="Remove this section"
              className={`${iconButton} text-rose-600 hover:bg-rose-50`}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </span>
      </div>
      <div className="mt-1.5 space-y-2">
        {variants.length > 1 ? (
          <OptionCards
            label={`${meta.label} variant`}
            value={item.variant}
            columns={2}
            hoverPreview
            options={variants.map(([value, variant]) => ({
              value,
              label: variant.label,
              description: variant.description,
              preview: (
                <div className="space-y-1 p-1">
                  <p className="text-[11px] font-semibold text-slate-800">{variant.label}</p>
                  <p className="text-[10px] leading-4 text-slate-500">{variant.description}</p>
                </div>
              ),
            }))}
            onChange={(variant) => onPatch({ variant })}
          />
        ) : (
          <p className="text-[10px] text-slate-400">Variant: {variants[0]?.[1].label ?? item.variant}</p>
        )}
        {isFooter ? (
          <p className="text-[10px] text-slate-400">
            Required — the footer always renders last and cannot be removed.
          </p>
        ) : (
          <DeviceVisibilityFields
            idPrefix={`Section ${index + 1}`}
            value={item.visibility}
            onChange={(visibility) => onPatch({ visibility })}
          />
        )}
      </div>
      {item.type === "appPromo" && (
        <div className="mt-1.5">
          <AppPromoSectionFields
            section={item}
            errors={errors}
            pathPrefix={pathPrefix}
            onSettingsPatch={(patch) => onPatch({ settings: { ...item.settings, ...patch } })}
          />
        </div>
      )}
      {!isFooter && (
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
          <CheckRow label="Show this section" checked={item.enabled} onChange={onToggle} />
          {item.type === "productGrid" && (
            <p className="text-[10px] text-slate-400">Title, products and columns follow the product source below.</p>
          )}
        </div>
      )}
      <div className="mt-1.5">
        <SectionSpacingEditor
          value={item.spacing}
          errors={errors}
          pathPrefix={`${pathPrefix}spacing.`}
          onChange={(spacing) => onPatch({ spacing })}
        />
      </div>
    </li>
  );
}


function TrustCardEditor({ card, index, count, errors, isTargeting, onToggleTarget, onPatch, onMove, onRemove }: {
  card: TrustCard;
  index: number;
  count: number;
  errors: Record<string, string>;
  isTargeting?: boolean;
  onToggleTarget?: () => void;
  onPatch: (patch: Partial<TrustCard>) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}) {
  const prefix = `trustCards.${index}.`;
  const Icon = TRUST_ICON_COMPONENTS[card.icon] ?? TRUST_ICON_COMPONENTS.star;
  const label = card.title.trim() || `Item ${index + 1}`;

  return (
    <div className={`rounded-md border p-2.5 ${Object.keys(errors).some((path) => path.startsWith(prefix)) ? "border-rose-300 ring-1 ring-rose-200" : isTargeting ? "border-primary ring-1 ring-primary/30" : "border-slate-200"}`}>
      <div className="flex items-center gap-2">
        <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary-tint text-primary">
          <Icon className="h-4 w-4" />
        </span>
        <p className="min-w-0 flex-1 truncate text-[11px] font-semibold text-slate-700">{label}</p>
        <CheckRow label="Shown" checked={trustCardEnabled(card)} onChange={(v) => onPatch({ enabled: v })} />
        <button type="button" onClick={() => onMove(-1)} disabled={index === 0} aria-label={`Move ${label} up`} className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30">
          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button type="button" onClick={() => onMove(1)} disabled={index === count - 1} aria-label={`Move ${label} down`} className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30">
          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button type="button" onClick={onRemove} aria-label={`Remove ${label}`} className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-2 space-y-1.5">
        <Field label="Icon" error={errors[`${prefix}icon`]}>
          <IconGrid value={card.icon} onChange={(icon) => onPatch({ icon })} />
        </Field>
        <Field label="Tone" error={errors[`${prefix}tone`]}>
          <ToneSwatches value={card.tone} onChange={(tone) => onPatch({ tone })} />
        </Field>
      </div>

      <div className="mt-1.5 grid gap-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <Field label="Title" error={errors[`${prefix}title`]}>
          <input className={INPUT} value={card.title} onChange={(e) => onPatch({ title: e.target.value })} placeholder="Fast Shipping" />
        </Field>
        <Field label="Subtitle" error={errors[`${prefix}subtitle`]}>
          <input className={INPUT} value={card.subtitle} onChange={(e) => onPatch({ subtitle: e.target.value })} placeholder="Fast and reliable delivery" />
        </Field>
        <Field label="Link (optional)" hint="Internal path or https:// only." error={errors[`${prefix}href`]}>
          <div className="flex items-center gap-1">
            <input
              className={INPUT}
              value={card.href ?? ""}
              onChange={(e) => onPatch({ href: e.target.value.trim() || null })}
              placeholder="/category/electronics"
            />
            <button
              type="button"
              onClick={onToggleTarget}
              title="Pick destination in Smart Linking"
              aria-label={`Pick link for ${label}`}
              aria-pressed={Boolean(isTargeting)}
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded border transition-colors ${
                isTargeting
                  ? "border-primary bg-primary-tint text-primary"
                  : "border-slate-200 text-slate-400 hover:bg-slate-50 hover:text-primary"
              }`}
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </Field>
      </div>

      <div className="mt-2">
        <DeviceVisibilityFields
          idPrefix={`${label} visibility`}
          value={trustCardVisibility(card)}
          onChange={(visibility) => onPatch({ visibility })}
        />
      </div>
    </div>
  );
}

// ─── app promo section settings ────────────────────────────────────────────

function AppPromoSectionFields({ section, errors, pathPrefix, onSettingsPatch }: {
  section: AppPromoSection;
  errors: Record<string, string>;
  /** Dot-path of this section, e.g. "pages.home.sections.0.". */
  pathPrefix: string;
  onSettingsPatch: (patch: Record<string, unknown>) => void;
}) {
  const settings = section.settings;
  const err = (key: string) => errors[`${pathPrefix}settings.${key}`];

  return (
    <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50/50 p-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">App promo settings</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Title" error={err("title")}>
          <input
            className={INPUT}
            value={settings.title}
            maxLength={60}
            placeholder="Get the app"
            onChange={(e) => onSettingsPatch({ title: e.target.value })}
          />
        </Field>
        <Field label="Subtitle (optional)" error={err("subtitle")}>
          <input
            className={INPUT}
            value={settings.subtitle ?? ""}
            maxLength={120}
            placeholder="No subtitle"
            onChange={(e) => onSettingsPatch({ subtitle: e.target.value.trim() || null })}
          />
        </Field>
      </div>
      <Field
        label="Image / QR (optional)"
        hint="Site path (/…) or https://… — leave empty to hide the image."
        error={err("imageUrl")}
      >
        <input
          className={INPUT}
          value={settings.imageUrl ?? ""}
          maxLength={500}
          placeholder="/images/app-download-qr.png"
          onChange={(e) => onSettingsPatch({ imageUrl: e.target.value.trim() || null })}
        />
      </Field>
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="App Store URL (optional)" hint="Site path or https://." error={err("iosUrl")}>
          <input
            className={INPUT}
            value={settings.iosUrl ?? ""}
            placeholder="https://apps.apple.com/…"
            onChange={(e) => onSettingsPatch({ iosUrl: e.target.value.trim() || null })}
          />
        </Field>
        <Field label="Google Play URL (optional)" hint="Site path or https://." error={err("androidUrl")}>
          <input
            className={INPUT}
            value={settings.androidUrl ?? ""}
            placeholder="https://play.google.com/…"
            onChange={(e) => onSettingsPatch({ androidUrl: e.target.value.trim() || null })}
          />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <CheckRow label="Show QR code" checked={settings.showQr} onChange={(v) => onSettingsPatch({ showQr: v })} />
        <CheckRow label="Show store buttons" checked={settings.showButtons} onChange={(v) => onSettingsPatch({ showButtons: v })} />
      </div>
      <Field label="Orientation" hint="Auto lets the variant pick the layout per breakpoint.">
        <select
          className={SELECT}
          value={settings.orientation ?? "auto"}
          onChange={(e) => {
            const value = e.target.value;
            // "auto" omits the key so the renderer picks per breakpoint.
            onSettingsPatch({
              orientation: value === "auto" ? undefined : (value as AppPromoOrientation),
            });
          }}
        >
          <option value="auto">Auto</option>
          <option value="horizontal">Horizontal</option>
          <option value="vertical">Vertical</option>
        </select>
      </Field>
    </div>
  );
}
