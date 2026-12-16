"use client";

// components/admin/theme-manager/StorefrontProductEditor.tsx
//
// ADMIN editor for the single product page visual design
// (pages.product.design global + layoutOverrides.*.product per-layout).
// Extracted from StorefrontLayoutEditor so the unified Design Studio can
// give Single Product Page its own inspector panel. Shares the same draft
// lifecycle (useThemeDraftEditor) and the same storefront-theme draft
// document as the header/home/layout editors.

import { useState } from "react";
import { AlertTriangle, RefreshCw, RotateCcw } from "lucide-react";
import type {
  HomeLayout,
  ProductDensity,
  ProductMetaRow,
  ProductPageDesign,
  StorefrontThemeConfig,
} from "@/lib/storefront-theme/model";
import { HOME_LAYOUTS } from "@/lib/storefront-theme/registry";
import { normalizeLayoutId } from "@/lib/homepage-config/core";
import { useGetActiveHomeLayoutQuery } from "@/features/storefrontThemeApi";
import { LAYOUT_LABELS, type EditScope } from "./LayoutTargetBar";
import ThemeConfirmDialog from "./ThemeConfirmDialog";
import ThemeLifecycleBar from "./ThemeLifecycleBar";
import { BTN_SECONDARY, CARD, PresetPicker, SectionCard } from "./theme-editor-ui";
import { useThemeDraftEditor } from "./useThemeDraftEditor";

// Product page design presets. Mirrors PRODUCT_META_ROWS / PRODUCT_DENSITIES
// in the storefront-theme registry (kept as literals so the labels stay
// admin-friendly).
const META_ROW_OPTIONS = [
  { value: "split" as const, label: "Side by side", description: "Sold by and Warranty & Returns share one row on larger screens." },
  { value: "stacked" as const, label: "Stacked", description: "Two separate full-width rows." },
];
const DENSITY_OPTIONS = [
  { value: "compact" as const, label: "Compact", description: "Tightest spacing — the default product page look." },
  { value: "standard" as const, label: "Standard", description: "The original, roomier spacing." },
  { value: "spacious" as const, label: "Spacious", description: "Extra air around sections and tabs." },
];

/** Product design stored for a scope: global = pages.product.design, layout = layoutOverrides[scope].product. */
function productDesignForScope(config: StorefrontThemeConfig, scope: EditScope): ProductPageDesign | undefined {
  return scope === "global" ? config.pages.product.design : config.layoutOverrides?.[scope]?.product;
}

export default function StorefrontProductEditor() {
  const [editScope, setEditScope] = useState<EditScope>("global");

  const editor = useThemeDraftEditor({
    discardMessage: "Draft discarded — the product page design now matches the live configuration.",
    resetMessage: "Draft reset to the built-in defaults. Publish it to make it live.",
  });
  const {
    isLoading, isError, refetch, baseline, local, confirm, setConfirm,
    busy, fieldErrors, hasFieldErrors, update,
  } = editor;

  const activeLayoutQuery = useGetActiveHomeLayoutQuery();
  const activeLayoutId = normalizeLayoutId(activeLayoutQuery.data?.data?.layoutType ?? "layout_1");

  if (isLoading && !baseline) {
    return (
      <div className="px-6 py-5" aria-busy="true" aria-label="Loading product page design draft">
        <div className="animate-pulse space-y-3">
          {[0, 1].map((i) => <div key={i} className="h-28 rounded-lg border border-slate-200 bg-white" />)}
        </div>
      </div>
    );
  }

  if (isError || !local || !baseline) {
    return (
      <div className="px-6 py-5">
        <div className={`${CARD} p-8 text-center`}>
          <AlertTriangle className="mx-auto h-5 w-5 text-rose-500" aria-hidden="true" />
          <h2 className="mt-2 text-sm font-semibold text-slate-800">Couldn&apos;t load the product design draft</h2>
          <p className="mt-1 text-xs text-slate-500">The draft service didn&apos;t respond. Try again.</p>
          <button type="button" onClick={refetch} className={`${BTN_SECONDARY} mt-4`}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Retry
          </button>
        </div>
      </div>
    );
  }

  /** Mutate the product design object for the current scope inside a draft. */
  const updateProductDesign = (mutate: (design: ProductPageDesign) => void) => update((c) => {
    if (editScope === "global") {
      const design = (c.pages.product.design = c.pages.product.design ?? {});
      mutate(design);
      if (Object.keys(design).length === 0) delete c.pages.product.design;
      return;
    }
    c.layoutOverrides = c.layoutOverrides ?? {};
    const entry = (c.layoutOverrides[editScope] = c.layoutOverrides[editScope] ?? {});
    const design = (entry.product = entry.product ?? {});
    mutate(design);
    if (Object.keys(design).length === 0) {
      delete entry.product;
      if (!entry.header && !entry.home) delete c.layoutOverrides[editScope];
      if (Object.keys(c.layoutOverrides).length === 0) delete c.layoutOverrides;
    }
  });

  const resetScopeProduct = () => update((c) => {
    if (editScope === "global") {
      delete c.pages.product.design;
      return;
    }
    const entry = c.layoutOverrides?.[editScope];
    if (!entry?.product) return;
    delete entry.product;
    if (!entry.header && !entry.home) delete c.layoutOverrides![editScope];
    if (c.layoutOverrides && Object.keys(c.layoutOverrides).length === 0) delete c.layoutOverrides;
  });

  const productOwn = productDesignForScope(local, editScope);
  const productInherited = editScope === "global" ? undefined : local.pages.product.design;
  const productHasOwn = !!productOwn && Object.keys(productOwn).length > 0;
  const effectiveMetaRow: ProductMetaRow =
    productOwn?.metaRow ?? productInherited?.metaRow ?? "split";
  const effectiveDensity: ProductDensity =
    productOwn?.density ?? productInherited?.density ?? "compact";

  const productBadge = productHasOwn ? (
    <span className="rounded-full border border-border-strong bg-primary-tint px-2 py-0.5 text-[10px] font-semibold text-primary">
      {editScope === "global" ? "Custom global design" : `Overridden for ${LAYOUT_LABELS[editScope].name}`}
    </span>
  ) : (
    <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
      {editScope === "global" ? "Built-in compact default" : "Inherited"}
    </span>
  );

  const publishLines = [
    ...(local.pages.product.design && Object.keys(local.pages.product.design).length > 0
      ? ["Product page: custom global design"]
      : []),
    ...HOME_LAYOUTS
      .filter((layout) => {
        const p = productDesignForScope(local, layout);
        return p !== undefined && Object.keys(p).length > 0;
      })
      .map((layout) => `${LAYOUT_LABELS[layout].name}: custom product page design`),
  ];

  return (
    <div className="space-y-4 px-3 pb-10 sm:px-6">
      <ThemeLifecycleBar
        editor={editor}
        publish={{
          title: "Publish this product page design?",
          description: "This replaces the live single product page design — seller/warranty arrangement and spacing — for every visitor. The current live configuration is kept as the restore point.",
          confirmLabel: "Publish product design",
        }}
        publishLines={publishLines}
      />

      <div className={`${CARD} p-3`}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[12px] font-semibold text-slate-800">Editing scope</span>
              <span className="text-[11px] text-slate-500">
                {editScope === "global"
                  ? "Global product page design — applies to every layout unless a layout overrides it."
                  : `Editing ${LAYOUT_LABELS[editScope].name} (${LAYOUT_LABELS[editScope].tag}) product design only — empty settings inherit the global design.`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Editing scope selector">
              <button
                type="button"
                onClick={() => setEditScope("global")}
                aria-pressed={editScope === "global"}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[11px] font-semibold transition-colors ${
                  editScope === "global"
                    ? "border-primary bg-primary-tint text-primary"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                Global (All layouts)
              </button>

              {HOME_LAYOUTS.map((layout) => {
                const active = editScope === layout;
                const isLive = activeLayoutId === layout;
                const overridden = productDesignForScope(local, layout) !== undefined;
                return (
                  <button
                    key={layout}
                    type="button"
                    onClick={() => setEditScope(layout)}
                    aria-pressed={active}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[11px] font-semibold transition-colors ${
                      active
                        ? "border-primary bg-primary-tint text-primary"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <span>{LAYOUT_LABELS[layout].name}</span>
                    {isLive && (
                      <span className="rounded bg-[#E9F8F0] px-1 py-0.5 text-[9px] font-bold uppercase text-[#12805A]">
                        Live
                      </span>
                    )}
                    {overridden && (
                      <span
                        title="Has a custom product page design"
                        className="h-1.5 w-1.5 rounded-full bg-primary"
                        aria-label="overridden"
                      />
                    )}
                  </button>
                );
              })}

              {editScope !== "global" && productHasOwn && (
                <button
                  type="button"
                  onClick={resetScopeProduct}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-semibold text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Reset {LAYOUT_LABELS[editScope].name} product design
                </button>
              )}
            </div>
          </div>

          <p className="text-[10px] leading-4 text-slate-400 lg:max-w-[300px] lg:text-right">
            Changes stay in the shared draft until you save and publish — the same draft the header, homepage and spacing editors use.
          </p>
        </div>
      </div>

      <SectionCard
        title="Product page design"
        description="Visual presets for the single product page — seller/warranty arrangement and vertical spacing. Empty settings inherit the global design, then the built-in compact default."
        badge={productBadge}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <PresetPicker
            label="Seller & warranty row"
            hint={editScope !== "global" && !productOwn?.metaRow ? "Inherits the global product design." : undefined}
            value={effectiveMetaRow}
            options={META_ROW_OPTIONS}
            onChange={(v) => updateProductDesign((d) => { d.metaRow = v; })}
            columns={2}
          />
          <PresetPicker
            label="Page density"
            hint={editScope !== "global" && !productOwn?.density ? "Inherits the global product design." : undefined}
            value={effectiveDensity}
            options={DENSITY_OPTIONS}
            onChange={(v) => updateProductDesign((d) => { d.density = v; })}
            columns={3}
          />
        </div>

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
      </SectionCard>

      <ThemeConfirmDialog confirm={confirm} busy={busy} onClose={() => setConfirm(null)} />
    </div>
  );
}
