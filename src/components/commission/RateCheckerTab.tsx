"use client";

// Rate checker — filter-bar-first inspection for every leaf category by vendor
// or by badge. Compares standard category/global rate against final rate and
// shows the full rule precedence chain.
import { useEffect, useState } from "react";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Calculator,
  Check,
  Minus,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import {
  useGetBadgeRateCheckQuery,
  useGetVendorRateCheckQuery,
  useListBadgesQuery,
  type RateCheckChangeFilter,
  type RateCheckChainEntry,
  type RateCheckRuleFilter,
  type RateCheckSummary,
  type VendorRateCheckRow,
} from "@/features/commissionApi";
import { Sk } from "@/components/admin/ui/AdminSkeletons";
import { Card, EmptyState, Notice, Pager } from "@/components/payouts/ui";
import { cn } from "@/lib/utils";
import { fmtPercent } from "./commission-helpers";
import RateCheckerMobileFilters from "./rate-checker/RateCheckerMobileFilters";
import RateCheckerSummary from "./rate-checker/RateCheckerSummary";
import VendorSearchCombobox, { type SelectedVendor } from "./rate-checker/VendorSearchCombobox";
import {
  BADGE_RULE_OPTIONS,
  BAR_FILL,
  CHAIN_STATE_STYLE,
  CHAIN_STATE_WORD,
  CHANGE_OPTIONS,
  PAGE_SIZES,
  VENDOR_RULE_OPTIONS,
  chainLabel,
  finalBarKind,
  formatChangeLabel,
  formatInlineAdjustment,
  shortCategoryPath,
} from "./rate-checker/rate-checker-helpers";

type Mode = "vendor" | "badge";

export default function RateCheckerTab() {
  const [mode, setMode] = useState<Mode>("vendor");
  const [vendor, setVendor] = useState<SelectedVendor | null>(null);
  const [badgeId, setBadgeId] = useState<string>("");

  const [rule, setRule] = useState<"" | RateCheckRuleFilter>("");
  const [change, setChange] = useState<"" | RateCheckChangeFilter>("");
  const [categoryInput, setCategoryInput] = useState("");
  const [categorySearch, setCategorySearch] = useState("");
  const [onlyDifferent, setOnlyDifferent] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState<number>(25);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const badgesQuery = useListBadgesQuery();
  const badges = badgesQuery.data ?? [];

  useEffect(() => {
    if (mode === "badge" && !badgeId && badges.length > 0) {
      setBadgeId(badges[0].id);
    }
  }, [mode, badgeId, badges]);

  useEffect(() => {
    const timer = setTimeout(() => setCategorySearch(categoryInput.trim()), 250);
    return () => clearTimeout(timer);
  }, [categoryInput]);

  useEffect(() => {
    setPage(1);
  }, [mode, vendor?.id, badgeId, rule, change, categorySearch, onlyDifferent, limit]);

  const switchMode = (nextMode: Mode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    if (nextMode === "badge" && (rule === "VENDOR" || rule === "VENDOR_CATEGORY")) {
      setRule("");
    }
  };

  const commonParams = {
    search: categorySearch || undefined,
    onlyDifferent,
    rule: rule || undefined,
    change: change || undefined,
    page,
    limit,
  };

  const vendorCheck = useGetVendorRateCheckQuery(
    { vendorId: vendor?.id ?? "", ...commonParams },
    { skip: mode !== "vendor" || !vendor },
  );
  const badgeCheck = useGetBadgeRateCheckQuery(
    { badgeId, ...commonParams },
    { skip: mode !== "badge" || !badgeId },
  );

  const activeQuery = mode === "vendor" ? vendorCheck : badgeCheck;
  const data = activeQuery.data;
  const hasSelection = mode === "vendor" ? Boolean(vendor) : Boolean(badgeId);

  const ruleOptions = mode === "vendor" ? VENDOR_RULE_OPTIONS : BADGE_RULE_OPTIONS;
  const activeMobileFilterCount =
    (rule ? 1 : 0) + (change ? 1 : 0) + (categoryInput.trim() ? 1 : 0) + (onlyDifferent ? 1 : 0) + (limit !== 25 ? 1 : 0);

  const badgeStatusWarning =
    mode === "badge" && badgeCheck.data
      ? !badgeCheck.data.badge.isActive
        ? `${badgeCheck.data.badge.name} badge is inactive — vendors do not receive this discount.`
        : !badgeCheck.data.badge.hasRule
          ? `${badgeCheck.data.badge.name} has no discount rule configured yet.`
          : badgeCheck.data.rule && !badgeCheck.data.rule.isActive
            ? `The discount rule for ${badgeCheck.data.badge.name} is currently disabled.`
            : null
      : null;

  const hasAnyFilter = Boolean(rule || change || categorySearch || onlyDifferent);

  const clearFilters = () => {
    setRule("");
    setChange("");
    setCategoryInput("");
    setCategorySearch("");
    setOnlyDifferent(false);
  };

  return (
    <div className="min-w-0 space-y-3">
      {/* Top filter bar: one row >=1024px, wraps to 2 rows 768-1023px, drawer <768px */}
      <section aria-label="Rate checker filters" className="sticky top-2 z-20 rounded-xl border border-[#E2EAF1] bg-white p-2.5 shadow-[0_1px_3px_rgba(21,50,75,0.05)] sm:p-3">
        <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center lg:flex-nowrap lg:gap-1.5">
          {/* Mode switch + target picker (full width on <768px) */}
          <div className="flex w-full items-center gap-1.5 md:w-auto md:flex-1 lg:w-auto lg:flex-none lg:min-w-0">
            <div
              role="group"
              aria-label="Check mode"
              className="inline-flex shrink-0 overflow-hidden rounded-lg border border-[#CBD5E1] bg-[#F8FAFC]"
            >
              <button
                type="button"
                aria-pressed={mode === "vendor"}
                onClick={() => switchMode("vendor")}
                className={cn(
                  "h-11 px-2.5 text-[12px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  mode === "vendor" ? "bg-primary text-white" : "text-[#334155] hover:bg-[#EFF4F9] hover:text-[#0F172A]",
                )}
              >
                By vendor
              </button>
              <button
                type="button"
                aria-pressed={mode === "badge"}
                onClick={() => switchMode("badge")}
                className={cn(
                  "h-11 px-2.5 text-[12px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  mode === "badge" ? "bg-primary text-white" : "text-[#334155] hover:bg-[#EFF4F9] hover:text-[#0F172A]",
                )}
              >
                By badge
              </button>
            </div>

            <div className="min-w-0 flex-1 lg:w-44 xl:w-52">
              {mode === "vendor" ? (
                <VendorSearchCombobox value={vendor} onChange={setVendor} />
              ) : (
                <select
                  aria-label="Select badge"
                  value={badgeId}
                  onChange={(e) => setBadgeId(e.target.value)}
                  disabled={badgesQuery.isLoading || badges.length === 0}
                  className="h-11 w-full rounded-lg border border-[#C9D6E2] bg-white px-2.5 text-[13px] font-medium text-[#0F172A] transition hover:border-[#8AA0B2] focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 disabled:bg-[#F8FAFC] disabled:text-[#475569]"
                >
                  {badges.length === 0 && <option value="">No badges available</option>}
                  {badges.map((badge) => (
                    <option key={badge.id} value={badge.id}>
                      {badge.name}
                      {!badge.isActive ? " (Inactive)" : !badge.rule ? " (No rule)" : !badge.rule.isActive ? " (Rule off)" : ""}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileFiltersOpen(true)}
              aria-label="Open filters"
              className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg border border-[#C9D6E2] bg-white px-3 text-[13px] font-semibold text-[#15324B] hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:hidden"
            >
              <SlidersHorizontal aria-hidden className="h-4 w-4" />
              <span>Filters</span>
              {activeMobileFilterCount > 0 && (
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-white">
                  {activeMobileFilterCount}
                </span>
              )}
            </button>
          </div>

          {/* Desktop & tablet inline filters (hidden on <768px) */}
          <div className="hidden min-w-0 md:flex md:w-full md:flex-wrap md:items-center md:gap-1.5 lg:w-auto lg:flex-1 lg:flex-nowrap">
            <select
              aria-label="Filter by winning rule"
              value={rule}
              onChange={(e) => setRule(e.target.value as "" | RateCheckRuleFilter)}
              className="h-11 min-w-0 flex-[0.8] rounded-lg border border-[#C9D6E2] bg-white px-2 text-[13px] text-[#0F172A] transition hover:border-[#8AA0B2] focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 lg:max-w-[140px]"
            >
              {ruleOptions.map((opt) => (
                <option key={opt.value || "all"} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by rate change"
              value={change}
              onChange={(e) => setChange(e.target.value as "" | RateCheckChangeFilter)}
              className="h-11 min-w-0 flex-[0.65] rounded-lg border border-[#C9D6E2] bg-white px-2 text-[13px] text-[#0F172A] transition hover:border-[#8AA0B2] focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 lg:max-w-[110px]"
            >
              {CHANGE_OPTIONS.map((opt) => (
                <option key={opt.value || "all"} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <div className="relative min-w-[105px] flex-1">
              <Search aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]" />
              <input
                type="text"
                aria-label="Search categories"
                value={categoryInput}
                onChange={(e) => setCategoryInput(e.target.value)}
                placeholder="Search categories…"
                className="h-11 w-full rounded-lg border border-[#C9D6E2] bg-white pl-8 pr-2 text-[13px] text-[#0F172A] placeholder:text-[#475569] transition hover:border-[#8AA0B2] focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
              />
            </div>

            <label className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E2EAF1] bg-[#F8FAFC] px-2 text-[12px] font-medium text-[#0F172A] hover:border-[#CBD5E1]">
              <input
                type="checkbox"
                checked={onlyDifferent}
                onChange={(e) => setOnlyDifferent(e.target.checked)}
                className="h-4 w-4 rounded border-[#CBD5E1] accent-primary"
              />
              <span>Only categories that differ</span>
            </label>

            <label className="inline-flex h-11 shrink-0 items-center gap-1 whitespace-nowrap text-[12px] font-medium text-[#334155]">
              <span>Rows</span>
              <select
                aria-label="Rows per page"
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="h-11 w-[60px] rounded-lg border border-[#C9D6E2] bg-white px-1.5 text-[13px] text-[#0F172A] transition hover:border-[#8AA0B2] focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
              >
                {PAGE_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {mode === "badge" && (
          <p className="mt-2 flex items-center gap-1.5 border-t border-[#F1F5F9] pt-2 text-[12px] text-[#475569]">
            <BadgeCheck aria-hidden className="h-3.5 w-3.5 shrink-0 text-[#9A6A0F]" />
            Vendor-specific rates are not included here; they override the badge for that vendor.
          </p>
        )}
      </section>

      {badgeStatusWarning && <Notice tone="amber">{badgeStatusWarning}</Notice>}

      {!hasSelection && (
        <Card>
          <EmptyState
            icon={<Calculator size={16} aria-hidden />}
            title={mode === "vendor" ? "Pick a vendor to check its rates" : "Pick a badge to check its rates"}
            body={
              mode === "vendor"
                ? "Search and select a vendor above to compare standard rates against what this vendor pays across every leaf category."
                : "Select a badge above to inspect how its discount affects every leaf category."
            }
          />
        </Card>
      )}

      {hasSelection && activeQuery.isError && (
        <Card>
          <Notice tone="red">
            Could not load rate-check data.{" "}
            <button
              type="button"
              onClick={() => activeQuery.refetch()}
              className="font-semibold underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
            >
              Retry
            </button>
          </Notice>
        </Card>
      )}

      {hasSelection && activeQuery.isLoading && <RateCheckSkeleton />}

      {hasSelection && data && (
        <>
          <RateCheckerSummary
            summary={data.summary}
            activeChange={change}
            onChangeFilter={setChange}
            isFetching={activeQuery.isFetching}
          />

          <span role="status" className="sr-only">
            {`${data.total} categor${data.total === 1 ? "y" : "ies"} shown`}
          </span>

          {/* Desktop & Tablet Table (>=768px) */}
          <Card flush className="hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[13px]">
                <caption className="sr-only">
                  Standard rate versus final rate for each leaf category
                </caption>
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-[#475569]">
                    <th scope="col" className="px-3 py-2.5">
                      Category
                    </th>
                    <th scope="col" className="whitespace-nowrap px-3 py-2.5">
                      Rate
                    </th>
                    <th scope="col" className="hidden whitespace-nowrap px-3 py-2.5 lg:table-cell">
                      Comparison
                    </th>
                    <th scope="col" className="whitespace-nowrap px-3 py-2.5">
                      Change
                    </th>
                    <th scope="col" className="px-3 py-2.5">
                      Which rule won
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((row) => (
                    <RateTableRow key={row.categoryId} row={row} summaryAdjustment={data.summary.adjustment} />
                  ))}
                  {data.rows.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-3 py-10 text-center">
                        <EmptyRowsNotice
                          hasFilter={hasAnyFilter}
                          isEmptyRule={mode === "badge" && badgeCheck.data?.badge.hasRule === false}
                          onClear={clearFilters}
                        />
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {data.pages > 1 && (
              <div className="px-3 pb-3">
                <Pager page={data.page} pages={data.pages} onPage={setPage} total={data.total} pageSize={data.limit} />
              </div>
            )}
          </Card>

          {/* Mobile Cards (<768px) */}
          <div className="space-y-2 md:hidden">
            {data.rows.map((row) => (
              <RateMobileCard key={row.categoryId} row={row} summaryAdjustment={data.summary.adjustment} />
            ))}
            {data.rows.length === 0 && (
              <Card>
                <EmptyRowsNotice
                  hasFilter={hasAnyFilter}
                  isEmptyRule={mode === "badge" && badgeCheck.data?.badge.hasRule === false}
                  onClear={clearFilters}
                />
              </Card>
            )}
            {data.pages > 1 && (
              <Card>
                <Pager page={data.page} pages={data.pages} onPage={setPage} total={data.total} pageSize={data.limit} />
              </Card>
            )}
          </div>
        </>
      )}

      <RateCheckerMobileFilters
        open={mobileFiltersOpen}
        mode={mode}
        value={{ rule, change, categoryInput, onlyDifferent, limit }}
        onClose={() => setMobileFiltersOpen(false)}
        onApply={(next) => {
          setRule(next.rule);
          setChange(next.change);
          setCategoryInput(next.categoryInput);
          setCategorySearch(next.categoryInput.trim());
          setOnlyDifferent(next.onlyDifferent);
          setLimit(next.limit);
        }}
      />
    </div>
  );
}

/* ---------- row & card components ---------- */

function RateTableRow({
  row,
  summaryAdjustment,
}: {
  row: VendorRateCheckRow;
  summaryAdjustment: RateCheckSummary["adjustment"];
}) {
  const inlineAdj = formatInlineAdjustment(row.adjustmentNote, summaryAdjustment);
  return (
    <tr className="min-h-[44px] border-b border-[#F1F5F9] align-middle last:border-0 hover:bg-[#F8FAFC]">
      <td className="px-3 py-2 text-[13px] font-medium text-[#0F172A]">
        <span className="block max-w-[240px] truncate" title={row.categoryPath}>
          {shortCategoryPath(row.categoryPath)}
        </span>
      </td>
      <td className="whitespace-nowrap px-3 py-2 text-[13px] tabular-nums">
        <span className="inline-flex items-center gap-1.5">
          <span className="text-[#475569]">{fmtPercent(row.standardRate)}</span>
          <ArrowRight aria-hidden className="h-3.5 w-3.5 text-[#64748B]" />
          <span className="font-semibold text-[#0F172A]">{fmtPercent(row.finalRate)}</span>
        </span>
        {inlineAdj && <span className="block text-[11px] text-[#475569]">{inlineAdj}</span>}
      </td>
      <td className="hidden w-36 px-3 py-2 lg:table-cell">
        <DualBars standardRate={row.standardRate} finalRate={row.finalRate} row={row} />
      </td>
      <td className="whitespace-nowrap px-3 py-2">
        <DeltaChip delta={row.delta} />
      </td>
      <td className="px-3 py-2">
        <Chain chips={row.chain} category={row.categoryPath} />
      </td>
    </tr>
  );
}

function RateMobileCard({
  row,
  summaryAdjustment,
}: {
  row: VendorRateCheckRow;
  summaryAdjustment: RateCheckSummary["adjustment"];
}) {
  const inlineAdj = formatInlineAdjustment(row.adjustmentNote, summaryAdjustment);
  return (
    <article className="rounded-xl border border-[#E2EAF1] bg-white p-3 shadow-[0_1px_3px_rgba(21,50,75,0.05)]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-[#0F172A]" title={row.categoryPath}>
            {shortCategoryPath(row.categoryPath)}
          </p>
          <p className="mt-1 inline-flex items-center gap-1.5 text-[13px] tabular-nums">
            <span className="text-[#475569]">{fmtPercent(row.standardRate)}</span>
            <ArrowRight aria-hidden className="h-3.5 w-3.5 text-[#64748B]" />
            <span className="font-semibold text-[#0F172A]">{fmtPercent(row.finalRate)}</span>
          </p>
          {inlineAdj && <p className="text-[11px] text-[#475569]">{inlineAdj}</p>}
        </div>
        <DeltaChip delta={row.delta} />
      </div>
      <div className="mt-2.5 border-t border-[#F1F5F9] pt-2">
        <Chain chips={row.chain} category={row.categoryPath} />
      </div>
    </article>
  );
}

function DualBars({
  standardRate,
  finalRate,
  row,
}: {
  standardRate: number;
  finalRate: number;
  row: VendorRateCheckRow;
}) {
  const stdPct = Math.max(0, Math.min(100, Number.isFinite(standardRate) ? standardRate : 0));
  const finPct = Math.max(0, Math.min(100, Number.isFinite(finalRate) ? finalRate : 0));
  const kind = finalBarKind(row);
  return (
    <div className="space-y-1" aria-hidden>
      <div className="h-1.5 w-28 overflow-hidden rounded-full bg-[#F1F5F9]">
        <div className={cn("h-full rounded-full", BAR_FILL.standard)} style={{ width: `${stdPct}%` }} />
      </div>
      <div className="h-1.5 w-28 overflow-hidden rounded-full bg-[#F1F5F9]">
        <div className={cn("h-full rounded-full", BAR_FILL[kind])} style={{ width: `${finPct}%` }} />
      </div>
    </div>
  );
}

function DeltaChip({ delta }: { delta: number }) {
  if (!Number.isFinite(delta) || delta === 0) {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded border border-[#CBD5E1] bg-[#F8FAFC] px-2 py-0.5 text-[12px] font-medium text-[#334155]">
        <Minus aria-hidden className="h-3 w-3 shrink-0" />
        Same
      </span>
    );
  }

  const higher = delta > 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded border px-2 py-0.5 text-[12px] font-semibold",
        higher ? "border-[#FECACA] bg-[#FEF2F2] text-[#9F1239]" : "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]",
      )}
    >
      {higher ? <ArrowUpRight aria-hidden className="h-3 w-3 shrink-0" /> : <ArrowDownRight aria-hidden className="h-3 w-3 shrink-0" />}
      {formatChangeLabel(delta)}
    </span>
  );
}

function Chain({ chips, category }: { chips: RateCheckChainEntry[]; category: string }) {
  return (
    <ol className="flex flex-wrap items-center gap-1" aria-label={`Rules checked for ${category}, strongest first`}>
      {chips.map((entry, index) => (
        <li key={`${entry.kind}-${index}`} className="flex items-center gap-1">
          {index > 0 && <ArrowRight aria-hidden className="h-3 w-3 shrink-0 text-[#64748B]" />}
          <span
            aria-label={`${entry.label}: ${fmtPercent(entry.rate)} — ${CHAIN_STATE_WORD[entry.state]}`}
            title={entry.label}
            className={cn(
              "inline-flex items-baseline gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] leading-4",
              CHAIN_STATE_STYLE[entry.state],
            )}
          >
            {entry.state === "WON" && <Check aria-hidden className="h-2.5 w-2.5 shrink-0 self-center" />}
            <span>{chainLabel(entry)}</span>
            <span className="tabular-nums">{fmtPercent(entry.rate)}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function EmptyRowsNotice({
  hasFilter,
  isEmptyRule,
  onClear,
}: {
  hasFilter: boolean;
  isEmptyRule: boolean;
  onClear: () => void;
}) {
  return (
    <div className="py-4 text-center">
      <p className="text-[13px] font-semibold text-[#334155]">
        {isEmptyRule ? "This badge has no discount rule yet." : "No categories match these filters."}
      </p>
      {hasFilter && !isEmptyRule && (
        <div className="mt-2 flex justify-center">
          <button
            type="button"
            onClick={onClear}
            className="inline-flex h-11 items-center justify-center rounded-lg border border-[#C9D6E2] bg-white px-4 text-[13px] font-semibold text-[#15324B] hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}

function RateCheckSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading rates">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2EAF1] bg-white px-3.5 py-3">
        <Sk soft className="h-5 w-72 max-w-full" />
        <div className="flex gap-1.5">
          <Sk className="h-11 w-24 rounded-lg" />
          <Sk className="h-11 w-24 rounded-lg" />
          <Sk className="h-11 w-24 rounded-lg" />
        </div>
      </div>
      <Card flush>
        <div className="divide-y divide-[#F1F5F9]">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={`r-${i}`} className="flex items-center gap-4 px-3 py-3">
              <Sk soft className="h-3.5 w-44" />
              <Sk soft className="h-3.5 w-24" />
              <Sk soft className="hidden h-3.5 w-28 lg:block" />
              <Sk soft className="h-5 w-20 rounded" />
              <Sk soft className="h-5 w-48" />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
