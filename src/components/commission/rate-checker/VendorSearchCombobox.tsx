"use client";

import { useEffect, useId, useRef, useState } from "react";
import { BadgeCheck, Search, X } from "lucide-react";
import { useListCommissionVendorsQuery } from "@/features/commissionApi";
import { cn } from "@/lib/utils";

export type SelectedVendor = {
  id: string;
  storeName: string;
  badgeName?: string | null;
};

type Props = {
  value: SelectedVendor | null;
  onChange: (vendor: SelectedVendor | null) => void;
  className?: string;
};

export default function VendorSearchCombobox({ value, onChange, className }: Props) {
  const [queryInput, setQueryInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(queryInput.trim()), 250);
    return () => clearTimeout(timer);
  }, [queryInput]);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const vendors = useListCommissionVendorsQuery(
    { search: debouncedQuery || undefined, page: 1, limit: 10 },
    { skip: Boolean(value) },
  );

  if (value) {
    return (
      <div
        className={cn(
          "flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border border-primary bg-primary-tint px-3 py-1.5 text-[13px] text-[#0F172A]",
          className,
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate font-semibold text-[#0F172A]" title={value.storeName}>
            {value.storeName}
          </span>
          {value.badgeName && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[#F6DFAF] bg-[#FFF6E5] px-1.5 py-0.5 text-[11px] font-medium text-[#78350F]">
              <BadgeCheck aria-hidden className="h-3 w-3 shrink-0" />
              {value.badgeName}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            onChange(null);
            setQueryInput("");
            setOpen(true);
            requestAnimationFrame(() => inputRef.current?.focus());
          }}
          aria-label={`Clear selected vendor ${value.storeName}`}
          className="inline-flex h-11 min-w-[44px] shrink-0 items-center justify-center rounded-md text-[#334155] transition hover:bg-white hover:text-[#9F1239] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <X aria-hidden className="h-4 w-4" />
        </button>
      </div>
    );
  }

  const rows = vendors.data?.rows ?? [];

  return (
    <div ref={rootRef} className={cn("relative w-full", className)}>
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-label="Search vendor"
          value={queryInput}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQueryInput(e.target.value);
            setOpen(true);
          }}
          placeholder="Search vendor…"
          className="h-11 w-full rounded-lg border border-[#C9D6E2] bg-white pl-9 pr-3 text-[13px] text-[#0F172A] placeholder:text-[#475569] transition hover:border-[#8AA0B2] focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
        />
      </div>

      {open && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Matching vendors"
          className="absolute left-0 right-0 top-[calc(100%+4px)] z-40 max-h-72 overflow-y-auto rounded-xl border border-[#CBD5E1] bg-white p-1 shadow-lg"
        >
          {vendors.isLoading && (
            <p className="px-3 py-3 text-[12px] text-[#475569]">Searching vendors…</p>
          )}
          {!vendors.isLoading && rows.length === 0 && (
            <p className="px-3 py-3 text-[12px] text-[#475569]">No vendors match.</p>
          )}
          {!vendors.isLoading &&
            rows.map((row) => (
              <button
                key={row.id}
                type="button"
                role="option"
                aria-selected={false}
                onClick={() => {
                  onChange({
                    id: row.id,
                    storeName: row.storeName,
                    badgeName: row.badge?.name ?? null,
                  });
                  setQueryInput("");
                  setOpen(false);
                }}
                className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition hover:bg-[#F1F5F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium text-[#0F172A]">{row.storeName}</span>
                  <span className="block truncate text-[11px] text-[#475569]">{row.email ?? row.id.slice(0, 10)}</span>
                </span>
                {row.badge && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[#F6DFAF] bg-[#FFF6E5] px-1.5 py-0.5 text-[11px] font-medium text-[#78350F]">
                    <BadgeCheck aria-hidden className="h-3 w-3" />
                    {row.badge.name}
                  </span>
                )}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
