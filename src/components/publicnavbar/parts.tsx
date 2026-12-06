"use client";

// Shared header chrome used by every navbar variant. Extracted verbatim from
// Navbar.tsx (Phase 1c) so the legacy variants keep identical markup.

import { Tag } from "lucide-react";
import { useSearchCategoriesQuery } from "@/features/apiSlice";
import { Search } from "lucide-react";

// ─── Count Badge ──────────────────────────────────────────────────────────────

export function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-[var(--fm-danger,#E05252)] text-white text-[10px] font-bold leading-none pointer-events-none">
      {count > 99 ? "99+" : count}
    </span>
  );
}

// ─── Search Suggestions ───────────────────────────────────────────────────────

interface SearchSuggestionsProps {
  query: string;
  onSelect: (slug: string, name: string) => void;
  onClose: () => void;
  width?: number;
}

export function SearchSuggestions({ query, onSelect, width }: SearchSuggestionsProps) {
  const { data: results, isFetching } = useSearchCategoriesQuery(query, {
    skip: query.trim().length < 1,
  });

  if (!query.trim() || (!isFetching && (!results || results.length === 0))) return null;

  return (
    <div
      className="absolute top-full left-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-xl z-[200] overflow-hidden"
      style={{ width: width ? `${width}px` : "100%" }}
    >
      {isFetching ? (
        <div className="px-4 py-3 flex items-center gap-2 text-gray-400 text-sm">
          <span className="inline-block w-3 h-3 border-2 border-gray-300 border-t-[var(--fm-accent-light,#2495E8)] rounded-full animate-spin" />
          Searching…
        </div>
      ) : (
        <ul>
          {results!.map((cat) => (
            <li key={cat.id}>
              <button
                onMouseDown={(e) => { e.preventDefault(); onSelect(cat.slug, cat.name); }}
                className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-[var(--fm-accent-tint,#E9F2FC)] text-left group"
              >
                <Tag className="w-3.5 h-3.5 text-[var(--fm-accent-light,#2495E8)] flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <span className="text-sm font-medium text-gray-800 group-hover:text-[var(--fm-accent,#2495E8)] truncate block">{cat.name}</span>
                  {cat.parentId === null && <span className="text-xs text-gray-400">Top-level category</span>}
                </div>
                <Search className="w-3 h-3 text-gray-300 group-hover:text-[var(--fm-accent-light,#1677C8)] flex-shrink-0" />
              </button>
              <div className="border-b border-gray-100 last:border-0" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
