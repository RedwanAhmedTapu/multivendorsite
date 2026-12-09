"use client";

// components/admin/theme-manager/StorefrontLayoutEditor.tsx
//
// ADMIN editor for the global responsive spacing grid (layout.grid) and the
// per-layout page overrides (layoutOverrides.*.home.grid): page padding X,
// section gap Y, section padding Y and footer gap Y — px values per admin
// breakpoint. Shares the draft lifecycle with the header/home editors
// (useThemeDraftEditor): edits stay local until "Save draft", which PUTs the
// whole config document, so untouched areas of the draft are preserved.

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Eye, RefreshCw, RotateCcw, Ruler } from "lucide-react";
import type { HomeLayout, LayoutGrid, SpacingScale, StorefrontThemeConfig } from "@/lib/storefront-theme/model";
import { HOME_LAYOUTS } from "@/lib/storefront-theme/registry";
import { normalizeLayoutId } from "@/lib/homepage-config/core";
import { useGetActiveHomeLayoutQuery } from "@/features/storefrontThemeApi";
import { LAYOUT_LABELS, type EditScope } from "./LayoutTargetBar";
import StorefrontPreviewModal from "./StorefrontPreviewModal";
import ThemeConfirmDialog from "./ThemeConfirmDialog";
import ThemeLifecycleBar from "./ThemeLifecycleBar";
import { spacingSummary, SpacingScaleTable, type SpacingScaleRow } from "./SpacingScaleInputs";
import { BTN_SECONDARY, CARD, SectionCard } from "./theme-editor-ui";
import { useThemeDraftEditor } from "./useThemeDraftEditor";

type GridKey = keyof LayoutGrid;

const GRID_KEYS: GridKey[] = ["pagePaddingX", "sectionGapY", "sectionPaddingY", "footerGapY"];

const GRID_PROPERTY_META: { key: GridKey; label: string; hint: string }[] = [
  { key: "pagePaddingX", label: "Page padding X", hint: "Horizontal padding of the shared page container." },
  { key: "sectionGapY", label: "Section gap Y", hint: "Vertical gap between stacked homepage sections." },
  { key: "sectionPaddingY", label: "Section padding Y", hint: "Vertical padding inside each homepage section." },
  { key: "footerGapY", label: "Footer gap Y", hint: "Extra breathing room above the footer." },
];

function gridForScope(config: StorefrontThemeConfig, scope: EditScope): LayoutGrid | undefined {
  return scope === "global" ? config.layout?.grid : config.layoutOverrides?.[scope]?.home?.grid;
}

function gridIsEmpty(grid: LayoutGrid | undefined): boolean {
  return !grid || GRID_KEYS.every((key) => grid[key] === undefined);
}

export default function StorefrontLayoutEditor() {
  const [editScope, setEditScope] = useState<EditScope>("global");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLayout, setPreviewLayout] = useState<HomeLayout>("layout_1");
  const layoutInitialized = useRef(false);

  const editor = useThemeDraftEditor({
    discardMessage: "Draft discarded — the spacing grid now matches the live configuration.",
    resetMessage: "Draft reset to the built-in defaults. Publish it to make it live.",
  });
  const {
    isLoading, isError, refetch, baseline, local, confirm, setConfirm,
    busy, fieldErrors, hasFieldErrors, update,
  } = editor;

  const activeLayoutQuery = useGetActiveHomeLayoutQuery();
  const activeLayoutId = normalizeLayoutId(activeLayoutQuery.data?.data?.layoutType ?? "layout_1");

  useEffect(() => {
    if (layoutInitialized.current) return;
    if (typeof window !== "undefined") {
      const param = new URLSearchParams(window.location.search).get("layout");
      if (param && (HOME_LAYOUTS as readonly string[]).includes(param)) {
        setEditScope(param as HomeLayout);
        setPreviewLayout(param as HomeLayout);
        layoutInitialized.current = true;
        return;
      }
    }
    if (activeLayoutQuery.isSuccess || activeLayoutQuery.isError) {
      setPreviewLayout(activeLayoutId);
      layoutInitialized.current = true;
    }
  }, [activeLayoutId, activeLayoutQuery.isSuccess, activeLayoutQuery.isError]);

  if (isLoading && !baseline) {
    return (
      <div className="px-6 py-5" aria-busy="true" aria-label="Loading storefront layout draft">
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
          <h2 className="mt-2 text-sm font-semibold text-slate-800">Couldn&apos;t load the layout draft</h2>
          <p className="mt-1 text-xs text-slate-500">The draft service didn&apos;t respond. Try again.</p>
          <button type="button" onClick={refetch} className={`${BTN_SECONDARY} mt-4`}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Retry
          </button>
        </div>
      </div>
    );
  }

  const scopeGrid = gridForScope(local, editScope);
  const globalGrid = local.layout?.grid;
  const gridPath = editScope === "global" ? "layout.grid" : `layoutOverrides.${editScope}.home.grid`;

  /** Create (or reuse) the grid object for the current scope inside a draft. */
  const ensureScopeGrid = (c: StorefrontThemeConfig): LayoutGrid => {
    if (editScope === "global") {
      c.layout = c.layout ?? {};
      c.layout.grid = c.layout.grid ?? {};
      return c.layout.grid;
    }
    c.layoutOverrides = c.layoutOverrides ?? {};
    const entry = (c.layoutOverrides[editScope] = c.layoutOverrides[editScope] ?? {});
    entry.home = entry.home ?? {};
    entry.home.grid = entry.home.grid ?? {};
    return entry.home.grid;
  };

  /** Drop empty grid/home/override shells left behind by clearing every cell. */
  const pruneScope = (c: StorefrontThemeConfig) => {
    if (editScope === "global") {
      if (gridIsEmpty(c.layout?.grid)) delete c.layout?.grid;
      return;
    }
    const entry = c.layoutOverrides?.[editScope];
    const home = entry?.home;
    if (!entry || !home) return;
    if (gridIsEmpty(home.grid)) delete home.grid;
    if (Object.keys(home).length === 0) delete entry.home;
    if (Object.keys(entry).length === 0) delete c.layoutOverrides![editScope];
    if (c.layoutOverrides && Object.keys(c.layoutOverrides).length === 0) delete c.layoutOverrides;
  };

  const setGridScale = (key: GridKey, scale: SpacingScale | undefined) => update((c) => {
    const grid = ensureScopeGrid(c);
    if (scale === undefined) delete grid[key];
    else grid[key] = scale;
    pruneScope(c);
  });

  const resetScopeGrid = () => update((c) => {
    if (editScope === "global") {
      if (c.layout?.grid) delete c.layout.grid;
      return;
    }
    const home = c.layoutOverrides?.[editScope]?.home;
    if (home?.grid) delete home.grid;
    pruneScope(c);
  });

  const rows: SpacingScaleRow[] = GRID_PROPERTY_META.map((meta) => {
    const own = scopeGrid?.[meta.key];
    // Layout scopes display the inherited (layout ?? global) cascade while the
    // inputs still edit only this scope's override — empty cells stay empty.
    const effective = editScope === "global" ? own : (own ?? globalGrid?.[meta.key]);
    const overridden = editScope !== "global" && own !== undefined;
    const summary = spacingSummary(effective);
    return {
      key: meta.key,
      label: meta.label,
      hint: meta.hint,
      value: own,
      errorPrefix: `${gridPath}.${meta.key}.`,
      aside: editScope === "global" ? undefined : (
        <span
          className={`mt-0.5 inline-block rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
            overridden
              ? "bg-primary-tint text-primary"
              : "border border-slate-200 bg-slate-50 text-slate-500"
          }`}
        >
          {overridden ? "Custom" : "Inherited"}
        </span>
      ),
      summary: summary
        ? `${summary}${editScope !== "global" && !overridden ? " (inherited)" : ""}`
        : "Theme default",
    };
  });

  const publishLines = [
    ...GRID_PROPERTY_META.map((meta) => {
      const scale = globalGrid?.[meta.key];
      return `Grid · ${meta.label}: ${scale ? spacingSummary(scale) : "theme default"}`;
    }),
    ...HOME_LAYOUTS
      .filter((layout) => gridForScope(local, layout) !== undefined)
      .map((layout) => `${LAYOUT_LABELS[layout].name}: custom spacing grid override`),
  ];

  const scopeBadge = editScope === "global" ? (
    <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
      Global default
    </span>
  ) : scopeGrid ? (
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
          title: "Publish this spacing grid?",
          description: "This replaces the live storefront spacing — page padding, section gaps and footer spacing — for every visitor. The current live configuration is kept as the restore point.",
          confirmLabel: "Publish spacing",
        }}
        publishLines={publishLines}
        onPreview={() => setPreviewOpen(true)}
      />

      <div className={`${CARD} p-3`}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <Ruler className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span className="text-[12px] font-semibold text-slate-800">Editing scope</span>
              <span className="text-[11px] text-slate-500">
                {editScope === "global"
                  ? "Global spacing rhythm — applies to every layout unless a layout overrides it."
                  : `Editing ${LAYOUT_LABELS[editScope].name} (${LAYOUT_LABELS[editScope].tag}) spacing only — empty cells inherit the global grid.`}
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
                const overridden = gridForScope(local, layout) !== undefined;
                return (
                  <button
                    key={layout}
                    type="button"
                    onClick={() => {
                      setEditScope(layout);
                      setPreviewLayout(layout);
                    }}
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
                        title="Has a custom spacing grid"
                        className="h-1.5 w-1.5 rounded-full bg-primary"
                        aria-label="overridden"
                      />
                    )}
                  </button>
                );
              })}

              {editScope !== "global" && scopeGrid !== undefined && (
                <button
                  type="button"
                  onClick={resetScopeGrid}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-semibold text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Reset {LAYOUT_LABELS[editScope].name} grid
                </button>
              )}
            </div>
          </div>

          <p className="text-[10px] leading-4 text-slate-400 lg:max-w-[300px] lg:text-right">
            Empty cells inherit the next-lower configured value, then the theme default. Values are whole px, 0–128.
          </p>
        </div>
      </div>

      <SectionCard
        title="Responsive spacing grid"
        description="Precise px rhythm for the published storefront. Unset breakpoints inherit downward, so you usually only type the values that change."
        badge={scopeBadge}
      >
        <SpacingScaleTable rows={rows} onChangeRow={(key, scale) => setGridScale(key as GridKey, scale)} disabled={busy} />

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

        <p className="flex items-start gap-1.5 text-[10px] leading-4 text-slate-400">
          <Eye className="mt-0.5 h-3 w-3 flex-shrink-0" aria-hidden="true" />
          Nothing changes on the storefront until you save the draft and publish. Header and homepage section edits share
          this same draft.
        </p>
      </SectionCard>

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
