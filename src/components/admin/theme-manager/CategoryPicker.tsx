"use client";

// Category picker for the homepage strip (Step 3, D3). Reads the existing
// ADMIN suggestion feed (live categories + ACTIVE product counts) and writes
// only categoryIds into the draft — never category data. Selection order is
// display order; the server skips ids that no longer exist. Hovering OR
// keyboard-focusing a row shows the name, count and a mini render of how it
// will look in the chosen variant.

import { useMemo, useState } from "react";
import { AlertTriangle, Check, Loader2, RefreshCw, Search, X } from "lucide-react";
import { useGetStorefrontNavSuggestionsQuery, type NavSuggestion } from "@/features/themeApi";
import type { CategoryStripVariant } from "@/lib/storefront-theme/model";

/** Hard contract cap from the twin validators. */
export const CATEGORY_PICK_LIMIT = 48;

const suggestionCategoryId = (suggestion: NavSuggestion) => suggestion.id.replace(/^cat:/, "");

function Count({ suggestion }: { suggestion: NavSuggestion }) {
  if (suggestion.productCount === null) return null;
  return (
    <span className="whitespace-nowrap rounded border border-slate-200 bg-white px-1 py-0.5 text-[9px] font-semibold text-slate-500">
      {suggestion.productCount} {suggestion.productCount === 1 ? "item" : "items"}
    </span>
  );
}

function VariantPreview({ suggestion, variant }: { suggestion: NavSuggestion; variant: CategoryStripVariant }) {
  const name = suggestion.label;
  if (variant === "mosaic") {
    return (
      <div className="relative h-16 w-full overflow-hidden rounded bg-slate-200">
        <span className="absolute inset-x-0 bottom-0 bg-slate-900/55 px-1.5 py-1 text-[10px] font-medium text-white">{name}</span>
      </div>
    );
  }
  if (variant === "tiles") {
    return (
      <div className="w-20 text-center">
        <span className="block aspect-square rounded bg-slate-200" />
        <span className="mt-1 block truncate text-[10px] text-slate-600">{name}</span>
      </div>
    );
  }
  if (variant === "horizontal-nav") {
    return (
      <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-1 text-[10px] text-slate-600">
        <span aria-hidden="true" className="h-3.5 w-3.5 rounded-full bg-slate-200" />
        <span className="truncate">{name}</span>
      </span>
    );
  }
  return (
    <div className="w-20 text-center">
      <span className="mx-auto block h-12 w-12 rounded-full bg-slate-200" />
      <span className="mt-1 block truncate text-[10px] text-slate-600">{name}</span>
    </div>
  );
}

export default function CategoryPicker({ selected, onChange, variant, disabled = false }: {
  selected: string[];
  onChange: (ids: string[]) => void;
  variant: CategoryStripVariant;
  disabled?: boolean;
}) {
  const { data, isLoading, isFetching, isError, refetch } = useGetStorefrontNavSuggestionsQuery();
  const [filter, setFilter] = useState("");
  const [previewId, setPreviewId] = useState<string | null>(null);

  const categories = data?.data?.categories ?? [];
  const byId = useMemo(() => new Map(categories.map((item) => [suggestionCategoryId(item), item])), [categories]);
  const needle = filter.trim().toLowerCase();
  const visible = useMemo(
    () => categories.filter((item) => !needle || item.label.toLowerCase().includes(needle)),
    [categories, needle],
  );
  const atCap = selected.length >= CATEGORY_PICK_LIMIT;

  const toggle = (id: string) => {
    if (disabled) return;
    if (selected.includes(id)) {
      onChange(selected.filter((value) => value !== id));
      return;
    }
    if (selected.length >= CATEGORY_PICK_LIMIT) return;
    onChange([...selected, id]);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[11px] font-semibold text-slate-600">
          Picked categories ({selected.length}/{CATEGORY_PICK_LIMIT})
        </p>
        {selected.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            disabled={disabled}
            className="text-[10px] font-semibold text-slate-500 hover:text-rose-600 disabled:opacity-50"
          >
            Clear all
          </button>
        )}
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="ml-auto inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 hover:text-primary disabled:opacity-50"
        >
          {isFetching ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-3 w-3" aria-hidden="true" />}
          Refresh live data
        </button>
      </div>

      {selected.length === 0 ? (
        <p className="rounded border border-dashed border-slate-200 px-2.5 py-2 text-[10px] leading-4 text-slate-500">
          Nothing picked — the strip shows categories in the source order above. Pick any below to control exactly
          which categories appear and in what order.
        </p>
      ) : (
        <ul className="flex flex-wrap gap-1.5">
          {selected.map((id, index) => {
            const suggestion = byId.get(id);
            return (
              <li
                key={id}
                className={`inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] ${
                  suggestion ? "border-slate-300 bg-white text-slate-700" : "border-amber-300 bg-amber-50 text-amber-800"
                }`}
              >
                <span className="font-semibold text-slate-400">{index + 1}</span>
                <span className="max-w-[10rem] truncate">{suggestion?.label ?? `Missing id: ${id}`}</span>
                <button
                  type="button"
                  onClick={() => onChange(selected.filter((value) => value !== id))}
                  disabled={disabled}
                  aria-label={`Remove ${suggestion?.label ?? id}`}
                  className="rounded-full p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {selected.length > 0 && selected.some((id) => !byId.has(id)) && (
        <p className="flex items-start gap-1.5 text-[10px] leading-4 text-amber-700">
          <AlertTriangle className="mt-0.5 h-3 w-3 flex-shrink-0" aria-hidden="true" />
          Some picked ids no longer exist in the live catalogue; the storefront skips them. Remove them to keep the
          order predictable.
        </p>
      )}

      <div className="flex items-center gap-1.5 rounded border border-slate-300 bg-white px-2">
        <Search className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Find a category"
          aria-label="Find a category"
          className="h-7 w-full bg-transparent text-[11px] text-slate-700 outline-none placeholder:text-slate-400"
        />
      </div>

      {(() => {
        const preview = previewId ? byId.get(previewId) : null;
        if (!preview) return null;
        return (
          <div className="rounded border border-slate-200 bg-slate-50 p-2" aria-live="polite">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold text-slate-800">{preview.label}</p>
                {preview.meta && <p className="text-[10px] text-slate-400">{preview.meta}</p>}
              </div>
              <Count suggestion={preview} />
            </div>
            <div className="mt-1.5 flex justify-center rounded border border-slate-100 bg-white p-2">
              <VariantPreview suggestion={preview} variant={variant} />
            </div>
          </div>
        );
      })()}

      {isLoading ? (
        <p className="flex items-center gap-2 px-1 py-3 text-[11px] text-slate-500">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Loading live categories…
        </p>
      ) : isError ? (
        <p className="flex items-center gap-2 px-1 py-3 text-[11px] text-rose-600">
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /> Could not load categories.
          <button type="button" onClick={() => refetch()} className="font-semibold underline">Retry</button>
        </p>
      ) : (
        <>
          <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded border border-slate-200">
            {visible.map((suggestion) => {
              const id = suggestionCategoryId(suggestion);
              const picked = selected.includes(id);
              const blocked = !picked && atCap;
              return (
                <li key={suggestion.id}>
                  <button
                    type="button"
                    onClick={() => toggle(id)}
                    onMouseEnter={() => setPreviewId(id)}
                    onFocus={() => setPreviewId(id)}
                    disabled={disabled || blocked}
                    aria-pressed={picked}
                    title={blocked ? `Up to ${CATEGORY_PICK_LIMIT} categories.` : undefined}
                    className={`flex w-full items-center gap-2 px-2.5 py-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40 ${
                      picked ? "bg-primary-tint/70" : "bg-white hover:bg-slate-50"
                    } disabled:cursor-not-allowed disabled:opacity-50`}
                  >
                    <span
                      aria-hidden="true"
                      className={`grid h-3.5 w-3.5 flex-shrink-0 place-items-center rounded border ${
                        picked ? "border-primary bg-primary text-white" : "border-slate-300 bg-white"
                      }`}
                    >
                      {picked && <Check className="h-2.5 w-2.5" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11px] font-medium text-slate-800">{suggestion.label}</span>
                      {suggestion.meta && <span className="block truncate text-[10px] text-slate-400">{suggestion.meta}</span>}
                    </span>
                    <Count suggestion={suggestion} />
                  </button>
                </li>
              );
            })}
            {visible.length === 0 && (
              <li className="px-2.5 py-4 text-center text-[11px] text-slate-500">No categories match this filter.</li>
            )}
          </ul>
          <p className="text-[10px] leading-4 text-slate-400">
            List shows live categories with active products. Counts include child categories; hover or focus a row to
            see it in the current variant.
          </p>
        </>
      )}
    </div>
  );
}
