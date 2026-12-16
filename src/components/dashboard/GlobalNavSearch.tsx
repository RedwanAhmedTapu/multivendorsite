// src/components/dashboard/GlobalNavSearch.tsx
//
// Inline global navigation search for the admin and vendor dashboard
// navbars. Results come from the permission-filtered nav index the layout
// already computed — this component never sees unauthorized routes.
// Typing shows an anchored suggestion dropdown (no modal).

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X, CornerDownLeft } from "lucide-react";
import {
  highlightSegments,
  searchNavItems,
  type NavSearchItem,
} from "@/utils/navSearch";

type GlobalNavSearchProps = {
  items: NavSearchItem[];
  placeholder?: string;
};

const MAX_RESULTS = 8;

export function GlobalNavSearch({ items, placeholder = "Search pages…" }: GlobalNavSearchProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const trimmed = query.trim();
  const results = useMemo(
    () => (open && trimmed ? searchNavItems(items, query, MAX_RESULTS) : []),
    [items, query, open, trimmed]
  );
  const showPanel = open && trimmed.length > 0;

  const close = useCallback(() => {
    setOpen(false);
    setActiveIndex(0);
  }, []);

  // Ctrl/Cmd+K focuses the search input from anywhere in the dashboard.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Close on outside click.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        close();
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open, close]);

  // Keep the active option scrolled into view.
  useEffect(() => {
    if (!showPanel || activeIndex < 0) return;
    const el = listRef.current?.children[activeIndex] as HTMLElement | undefined;
    el?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, showPanel, results]);

  // Reset selection whenever the query changes.
  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const navigate = useCallback(
    (item: NavSearchItem | undefined) => {
      if (!item) return;
      setQuery("");
      close();
      inputRef.current?.blur();
      if (item.openInNewTab) {
        window.open(item.href, "_blank", "noopener,noreferrer");
      } else {
        router.push(item.href);
      }
    },
    [close, router]
  );

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((p) => (results.length ? (p + 1) % results.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((p) => (results.length ? (p - 1 + results.length) % results.length : 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (results.length) navigate(results[Math.min(activeIndex, results.length - 1)]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      if (query) {
        setQuery("");
      } else {
        close();
        inputRef.current?.blur();
      }
    }
  };

  return (
    <div ref={wrapRef} className="relative w-full max-w-md">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-expanded={showPanel}
        aria-controls="nav-search-listbox"
        aria-activedescendant={
          showPanel && results[activeIndex] ? `nav-search-opt-${activeIndex}` : undefined
        }
        aria-autocomplete="list"
        aria-label="Search pages"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onInputKeyDown}
        placeholder={placeholder}
        className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-16 text-sm text-slate-700 outline-none transition-colors placeholder:text-slate-400 focus:border-primary/40 focus:bg-white focus:ring-2 focus:ring-primary/15"
      />
      <div className="pointer-events-none absolute right-2.5 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            className="pointer-events-auto rounded p-0.5 text-slate-400 transition-colors hover:text-slate-600"
            aria-label="Clear search"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
        <kbd className="hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 sm:inline">
          Ctrl K
        </kbd>
      </div>

      {/* Suggestions dropdown */}
      {showPanel && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          {results.length > 0 ? (
            <ul
              ref={listRef}
              id="nav-search-listbox"
              role="listbox"
              aria-label="Pages"
              className="max-h-[60vh] overflow-y-auto p-1.5 sm:max-h-80"
            >
              {results.map((item, i) => {
                const active = i === activeIndex;
                return (
                  <li key={`${item.href}-${item.title}`} role="presentation">
                    <button
                      id={`nav-search-opt-${i}`}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onMouseEnter={() => setActiveIndex(i)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => navigate(item)}
                      className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors ${
                        active ? "bg-primary-tint" : "hover:bg-slate-50"
                      }`}
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          active ? "bg-white text-primary" : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        <item.icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-slate-800">
                          {highlightSegments(item.title, query).map((seg, j) =>
                            seg.match ? (
                              <mark
                                key={j}
                                className="rounded-sm bg-primary/15 px-0.5 text-primary"
                              >
                                {seg.text}
                              </mark>
                            ) : (
                              <span key={j}>{seg.text}</span>
                            )
                          )}
                        </span>
                        {item.group && (
                          <span className="block truncate text-[11px] text-slate-400">
                            {item.group}
                          </span>
                        )}
                      </span>
                      {active && (
                        <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="px-4 py-8 text-center">
              <Search className="mx-auto mb-2 h-7 w-7 text-slate-200" />
              <p className="text-sm text-slate-500">
                No pages match &quot;{trimmed}&quot;
              </p>
            </div>
          )}
          {results.length > 0 && (
            <div className="flex items-center gap-3 border-t border-slate-100 bg-slate-50 px-3 py-1.5 text-[10px] font-medium text-slate-400">
              <span className="inline-flex items-center gap-1">
                <kbd className="rounded border border-slate-200 bg-white px-1">↑↓</kbd> navigate
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="rounded border border-slate-200 bg-white px-1">↵</kbd> open
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="rounded border border-slate-200 bg-white px-1">esc</kbd> close
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
