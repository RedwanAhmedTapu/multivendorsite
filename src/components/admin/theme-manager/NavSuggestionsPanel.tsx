"use client";

// Suggested header links (Phase 1f). Suggest-only: every row is a checkbox and
// nothing changes until the admin presses "Add selected" — the parent editor
// decides how picked links enter the draft navigation. Zero-product
// categories/brands are hidden by the backend and filtered again here.

import { useMemo, useState } from "react";
import { AlertTriangle, Check, Info, Loader2, RefreshCw, Search, Sparkles } from "lucide-react";
import { useGetStorefrontNavSuggestionsQuery, type NavSuggestion } from "@/features/themeApi";
import { analyzeNavBudget, hideEmptySuggestions } from "@/lib/storefront-theme/nav-budget";

const CARD = "rounded-lg border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]";

const SECTIONS: { key: "categories" | "brands" | "pages"; title: string }[] = [
  { key: "categories", title: "Categories" },
  { key: "brands", title: "Brands" },
  { key: "pages", title: "Pages" },
];

function SuggestionRow({
  suggestion,
  checked,
  onToggle,
}: {
  suggestion: NavSuggestion;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-xs hover:bg-slate-50">
      <input
        type="checkbox"
        checked={checked}
        onChange={onToggle}
        className="h-3.5 w-3.5 rounded border-slate-300 accent-primary"
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-slate-800">{suggestion.label}</span>
        {suggestion.meta && <span className="block truncate text-[11px] text-slate-400">{suggestion.meta}</span>}
      </span>
      {suggestion.productCount !== null && (
        <span className="whitespace-nowrap rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
          {suggestion.productCount} {suggestion.productCount === 1 ? "item" : "items"}
        </span>
      )}
    </label>
  );
}

export default function NavSuggestionsPanel({
  onAdd,
  addDisabled = false,
  className = "",
}: {
  onAdd?: (suggestions: NavSuggestion[]) => void;
  addDisabled?: boolean;
  className?: string;
}) {
  const { data, isLoading, isFetching, isError, refetch } = useGetStorefrontNavSuggestionsQuery();
  const [selected, setSelected] = useState<Record<string, NavSuggestion>>({});
  const [filter, setFilter] = useState("");

  const groups = useMemo(() => {
    const result = data?.data;
    const needle = filter.trim().toLowerCase();
    const match = (s: NavSuggestion) => !needle || s.label.toLowerCase().includes(needle);
    const pick = (list: NavSuggestion[] | undefined) => hideEmptySuggestions(list ?? []).filter(match);
    return {
      categories: pick(result?.categories),
      brands: pick(result?.brands),
      pages: pick(result?.pages),
    };
  }, [data, filter]);

  const picked = Object.values(selected);
  const budget = useMemo(() => analyzeNavBudget(picked.map((s) => s.label)), [picked]);

  const toggle = (suggestion: NavSuggestion) => {
    setSelected((prev) => {
      const next = { ...prev };
      if (next[suggestion.id]) delete next[suggestion.id];
      else next[suggestion.id] = suggestion;
      return next;
    });
  };

  const add = () => {
    if (!picked.length || !onAdd) return;
    onAdd(picked);
    setSelected({});
  };

  return (
    <section className={`${CARD} ${className}`} aria-label="Suggested header links">
      <header className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-3 py-2.5">
        <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
        <h3 className="text-xs font-semibold text-slate-800">Suggested links</h3>
        <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
          From live data · suggest only
        </span>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="ml-auto inline-flex h-7 items-center gap-1 rounded border border-slate-300 bg-white px-2 text-[11px] font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
        >
          {isFetching ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-3 w-3" aria-hidden="true" />}
          Refresh
        </button>
      </header>

      <div className="border-b border-slate-100 px-3 py-2">
        <div className="flex items-center gap-1.5 rounded border border-slate-300 bg-white px-2">
          <Search className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter suggestions"
            aria-label="Filter suggestions"
            className="h-7 w-full bg-transparent text-xs text-slate-700 outline-none placeholder:text-slate-400"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 px-3 py-6 text-xs text-slate-500">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Loading live suggestions…
        </div>
      ) : isError ? (
        <div className="flex items-center gap-2 px-3 py-6 text-xs text-red-600">
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /> Could not load suggestions.
          <button type="button" onClick={() => refetch()} className="font-semibold underline">Retry</button>
        </div>
      ) : (
        <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
          {SECTIONS.map(({ key, title }) => {
            const items = groups[key];
            if (!items.length) return null;
            return (
              <div key={key}>
                <p className="sticky top-0 z-10 bg-slate-50 px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  {title} · {items.length}
                </p>
                {items.map((suggestion) => (
                  <SuggestionRow
                    key={suggestion.id}
                    suggestion={suggestion}
                    checked={!!selected[suggestion.id]}
                    onToggle={() => toggle(suggestion)}
                  />
                ))}
              </div>
            );
          })}
          {!groups.categories.length && !groups.brands.length && !groups.pages.length && (
            <p className="px-3 py-6 text-xs text-slate-500">No suggestions match this filter.</p>
          )}
        </div>
      )}

      {data?.data?.notes?.length ? (
        <div className="space-y-1 border-t border-slate-100 bg-slate-50/60 px-3 py-2">
          {data.data.notes.map((note) => (
            <p key={note} className="flex items-start gap-1.5 text-[11px] leading-4 text-slate-500">
              <Info className="mt-0.5 h-3 w-3 flex-shrink-0" aria-hidden="true" /> {note}
            </p>
          ))}
        </div>
      ) : null}

      <footer className="space-y-2 border-t border-slate-200 px-3 py-2.5">
        <div className="flex flex-wrap gap-1.5">
          {budget.map((b) => (
            <span
              key={b.id}
              className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                b.warnings.length
                  ? "border-amber-200 bg-amber-50 text-amber-700"
                  : "border-slate-200 bg-slate-50 text-slate-500"
              }`}
            >
              {b.label}: {b.count}/{b.budget}
            </span>
          ))}
        </div>
        {budget.flatMap((b) => b.warnings).map((warning) => (
          <p key={warning} className="flex items-start gap-1.5 text-[11px] leading-4 text-amber-700">
            <AlertTriangle className="mt-0.5 h-3 w-3 flex-shrink-0" aria-hidden="true" /> {warning}
          </p>
        ))}
        <button
          type="button"
          onClick={add}
          disabled={!picked.length || !onAdd || addDisabled}
          className="inline-flex h-8 items-center gap-1.5 rounded border border-primary bg-primary px-3 text-[12px] font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          Add selected{picked.length ? ` (${picked.length})` : ""}
        </button>
      </footer>
    </section>
  );
}
