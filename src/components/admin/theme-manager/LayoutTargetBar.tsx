"use client";

import { Layers, RotateCcw } from "lucide-react";
import type { HomeLayout, StorefrontThemeConfig } from "@/lib/storefront-theme/model";
import { HOME_LAYOUTS } from "@/lib/storefront-theme/registry";
import { CARD } from "./theme-editor-ui";

export type EditScope = "global" | HomeLayout;

export const LAYOUT_LABELS: Record<HomeLayout, { name: string; tag: string }> = {
  layout_1: { name: "Layout 1", tag: "Modern Dark" },
  layout_2: { name: "Layout 2", tag: "Horizontal Nav" },
  layout_3: { name: "Layout 3", tag: "Marketplace Explorer" },
};

export default function LayoutTargetBar({
  editScope,
  onEditScopeChange,
  previewLayout,
  onPreviewLayoutChange,
  activeLayout,
  draft,
  area,
  onResetOverride,
}: {
  editScope: EditScope;
  onEditScopeChange: (scope: EditScope) => void;
  previewLayout: HomeLayout;
  onPreviewLayoutChange: (layout: HomeLayout) => void;
  activeLayout: HomeLayout;
  draft: StorefrontThemeConfig;
  area: "header" | "home";
  onResetOverride?: (layout: HomeLayout) => void;
}) {
  const hasAreaOverride = (layout: HomeLayout): boolean => {
    const entry = draft.layoutOverrides?.[layout];
    if (!entry) return false;
    return area === "header" ? Boolean(entry.header) : Boolean(entry.home);
  };

  const overrideScope: HomeLayout | null = editScope === "global" ? null : editScope;
  const selectedHasOverride = Boolean(overrideScope && hasAreaOverride(overrideScope));

  return (
    <div className={`${CARD} p-3`}>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span className="text-[12px] font-semibold text-slate-800">Editing scope</span>
            <span className="text-[11px] text-slate-500">
              {editScope === "global"
                ? `Applies to every layout unless overridden (${area === "header" ? "Header defaults still adapt to Layout 2 & 3" : "shared defaults"}).`
                : `Editing ${LAYOUT_LABELS[editScope].name} (${LAYOUT_LABELS[editScope].tag}) override only — other layouts keep their own settings.`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Editing scope selector">
            <button
              type="button"
              onClick={() => onEditScopeChange("global")}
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
              const isLive = activeLayout === layout;
              const overridden = hasAreaOverride(layout);
              return (
                <button
                  key={layout}
                  type="button"
                  onClick={() => {
                    onEditScopeChange(layout);
                    onPreviewLayoutChange(layout);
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
                      title="Has layout-specific overrides"
                      className="h-1.5 w-1.5 rounded-full bg-primary"
                      aria-label="overridden"
                    />
                  )}
                </button>
              );
            })}

            {selectedHasOverride && overrideScope && onResetOverride && (
              <button
                type="button"
                onClick={() => onResetOverride(overrideScope)}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-semibold text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Reset {LAYOUT_LABELS[overrideScope].name} override
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5 lg:border-l lg:border-t-0 lg:pl-3 lg:pt-0">
          <span className="text-[11px] font-semibold text-slate-500">Preview as:</span>
          {HOME_LAYOUTS.map((layout) => {
            const active = previewLayout === layout;
            return (
              <button
                key={layout}
                type="button"
                onClick={() => onPreviewLayoutChange(layout)}
                aria-pressed={active}
                className={`inline-flex h-7 items-center gap-1 rounded border px-2 text-[11px] font-semibold transition-colors ${
                  active
                    ? "border-primary bg-primary text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {LAYOUT_LABELS[layout].name}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
