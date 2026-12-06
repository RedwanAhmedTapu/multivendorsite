"use client";

import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import type { RateCheckChangeFilter, RateCheckRuleFilter } from "@/features/commissionApi";
import { BADGE_RULE_OPTIONS, CHANGE_OPTIONS, PAGE_SIZES, VENDOR_RULE_OPTIONS } from "./rate-checker-helpers";

type FilterState = {
  rule: "" | RateCheckRuleFilter;
  change: "" | RateCheckChangeFilter;
  categoryInput: string;
  onlyDifferent: boolean;
  limit: number;
};

type Props = {
  open: boolean;
  mode: "vendor" | "badge";
  value: FilterState;
  onClose: () => void;
  onApply: (next: FilterState) => void;
};

export default function RateCheckerMobileFilters({ open, mode, value, onClose, onApply }: Props) {
  const [draft, setDraft] = useState<FilterState>(value);
  const titleId = useId();
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setDraft(value);
      sheetRef.current?.focus();
    }
  }, [open, value]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const ruleOptions = mode === "vendor" ? VENDOR_RULE_OPTIONS : BADGE_RULE_OPTIONS;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end bg-[#15324B]/45 backdrop-blur-[2px] md:hidden"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div
        ref={sheetRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[85vh] w-full flex-col rounded-t-2xl border-t border-[#E2EAF1] bg-white shadow-xl outline-none"
      >
        <div className="flex items-center justify-between border-b border-[#E2EAF1] px-4 py-3">
          <h2 id={titleId} className="text-[14px] font-semibold text-[#0F172A]">
            Filters
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filters"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#334155] hover:bg-[#F1F5F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X aria-hidden className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 overflow-y-auto px-4 py-4">
          <label className="block text-[12px] font-semibold text-[#334155]">
            Rule
            <select
              value={draft.rule}
              onChange={(e) => setDraft((prev) => ({ ...prev, rule: e.target.value as "" | RateCheckRuleFilter }))}
              className="mt-1 h-11 w-full rounded-lg border border-[#C9D6E2] bg-white px-3 text-[13px] font-normal text-[#0F172A] focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
            >
              {ruleOptions.map((opt) => (
                <option key={opt.value || "all"} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-[12px] font-semibold text-[#334155]">
            Change
            <select
              value={draft.change}
              onChange={(e) => setDraft((prev) => ({ ...prev, change: e.target.value as "" | RateCheckChangeFilter }))}
              className="mt-1 h-11 w-full rounded-lg border border-[#C9D6E2] bg-white px-3 text-[13px] font-normal text-[#0F172A] focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
            >
              {CHANGE_OPTIONS.map((opt) => (
                <option key={opt.value || "all"} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-[12px] font-semibold text-[#334155]">
            Category search
            <input
              type="text"
              value={draft.categoryInput}
              onChange={(e) => setDraft((prev) => ({ ...prev, categoryInput: e.target.value }))}
              placeholder="Search categories…"
              className="mt-1 h-11 w-full rounded-lg border border-[#C9D6E2] bg-white px-3 text-[13px] font-normal text-[#0F172A] placeholder:text-[#475569] focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
            />
          </label>

          <label className="flex min-h-[44px] items-center gap-2.5 rounded-lg border border-[#E2EAF1] px-3 text-[13px] font-medium text-[#0F172A]">
            <input
              type="checkbox"
              checked={draft.onlyDifferent}
              onChange={(e) => setDraft((prev) => ({ ...prev, onlyDifferent: e.target.checked }))}
              className="h-4 w-4 rounded border-[#CBD5E1] accent-primary"
            />
            Only categories that differ
          </label>

          <label className="block text-[12px] font-semibold text-[#334155]">
            Rows per page
            <select
              value={draft.limit}
              onChange={(e) => setDraft((prev) => ({ ...prev, limit: Number(e.target.value) }))}
              className="mt-1 h-11 w-full rounded-lg border border-[#C9D6E2] bg-white px-3 text-[13px] font-normal text-[#0F172A] focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex items-center gap-2 border-t border-[#E2EAF1] px-4 py-3">
          <button
            type="button"
            onClick={() =>
              setDraft({
                rule: "",
                change: "",
                categoryInput: "",
                onlyDifferent: false,
                limit: 25,
              })
            }
            className="inline-flex h-11 flex-1 items-center justify-center rounded-lg border border-[#C9D6E2] bg-white px-4 text-[13px] font-semibold text-[#15324B] hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => {
              onApply(draft);
              onClose();
            }}
            className="inline-flex h-11 flex-[1.5] items-center justify-center rounded-lg bg-primary px-4 text-[13px] font-semibold text-white hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  );
}
