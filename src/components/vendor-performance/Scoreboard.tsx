// components/vendor-performance/Scoreboard.tsx
//
// Compact admin scoreboard in the payout-console style: slim KPI strip, one
// filter row, a dense table and an animated split-panel vendor drawer. Rows
// come from the per-vendor latest snapshot (backend Phase 2 fix).

"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight, Store } from "lucide-react";
import {
  Badge,
  Card,
  cx,
  EmptyState,
  inputCls,
  Pager,
  SearchBox,
  tableCls,
  tdCls,
  thCls,
} from "@/components/payouts/ui";
import type { ChipTone } from "@/components/payouts/ui";
import {
  useGetVendorPerformanceDistributionQuery,
  useGetVendorPerformanceListQuery,
} from "@/features/vendorPerformanceApi";
import type { PerformanceListItem, ScoreConfig } from "./types";
import type { Tone } from "./format";
import {
  apiErrorText,
  formatDay,
  formatNumber,
  GRADE_ORDER,
  gradeMeta,
  kycInlineLabel,
  scoreText,
  scoreTrend,
} from "./format";
import { VendorPerformanceDrawer } from "./VendorPerformanceDrawer";

/** Map the module's Tone palette onto the payout Badge tones. */
export function chipTone(tone: Tone | undefined): ChipTone {
  switch (tone) {
    case "emerald":
      return "green";
    case "indigo":
    case "sky":
      return "blue";
    case "rose":
      return "red";
    case "amber":
      return "amber";
    default:
      return "slate";
  }
}

/** Never render raw enums — "NOT_ENOUGH_DATA" reads "Not enough data". */
export function gradeLabel(grade: string | null | undefined): string {
  if (grade === "NOT_ENOUGH_DATA") return "Not enough data";
  if (grade === "AT_RISK") return "At risk";
  return grade ?? "—";
}

/** Short chip text for dense table cells (full label stays in the tooltip). */
function gradeChipLabel(grade: string | null | undefined): string {
  if (grade === "NOT_ENOUGH_DATA") return "No data";
  if (grade === "AT_RISK") return "At risk";
  return grade ?? "—";
}

const GRADE_FILTERS = [
  { key: "", label: "All grades" },
  ...GRADE_ORDER.map((grade) => ({ key: grade, label: gradeLabel(grade) })),
];

const SORTS = [
  { key: "vendor", label: "Name" },
  { key: "score_desc", label: "Score ↓" },
  { key: "score_asc", label: "Score ↑" },
  { key: "coverage_desc", label: "Coverage ↓" },
  { key: "coverage_asc", label: "Coverage ↑" },
];

const KYC_FILTERS = [
  { key: "", label: "All KYC" },
  { key: "VALID", label: "Valid" },
  { key: "EXPIRING_SOON", label: "Expiring" },
  { key: "EXPIRY_UNKNOWN", label: "Unknown" },
  { key: "EXPIRED", label: "Expired" },
  { key: "MISSING", label: "Missing" },
];

const selectCls = cx(inputCls, "h-9 w-[150px] shrink-0 px-2 text-[12px]");

export function Scoreboard({ config }: { config: ScoreConfig | null }) {
  const [page, setPage] = React.useState(1);
  const [limit] = React.useState(20);
  const [search, setSearch] = React.useState("");
  const [searchInput, setSearchInput] = React.useState("");
  const [grade, setGrade] = React.useState("");
  const [kycStatus, setKycStatus] = React.useState("");
  const [sort, setSort] = React.useState("vendor");
  const [selected, setSelected] = React.useState<PerformanceListItem | null>(null);

  // Debounce the store-name search so typing does not fire a request per key.
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Escape closes the detail panel.
  React.useEffect(() => {
    if (!selected) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelected(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [selected]);

  const query = useGetVendorPerformanceListQuery({
    page,
    limit,
    search: search || undefined,
    grade: grade || undefined,
    kycStatus: kycStatus || undefined,
    sort,
  });
  const distribution = useGetVendorPerformanceDistributionQuery();

  const data = query.data;
  const items = data?.items ?? [];
  const dist = distribution.data;

  return (
    <div className="space-y-2.5">
      {/* Slim KPI strip (~68px cards) */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <KpiCard label="Avg score" value={dist?.averageScore != null ? scoreText(dist.averageScore) : "—"} />
        <KpiCard
          label="Needs attention"
          value={dist ? String(dist.needsAttention) : "—"}
          tone={dist && dist.needsAttention > 0 ? "amber" : undefined}
        />
        <KpiCard label="Scored vendors" value={dist ? String(dist.total) : "—"} />
        <KpiCard label="Grades" value={<GradeChips grades={dist?.grades ?? []} />} />
      </div>

      <div className="flex min-w-0 items-start gap-3">
        <div className="min-w-0 flex-1">
          <Card flush>
            {/* One filter row; wraps naturally on small screens */}
            <div className="flex flex-wrap items-center gap-1.5 px-3 pt-3">
              <SearchBox
                value={searchInput}
                onChange={setSearchInput}
                placeholder="Search store…"
                className="min-w-[200px] flex-1"
              />
              <select
                className={selectCls}
                value={grade}
                onChange={(event) => {
                  setGrade(event.target.value);
                  setPage(1);
                }}
                aria-label="Grade filter"
              >
                {GRADE_FILTERS.map((option) => (
                  <option key={option.key} value={option.key}>
                    {option.label}
                  </option>
                ))}
              </select>
              <select
                className={selectCls}
                value={kycStatus}
                onChange={(event) => {
                  setKycStatus(event.target.value);
                  setPage(1);
                }}
                aria-label="KYC filter"
              >
                {KYC_FILTERS.map((option) => (
                  <option key={option.key} value={option.key}>
                    {option.label}
                  </option>
                ))}
              </select>
              <select
                className={selectCls}
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                aria-label="Sort"
              >
                {SORTS.map((option) => (
                  <option key={option.key} value={option.key}>
                    {option.label}
                  </option>
                ))}
              </select>
              <span className="ml-auto whitespace-nowrap text-[11px] text-[#647789]">
                {data ? `${data.total} vendor${data.total === 1 ? "" : "s"}` : ""}
                {data?.day ? <span className="hidden lg:inline"> · {formatDay(data.day)}</span> : null}
              </span>
            </div>

            {query.isLoading ? (
              <div className="space-y-2 px-3 pb-3 pt-2">
                {Array.from({ length: 6 }).map((_, index) => (
                  <div key={index} className="h-11 animate-pulse rounded bg-[#E4EFF9]" />
                ))}
              </div>
            ) : query.isError ? (
              <div className="px-3 pb-3 pt-2">
                <EmptyState
                  title="Could not load the scoreboard"
                  body={apiErrorText(query.error, "The list request failed.").message}
                  action={
                    <button
                      className="text-[12px] font-semibold text-primary hover:underline"
                      onClick={() => query.refetch()}
                    >
                      Retry
                    </button>
                  }
                />
              </div>
            ) : items.length === 0 ? (
              <div className="px-3 pb-3 pt-2">
                <EmptyState
                  title={data?.total ? "No vendors match these filters" : "No snapshots yet"}
                  body={
                    data?.total
                      ? "Try clearing the search or filters."
                      : "Run a snapshot (Recalculate all) to populate the scoreboard."
                  }
                />
              </div>
            ) : (
              <>
                <div className="mt-1 overflow-x-auto">
                  <table className={tableCls}>
                    <thead>
                      <tr>
                        <th className={thCls}>Vendor</th>
                        <th className={thCls}>Score</th>
                        <th className={thCls}>Coverage</th>
                        <th className={cx(thCls, "hidden lg:table-cell")}>Orders</th>
                        <th className={cx(thCls, "hidden lg:table-cell")}>Accept</th>
                        <th className={cx(thCls, "hidden lg:table-cell")}>KYC</th>
                        <th className={thCls} aria-label="Open" />
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item) => (
                        <ScoreRow
                          key={item.vendorId}
                          item={item}
                          active={selected?.vendorId === item.vendorId}
                          onOpen={() => setSelected(item)}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="border-t border-[#EFF4F9] px-3 py-2">
                  <Pager
                    page={data?.page ?? page}
                    pages={data?.totalPages ?? 1}
                    onPage={setPage}
                    total={data?.total}
                    pageSize={limit}
                  />
                </div>
              </>
            )}
          </Card>
        </div>

        {/* Animated split panel: the table shrinks at xl, full-width below. */}
        <div
          className={cx(
            "grid transition-[grid-template-rows,margin] duration-300 ease-in-out motion-reduce:transition-none",
            selected
              ? "mt-2.5 grid-rows-[1fr] xl:mt-0 xl:ml-3 xl:w-[560px] xl:shrink-0"
              : "grid-rows-[0fr] xl:w-0 xl:overflow-hidden",
          )}
          aria-hidden={!selected}
        >
          <div className="min-h-0 overflow-hidden">
            {selected ? (
              <VendorPerformanceDrawer
                item={selected}
                config={config}
                onClose={() => setSelected(null)}
                inline
              />
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── slim KPI card (~68px) ─────────────────────────────────────────────── */

function KpiCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  tone?: "amber" | "green";
}) {
  return (
    <div className="flex h-[68px] items-center justify-between gap-2 rounded-xl border border-[#E2EAF1] bg-white px-3.5 shadow-[0_1px_3px_rgba(21,50,75,0.05)]">
      <div className="min-w-0">
        <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#5C7086]">{label}</p>
        <div
          className={cx(
            "mt-0.5 text-[20px] font-bold leading-6 tabular-nums",
            tone === "amber" ? "text-[#9A6A0F]" : tone === "green" ? "text-[#12805A]" : "text-[#172B3A]",
          )}
        >
          {value}
        </div>
      </div>
    </div>
  );
}

/** Inline grade chips: "A 0 · B 0 · C 0 · D 0 · No data 7" — never raw enums. */
function GradeChips({ grades }: { grades: { grade: string; count: number }[] }) {
  const counts = new Map(grades.map((entry) => [entry.grade, entry.count]));
  const entries = [
    // Letter grades always show (even at 0); special grades only when present.
    ...GRADE_ORDER.filter((grade) => grade !== "AT_RISK" && grade !== "NOT_ENOUGH_DATA").map(
      (grade) => ({ grade, count: counts.get(grade) ?? 0 }),
    ),
    {
      grade: "NOT_ENOUGH_DATA",
      count:
        (counts.get("NOT_ENOUGH_DATA") ?? 0) +
        [...counts.entries()]
          .filter(([grade]) => !GRADE_ORDER.includes(grade as never))
          .reduce((sum, [, count]) => sum + count, 0),
    },
    { grade: "AT_RISK", count: counts.get("AT_RISK") ?? 0 },
  ];
  const visible = entries.filter(
    (entry) =>
      (["A", "B", "C", "D"] as string[]).includes(entry.grade) || entry.count > 0,
  );

  if (!visible.length) return <span className="text-[13px] text-[#8AA0B2]">—</span>;
  return (
    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
      {visible.map((entry) => (
        <span key={entry.grade} className="whitespace-nowrap text-[11px] font-medium text-[#4A6478]">
          {entry.grade === "NOT_ENOUGH_DATA" ? "No data" : entry.grade === "AT_RISK" ? "At risk" : entry.grade}
          <span className="ml-0.5 tabular-nums text-[#8AA0B2]">{entry.count}</span>
        </span>
      ))}
    </div>
  );
}

/* ─── row ───────────────────────────────────────────────────────────────── */

function ScoreRow({
  item,
  active,
  onOpen,
}: {
  item: PerformanceListItem;
  active: boolean;
  onOpen: () => void;
}) {
  const grade = gradeMeta(item.score.grade);
  const trend = scoreTrend(item.score.overallScore, item.previous?.overallScore);
  const kyc = kycInlineLabel(item.metrics);
  const coverage = item.score.coveragePct;
  const noData = item.score.grade === "NOT_ENOUGH_DATA";
  const storeName = item.vendor.storeName?.trim() || `Vendor ${item.vendorId.slice(-6)}`;

  return (
    <tr
      onClick={onOpen}
      className={cx(
        "h-12 cursor-pointer transition-colors hover:bg-[#F6F9FC]",
        active && "bg-primary/10 hover:bg-primary/15",
      )}
    >
      <td className={tdCls}>
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#EFF4F9] text-[#647789]">
            <Store className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold text-[#172B3A]">{storeName}</p>
            <p className="text-[10px] uppercase tracking-wide text-[#8AA0B2]">
              {item.vendor.status}
              {item.vendor.vatRegistered ? " · VAT" : ""}
            </p>
          </div>
        </div>
      </td>
      <td className={tdCls}>
        <div className="flex items-center gap-1.5">
          {/* "—" when there is no grade — score and grade never contradict. */}
          <span className="w-7 text-[15px] font-bold tabular-nums text-[#172B3A]">
            {noData ? "—" : scoreText(item.score.overallScore)}
          </span>
          <Badge tone={chipTone(grade.tone)} title={gradeLabel(item.score.grade)}>
            {gradeChipLabel(item.score.grade)}
          </Badge>
          {trend.direction !== "none" && !noData ? (
            <span
              className={cx(
                "inline-flex items-center text-[11px] font-semibold",
                trend.direction === "up"
                  ? "text-[#12805A]"
                  : trend.direction === "down"
                    ? "text-[#C03B3B]"
                    : "text-[#647789]",
              )}
              title={trend.label}
            >
              {trend.direction === "up" ? (
                <ArrowUp className="h-3 w-3" />
              ) : trend.direction === "down" ? (
                <ArrowDown className="h-3 w-3" />
              ) : (
                <ArrowUpDown className="h-3 w-3" />
              )}
            </span>
          ) : null}
        </div>
      </td>
      <td className={tdCls}>
        <div className="flex items-center gap-2">
          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[#EFF4F9]">
            <div
              className="h-full rounded-full bg-primary"
              style={{
                width: `${typeof coverage === "number" ? Math.min(100, Math.max(0, coverage)) : 0}%`,
              }}
            />
          </div>
          <span className="text-[11px] tabular-nums text-[#647789]">
            {typeof coverage === "number" ? `${formatNumber(coverage, 0)}%` : "—"}
          </span>
        </div>
      </td>
      <td className={cx(tdCls, "hidden tabular-nums lg:table-cell")}>
        {formatNumber(item.metrics.orderCount, 0)}
      </td>
      <td className={cx(tdCls, "hidden tabular-nums lg:table-cell")}>
        {item.metrics.acceptRate != null ? `${formatNumber(item.metrics.acceptRate, 0)}%` : "—"}
      </td>
      <td className={cx(tdCls, "hidden lg:table-cell")}>
        <Badge tone={chipTone(kyc.tone)}>{kyc.label}</Badge>
      </td>
      <td className={tdCls}>
        <ChevronRight className="h-4 w-4 text-[#8AA0B2]" />
      </td>
    </tr>
  );
}
