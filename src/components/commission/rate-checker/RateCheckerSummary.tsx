"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  BadgeCheck,
  Building2,
  Globe2,
  Info,
  Layers,
  Minus,
  SlidersHorizontal,
} from "lucide-react";
import type { RateCheckChangeFilter, RateCheckPayBy, RateCheckSummary } from "@/features/commissionApi";
import { cn } from "@/lib/utils";
import { cleanDetailText, formatAdjustmentChip, PAY_BY_LABEL } from "./rate-checker-helpers";

type Props = {
  summary: RateCheckSummary;
  activeChange: "" | RateCheckChangeFilter;
  onChangeFilter: (next: "" | RateCheckChangeFilter) => void;
  isFetching?: boolean;
};

function PayByIcon({ payBy }: { payBy: RateCheckPayBy }) {
  const Icon =
    payBy === "VENDOR_WIDE"
      ? Building2
      : payBy === "VENDOR_SPECIFIC"
        ? Layers
        : payBy === "BADGE"
          ? BadgeCheck
          : Globe2;
  return <Icon aria-hidden className="h-3.5 w-3.5 shrink-0" />;
}

export default function RateCheckerSummary({ summary, activeChange, onChangeFilter, isFetching }: Props) {
  const [legendOpen, setLegendOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!legendOpen) return;
    const onMouseDown = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setLegendOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLegendOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [legendOpen]);

  const adjustmentChip = formatAdjustmentChip(summary.adjustment);

  const countChips: {
    key: RateCheckChangeFilter;
    label: string;
    count: number;
    icon: typeof ArrowDownRight;
    idleCls: string;
    activeCls: string;
  }[] = [
    {
      key: "lower",
      label: "Lower",
      count: summary.lower,
      icon: ArrowDownRight,
      idleCls: "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46] hover:border-[#065F46]/40",
      activeCls: "border-[#065F46] bg-[#D1FAE5] text-[#065F46] ring-2 ring-[#065F46]/25",
    },
    {
      key: "higher",
      label: "Higher",
      count: summary.higher,
      icon: ArrowUpRight,
      idleCls: "border-[#FECACA] bg-[#FEF2F2] text-[#9F1239] hover:border-[#9F1239]/40",
      activeCls: "border-[#9F1239] bg-[#FEE2E2] text-[#9F1239] ring-2 ring-[#9F1239]/25",
    },
    {
      key: "same",
      label: "Same",
      count: summary.same,
      icon: Minus,
      idleCls: "border-[#CBD5E1] bg-[#F8FAFC] text-[#334155] hover:border-[#475569]",
      activeCls: "border-[#334155] bg-[#E2E8F0] text-[#0F172A] ring-2 ring-[#334155]/25",
    },
  ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2EAF1] bg-white px-3.5 py-2 shadow-[0_1px_3px_rgba(21,50,75,0.05)]">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        <span className="inline-flex min-h-[30px] items-center gap-1.5 rounded-md border border-border-strong bg-primary-tint px-2.5 py-1 text-[12px] font-semibold text-[#15324B]">
          <PayByIcon payBy={summary.payBy} />
          {PAY_BY_LABEL[summary.payBy]}
        </span>

        {summary.badgeName && summary.payBy !== "BADGE" && (
          <span className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[#F6DFAF] bg-[#FFF6E5] px-2 py-1 text-[12px] font-medium text-[#78350F]">
            <BadgeCheck aria-hidden className="h-3.5 w-3.5" />
            {summary.badgeName}
          </span>
        )}

        <p className="min-w-0 text-[13px] leading-5 text-[#334155]">{cleanDetailText(summary.detail)}</p>

        {adjustmentChip && (
          <span className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[12px] font-semibold text-indigo-900">
            <SlidersHorizontal aria-hidden className="h-3.5 w-3.5" />
            {adjustmentChip}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {isFetching && <span className="text-[11px] font-medium text-[#475569]">Updating…</span>}

        {countChips.map((chip) => {
          const Icon = chip.icon;
          const active = activeChange === chip.key;
          return (
            <button
              key={chip.key}
              type="button"
              aria-pressed={active}
              onClick={() => onChangeFilter(active ? "" : chip.key)}
              className={cn(
                "inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 text-[12px] font-semibold tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                active ? chip.activeCls : chip.idleCls,
              )}
            >
              <Icon aria-hidden className="h-3.5 w-3.5 shrink-0" />
              <span>{chip.label}</span>
              <span className="rounded bg-white/80 px-1.5 py-0.5 text-[11px] font-bold">{chip.count}</span>
            </button>
          );
        })}

        <div ref={popoverRef} className="relative">
          <button
            type="button"
            aria-label="Colour legend"
            aria-expanded={legendOpen}
            onClick={() => setLegendOpen((open) => !open)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white text-[#334155] transition hover:bg-[#F8FAFC] hover:text-[#0F172A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Info aria-hidden className="h-4 w-4" />
          </button>

          {legendOpen && (
            <div
              role="dialog"
              aria-label="Colour legend"
              className="absolute right-0 top-[calc(100%+6px)] z-40 w-64 rounded-xl border border-[#CBD5E1] bg-white p-3 shadow-lg"
            >
              <p className="mb-2 text-[12px] font-semibold text-[#0F172A]">Bar colour legend</p>
              <ul className="space-y-2 text-[12px] text-[#334155]">
                <li className="flex items-center gap-2">
                  <span aria-hidden className="inline-block h-2.5 w-5 shrink-0 rounded-sm bg-indigo-600" />
                  <span>Vendor specific</span>
                </li>
                <li className="flex items-center gap-2">
                  <span aria-hidden className="inline-block h-2.5 w-5 shrink-0 rounded-sm border border-dashed border-amber-600 bg-amber-100" />
                  <span>Badge special for one category</span>
                </li>
                <li className="flex items-center gap-2">
                  <span aria-hidden className="inline-block h-2.5 w-5 shrink-0 rounded-sm bg-amber-300" />
                  <span>Badge default</span>
                </li>
                <li className="flex items-center gap-2">
                  <span aria-hidden className="inline-block h-2.5 w-5 shrink-0 rounded-sm bg-slate-400" />
                  <span>Category / global</span>
                </li>
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
