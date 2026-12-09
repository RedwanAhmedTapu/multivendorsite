// components/vendor-performance/VendorPerformanceDrawer.tsx
//
// Vendor detail panel. Rendered inline by the Scoreboard split layout (the
// `inline` prop); kept as a self-contained card so it can also be reused as an
// overlay later. Tabs: Overview / Metrics / Catalog / KYC / History.
// Null metrics always render "Collecting data" — never a fabricated 0.

"use client";

import * as React from "react";
import { Play, Save, X } from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  Card,
  cx,
  EmptyState,
  Modal,
  Notice,
  PillTabs,
  tableCls,
  tdCls,
  thCls,
} from "@/components/payouts/ui";
import {
  useGetVendorPerformanceCatalogQuery,
  useGetVendorPerformanceHistoryQuery,
  useGetVendorPerformanceKycQuery,
  useRunVendorPerformanceSnapshotMutation,
} from "@/features/vendorPerformanceApi";
import type {
  CatalogItem,
  HistoryDay,
  KycDocument,
  PerformanceListItem,
  RunResponse,
  ScoreConfig,
} from "./types";
import {
  apiErrorText,
  catalogIssueText,
  checklistText,
  docStateMeta,
  explainGrade,
  expiryText,
  flagMeta,
  formatDay,
  formatNumber,
  graceText,
  groupKeys,
  kycMeta,
  percentText,
  runResultLines,
  scoreText,
  scoreTrend,
} from "./format";
import { chipTone } from "./Scoreboard";
import { DrawerMetrics } from "./DrawerMetrics";
import { LoadingBlock } from "./shared";

type DrawerTab = "overview" | "metrics" | "catalog" | "kyc" | "history";

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "metrics", label: "Metrics" },
  { key: "catalog", label: "Catalog" },
  { key: "kyc", label: "KYC" },
  { key: "history", label: "History" },
];

export function VendorPerformanceDrawer({
  item,
  config,
  onClose,
}: {
  item: PerformanceListItem;
  config: ScoreConfig | null;
  onClose: () => void;
  /** Accepted for API compatibility; the panel is always rendered inline. */
  inline?: boolean;
}) {
  const [tab, setTab] = React.useState<DrawerTab>("overview");
  const snapshot = item;
  const trend = scoreTrend(snapshot.score.overallScore, item.previous?.overallScore);
  const coverage = snapshot.score.coveragePct;

  return (
    <Card className="flex h-full min-h-0 flex-col overflow-hidden" flush>
      <div className="flex items-start justify-between gap-2 border-b border-[#EFF4F9] px-4 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <h2 className="truncate text-[15px] font-semibold text-[#172B3A]">
              {item.vendor.storeName}
            </h2>
            <Badge tone={chipTone(gradeTone(snapshot.score.grade))}>
              {snapshot.score.grade === "NOT_ENOUGH_DATA" ? "N/A" : snapshot.score.grade}
            </Badge>
            <Badge tone={item.vendor.status === "ACTIVE" ? "green" : "slate"}>
              {item.vendor.status}
            </Badge>
          </div>
          <p className="mt-0.5 text-[11px] text-[#647789]">
            {formatDay(snapshot.day)} · {snapshot.periodDays}d window · config{" "}
            {snapshot.configVersion ?? "—"}
          </p>
        </div>
        <button
          onClick={onClose}
          aria-label="Close"
          className="rounded p-1 text-[#647789] hover:bg-[#EFF4F9] hover:text-[#172B3A]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="border-b border-[#EFF4F9] px-3 py-2">
        <PillTabs options={TABS} value={tab} onChange={(key) => setTab(key as DrawerTab)} />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {tab === "overview" && <OverviewTab item={item} config={config} onKyc={() => setTab("kyc")} />}
        {tab === "metrics" && <MetricsTab item={item} config={config} />}
        {tab === "catalog" && <CatalogTab vendorId={item.vendorId} config={config} />}
        {tab === "kyc" && <KycTab vendorId={item.vendorId} storeName={item.vendor.storeName} />}
        {tab === "history" && <HistoryTab vendorId={item.vendorId} config={config} />}
      </div>

      <div className="border-t border-[#EFF4F9] px-4 py-2 text-[11px] text-[#647789]">
        Score {scoreText(snapshot.score.overallScore)}/100 · coverage{" "}
        {typeof coverage === "number" ? percentText(coverage) : "—"}
        {trend.direction !== "none" ? ` · ${trend.label}` : ""}
      </div>
    </Card>
  );
}

function gradeTone(grade: string): "emerald" | "indigo" | "sky" | "amber" | "rose" | "slate" {
  switch (grade) {
    case "A":
      return "emerald";
    case "B":
      return "indigo";
    case "C":
      return "amber";
    case "D":
    case "AT_RISK":
      return "rose";
    default:
      return "slate";
  }
}

/* ─── overview ──────────────────────────────────────────────────────────── */

function OverviewTab({
  item,
  config,
  onKyc,
}: {
  item: PerformanceListItem;
  config: ScoreConfig | null;
  onKyc: () => void;
}) {
  const snapshot = item;
  const flags = snapshot.score.flags ?? [];
  const checklist = snapshot.checklist ?? [];

  return (
    <div className="space-y-3 p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-[#E2EAF1] bg-[#F6F9FC] p-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#5C7086]">
            Overall score
          </p>
          <p className="mt-1 text-[26px] font-bold leading-8 tabular-nums text-[#172B3A]">
            {scoreText(snapshot.score.overallScore)}
            <span className="ml-1 text-[12px] font-medium text-[#647789]">/ 100</span>
          </p>
          <p className="mt-1 text-[11px] leading-4 text-[#647789]">{explainGrade(snapshot, config)}</p>
        </div>
        <div className="rounded-lg border border-[#E2EAF1] p-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#5C7086]">
            Group scores
          </p>
          <div className="mt-2 space-y-1.5">
            {groupKeys(config).map((group) => {
              const value = snapshot.score.groupScores?.[group.key];
              return (
                <div key={group.key} className="flex items-center gap-2 text-[11px]">
                  <span className="w-24 truncate text-[#4A6478]">{group.label}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#EFF4F9]">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{
                        width: `${typeof value === "number" ? Math.min(100, Math.max(0, value)) : 0}%`,
                      }}
                    />
                  </div>
                  <span className="w-9 text-right tabular-nums text-[#647789]">
                    {typeof value === "number" ? formatNumber(value, 0) : "—"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {flags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {flags.map((flag) => {
            const meta = flagMeta(flag);
            return (
              <Badge key={flag.code} tone={chipTone(meta.tone)} title={flag.message}>
                {meta.label}
              </Badge>
            );
          })}
        </div>
      )}

      {snapshot.score.grade === "AT_RISK" && (
        <Notice tone="amber">
          A required KYC document is past expiry and grace — the score is capped.{" "}
          <button className="font-semibold text-primary hover:underline" onClick={onKyc}>
            Review KYC
          </button>
        </Notice>
      )}

      {checklist.length > 0 && (
        <div>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5C7086]">
            Improve
          </p>
          <ol className="space-y-1">
            {checklist.slice(0, 6).map((action, index) => (
              <li
                key={action.code}
                className="flex items-start gap-2 rounded-lg border border-[#EFF4F9] px-2.5 py-1.5 text-[12px] leading-5 text-[#33475B]"
              >
                <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-primary text-[9px] font-bold text-white">
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1">{checklistText(action, "en")}</span>
                <span className="shrink-0 text-[11px] tabular-nums text-[#647789]">
                  {formatNumber(action.impact, 1)} pts
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}

      <ManualRun vendorId={item.vendorId} />
    </div>
  );
}

function ManualRun({ vendorId }: { vendorId: string }) {
  const [runSnapshot, { isLoading }] = useRunVendorPerformanceSnapshotMutation();
  const [result, setResult] = React.useState<RunResponse | null>(null);
  const [confirmOpen, setConfirmOpen] = React.useState(false);

  async function run(dryRun: boolean) {
    try {
      const response = await runSnapshot({ vendorId, dryRun }).unwrap();
      setResult(response);
      toast.success(dryRun ? "Dry run complete — nothing written." : "Snapshot saved.");
      setConfirmOpen(false);
    } catch (error) {
      const text = apiErrorText(error, "The snapshot run failed.");
      toast.error(text.message, {
        description: text.details.length ? text.details.join("; ") : undefined,
      });
    }
  }

  return (
    <div className="rounded-lg border border-[#E2EAF1] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12px] font-semibold text-[#172B3A]">Recalculate</p>
        <div className="flex gap-1.5">
          <Button size="sm" variant="secondary" disabled={isLoading} onClick={() => run(true)}>
            <Play className="h-3 w-3" /> Preview
          </Button>
          <Button size="sm" disabled={isLoading} onClick={() => setConfirmOpen(true)}>
            <Save className="h-3 w-3" /> Save
          </Button>
        </div>
      </div>
      {result && (
        <ul className="mt-2 space-y-0.5 text-[11px] text-[#4A6478]">
          {runResultLines(result).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      <Modal
        open={confirmOpen}
        title="Save a fresh snapshot?"
        onClose={() => setConfirmOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmOpen(false)} disabled={isLoading}>
              Cancel
            </Button>
            <Button onClick={() => run(false)} loading={isLoading}>
              Save snapshot
            </Button>
          </>
        }
      >
        <p className="text-[12px] leading-5 text-[#4A6478]">
          Recomputes today&apos;s snapshot and overwrites the stored row. Also refreshes product
          completeness scores.
        </p>
      </Modal>
    </div>
  );
}

/* ─── metrics ───────────────────────────────────────────────────────────── */

function MetricsTab({
  item,
  config,
}: {
  item: PerformanceListItem;
  config: ScoreConfig | null;
}) {
  return (
    <div className="p-3">
      <DrawerMetrics snapshot={item} config={config} />
    </div>
  );
}

/* ─── catalog ───────────────────────────────────────────────────────────── */

function CatalogTab({ vendorId, config }: { vendorId: string; config: ScoreConfig | null }) {
  const { data, isLoading, isError, error, refetch } = useGetVendorPerformanceCatalogQuery({
    vendorId,
    limit: 50,
  });

  if (isLoading) return <div className="p-3"><LoadingBlock label="Loading catalog" rows={5} /></div>;
  if (isError || !data) {
    return (
      <div className="p-3">
        <EmptyState
          title="Could not load catalog"
          body={apiErrorText(error, "The catalog request failed.").message}
          action={
            <button className="text-[12px] font-semibold text-primary hover:underline" onClick={() => refetch()}>
              Retry
            </button>
          }
        />
      </div>
    );
  }

  const summary = data.summary;
  return (
    <div className="space-y-3 p-3">
      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          ["Products", formatNumber(summary.total, 0)],
          ["Qualified", formatNumber(summary.qualified, 0)],
          ["Avg completeness", percentText(summary.averageCompletenessPct)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg border border-[#E2EAF1] p-2">
            <p className="text-[16px] font-bold tabular-nums text-[#172B3A]">{value}</p>
            <p className="text-[10px] uppercase tracking-[0.06em] text-[#647789]">{label}</p>
          </div>
        ))}
      </div>
      <div className="overflow-x-auto rounded-lg border border-[#E2EAF1]">
        <table className={tableCls}>
          <thead>
            <tr>
              <th className={thCls}>Product</th>
              <th className={thCls}>Score</th>
              <th className={thCls}>Issues</th>
            </tr>
          </thead>
          <tbody>
            {data.items.slice(0, 30).map((product: CatalogItem) => (
              <tr key={product.id}>
                <td className={cx(tdCls, "max-w-[220px]")}>
                  <span className="block truncate">{product.name}</span>
                </td>
                <td className={cx(tdCls, "tabular-nums")}>{formatNumber(product.completenessScore, 0)}</td>
                <td className={tdCls}>
                  {product.issues.length === 0 ? (
                    <Badge tone="green">OK</Badge>
                  ) : (
                    <span className="text-[11px] text-[#9A6A0F]">
                      {product.issues.map(catalogIssueText).join(", ")}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ─── kyc ───────────────────────────────────────────────────────────────── */

function KycTab({ vendorId, storeName }: { vendorId: string; storeName: string }) {
  const { data, isLoading, isError, error, refetch } = useGetVendorPerformanceKycQuery(vendorId);

  if (isLoading) return <div className="p-3"><LoadingBlock label="Loading KYC" rows={5} /></div>;
  if (isError || !data) {
    return (
      <div className="p-3">
        <EmptyState
          title="Could not load KYC"
          body={apiErrorText(error, "The KYC request failed.").message}
          action={
            <button className="text-[12px] font-semibold text-primary hover:underline" onClick={() => refetch()}>
              Retry
            </button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-3 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={data.restricted ? "red" : "green"}>
          {data.restricted ? "Listings restricted" : "Not restricted"}
        </Badge>
        {data.headline && <Badge tone="slate">{kycMeta(data.headline).label}</Badge>}
        {data.validWeightPct != null && (
          <span className="text-[11px] text-[#647789]">
            Valid weight {percentText(data.validWeightPct)}
          </span>
        )}
      </div>
      <div className="overflow-x-auto rounded-lg border border-[#E2EAF1]">
        <table className={tableCls}>
          <thead>
            <tr>
              <th className={thCls}>Document</th>
              <th className={thCls}>State</th>
              <th className={thCls}>Expires</th>
              <th className={thCls}>Notices</th>
            </tr>
          </thead>
          <tbody>
            {data.documents.map((doc: KycDocument) => {
              const state = docStateMeta(doc.state);
              const grace = graceText(doc);
              return (
                <tr key={doc.id}>
                  <td className={tdCls}>
                    <p className="font-medium text-[#172B3A]">{doc.label}</p>
                    <p className="text-[10px] uppercase tracking-wide text-[#8AA0B2]">{doc.type}</p>
                  </td>
                  <td className={tdCls}>
                    <Badge tone={chipTone(state.tone)}>{state.label}</Badge>
                  </td>
                  <td className={cx(tdCls, "text-[12px]")}>
                    {expiryText(doc)}
                    {grace ? <p className="text-[10px] text-[#9A6A0F]">{grace}</p> : null}
                  </td>
                  <td className={cx(tdCls, "text-[11px] text-[#647789]")}>
                    {doc.notices.length ? doc.notices.map((n) => `${n.window}d`).join(", ") : "—"}
                  </td>
                </tr>
              );
            })}
            {data.documents.length === 0 && (
              <tr>
                <td className={tdCls} colSpan={4}>
                  <span className="text-[#647789]">No documents on file for {storeName}.</span>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ─── history ───────────────────────────────────────────────────────────── */

function HistoryTab({ vendorId, config }: { vendorId: string; config: ScoreConfig | null }) {
  const { data, isLoading, isError, error, refetch } = useGetVendorPerformanceHistoryQuery({
    vendorId,
    days: 30,
  });

  if (isLoading) return <div className="p-3"><LoadingBlock label="Loading history" rows={5} /></div>;
  if (isError || !data) {
    return (
      <div className="p-3">
        <EmptyState
          title="Could not load history"
          body={apiErrorText(error, "The history request failed.").message}
          action={
            <button className="text-[12px] font-semibold text-primary hover:underline" onClick={() => refetch()}>
              Retry
            </button>
          }
        />
      </div>
    );
  }
  if (!data.days.length) {
    return (
      <div className="p-3">
        <EmptyState title="No snapshot history" body="History fills as the nightly job writes one row per day." />
      </div>
    );
  }

  const days = [...data.days].reverse();
  return (
    <div className="p-3">
      <div className="overflow-x-auto rounded-lg border border-[#E2EAF1]">
        <table className={tableCls}>
          <thead>
            <tr>
              <th className={thCls}>Day</th>
              <th className={thCls}>Score</th>
              <th className={thCls}>Grade</th>
              <th className={thCls}>Coverage</th>
              <th className={thCls}>Orders</th>
              <th className={thCls}>Accept</th>
              <th className={thCls}>Revenue</th>
            </tr>
          </thead>
          <tbody>
            {days.map((day: HistoryDay) => (
              <tr key={day.day}>
                <td className={tdCls}>{formatDay(day.day)}</td>
                <td className={cx(tdCls, "tabular-nums")}>{scoreText(day.overallScore)}</td>
                <td className={tdCls}>
                  <Badge tone={chipTone(gradeTone(day.grade ?? ""))}>
                    {day.grade === "NOT_ENOUGH_DATA" ? "N/A" : day.grade ?? "—"}
                  </Badge>
                </td>
                <td className={cx(tdCls, "tabular-nums")}>{percentText(day.coveragePct)}</td>
                <td className={cx(tdCls, "tabular-nums")}>
                  {day.orderCount != null ? formatNumber(day.orderCount, 0) : "—"}
                </td>
                <td className={cx(tdCls, "tabular-nums")}>{percentText(day.acceptRate)}</td>
                <td className={cx(tdCls, "tabular-nums")}>
                  {day.grossRevenue != null ? `৳${formatNumber(day.grossRevenue, 0)}` : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

