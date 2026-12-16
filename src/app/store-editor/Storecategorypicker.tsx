"use client";

import { useState, useEffect, useCallback } from "react";
import { X, Search, Tag, Loader2, Check } from "lucide-react";
import { useGetCategoriesQuery } from "@/features/apiSlice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface PickedCategory {
  id: string;
  name: string;
  slug?: string;
  image?: string;
}

interface StoreCategoryPickerProps {
  open: boolean;
  onClose: () => void;
  selectedCategoryIds: string[];
  onConfirm: (categories: PickedCategory[]) => void;
  maxSelect?: number;
}

export function StoreCategoryPicker({
  open,
  onClose,
  selectedCategoryIds,
  onConfirm,
  maxSelect,
}: StoreCategoryPickerProps) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Map<string, PickedCategory>>(new Map());

  useEffect(() => {
    if (!open) return;
    setSelected((prev) => {
      const next = new Map(prev);
      selectedCategoryIds.forEach((id) => {
        if (!next.has(id)) next.set(id, { id, name: "" });
      });
      return next;
    });
  }, [open]);

  useEffect(() => {
    if (!open) setSearch("");
  }, [open]);

  const { data, isFetching } = useGetCategoriesQuery(undefined, { skip: !open });
  const allCategories: any[] = (data as any)?.data ?? (data as any) ?? [];
  const categories = search
    ? allCategories.filter((c) => c.name?.toLowerCase().includes(search.toLowerCase()))
    : allCategories;

  // Backfill full details for pre-selected ids once the list arrives.
  useEffect(() => {
    if (allCategories.length === 0) return;
    setSelected((prev) => {
      let changed = false;
      const next = new Map(prev);
      allCategories.forEach((c) => {
        if (next.has(c.id) && !next.get(c.id)?.name) {
          next.set(c.id, { id: c.id, name: c.name, slug: c.slug, image: c.image });
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [allCategories]);

  const toggle = useCallback(
    (c: any) => {
      setSelected((prev) => {
        const next = new Map(prev);
        if (next.has(c.id)) {
          next.delete(c.id);
        } else {
          if (maxSelect && next.size >= maxSelect) return prev;
          next.set(c.id, { id: c.id, name: c.name, slug: c.slug, image: c.image });
        }
        return next;
      });
    },
    [maxSelect],
  );

  const handleConfirm = () => {
    onConfirm(Array.from(selected.values()));
    onClose();
  };

  const selectedCount = selected.size;

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onEsc);
    return () => document.removeEventListener("keydown", onEsc);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-foreground/50 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Select categories"
    >
      <div
        className="bg-card rounded-2xl border border-border shadow-2xl w-full max-w-[560px] max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-border flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-primary-tint text-primary flex items-center justify-center shrink-0">
              <Tag size={15} />
            </div>
            <span className="font-semibold text-foreground text-sm truncate">Select categories</span>
            {maxSelect && <span className="text-[11px] text-muted-foreground shrink-0">max {maxSelect}</span>}
          </div>
          <button onClick={onClose} aria-label="Close" className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
            <X size={16} />
          </button>
        </div>

        {/* Search */}
        <div className="px-4 py-3 border-b border-border flex-shrink-0">
          <div className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <Input
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search categories..."
              className="h-9 pl-8 text-[13px]"
            />
          </div>
        </div>

        {selectedCount > 0 && (
          <div className="mx-4 mt-3 flex items-center gap-2 bg-success/10 border border-success/20 rounded-lg px-3 py-2 text-[12px] text-success flex-shrink-0">
            <Check size={13} className="shrink-0" />
            <span><strong>{selectedCount}</strong> categor{selectedCount > 1 ? "ies" : "y"} selected</span>
          </div>
        )}

        {/* Grid */}
        <div className="flex-1 overflow-y-auto p-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
          {isFetching && categories.length === 0 ? (
            <div className="col-span-full flex flex-col items-center justify-center py-16 gap-3 text-primary">
              <Loader2 size={24} className="animate-spin" />
              <span className="text-sm font-medium">Loading categories...</span>
            </div>
          ) : categories.length === 0 ? (
            <div className="col-span-full flex flex-col items-center justify-center py-16 text-muted-foreground">
              <Tag size={36} className="mb-3 opacity-40" />
              <p className="text-sm font-medium">No categories found</p>
            </div>
          ) : (
            categories.map((cat: any) => {
              const isChecked = selected.has(cat.id);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => toggle(cat)}
                  aria-pressed={isChecked}
                  className={cn(
                    "relative text-left border rounded-xl p-2 transition-colors",
                    isChecked
                      ? "border-primary bg-primary-tint/60 ring-1 ring-primary/30"
                      : "border-border hover:border-border-strong hover:bg-muted/50"
                  )}
                >
                  <div className="w-full aspect-square rounded-lg overflow-hidden bg-muted mb-2 flex items-center justify-center">
                    {cat.image ? (
                      <img src={cat.image} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <Tag size={18} className="text-muted-foreground/40" />
                    )}
                  </div>
                  <div className="text-[12px] font-medium text-foreground line-clamp-2 leading-tight">{cat.name}</div>
                  {isChecked && (
                    <span className="absolute top-1.5 right-1.5 w-5 h-5 flex items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Check size={11} />
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-border flex items-center justify-between flex-shrink-0">
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleConfirm}>
            Done ({selectedCount})
          </Button>
        </div>
      </div>
    </div>
  );
}
