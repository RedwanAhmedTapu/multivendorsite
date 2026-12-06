"use client";

// Stage 5 — Badge Wise. A badge is a DISCOUNT off the category/global rate
// (FIXED_POINTS = percentage points, PERCENT = share of the base), never an
// absolute rate. Every number here is PERCENT (10 = 10%).
import { useEffect, useMemo, useState } from "react";
import {
  BadgeCheck, CalendarClock, History, Plus, RefreshCw, RotateCcw, UserMinus, UserPlus, Users, X,
} from "lucide-react";
import { toast } from "sonner";
import {
  useAssignBadgeMutation,
  useBadgeEligibilityQuery,
  useCreateBadgeMutation,
  useDeleteBadgeOverrideMutation,
  useGetCategoryRatesQuery,
  useListBadgesQuery,
  useRecalculateBadgeMutation,
  useSetBadgeAssignmentExpiryMutation,
  useSetBadgeOverrideMutation,
  useSetBadgeRuleMutation,
  useUnassignBadgeMutation,
  useUpdateBadgeMutation,
  type BadgeCondition,
  type BadgeDiscountType,
  type BadgeRow,
} from "@/features/commissionApi";
import { PanelSkeleton, Sk } from "@/components/admin/ui/AdminSkeletons";
import {
  Badge, Button, Card, Notice, Pager, SearchBox, inputCls, Modal, tableCls, tdCls, thCls,
} from "@/components/payouts/ui";
import { flattenTree, fmtDateTime, fmtPercent } from "./commission-helpers";
import RateHistoryDrawer from "./RateHistoryDrawer";

const PREVIEW_BASE = 10000;
const PAGE_SIZE = 25;

type ConditionRow = BadgeCondition & { group: "all" | "any" };

const METRICS: { value: BadgeCondition["metric"]; label: string; noun: string }[] = [
  { value: "completedOrders", label: "Completed orders", noun: "completed orders" },
  { value: "sales", label: "Delivered sales (৳)", noun: "delivered sales" },
  { value: "avgRating", label: "Average rating", noun: "average rating" },
];

const OP_WORD: Record<BadgeCondition["op"], string> = {
  ">=": "at least",
  "<=": "at most",
  ">": "more than",
  "<": "less than",
};

function currency(n: number): string {
  return `৳${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

/** "2% off every category" or "10% off the rate". */
function discountSummary(type: BadgeDiscountType | undefined, value: number | undefined): string {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n) || n <= 0) return "no discount";
  const shown = Number(n.toFixed(2));
  return type === "PERCENT" ? `${shown}% off the rate` : `${shown}% off every category`;
}

/** Fallback bases for the live discount example when no category rates exist. */
const EXAMPLE_FALLBACK: { label: string; base: number }[] = [
  { label: "Mobile", base: 10 },
  { label: "Fashion", base: 15 },
  { label: "Grocery", base: 1 },
];

function shortCategoryName(path: string): string {
  const parts = path.split(/[>/]/).map((p) => p.trim()).filter(Boolean);
  return parts[parts.length - 1] ?? path;
}

function discountPoints(base: number, type: BadgeDiscountType, value: number): number {
  const clamped = Math.min(100, Math.max(0, Number(value) || 0));
  return type === "PERCENT" ? (base * clamped) / 100 : clamped;
}

function rateAfterDiscount(base: number, type: BadgeDiscountType, value: number): number {
  return Number(Math.max(0, base - discountPoints(base, type, value)).toFixed(2));
}

/** Readable sentence for the condition rows currently in the editor. */
function describeConditions(rows: ConditionRow[]): string {
  if (rows.length === 0) return "Every vendor qualifies — no conditions are set.";
  const clause = (row: ConditionRow) => {
    const metric = METRICS.find((m) => m.value === row.metric);
    const noun = metric?.noun ?? row.metric;
    const value =
      row.metric === "sales" ? currency(row.value) : row.metric === "avgRating" ? Number(row.value).toFixed(1) : String(row.value);
    return `${noun} is ${OP_WORD[row.op]} ${value}`;
  };
  const all = rows.filter((r) => r.group === "all");
  const any = rows.filter((r) => r.group === "any");
  const parts: string[] = [];
  if (all.length) parts.push(all.map(clause).join(" and "));
  if (any.length) parts.push(`at least one of: ${any.map(clause).join(" or ")}`);
  return `Qualifies when ${parts.join(", and ")}.`;
}

function conditionsToRows(
  conditions: { all?: BadgeCondition[]; any?: BadgeCondition[] } | null | undefined,
): ConditionRow[] {
  if (!conditions) return [];
  return [
    ...(conditions.all ?? []).map((x) => ({ ...x, group: "all" as const })),
    ...(conditions.any ?? []).map((x) => ({ ...x, group: "any" as const })),
  ];
}

export default function BadgeWiseTab() {
  const badgesQuery = useListBadgesQuery();
  const categories = useGetCategoryRatesQuery();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPriority, setNewPriority] = useState("0");
  const [historyOpen, setHistoryOpen] = useState(false);

  const [createBadge, createState] = useCreateBadgeMutation();
  const [updateBadge] = useUpdateBadgeMutation();

  const badges = badgesQuery.data ?? [];
  const selected = badges.find((b) => b.id === selectedId) ?? badges[0] ?? null;
  const allCategories = useMemo(() => flattenTree(categories.data?.tree ?? []), [categories.data]);
  const globalDefault = categories.data?.globalDefault ?? null;

  const rule = selected?.rule ?? null;
  const [mode, setMode] = useState<"AUTOMATIC" | "MANUAL">("AUTOMATIC");
  const [discountType, setDiscountType] = useState<BadgeDiscountType>("FIXED_POINTS");
  const [discountValue, setDiscountValue] = useState("");
  const [rulePriority, setRulePriority] = useState("0");
  const [ruleActive, setRuleActive] = useState(true);
  const [conditionRows, setConditionRows] = useState<ConditionRow[]>([]);
  const [overrideCategory, setOverrideCategory] = useState("");
  const [overrideType, setOverrideType] = useState<BadgeDiscountType>("FIXED_POINTS");
  const [overrideValue, setOverrideValue] = useState("");

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const [setBadgeRule, ruleState] = useSetBadgeRuleMutation();
  const [setBadgeOverride, overrideState] = useSetBadgeOverrideMutation();
  const [deleteBadgeOverride] = useDeleteBadgeOverrideMutation();
  const [assignBadge, assignState] = useAssignBadgeMutation();
  const [unassignBadge, unassignState] = useUnassignBadgeMutation();
  const [setExpiry, expiryState] = useSetBadgeAssignmentExpiryMutation();
  const [recalculateBadge, recalcState] = useRecalculateBadgeMutation();

  const eligibility = useBadgeEligibilityQuery(
    { badgeId: selected?.id ?? "", page, limit: PAGE_SIZE, ...(search ? { search } : {}) },
    { skip: !selected?.id },
  );
  const eligibilityRows = eligibility.data?.rows ?? [];

  const ruleSignature = rule
    ? JSON.stringify({
        id: rule.id,
        mode: rule.mode,
        discountType: rule.discountType,
        discountValue: rule.discountValue,
        priority: rule.priority,
        active: rule.isActive,
        conditions: rule.conditions,
      })
    : "";

  useEffect(() => {
    setMode(rule?.mode ?? "AUTOMATIC");
    setDiscountType(rule?.discountType ?? "FIXED_POINTS");
    setDiscountValue(rule ? String(rule.discountValue) : "");
    setRulePriority(String(rule?.priority ?? 0));
    setRuleActive(rule?.isActive ?? true);
    setConditionRows(rule ? conditionsToRows(rule.conditions) : []);
    setOverrideCategory("");
    setOverrideType("FIXED_POINTS");
    setOverrideValue("");
  }, [selected?.id, ruleSignature]);

  useEffect(() => {
    setPage(1);
  }, [selected?.id]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const discountNumber = Number(discountValue);
  const invalidDiscount =
    discountValue === "" || !Number.isFinite(discountNumber) || discountNumber < 0 || discountNumber > 100;
  const overrideNumber = Number(overrideValue);
  const invalidOverride =
    overrideValue === "" || !Number.isFinite(overrideNumber) || overrideNumber < 0 || overrideNumber > 100;

  const exampleRows = useMemo(() => {
    const real = allCategories
      .filter((c) => c.isLeaf && c.currentRate !== null)
      .slice(0, 3)
      .map((c) => ({ label: shortCategoryName(c.path), base: Number(c.currentRate) }));
    return real.length === 3 ? real : EXAMPLE_FALLBACK;
  }, [allCategories]);

  const exampleText = useMemo(() => {
    if (discountValue.trim() === "" || !Number.isFinite(discountNumber)) return "Enter a value to see an example.";
    const value = Math.min(100, Math.max(0, discountNumber));
    return exampleRows
      .map((row) => `${row.label} ${fmtPercent(row.base)} → ${fmtPercent(rateAfterDiscount(row.base, discountType, value))}`)
      .join(" · ");
  }, [discountValue, discountNumber, discountType, exampleRows]);

  const previewRows = useMemo(() => {
    const liveValue = Number.isFinite(discountNumber) ? Math.min(100, Math.max(0, discountNumber)) : 0;
    const rows: { key: string; label: string; before: number; type: BadgeDiscountType; value: number; overridden: boolean }[] = [];
    if (globalDefault !== null) {
      rows.push({ key: "global", label: "Global default (categories without a rate)", before: globalDefault, type: discountType, value: liveValue, overridden: false });
    }
    for (const category of allCategories) {
      if (!category.isLeaf || category.currentRate === null) continue;
      const override = rule?.overrides.find((o) => o.categoryId === category.id);
      rows.push({
        key: category.id,
        label: category.path,
        before: category.currentRate,
        type: override?.discountType ?? discountType,
        value: override ? override.discountValue : liveValue,
        overridden: Boolean(override),
      });
    }
    return rows.slice(0, 60);
  }, [allCategories, globalDefault, rule, discountType, discountNumber]);

  const addCondition = () =>
    setConditionRows((rows) => [...rows, { group: "all", metric: "completedOrders", op: ">=", value: 0 }]);

  const patchCondition = (index: number, patch: Partial<ConditionRow>) =>
    setConditionRows((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const saveRule = async () => {
    if (!selected) return;
    if (invalidDiscount) {
      toast.error("Discount value must be between 0 and 100");
      return;
    }
    const all = conditionRows.filter((c) => c.group === "all").map(({ group, ...c }) => c);
    const any = conditionRows.filter((c) => c.group === "any").map(({ group, ...c }) => c);
    try {
      await setBadgeRule({
        badgeId: selected.id,
        discountType,
        discountValue: Number(discountValue),
        mode,
        priority: Number(rulePriority) || 0,
        isActive: ruleActive,
        conditions: all.length || any.length ? { all, any } : null,
      }).unwrap();
      toast.success("Badge discount saved");
    } catch (error: any) {
      toast.error(error?.data?.message ?? "Could not save the badge rule");
    }
  };

  const createNewBadge = async () => {
    const name = newName.trim();
    if (!name) {
      toast.error("Badge name is required");
      return;
    }
    try {
      const created: any = await createBadge({ name, priority: Number(newPriority) || 0 }).unwrap();
      toast.success(`Badge “${name}” created`);
      setCreateOpen(false);
      setNewName("");
      setNewPriority("0");
      if (created?.id) setSelectedId(created.id);
    } catch (error: any) {
      toast.error(error?.data?.message ?? "Could not create the badge");
    }
  };

  const addOverride = async () => {
    if (!selected) return;
    if (!overrideCategory) {
      toast.error("Pick a category");
      return;
    }
    if (invalidOverride) {
      toast.error("Discount value must be between 0 and 100");
      return;
    }
    try {
      await setBadgeOverride({
        badgeId: selected.id,
        categoryId: overrideCategory,
        discountType: overrideType,
        discountValue: Number(overrideValue),
      }).unwrap();
      toast.success("Category discount saved");
      setOverrideCategory("");
      setOverrideType("FIXED_POINTS");
      setOverrideValue("");
    } catch (error: any) {
      toast.error(error?.data?.message ?? "Could not save the override");
    }
  };

  const resetOverride = async (categoryId: string) => {
    if (!selected) return;
    try {
      await deleteBadgeOverride({ badgeId: selected.id, categoryId }).unwrap();
      toast.success("Override removed — this category falls back to the badge discount");
    } catch (error: any) {
      toast.error(error?.data?.message ?? "Could not remove the override");
    }
  };

  const assignOne = async (vendorId: string) => {
    if (!selected) return;
    try {
      await assignBadge({ badgeId: selected.id, vendorIds: [vendorId], mode: "MANUAL" }).unwrap();
      toast.success("Vendor assigned");
    } catch (error: any) {
      toast.error(error?.data?.message ?? "Could not assign the vendor");
    }
  };

  const removeOne = async (vendorId: string) => {
    if (!selected) return;
    try {
      await unassignBadge({ badgeId: selected.id, vendorId }).unwrap();
      toast.success("Vendor removed from badge");
    } catch (error: any) {
      toast.error(error?.data?.message ?? "Could not remove the vendor");
    }
  };

  const changeExpiry = async (vendorId: string, dateValue: string) => {
    if (!selected) return;
    try {
      await setExpiry({ badgeId: selected.id, vendorId, validTo: dateValue ? dateValue : null }).unwrap();
      toast.success(dateValue ? "Expiry date saved" : "Expiry cleared");
    } catch (error: any) {
      toast.error(error?.data?.message ?? "Could not save the expiry date");
    }
  };

  const toggleActive = async (badge: BadgeRow) => {
    try {
      await updateBadge({ badgeId: badge.id, isActive: !badge.isActive }).unwrap();
      toast.success(badge.isActive ? "Badge deactivated" : "Badge activated");
    } catch (error: any) {
      toast.error(error?.data?.message ?? "Could not update the badge");
    }
  };

  const recalculate = async () => {
    if (!selected) return;
    try {
      const res: any = await recalculateBadge(selected.id).unwrap();
      toast.success(`Eligible ${res.eligible} vendors (${res.added} added, ${res.removed} removed)`);
    } catch (error: any) {
      toast.error(error?.data?.message ?? "Could not recalculate assignments");
    }
  };

  if (badgesQuery.isLoading) {
    return (
      <div aria-busy="true" aria-label="Loading badges" className="grid grid-cols-1 gap-3 xl:grid-cols-[300px_1fr]">
        <section className="rounded-lg border border-[#E2E8F0] bg-white">
          <header className="flex items-center justify-between border-b border-[#F1F5F9] px-3 py-2">
            <Sk className="h-3 w-16" />
            <Sk className="h-6 w-14 rounded" />
          </header>
          <div className="space-y-2 p-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="rounded border border-[#E2E8F0] p-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1.5">
                    <Sk className="h-3 w-28" />
                    <Sk soft className="h-2.5 w-36" />
                  </div>
                  <Sk soft className="h-4 w-10 rounded-full" />
                </div>
                <Sk soft className="mt-2 h-2.5 w-20" />
              </div>
            ))}
          </div>
        </section>
        <div className="space-y-3">
          <div className="space-y-3 rounded-lg border border-[#E2E8F0] bg-white p-3">
            <Sk className="h-4 w-40" />
            <Sk soft className="h-2.5 w-56" />
            <div className="grid grid-cols-2 gap-3">
              <Sk className="h-10 rounded" />
              <Sk className="h-10 rounded" />
            </div>
          </div>
          <PanelSkeleton rows={5} cols={4} />
        </div>
      </div>
    );
  }
  if (badgesQuery.isError) {
    return (
      <Card>
        <p className="text-[12px] text-[#C03B3B]">
          Could not load badges. The commission migration may not be applied yet.{" "}
          <button type="button" onClick={() => badgesQuery.refetch()} className="font-semibold underline">
            Retry
          </button>
        </p>
      </Card>
    );
  }

  const eligibilitySummary = eligibility.data;
  const pages = Math.max(1, eligibilitySummary?.pages ?? 1);

  return (
    <div className="grid grid-cols-1 gap-3 xl:grid-cols-[300px_1fr]">
      <section className="rounded-lg border border-[#E2E8F0] bg-white">
        <header className="flex items-center justify-between border-b border-[#F1F5F9] px-3 py-2">
          <h3 className="text-[12px] font-semibold text-[#0b1c30]">Badges</h3>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus size={12} /> New
          </Button>
        </header>
        <div className="max-h-[70vh] space-y-2 overflow-y-auto p-2">
          {badges.length === 0 && (
            <p className="px-2 py-8 text-center text-[11px] text-[#64748B]">No badges yet. Create one to start badge-wise pricing.</p>
          )}
          {badges.map((badge) => {
            const active = selected?.id === badge.id;
            return (
              <article
                key={badge.id}
                className={`cursor-pointer rounded border p-2.5 transition ${active ? "border-primary bg-primary-tint" : "border-[#E2E8F0] hover:border-[#CBD5E1]"}`}
                onClick={() => setSelectedId(badge.id)}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-semibold text-[#0b1c30]">{badge.name}</p>
                    <p className="mt-0.5 text-[10px] text-[#64748B]">
                      {badge.rule
                        ? `${badge.rule.mode === "AUTOMATIC" ? "Automatic" : "Manual"} · ${discountSummary(badge.rule.discountType, badge.rule.discountValue)}`
                        : "No rule yet"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleActive(badge);
                    }}
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.isActive ? "bg-[#ECFDF5] text-[#047857]" : "bg-[#F1F5F9] text-[#64748B]"}`}
                  >
                    {badge.isActive ? "Active" : "Off"}
                  </button>
                </div>
                <div className="mt-1.5 flex items-center gap-2 text-[10px] text-[#64748B]">
                  <Users size={11} /> {badge.vendorCount} vendors
                  {badge.rule && badge.rule.overrides.length > 0 && <span>· {badge.rule.overrides.length} overrides</span>}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {!selected ? (
        <section className="flex min-h-[320px] items-center justify-center rounded-lg border border-dashed border-[#CBD5E1] bg-white text-center">
          <div className="p-8">
            <BadgeCheck size={28} className="mx-auto text-[#CBD5E1]" />
            <p className="mt-3 text-[13px] font-semibold text-[#334155]">No badge selected</p>
            <p className="mt-1 text-[11px] text-[#64748B]">Create a badge, set its discount and conditions, then assign vendors.</p>
          </div>
        </section>
      ) : (
        <div className="space-y-3">
          <Card
            title={selected.name}
            subtitle={
              rule
                ? `${discountSummary(rule.discountType, rule.discountValue)} · ${rule.overrides.length} category overrides · ${
                    rule.lastRecalculatedAt ? `last recalculated ${fmtDateTime(rule.lastRecalculatedAt)}` : "never recalculated"
                  }`
                : "No discount rule yet — vendors pay the full category or global rate."
            }
            action={
              <div className="flex items-center gap-1.5">
                <Button variant="secondary" size="sm" onClick={() => setHistoryOpen(true)} disabled={!rule}>
                  <History size={12} /> History
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={recalculate}
                  disabled={!rule || rule.mode !== "AUTOMATIC" || recalcState.isLoading}
                >
                  <RefreshCw size={12} className={recalcState.isLoading ? "animate-spin" : ""} /> Recalculate
                </Button>
              </div>
            }
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
              <label className="text-[11px] font-semibold text-[#475569]">
                Mode
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as "AUTOMATIC" | "MANUAL")}
                  className="mt-1 h-9 w-full rounded border border-[#CBD5E1] bg-white px-2.5 text-[13px] font-normal text-[#0b1c30] outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
                >
                  <option value="AUTOMATIC">Automatic</option>
                  <option value="MANUAL">Manual</option>
                </select>
                <span className="mt-1 block text-[10px] font-normal leading-snug text-[#64748B]">
                  {mode === "AUTOMATIC"
                    ? "Vendors who meet the conditions get this badge automatically (checked daily)."
                    : "You choose which vendors get this badge. No conditions needed."}
                </span>
              </label>
              <label className="text-[11px] font-semibold text-[#475569]">
                Discount type
                <select
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value as BadgeDiscountType)}
                  className="mt-1 h-9 w-full rounded border border-[#CBD5E1] bg-white px-2.5 text-[13px] font-normal text-[#0b1c30] outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
                >
                  <option value="FIXED_POINTS">Same amount off every category</option>
                  <option value="PERCENT">Percent off the rate</option>
                </select>
              </label>
              <label className="text-[11px] font-semibold text-[#475569]">
                Discount value
                <input
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  inputMode="decimal"
                  placeholder={discountType === "PERCENT" ? "e.g. 10" : "e.g. 2"}
                  className={`mt-1 h-9 w-full rounded border bg-white px-2.5 text-[13px] font-normal text-[#0b1c30] outline-none placeholder:text-[#94A3B8] focus:ring-2 focus:ring-primary/25 ${invalidDiscount ? "border-[#FCA5A5] focus:border-[#DC5252]" : "border-[#CBD5E1] focus:border-primary"}`}
                />
              </label>
              <label className="text-[11px] font-semibold text-[#475569]">
                Priority
                <input
                  value={rulePriority}
                  onChange={(e) => setRulePriority(e.target.value)}
                  inputMode="numeric"
                  className="mt-1 h-9 w-full rounded border border-[#CBD5E1] bg-white px-2.5 text-[13px] font-normal text-[#0b1c30] outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
                />
                <span className="mt-1 block text-[10px] font-normal leading-snug text-[#64748B]">
                  Only decides which rule wins if a badge has more than one rule (higher number wins). It does not pick between badges — each vendor holds one badge.
                </span>
              </label>
              <label className="flex items-center gap-2 self-start text-[11px] font-semibold text-[#475569] lg:mt-6">
                <input type="checkbox" checked={ruleActive} onChange={(e) => setRuleActive(e.target.checked)} /> Rule enabled
              </label>
            </div>

            <div className="mt-2 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">
                Example with {exampleRows === EXAMPLE_FALLBACK ? "sample" : "today's"} rates
              </p>
              <p className="mt-0.5 text-[11px] text-[#0b1c30] tabular-nums">{exampleText}</p>
            </div>

            <p className="mt-2 text-[11px] text-[#64748B]">
              {discountType === "PERCENT"
                ? "Percent off the rate takes that share off whichever rate applies (the category rate, else the global default)."
                : "Same amount off every category takes that many percent off whichever rate applies (the category rate, else the global default)."}{" "}
              The final rate never drops below 0, and a vendor-specific rate always wins.
            </p>

            {!invalidDiscount && discountNumber === 0 && (
              <div className="mt-2">
                <Notice tone="amber">
                  Discount is 0 — vendors pay the full category rate. Enter a value above 0 to give badge holders a discount.
                </Notice>
              </div>
            )}

            {mode === "AUTOMATIC" && (
              <div className="mt-3 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-[12px] font-semibold text-[#0b1c30]">
                    {eligibilitySummary ? (
                      <>
                        <b className="text-[#2a14b4]">{eligibilitySummary.eligibleCount}</b> of {eligibilitySummary.total} vendors qualify now
                      </>
                    ) : (
                      "Checking who qualifies…"
                    )}
                  </span>
                  {eligibilitySummary && !eligibilitySummary.rule && (
                    <span className="text-[10px] text-[#B45309]">Save the rule to start counting.</span>
                  )}
                  <span className="text-[10px] text-[#94A3B8]">Computed live from delivered orders and published reviews.</span>
                </div>
                <p className="mt-1 text-[11px] text-[#475569]">{describeConditions(conditionRows)}</p>
              </div>
            )}

            {mode === "AUTOMATIC" && (
              <div className="mt-3 rounded border border-[#E2E8F0]">
                <header className="flex items-center justify-between border-b border-[#F1F5F9] px-2.5 py-1.5">
                  <h4 className="text-[11px] font-semibold text-[#0b1c30]">Eligibility conditions</h4>
                  <button type="button" onClick={addCondition} className="text-[11px] font-semibold text-primary hover:underline">
                    + Add condition
                  </button>
                </header>
                {conditionRows.length === 0 ? (
                  <p className="px-2.5 py-3 text-[11px] text-[#64748B]">No conditions — every vendor is eligible when this rule is automatic.</p>
                ) : (
                  <div className="divide-y divide-[#F1F5F9]">
                    {conditionRows.map((row, index) => (
                      <div key={index} className="flex flex-wrap items-center gap-1.5 px-2.5 py-1.5">
                        <select
                          value={row.group}
                          onChange={(e) => patchCondition(index, { group: e.target.value as "all" | "any" })}
                          className="h-7 rounded border border-[#CBD5E1] bg-white px-1.5 text-[11px] text-[#0b1c30] outline-none focus:border-primary"
                        >
                          <option value="all">Match all</option>
                          <option value="any">Match any</option>
                        </select>
                        <select
                          value={row.metric}
                          onChange={(e) => patchCondition(index, { metric: e.target.value as BadgeCondition["metric"] })}
                          className="h-7 rounded border border-[#CBD5E1] bg-white px-1.5 text-[11px] text-[#0b1c30] outline-none focus:border-primary"
                        >
                          {METRICS.map((m) => (
                            <option key={m.value} value={m.value}>
                              {m.label}
                            </option>
                          ))}
                        </select>
                        <select
                          value={row.op}
                          onChange={(e) => patchCondition(index, { op: e.target.value as BadgeCondition["op"] })}
                          className="h-7 rounded border border-[#CBD5E1] bg-white px-1.5 text-[11px] text-[#0b1c30] outline-none focus:border-primary"
                        >
                          {[">=", ">", "<=", "<"].map((op) => (
                            <option key={op} value={op}>
                              {op}
                            </option>
                          ))}
                        </select>
                        <input
                          value={String(row.value)}
                          onChange={(e) => patchCondition(index, { value: Number(e.target.value) || 0 })}
                          inputMode="decimal"
                          className="h-7 w-24 rounded border border-[#CBD5E1] bg-white px-1.5 text-[11px] text-[#0b1c30] outline-none focus:border-primary"
                        />
                        <button
                          type="button"
                          onClick={() => setConditionRows((rows) => rows.filter((_, i) => i !== index))}
                          className="ml-auto text-[#94A3B8] hover:text-[#DC5252]"
                          aria-label="Remove condition"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="mt-3 flex justify-end">
              <Button onClick={saveRule} disabled={ruleState.isLoading || invalidDiscount} loading={ruleState.isLoading}>
                {ruleState.isLoading ? "Saving…" : "Save discount"}
              </Button>
            </div>
          </Card>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <Card title="Preview — before / after" subtitle="What this discount does to each rate today." flush>
              <div className="max-h-64 overflow-y-auto">
                <table className={tableCls}>
                  <thead className="sticky top-0 z-10">
                    <tr>
                      <th className={thCls}>Category</th>
                      <th className={`${thCls} text-right`}>Before</th>
                      <th className={`${thCls} text-right`}>After</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {previewRows.map((row) => {
                      const after = rateAfterDiscount(row.before, row.type, row.value);
                      return (
                        <tr key={row.key}>
                          <td className={tdCls}>
                            <span className="block max-w-[260px] truncate" title={row.label}>
                              {row.label}
                            </span>
                            <span className="text-[10px] text-[#94A3B8]">
                              {row.overridden ? "category override" : "badge default"} · {discountSummary(row.type, row.value)}
                            </span>
                          </td>
                          <td className={`${tdCls} text-right tabular-nums`}>{fmtPercent(row.before)}</td>
                          <td className={`${tdCls} text-right font-semibold text-[#0b1c30] tabular-nums`}>{fmtPercent(after)}</td>
                        </tr>
                      );
                    })}
                    {previewRows.length === 0 && (
                      <tr>
                        <td className={tdCls} colSpan={3}>
                          No category rates yet — set a global default or a category rate first.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <p className="border-t border-[#F1F5F9] px-3 py-1.5 text-[10px] text-[#94A3B8]">
                Shown for up to 60 leaf categories. On a {currency(PREVIEW_BASE)} delivery the commission is the after-rate percentage.
              </p>
            </Card>

            <Card
              title="Category overrides"
              subtitle="A per-category discount replaces the badge default for that exact category. History is kept."
              flush
            >
              <div className="flex flex-wrap items-end gap-1.5 px-4 py-3">
                <label className="min-w-[150px] flex-1 text-[11px] font-semibold text-[#475569]">
                  Category
                  <select
                    value={overrideCategory}
                    onChange={(e) => setOverrideCategory(e.target.value)}
                    className="mt-1 h-9 w-full rounded border border-[#CBD5E1] bg-white px-2.5 text-[13px] font-normal text-[#0b1c30] outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
                  >
                    <option value="">Select category…</option>
                    {allCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.path}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="w-36 text-[11px] font-semibold text-[#475569]">
                  Type
                  <select
                    value={overrideType}
                    onChange={(e) => setOverrideType(e.target.value as BadgeDiscountType)}
                    className="mt-1 h-9 w-full rounded border border-[#CBD5E1] bg-white px-2 text-[12px] font-normal text-[#0b1c30] outline-none focus:border-primary"
                  >
                    <option value="FIXED_POINTS">Same amount off</option>
                    <option value="PERCENT">Percent off the rate</option>
                  </select>
                </label>
                <label className="w-20 text-[11px] font-semibold text-[#475569]">
                  Value
                  <input
                    value={overrideValue}
                    onChange={(e) => setOverrideValue(e.target.value)}
                    inputMode="decimal"
                    className={`mt-1 h-9 w-full rounded border bg-white px-2 text-[13px] font-normal text-[#0b1c30] outline-none focus:ring-2 focus:ring-primary/25 ${invalidOverride && overrideValue !== "" ? "border-[#FCA5A5]" : "border-[#CBD5E1] focus:border-primary"}`}
                  />
                </label>
                <Button onClick={addOverride} disabled={overrideState.isLoading}>Save</Button>
              </div>
              <div className="max-h-56 overflow-y-auto border-t border-[#F1F5F9]">
                {!rule || rule.overrides.length === 0 ? (
                  <p className="px-4 py-4 text-[11px] text-[#64748B]">No category overrides — every category uses the badge discount.</p>
                ) : (
                  <table className={tableCls}>
                    <tbody className="divide-y divide-[#F1F5F9]">
                      {rule.overrides.map((override) => {
                        const category = allCategories.find((c) => c.id === override.categoryId);
                        const base = category?.currentRate ?? globalDefault;
                        const after =
                          base === null || base === undefined
                            ? null
                            : rateAfterDiscount(base, override.discountType, override.discountValue);
                        return (
                          <tr key={override.id}>
                            <td className={tdCls}>
                              <span className="block max-w-[220px] truncate" title={override.categoryPath}>
                                {override.categoryPath}
                              </span>
                            </td>
                            <td className={`${tdCls} text-right font-semibold text-[#0b1c30] tabular-nums`}>
                              {discountSummary(override.discountType, override.discountValue)}
                            </td>
                            <td className={`${tdCls} text-right text-[#64748B] tabular-nums`}>
                              {after === null ? "—" : fmtPercent(after)}
                            </td>
                            <td className={`${tdCls} text-right`}>
                              <button
                                type="button"
                                onClick={() => resetOverride(override.categoryId)}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#64748B] hover:text-[#DC5252]"
                              >
                                <RotateCcw size={11} /> Reset
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </Card>
          </div>

          <Card
            title="Vendor assignment"
            subtitle="Assign or remove vendors one at a time; auto badges are refreshed by the daily job. Expiry is optional."
            flush
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
              <SearchBox value={searchInput} onChange={setSearchInput} placeholder="Search vendor" className="w-full max-w-xs" />
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#64748B]">
                <span>
                  <b className="text-[#0b1c30]">{eligibilitySummary?.assignedCount ?? 0}</b> assigned ·{" "}
                  <b className="text-[#0b1c30]">{eligibilitySummary?.eligibleCount ?? 0}</b> qualify now
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={recalculate}
                  disabled={!rule || rule.mode !== "AUTOMATIC" || recalcState.isLoading}
                >
                  <RefreshCw size={12} className={recalcState.isLoading ? "animate-spin" : ""} /> Sync auto
                </Button>
              </div>
            </div>
            <div className="max-h-80 overflow-y-auto border-t border-[#F1F5F9]">
              {eligibility.isLoading ? (
                <p className="px-4 py-6 text-center text-[11px] text-[#64748B]">Checking eligibility…</p>
              ) : eligibility.isError ? (
                <p className="px-4 py-6 text-center text-[11px] text-[#C03B3B]">Could not load eligibility.</p>
              ) : eligibilityRows.length === 0 ? (
                <p className="px-4 py-6 text-center text-[11px] text-[#64748B]">No vendors match this search.</p>
              ) : (
                <table className={tableCls}>
                  <thead className="sticky top-0 z-10">
                    <tr>
                      <th className={thCls}>Vendor</th>
                      <th className={thCls}>Mode</th>
                      <th className={thCls}>Eligible</th>
                      <th className={thCls}>Expires</th>
                      <th className={`${thCls} text-right`}>Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {eligibilityRows.map((row) => {
                      const expired = row.validTo ? new Date(row.validTo).getTime() < Date.now() : false;
                      return (
                        <tr key={row.vendorId} className={row.assigned ? "bg-primary-tint" : undefined}>
                          <td className={tdCls}>
                            <span className="font-semibold text-[#0b1c30]">{row.storeName}</span>
                            <span className="ml-2 text-[10px] text-[#94A3B8] tabular-nums">
                              {row.completedOrders} orders · ★ {Number(row.avgRating).toFixed(1)}
                            </span>
                          </td>
                          <td className={tdCls}>
                            {row.assigned ? (
                              <Badge tone="violet">{row.assignmentMode === "MANUAL" ? "Manual" : "Auto"}</Badge>
                            ) : (
                              <span className="text-[11px] text-[#94A3B8]">—</span>
                            )}
                          </td>
                          <td className={tdCls}>
                            <Badge tone={row.eligible ? "green" : "slate"}>{row.eligible ? "Yes" : "No"}</Badge>
                          </td>
                          <td className={tdCls}>
                            {row.assigned ? (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="date"
                                  value={row.validTo ? row.validTo.slice(0, 10) : ""}
                                  onChange={(e) => changeExpiry(row.vendorId, e.target.value)}
                                  disabled={expiryState.isLoading}
                                  aria-label={`Expiry for ${row.storeName}`}
                                  className="h-7 rounded border border-[#CBD5E1] bg-white px-1.5 text-[11px] text-[#0b1c30] outline-none focus:border-primary"
                                />
                                {expired && <Badge tone="red">Expired</Badge>}
                              </div>
                            ) : (
                              <span className="text-[11px] text-[#94A3B8]">—</span>
                            )}
                          </td>
                          <td className={`${tdCls} text-right`}>
                            {row.assigned ? (
                              <button
                                type="button"
                                onClick={() => removeOne(row.vendorId)}
                                disabled={unassignState.isLoading}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#64748B] hover:text-[#DC5252]"
                              >
                                <UserMinus size={11} /> Remove
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => assignOne(row.vendorId)}
                                disabled={assignState.isLoading}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
                              >
                                <UserPlus size={11} /> Assign
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
            {eligibility.data && (
              <div className="px-3 pb-2">
                <Pager page={page} pages={pages} onPage={setPage} total={eligibility.data.total} pageSize={PAGE_SIZE} />
              </div>
            )}
            <p className="flex items-center gap-1.5 border-t border-[#F1F5F9] px-4 py-1.5 text-[10px] text-[#94A3B8]">
              <CalendarClock size={11} />
              Expiry is informational for pricing today: the resolver applies the badge discount regardless of this date.
            </p>
          </Card>
        </div>
      )}

      <Modal
        open={createOpen}
        title="New badge"
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={createNewBadge} disabled={createState.isLoading} loading={createState.isLoading}>
              {createState.isLoading ? "Creating…" : "Create badge"}
            </Button>
          </>
        }
      >
        <label className="block text-[11px] font-semibold text-[#475569]">
          Name
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Platinum Vendor" className={`mt-1 ${inputCls}`} />
        </label>
        <label className="mt-3 block text-[11px] font-semibold text-[#475569]">
          Priority
          <input value={newPriority} onChange={(e) => setNewPriority(e.target.value)} inputMode="numeric" className={`mt-1 ${inputCls}`} />
        </label>
        <p className="mt-1 text-[10px] text-[#64748B]">
          Only orders the badge list and picks the winning rule inside one badge (higher number wins). It does not choose between badges.
        </p>
      </Modal>

      {historyOpen && selected && (
        <RateHistoryDrawer
          title={`${selected.name} — rate history`}
          badgeId={selected.id}
          onClose={() => setHistoryOpen(false)}
        />
      )}
    </div>
  );
}
