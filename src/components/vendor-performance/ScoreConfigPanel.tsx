// components/vendor-performance/ScoreConfigPanel.tsx
//
// Friendly editor for the score config. Sticky action bar (version, live
// total badge, history, reset, save+confirm), group weights as compact
// steppers with a live total bar, collapsible per-group metric tables with
// On/Off toggles, weight sliders (capped so no metric exceeds 40% of the
// total score), labelled threshold inputs with a mini range bar, scalar
// fields, grade bands, a live preview that rescores a real vendor snapshot,
// a history popover and an Export-JSON overflow menu. No raw JSON editor.

"use client";

import * as React from "react";
import {
  ChevronDown,
  ChevronUp,
  Download,
  History as HistoryIcon,
  Info,
  MoreHorizontal,
  RotateCcw,
  Save,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { toast } from "sonner";
import {
  Badge,
  Button,
  Card,
  cx,
  EmptyState,
  inputCls,
  Modal,
  Skeleton,
} from "@/components/payouts/ui";
import {
  useGetVendorPerformanceConfigHistoryQuery,
  useGetVendorPerformanceConfigQuery,
  useGetVendorPerformanceListQuery,
  usePublishVendorPerformanceConfigMutation,
} from "@/features/vendorPerformanceApi";
import type {
  GradeBand,
  MetricRule,
  PerformanceListItem,
  ScoreConfig,
  ScoreGroup,
} from "./types";
import {
  apiErrorText,
  formatDay,
  formatNumber,
  gradeMeta,
  METRIC_DEFS,
  percentText,
  scoreText,
} from "./format";
import { chipTone, gradeLabel } from "./Scoreboard";

const WEIGHT_SUM_TARGET = 100;
const WEIGHT_TOLERANCE = 0.5;
const MIN_ORDER_SAMPLE = 10; // mirrors backend DEFAULT_PERFORMANCE_CONFIG
/** No metric may contribute more than this share of the total score. */
const MAX_METRIC_SHARE = 40;

/** Metric keys the backend scorer accepts (scoring.config.ts METRIC_KEYS). */
const SCORED_KEYS = new Set([
  "acceptRate",
  "medianAcceptMinutes",
  "onTimeDispatchRate",
  "vendorCancelRate",
  "vendorFaultCancelRate",
  "qualifiedProductCount",
  "avgCompletenessPct",
  "avgRating",
  "returnRate",
  "refundRate",
  "revenueGrowthPct",
  "repeatBuyerRate",
  "kycValidWeightPct",
  "activeDays30",
  "lastLoginDays",
]);

const UNIT: Record<string, string> = {
  percent: "%",
  signedPercent: "%",
  minutes: " min",
  hours: " h",
  days: " d",
  rating: "/5",
  count: "",
  money: "৳",
  date: "",
  text: "",
};

const SCALE_LABEL: Record<MetricRule["scale"], string> = {
  linear: "Range",
  cap: "Target",
  identity: "As-is",
};
const SCALE_HINT: Record<MetricRule["scale"], string> = {
  linear: "Score slides from 0 to 100 between the Poor and Good values.",
  cap: "Score = value ÷ target, capped at 100.",
  identity: "The metric value is already a 0–100 score.",
};

/* ─── client-side preview scorer (mirrors scoring.ts) ───────────────────── */

function previewValue(
  metrics: PerformanceListItem["metrics"],
  key: string,
  day: string,
): number | null {
  if (key === "lastLoginDays") {
    if (!metrics.lastLoginAt) return null;
    const diff = new Date(day).getTime() - new Date(metrics.lastLoginAt).getTime();
    return Number.isFinite(diff) ? Math.max(0, diff / 86400000) : null;
  }
  const value = (metrics as unknown as Record<string, unknown>)[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function previewScore(rule: MetricRule, value: number | null): number | null {
  if (value === null) return null;
  const clamp = (v: number) => Math.min(100, Math.max(0, v));
  if (rule.scale === "linear") {
    if (rule.at100 === undefined || rule.at0 === undefined || rule.at100 === rule.at0) return null;
    return clamp(((value - rule.at0) / (rule.at100 - rule.at0)) * 100);
  }
  if (rule.scale === "cap") {
    if (!rule.target || rule.target <= 0) return null;
    return clamp((Math.min(Math.max(value, 0), rule.target) / rule.target) * 100);
  }
  return clamp(value);
}

function computePreview(config: ScoreConfig, item: PerformanceListItem) {
  let totalWeight = 0;
  let availableWeight = 0;
  let overallAcc = 0;
  let overallWeight = 0;
  const groupScores: Record<string, number | null> = {};
  for (const group of config.groups) {
    let acc = 0;
    let weight = 0;
    for (const rule of group.metrics) {
      totalWeight += group.weight * rule.weight;
      const score = previewScore(rule, previewValue(item.metrics, rule.key, item.day));
      if (score === null) continue;
      acc += score * rule.weight;
      weight += rule.weight;
      availableWeight += group.weight * rule.weight;
    }
    if (weight > 0) {
      const groupScore = acc / weight;
      groupScores[group.key] = Math.round(groupScore * 10) / 10;
      overallAcc += groupScore * group.weight;
      overallWeight += group.weight;
    } else {
      groupScores[group.key] = null;
    }
  }
  const coveragePct = totalWeight > 0 ? Math.round((availableWeight / totalWeight) * 1000) / 10 : 0;
  const raw = overallWeight > 0 ? overallAcc / overallWeight : null;
  const computed = raw === null ? null : Math.round(raw * 10) / 10;
  const kycPastGrace = (item.score.flags ?? []).some(
    (flag) => flag.code === "KYC_EXPIRED_PAST_GRACE",
  );
  const hasEnough =
    computed !== null &&
    coveragePct >= config.notEnoughDataCoveragePct &&
    item.metrics.orderCount >= MIN_ORDER_SAMPLE;
  const grade = !hasEnough
    ? "NOT_ENOUGH_DATA"
    : kycPastGrace
      ? "AT_RISK"
      : (config.gradeBands.find((band) => computed >= band.min)?.grade ?? "D");
  const overallScore =
    computed !== null && kycPastGrace ? Math.min(computed, config.atRiskScoreCap) : computed;
  return { overallScore, grade, coveragePct, groupScores };
}

/* ─── validation (one message per problem, counted once each) ───────────── */

interface RuleIssue {
  key: string;
  field: "weight" | "scale" | "thresholds";
  message: string;
}
interface GroupIssues {
  sum: string | null;
  rules: RuleIssue[];
}
interface DraftIssues {
  version: string | null;
  groupSum: string | null;
  groups: Record<string, GroupIssues>;
  scalars: Record<string, string>;
  bands: string | null;
}

function emptyGroupIssues(): GroupIssues {
  return { sum: null, rules: [] };
}

function validateDraft(config: ScoreConfig, version: string): DraftIssues {
  const issues: DraftIssues = {
    version: version.trim() ? null : "Version is required.",
    groupSum: null,
    groups: {},
    scalars: {},
    bands: null,
  };

  const groupSum = config.groups.reduce((sum, group) => sum + group.weight, 0);
  if (Math.abs(groupSum - WEIGHT_SUM_TARGET) > WEIGHT_TOLERANCE) {
    issues.groupSum = `Group weights must total ${WEIGHT_SUM_TARGET}% (now ${formatNumber(groupSum, 1)}%).`;
  }

  for (const group of config.groups) {
    const gi = emptyGroupIssues();
    issues.groups[group.key] = gi;
    if (group.weight <= 0) {
      gi.sum = `${group.label}: group weight must be above 0.`;
    }
    if (!group.metrics.length) {
      gi.sum = `${group.label}: at least one metric is required.`;
    }
    const metricSum = group.metrics.reduce((sum, rule) => sum + rule.weight, 0);
    if (Math.abs(metricSum - WEIGHT_SUM_TARGET) > WEIGHT_TOLERANCE) {
      gi.rules.push({
        key: "__sum__",
        field: "weight",
        message: `Metric weights must total ${WEIGHT_SUM_TARGET}% (now ${formatNumber(metricSum, 1)}%).`,
      });
    }
    for (const rule of group.metrics) {
      // Contribution cap: group.weight% × rule.weight% ≤ MAX_METRIC_SHARE points.
      const share = (group.weight * rule.weight) / 100;
      const maxWeight = Math.floor((MAX_METRIC_SHARE * 100) / Math.max(1, group.weight));
      if (share > MAX_METRIC_SHARE + 1e-9 || rule.weight > maxWeight) {
        gi.rules.push({
          key: rule.key,
          field: "weight",
          message: `Contributes ${formatNumber(share, 0)}% of the score — max ${MAX_METRIC_SHARE}%.`,
        });
      }
      if (rule.scale === "linear" && rule.at100 === rule.at0) {
        gi.rules.push({ key: rule.key, field: "thresholds", message: "Good and Poor values must differ." });
      }
      if (rule.scale === "linear" && (rule.at100 === undefined || rule.at0 === undefined)) {
        gi.rules.push({ key: rule.key, field: "thresholds", message: "Both thresholds are required." });
      }
      if (rule.scale === "cap" && !(rule.target && rule.target > 0)) {
        gi.rules.push({ key: rule.key, field: "thresholds", message: "Target must be above 0." });
      }
    }
  }

  if (config.notEnoughDataCoveragePct < 0 || config.notEnoughDataCoveragePct > 100) {
    issues.scalars.coverage = "0–100.";
  }
  if (config.atRiskScoreCap < 0 || config.atRiskScoreCap > 100) {
    issues.scalars.atRisk = "0–100.";
  }
  if (config.catalogFlagMinProducts < 0) {
    issues.scalars.catalog = "0 or more.";
  }

  const bands = [...config.gradeBands].sort((a, b) => b.min - a.min);
  if (bands.length !== 4) {
    issues.bands = "Exactly four grade bands are required.";
  } else {
    const bad = bands.some((band, index) => {
      if (band.min < 0 || band.min > 100) return true;
      return index > 0 && band.min >= bands[index - 1].min;
    });
    if (bad) issues.bands = "Band minimums must be 0–100 and strictly descending (A > B > C > D).";
  }

  return issues;
}

function countIssues(issues: DraftIssues): number {
  let count = 0;
  if (issues.version) count += 1;
  if (issues.groupSum) count += 1;
  if (issues.bands) count += 1;
  count += Object.keys(issues.scalars).length;
  for (const group of Object.values(issues.groups)) {
    if (group.sum) count += 1;
    count += group.rules.length;
  }
  return count;
}

/** Slider maximum for a metric weight: keeps its score share ≤ 40%. */
function metricWeightMax(groupWeight: number): number {
  return Math.min(100, Math.max(1, Math.floor((MAX_METRIC_SHARE * 100) / Math.max(1, groupWeight))));
}

/* ─── component ─────────────────────────────────────────────────────────── */

export function ScoreConfigPanel() {
  const configQuery = useGetVendorPerformanceConfigQuery();
  const historyQuery = useGetVendorPerformanceConfigHistoryQuery();
  const [publish, { isLoading: publishing }] = usePublishVendorPerformanceConfigMutation();

  const serverConfig = configQuery.data?.config ?? null;
  const defaults = configQuery.data?.defaults ?? null;
  const [draft, setDraft] = React.useState<ScoreConfig | null>(null);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [version, setVersion] = React.useState("");
  const [historyOpen, setHistoryOpen] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [openGroups, setOpenGroups] = React.useState<Record<string, boolean>>({});

  React.useEffect(() => {
    if (serverConfig && !draft) {
      setDraft(structuredClone(serverConfig));
      setVersion(nextVersion(serverConfig.version, historyQuery.data?.items ?? []));
      setOpenGroups({ [serverConfig.groups[0]?.key ?? ""]: true });
    }
  }, [serverConfig]);

  const issues = React.useMemo(
    () => (draft ? validateDraft(draft, version) : null),
    [draft, version],
  );
  const issueCount = issues ? countIssues(issues) : 0;
  const dirty = Boolean(
    draft &&
      serverConfig &&
      (JSON.stringify(draft) !== JSON.stringify(serverConfig) ||
        (version.trim() || draft.version) !== serverConfig.version),
  );

  // Warn before leaving with unsaved changes.
  React.useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const previewQuery = useGetVendorPerformanceListQuery({
    page: 1,
    limit: 50,
    sort: "score_desc",
  });
  const previewItems = previewQuery.data?.items ?? [];
  const [previewVendorId, setPreviewVendorId] = React.useState("");
  const previewItem =
    previewItems.find((item) => item.vendorId === previewVendorId) ?? previewItems[0] ?? null;
  const preview = draft && previewItem ? computePreview(draft, previewItem) : null;

  const groupWeightSum = draft?.groups.reduce((sum, group) => sum + group.weight, 0) ?? 0;
  const groupSumOk = Math.abs(groupWeightSum - WEIGHT_SUM_TARGET) <= WEIGHT_TOLERANCE;
  const history = historyQuery.data?.items ?? [];

  function update(mutator: (config: ScoreConfig) => void) {
    setDraft((current) => {
      if (!current) return current;
      const next = structuredClone(current);
      mutator(next);
      return next;
    });
  }

  function setGroupWeight(groupKey: string, weight: number) {
    update((config) => {
      const group = config.groups.find((entry) => entry.key === groupKey);
      if (group) group.weight = weight;
    });
  }

  function setMetricWeight(groupKey: string, key: string, weight: number) {
    update((config) => {
      const group = config.groups.find((entry) => entry.key === groupKey);
      const rule = group?.metrics.find((entry) => entry.key === key);
      if (rule) rule.weight = weight;
    });
  }

  function setRuleField(groupKey: string, key: string, field: Partial<MetricRule>) {
    update((config) => {
      const group = config.groups.find((entry) => entry.key === groupKey);
      const rule = group?.metrics.find((entry) => entry.key === key);
      if (rule) Object.assign(rule, field);
    });
  }

  function setScalar(field: "notEnoughDataCoveragePct" | "atRiskScoreCap" | "catalogFlagMinProducts", value: number) {
    update((config) => {
      config[field] = value;
    });
  }

  function setBandMin(index: number, value: number) {
    update((config) => {
      config.gradeBands[index].min = value;
    });
  }

  function toggleMetric(groupKey: string, key: string, enable: boolean) {
    update((config) => {
      const group = config.groups.find((entry) => entry.key === groupKey);
      if (!group) return;
      if (enable) {
        if (!group.metrics.some((rule) => rule.key === key)) {
          const fallback = defaultRuleFor(groupKey, key, defaults);
          group.metrics.push(fallback ?? { key, weight: 10, scale: "identity" });
        }
      } else {
        group.metrics = group.metrics.filter((rule) => rule.key !== key);
      }
    });
  }

  function resetToDefaults() {
    if (!defaults) return;
    setDraft(structuredClone(defaults));
    setVersion(nextVersion(defaults.version, history));
    toast.info("Draft reset to defaults — publish to activate.");
  }

  function exportJson() {
    if (!draft) return;
    const blob = new Blob([JSON.stringify({ ...draft, version: version || draft.version }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `vendor-performance-config-${version || draft.version}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setMenuOpen(false);
  }

  async function save() {
    if (!draft) return;
    try {
      const payload = { ...draft, version: version.trim() || draft.version };
      await publish({ config: payload, note: "Published from admin UI" }).unwrap();
      toast.success(`Score config ${payload.version} published.`);
      setConfirmOpen(false);
      setDraft(structuredClone(payload));
    } catch (error) {
      const text = apiErrorText(error, "Publish failed.");
      toast.error(text.message, {
        description: text.details.length ? text.details.join("; ") : undefined,
      });
      setConfirmOpen(false);
    }
  }

  if (configQuery.isLoading) {
    return (
      <Card>
        <Skeleton rows={8} />
      </Card>
    );
  }
  if (configQuery.isError || !draft || !issues) {
    return (
      <Card>
        <EmptyState
          title="Could not load the score config"
          body={apiErrorText(configQuery.error, "The config request failed.").message}
          action={
            <Button size="sm" variant="secondary" onClick={() => configQuery.refetch()}>
              Retry
            </Button>
          }
        />
      </Card>
    );
  }

  const canSave = dirty && issueCount === 0 && !publishing;

  return (
    <TooltipProvider delayDuration={150}>
      <div className="space-y-2.5">
        {/* ── sticky action bar ─────────────────────────────────────────── */}
        <div className="sticky top-0 z-20 -mx-1 flex flex-wrap items-center gap-2 rounded-b-xl border-b border-[#E2EAF1] bg-white/85 px-1 py-2 backdrop-blur">
          <input
            className={cx(inputCls, "h-8 w-[150px] text-[12px]")}
            value={version}
            onChange={(event) => setVersion(event.target.value)}
            placeholder="version"
            aria-label="Config version"
            title="Config version — must be unique"
          />
          <Badge
            tone={groupSumOk ? "green" : "red"}
            title="Sum of the six group weights"
          >
            Total {formatNumber(groupWeightSum, 0)}%
          </Badge>
          {issueCount > 0 && (
            <Badge tone="amber" title="Validation problems — see inline messages">
              {issueCount} issue{issueCount === 1 ? "" : "s"}
            </Badge>
          )}
          {dirty && <Badge tone="blue">Unsaved</Badge>}
          <div className="ml-auto flex items-center gap-1.5">
            {/* overflow menu: export only */}
            <div className="relative">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setMenuOpen((open) => !open)}
                title="More actions"
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
              </Button>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 top-8 z-20 w-44 rounded-lg border border-[#E2EAF1] bg-white py-1 shadow-lg">
                    <button
                      className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] text-[#33475B] hover:bg-[#F6F9FC]"
                      onClick={exportJson}
                    >
                      <Download className="h-3.5 w-3.5" /> Export JSON
                    </button>
                  </div>
                </>
              )}
            </div>
            <div className="relative">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setHistoryOpen((open) => !open)}
              >
                <HistoryIcon className="h-3 w-3" /> History
              </Button>
              {historyOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setHistoryOpen(false)} />
                  <div className="absolute right-0 top-8 z-20 w-80 rounded-lg border border-[#E2EAF1] bg-white p-3 shadow-lg">
                    <HistoryList items={history} loading={historyQuery.isLoading} />
                  </div>
                </>
              )}
            </div>
            <Button size="sm" variant="secondary" onClick={resetToDefaults} disabled={!defaults}>
              <RotateCcw className="h-3 w-3" /> Reset
            </Button>
            <Button size="sm" disabled={!canSave} onClick={() => setConfirmOpen(true)}>
              <Save className="h-3 w-3" /> Save
            </Button>
          </div>
        </div>

        <div className="grid items-start gap-2.5 xl:grid-cols-[minmax(0,1fr)_300px]">
          {/* ── left column: weights + groups + scalars/bands ─────────── */}
          <div className="min-w-0 space-y-2.5">
            {/* group weights: one compact row */}
            <Card flush>
              <div className="px-3.5 py-3">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-[12px] font-semibold text-[#172B3A]">Group weights</p>
                  {issues.groupSum ? (
                    <p className="text-[11px] text-[#C03B3B]">{issues.groupSum}</p>
                  ) : (
                    <div className="h-1.5 w-24 overflow-hidden rounded-full bg-[#EFF4F9]">
                      <div
                        className={cx("h-full rounded-full", groupSumOk ? "bg-[#16A36A]" : "bg-[#DC5252]")}
                        style={{ width: `${Math.min(100, groupWeightSum)}%` }}
                      />
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap items-end gap-2">
                  {draft.groups.map((group) => (
                    <label key={group.key} className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-medium uppercase tracking-wide text-[#647789]">
                        {group.label}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step={1}
                          className={cx(inputCls, "h-8 w-[64px] text-center tabular-nums")}
                          value={group.weight}
                          onChange={(event) => setGroupWeight(group.key, Number(event.target.value))}
                          aria-label={`${group.label} weight`}
                        />
                        <span className="text-[11px] text-[#8AA0B2]">%</span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </Card>

            {/* collapsible group cards */}
            {draft.groups.map((group, groupIndex) => (
              <GroupCard
                key={group.key}
                group={group}
                open={openGroups[group.key] ?? groupIndex === 0}
                onToggle={() =>
                  setOpenGroups((current) => ({
                    ...current,
                    [group.key]: !(current[group.key] ?? groupIndex === 0),
                  }))
                }
                issues={issues.groups[group.key] ?? emptyGroupIssues()}
                onWeight={(key, weight) => setMetricWeight(group.key, key, weight)}
                onField={(key, field) => setRuleField(group.key, key, field)}
                onToggleMetric={(key, enable) => toggleMetric(group.key, key, enable)}
                defaults={defaults}
              />
            ))}

            {/* scalars + grade bands */}
            <div className="grid gap-2.5 lg:grid-cols-2">
              <Card title="Thresholds" flush>
                <div className="grid grid-cols-3 gap-2 px-3.5 py-3">
                  <ScalarField
                    label="Coverage floor"
                    hint="Below → Not enough data"
                    value={draft.notEnoughDataCoveragePct}
                    error={issues.scalars.coverage}
                    onChange={(value) => setScalar("notEnoughDataCoveragePct", value)}
                  />
                  <ScalarField
                    label="At-risk cap"
                    hint="Score ceiling"
                    value={draft.atRiskScoreCap}
                    error={issues.scalars.atRisk}
                    onChange={(value) => setScalar("atRiskScoreCap", value)}
                  />
                  <ScalarField
                    label="Catalog min"
                    hint="Products"
                    value={draft.catalogFlagMinProducts}
                    error={issues.scalars.catalog}
                    onChange={(value) => setScalar("catalogFlagMinProducts", value)}
                  />
                </div>
              </Card>

              <Card title="Grade bands" flush>
                <div className="px-3.5 py-3">
                  <div className="grid grid-cols-4 gap-2">
                    {draft.gradeBands.map((band: GradeBand, index: number) => (
                      <label key={band.grade} className="flex flex-col gap-0.5">
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-[#647789]">
                          {band.grade}
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          className={cx(inputCls, "h-8 text-center tabular-nums")}
                          value={band.min}
                          onChange={(event) => setBandMin(index, Number(event.target.value))}
                          aria-label={`Grade ${band.grade} minimum`}
                        />
                      </label>
                    ))}
                  </div>
                  {issues.bands ? (
                    <p className="mt-1.5 text-[11px] text-[#C03B3B]">{issues.bands}</p>
                  ) : (
                    <p className="mt-1.5 text-[10px] text-[#8AA0B2]">Min score per grade, descending.</p>
                  )}
                </div>
              </Card>
            </div>
          </div>

          {/* ── right column: live preview ────────────────────────────── */}
          <div className="min-w-0">
            <Card title="Preview" subtitle="Draft vs stored" flush>
              <div className="space-y-2.5 px-3.5 py-3">
                <select
                  className={cx(inputCls, "h-8 w-full text-[12px]")}
                  value={previewItem?.vendorId ?? ""}
                  onChange={(event) => setPreviewVendorId(event.target.value)}
                  aria-label="Preview vendor"
                  disabled={previewItems.length === 0}
                >
                  {previewItems.length === 0 && <option value="">No snapshots</option>}
                  {previewItems.map((item) => (
                    <option key={item.vendorId} value={item.vendorId}>
                      {item.vendor.storeName?.trim() || `Vendor ${item.vendorId.slice(-6)}`}
                    </option>
                  ))}
                </select>
                {preview && previewItem ? (
                  <div className="space-y-1.5 text-[12px]">
                    <div className="flex items-baseline justify-between">
                      <span className="font-semibold text-[#172B3A]">Draft</span>
                      <span className="tabular-nums">
                        <b>{preview.overallScore != null ? scoreText(preview.overallScore) : "—"}</b>
                        /100
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge tone={chipTone(gradeMeta(preview.grade).tone)}>
                        {gradeLabel(preview.grade)}
                      </Badge>
                      <span className="text-[11px] text-[#647789]">
                        coverage {percentText(preview.coveragePct)}
                      </span>
                    </div>
                    <div className="border-t border-[#EFF4F9] pt-1.5 text-[11px] text-[#647789]">
                      Stored: {scoreText(previewItem.score.overallScore)}/100 ·{" "}
                      {gradeLabel(previewItem.score.grade)} · {formatDay(previewItem.day)}
                    </div>
                  </div>
                ) : (
                  <p className="text-[12px] text-[#647789]">No vendor snapshots for preview.</p>
                )}
              </div>
            </Card>
          </div>
        </div>
      </div>

      <Modal
        open={confirmOpen}
        title={`Publish score config ${version || draft.version}?`}
        onClose={() => setConfirmOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmOpen(false)} disabled={publishing}>
              Cancel
            </Button>
            <Button onClick={save} loading={publishing}>
              Publish
            </Button>
          </>
        }
      >
        <p className="text-[12px] leading-5 text-[#4A6478]">
          The new config becomes active immediately for the next snapshot run. The previous version
          stays in history. Scores remain report-only (shadow mode).
        </p>
      </Modal>
    </TooltipProvider>
  );
}

/* ─── helpers ───────────────────────────────────────────────────────────── */

function nextVersion(current: string, history: { version: string }[]): string {
  const base = current.replace(/-r\d+$/, "");
  const taken = new Set(history.map((entry) => entry.version));
  for (let index = 2; index < 50; index += 1) {
    const candidate = `${base}-r${index}`;
    if (!taken.has(candidate) && candidate !== current) return candidate;
  }
  return `${base}-r${Date.now() % 100000}`;
}

function defaultRuleFor(
  groupKey: string,
  key: string,
  defaults: ScoreConfig | null,
): MetricRule | undefined {
  return defaults?.groups
    .find((group) => group.key === groupKey)
    ?.metrics.find((rule) => rule.key === key);
}

/* ─── small pieces ──────────────────────────────────────────────────────── */

function ScalarField({
  label,
  hint,
  value,
  error,
  onChange,
}: {
  label: string;
  hint: string;
  value: number;
  error?: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex flex-col gap-0.5">
      <span className="text-[10px] font-medium uppercase tracking-wide text-[#647789]">
        {label}
        <Tooltip>
          <TooltipTrigger asChild>
            <button type="button" aria-label={label} className="ml-1 inline text-[#8AA0B2] hover:text-[#33475B]">
              <Info className="inline h-3 w-3" />
            </button>
          </TooltipTrigger>
          <TooltipContent className="max-w-[240px] text-xs">{hint}</TooltipContent>
        </Tooltip>
      </span>
      <input
        type="number"
        step="any"
        className={cx(inputCls, "h-8 tabular-nums")}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      {error && <span className="text-[10px] text-[#C03B3B]">{error}</span>}
    </label>
  );
}

function HistoryList({
  items,
  loading,
}: {
  items: { id: string; version: string; isActive: boolean; note: string | null; publishedBy: string | null; publishedAt: string | null }[];
  loading: boolean;
}) {
  if (loading) return <Skeleton rows={3} />;
  if (!items.length) {
    return <p className="px-1 py-2 text-[12px] text-[#647789]">No published versions — defaults are active.</p>;
  }
  return (
    <ul className="max-h-72 space-y-1.5 overflow-y-auto">
      {items.map((entry) => (
        <li key={entry.id} className="rounded-lg border border-[#EFF4F9] px-2.5 py-1.5 text-[12px]">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-[#172B3A]">{entry.version}</span>
            {entry.isActive && <Badge tone="green">active</Badge>}
            <span className="ml-auto text-[10px] text-[#8AA0B2]">
              {entry.publishedAt ? formatDay(entry.publishedAt) : "—"}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-[#647789]">
            {entry.publishedBy ?? "system"}
            {entry.note ? ` · ${entry.note}` : ""}
          </p>
        </li>
      ))}
    </ul>
  );
}

/* ─── collapsible group card ────────────────────────────────────────────── */

function GroupCard({
  group,
  open,
  onToggle,
  issues,
  onWeight,
  onField,
  onToggleMetric,
  defaults,
}: {
  group: ScoreGroup;
  open: boolean;
  onToggle: () => void;
  issues: GroupIssues;
  onWeight: (key: string, weight: number) => void;
  onField: (key: string, field: Partial<MetricRule>) => void;
  onToggleMetric: (key: string, enable: boolean) => void;
  defaults: ScoreConfig | null;
}) {
  const metricSum = group.metrics.reduce((sum, rule) => sum + rule.weight, 0);
  const sumOk = Math.abs(metricSum - WEIGHT_SUM_TARGET) <= WEIGHT_TOLERANCE;
  const defs = METRIC_DEFS.filter(
    (def) => def.group === group.key && SCORED_KEYS.has(def.key as string),
  );
  const enabledKeys = new Set(group.metrics.map((rule) => rule.key));
  const ruleIssue = (key: string) => issues.rules.filter((issue) => issue.key === key);
  const sumIssue = issues.rules.find((issue) => issue.key === "__sum__");

  return (
    <Card flush>
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left hover:bg-[#F6F9FC]"
        aria-expanded={open}
      >
        <span className="text-[12px] font-semibold text-[#172B3A]">{group.label}</span>
        <span className="text-[10px] text-[#8AA0B2]">{group.weight}% of score</span>
        <span
          className={cx(
            "rounded px-1 text-[10px] font-semibold tabular-nums",
            sumOk ? "bg-[#E9F8F0] text-[#12805A]" : "bg-[#FDECEC] text-[#C03B3B]",
          )}
        >
          Σ {formatNumber(metricSum, 0)}%
        </span>
        {issues.sum && <span className="text-[10px] text-[#C03B3B]">{issues.sum}</span>}
        <span className="ml-auto text-[#8AA0B2]">
          {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </span>
      </button>

      {open && (
        <div className="border-t border-[#EFF4F9] px-3.5 py-2.5">
          {sumIssue && (
            <p className="mb-1.5 text-[11px] text-[#C03B3B]">{sumIssue.message}</p>
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-[12px]">
              <thead>
                <tr className="border-b border-[#E2EAF1] text-[10px] uppercase tracking-[0.06em] text-[#647789]">
                  <th className="w-14 py-1 pr-2 font-semibold">On</th>
                  <th className="py-1 pr-3 font-semibold">Metric</th>
                  <th className="w-40 py-1 pr-3 font-semibold">Weight</th>
                  <th className="w-24 py-1 pr-3 font-semibold">Scale</th>
                  <th className="py-1 pr-3 font-semibold">Thresholds</th>
                </tr>
              </thead>
              <tbody>
                {defs.map((def) => {
                  const rule = group.metrics.find((entry) => entry.key === def.key);
                  const enabled = enabledKeys.has(def.key);
                  const issuesForRow = ruleIssue(def.key);
                  const weightMax = metricWeightMax(group.weight);
                  return (
                    <tr
                      key={def.key}
                      className={cx("border-b border-[#EFF4F9] last:border-0", !enabled && "opacity-55")}
                    >
                      <td className="py-1.5 pr-2">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={enabled}
                          aria-label={`${enabled ? "Disable" : "Enable"} ${def.label}`}
                          onClick={() => onToggleMetric(def.key, !enabled)}
                          className={cx(
                            "relative w-8 rounded-full transition-colors",
                            enabled ? "bg-primary" : "bg-[#C9D6E2]",
                          )}
                          style={{ height: 18 }}
                        >
                          <span
                            className={cx(
                              "absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white shadow transition-all",
                              enabled ? "left-[16px]" : "left-[2px]",
                            )}
                          />
                        </button>
                      </td>
                      <td className="py-1.5 pr-3">
                        <span className="inline-flex items-center gap-1 font-medium text-[#33475B]">
                          {def.label}
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                aria-label={`About ${def.label}`}
                                className="text-[#8AA0B2] hover:text-[#33475B]"
                              >
                                <Info className="h-3 w-3" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-[260px] text-xs">
                              {def.definition}
                            </TooltipContent>
                          </Tooltip>
                        </span>
                      </td>
                      <td className="py-1.5 pr-3">
                        {rule ? (
                          <span className="flex items-center gap-1.5">
                            <input
                              type="range"
                              min={0}
                              max={weightMax}
                              step={1}
                              value={Math.min(rule.weight, weightMax)}
                              onChange={(event) => onWeight(def.key, Number(event.target.value))}
                              className="h-1 w-16 accent-[#2997E8]"
                              aria-label={`${def.label} weight slider`}
                              title={`Max ${weightMax}% here (keeps the metric under ${MAX_METRIC_SHARE}% of the total score)`}
                            />
                            <input
                              type="number"
                              min={0}
                              max={weightMax}
                              step={1}
                              className={cx(inputCls, "h-7 w-[52px] px-1 text-center text-[11px] tabular-nums")}
                              value={rule.weight}
                              onChange={(event) => onWeight(def.key, Number(event.target.value))}
                              aria-label={`${def.label} weight`}
                            />
                          </span>
                        ) : (
                          <span className="text-[#8AA0B2]">—</span>
                        )}
                      </td>
                      <td className="py-1.5 pr-3">
                        {rule ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <select
                                className={cx(inputCls, "h-7 w-[84px] px-1 text-[11px]")}
                                value={rule.scale}
                                onChange={(event) =>
                                  onField(def.key, {
                                    scale: event.target.value as MetricRule["scale"],
                                  })
                                }
                                aria-label={`${def.label} scale`}
                              >
                                <option value="linear">{SCALE_LABEL.linear}</option>
                                <option value="cap">{SCALE_LABEL.cap}</option>
                                <option value="identity">{SCALE_LABEL.identity}</option>
                              </select>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-[240px] text-xs">
                              {SCALE_HINT[rule.scale]}
                            </TooltipContent>
                          </Tooltip>
                        ) : (
                          <span className="text-[#8AA0B2]">—</span>
                        )}
                      </td>
                      <td className="py-1.5 pr-3">
                        {rule?.scale === "linear" && (
                          <span className="flex items-center gap-1.5">
                            <ThresholdInput
                              label="Good"
                              unit={UNIT[def.kind]}
                              value={rule.at100}
                              onChange={(value) => onField(def.key, { at100: value })}
                            />
                            <RangeBar rule={rule} />
                            <ThresholdInput
                              label="Poor"
                              unit={UNIT[def.kind]}
                              value={rule.at0}
                              onChange={(value) => onField(def.key, { at0: value })}
                            />
                          </span>
                        )}
                        {rule?.scale === "cap" && (
                          <span className="flex items-center gap-1 text-[11px] text-[#4A6478]">
                            target
                            <input
                              type="number"
                              step="any"
                              className={cx(inputCls, "h-7 w-[72px] px-1 text-[11px] tabular-nums")}
                              value={rule.target ?? ""}
                              onChange={(event) =>
                                onField(def.key, { target: Number(event.target.value) })
                              }
                              aria-label={`${def.label} target`}
                            />
                            <span className="text-[#8AA0B2]">{UNIT[def.kind]}</span>
                          </span>
                        )}
                        {rule?.scale === "identity" && (
                          <span className="text-[11px] text-[#8AA0B2]">value as-is (0–100)</span>
                        )}
                        {!rule && <span className="text-[#8AA0B2]">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {/* one inline message per problem row */}
          {defs.map((def) => {
            const rowIssues = ruleIssue(def.key);
            if (!rowIssues.length) return null;
            return (
              <p key={def.key} className="mt-1 text-[11px] text-[#C03B3B]">
                {def.label}: {rowIssues.map((issue) => issue.message).join(" ")}
              </p>
            );
          })}
          {defaults && (
            <p className="mt-2 hidden text-[10px] text-[#8AA0B2]">
              Max weight keeps this metric under {MAX_METRIC_SHARE}% of the total score.
            </p>
          )}
        </div>
      )}
    </Card>
  );
}

function ThresholdInput({
  label,
  unit,
  value,
  onChange,
}: {
  label: string;
  unit: string;
  value: number | undefined;
  onChange: (value: number) => void;
}) {
  return (
    <span className="inline-flex items-center gap-1 text-[10px] text-[#647789]">
      {label}
      <input
        type="number"
        step="any"
        className={cx(inputCls, "h-7 w-[64px] px-1 text-[11px] tabular-nums")}
        value={value ?? ""}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-label={`${label} threshold`}
      />
      {unit && <span className="text-[#8AA0B2]">{unit}</span>}
    </span>
  );
}

/** Mini bar marking the Good↔Poor interval between the two thresholds. */
function RangeBar({ rule }: { rule: MetricRule }) {
  const a = rule.at100 ?? 0;
  const b = rule.at0 ?? 0;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  return (
    <span
      className="relative mx-0.5 inline-block h-1 w-10 overflow-hidden rounded-full bg-[#E4EFF9] align-middle"
      title={`Range ${formatNumber(lo, 2)} → ${formatNumber(hi, 2)}`}
    >
      <span className="absolute inset-y-0 bg-primary/40" />
      <span className="absolute top-[-1px] h-[6px] w-[2px] rounded bg-primary" style={{ left: 0 }} />
      <span className="absolute top-[-1px] h-[6px] w-[2px] rounded bg-primary" style={{ right: -1 }} />
    </span>
  );
}
