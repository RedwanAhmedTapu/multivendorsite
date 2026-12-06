"use client";

// Vendor Rules tab, rebuilt on the Stitch payout console design language.
// Everything is wired to the existing rule endpoints: `GET /admin/payouts/rules`
// for the override rows, the global policy for the baseline, and per-vendor
// set-rule / hold / pause actions. Blank fields mean "inherit the platform
// default". No settlement rail or compliance engine is connected, so those
// slots stay muted instead of showing invented values.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  usePayoutPolicyQuery,
  usePayoutPreviewQuery,
  usePayoutRulesQuery,
  usePayoutSetRuleMutation,
  usePayoutVendorStateMutation,
  useSubsVendorSearchQuery,
  type PayoutPolicy,
  type PayoutRule,
} from "@/features/billingApi";
import { CYCLE_LABEL, WEEKDAYS, dateText, downloadBlob, taka } from "@/lib/billing/format";

const AVATAR = [
  "bg-primary text-on-primary",
  "bg-[#E9F8F0] text-[#12805A]",
  "bg-tertiary-container text-on-tertiary",
  "bg-rose-100 text-rose-800",
  "bg-amber-100 text-amber-900",
  "bg-surface-container text-primary",
];
const PAGE_SIZES = [8, 15, 50];
const DEFAULT_POLICY: PayoutPolicy = {
  cycle: "WEEKLY", weekday: 1, monthDays: [], customIntervalDays: null, anchorDate: null, minThreshold: "0",
  settlementDelayDays: 0, refundWindowDays: 0, autoPropose: false, requireApproval: true, holdAll: false,
};

const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "VN";
const errText = (e: unknown) =>
  (e as { data?: { message?: string } })?.data?.message ?? (e as { message?: string })?.message ?? "Something went wrong.";
const parseDays = (text: string) =>
  text.split(/[,\s]+/).map((t) => Number(t)).filter((n) => Number.isInteger(n) && n >= 1 && n <= 31).slice(0, 4);
const isHeld = (r: PayoutRule | null | undefined) => !!r?.holdUntil && new Date(r.holdUntil) > new Date();
const hasSchedule = (r: PayoutRule) =>
  Boolean(r.cycle) || r.weekday !== null || r.monthDays.length > 0 || r.customIntervalDays !== null;
const hasAnyOverride = (r: PayoutRule | null | undefined) =>
  !!r && (hasSchedule(r) || Boolean(r.minThreshold) || r.settlementDelayDays !== null);

function useDebounced<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

function baselineCycle(p: PayoutPolicy) {
  if (p.cycle === "CUSTOM") return `Every ${p.customIntervalDays ?? "—"} days`;
  if (p.cycle === "MONTHLY" || p.cycle === "QUARTERLY") return `${CYCLE_LABEL[p.cycle]} · day ${(p.monthDays.length ? p.monthDays : [1]).join(", ")}`;
  return `${CYCLE_LABEL[p.cycle]} · ${WEEKDAYS[p.weekday] ?? "—"}`;
}
function ruleCycle(r: PayoutRule) {
  switch (r.cycle) {
    case "WEEKLY": return `Weekly · ${WEEKDAYS[r.weekday ?? 0]}`;
    case "BIWEEKLY": return `Every 2 weeks · ${WEEKDAYS[r.weekday ?? 0]}`;
    case "MONTHLY": return `Monthly · day ${r.monthDays.join(", ")}`;
    case "QUARTERLY": return `Quarterly · day ${r.monthDays[0] ?? 1}`;
    case "CUSTOM": return `Every ${r.customIntervalDays ?? "—"} days`;
    default: return "Platform default";
  }
}

type Target = { vendorId: string; storeName: string };
type Ask = { vendorId: string; storeName: string; action: "hold" | "pause" };
type Form = {
  cycle: string; weekday: string; monthDays: string; interval: string; anchor: string;
  min: string; delay: string; note: string;
};

const EMPTY_FORM: Form = { cycle: "", weekday: "", monthDays: "", interval: "", anchor: "", min: "", delay: "", note: "" };
const seed = (r: PayoutRule | null): Form =>
  r
    ? {
        cycle: r.cycle ?? "",
        weekday: r.weekday === null ? "" : String(r.weekday),
        monthDays: r.monthDays.join(", "),
        interval: r.customIntervalDays === null ? "" : String(r.customIntervalDays),
        anchor: r.anchorDate ? r.anchorDate.slice(0, 10) : "",
        min: r.minThreshold === null ? "" : String(Number(r.minThreshold)),
        delay: r.settlementDelayDays === null ? "" : String(r.settlementDelayDays),
        note: r.note ?? "",
      }
    : EMPTY_FORM;

export function RulesScreen() {
  const { data: rulesRes, isFetching } = usePayoutRulesQuery();
  const { data: policyRes } = usePayoutPolicyQuery();
  const { data: previewRes } = usePayoutPreviewQuery({ onlyDue: false });
  const [setRule, ruleState] = usePayoutSetRuleMutation();
  const [vendorState, stateState] = usePayoutVendorStateMutation();

  const rules = rulesRes?.data ?? [];
  const policy = policyRes?.data ?? DEFAULT_POLICY;
  const previewRows = previewRes?.data?.rows ?? [];
  const previewById = useMemo(() => new Map(previewRows.map((r) => [r.vendorId, r])), [previewRows]);

  const [query, setQuery] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [scheduleFilter, setScheduleFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [target, setTarget] = useState<Target | null>(null);
  const [form, setForm] = useState<Form>(EMPTY_FORM);
  const [picking, setPicking] = useState(false);
  const [pickQuery, setPickQuery] = useState("");
  const [pickVendor, setPickVendor] = useState<Target | null>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [askReason, setAskReason] = useState("");
  const [askUntil, setAskUntil] = useState("");
  const [askError, setAskError] = useState<string | null>(null);
  const [note, setNote] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const debouncedPick = useDebounced(pickQuery);
  const { data: vendorSearch, isFetching: searchBusy } = useSubsVendorSearchQuery(debouncedPick, { skip: debouncedPick.trim().length < 2 });

  const pausedCount = rules.filter((r) => r.paused).length;
  const heldCount = rules.filter(isHeld).length;
  const scheduleCount = rules.filter(hasSchedule).length;
  const minCount = rules.filter((r) => Boolean(r.minThreshold)).length;
  const delayCount = rules.filter((r) => r.settlementDelayDays !== null).length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rules.filter((r) => {
      const name = (r.vendor?.storeName ?? "").toLowerCase();
      if (q && !name.includes(q) && !(r.note ?? "").toLowerCase().includes(q)) return false;
      const held = isHeld(r);
      if (stateFilter === "active" && (r.paused || held)) return false;
      if (stateFilter === "paused" && !r.paused) return false;
      if (stateFilter === "held" && !held) return false;
      if (scheduleFilter === "override" && !hasAnyOverride(r)) return false;
      if (scheduleFilter === "platform" && hasAnyOverride(r)) return false;
      return true;
    });
  }, [rules, query, stateFilter, scheduleFilter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const visible = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const pages = useMemo(() => {
    const out: number[] = [];
    const start = Math.max(1, Math.min(safePage - 2, pageCount - 4));
    for (let i = start; i <= Math.min(pageCount, start + 4); i += 1) out.push(i);
    return out;
  }, [safePage, pageCount]);

  const existing = target ? rules.find((r) => r.vendorId === target.vendorId) ?? null : null;
  const previewRow = target ? previewById.get(target.vendorId) ?? null : null;

  const openEditor = (vendor: Target) => {
    const row = rules.find((r) => r.vendorId === vendor.vendorId) ?? null;
    setTarget(vendor);
    setForm(seed(row));
    setNote(null);
  };

  const saveRule = async () => {
    if (!target) return;
    const cycle = form.cycle;
    const monthDays =
      cycle === "MONTHLY" || cycle === "QUARTERLY" ? (parseDays(form.monthDays).length ? parseDays(form.monthDays) : [1])
      : cycle === "BIWEEKLY" ? (parseDays(form.monthDays).length ? parseDays(form.monthDays) : [1, 15])
      : [];
    setBusy(true);
    setNote(null);
    try {
      await setRule({
        vendorId: target.vendorId,
        cycle: cycle || null,
        weekday: cycle === "WEEKLY" || cycle === "BIWEEKLY" ? (form.weekday === "" ? null : Number(form.weekday)) : null,
        monthDays,
        customIntervalDays: cycle === "CUSTOM" ? Math.min(365, Math.max(1, Number(form.interval) || 7)) : null,
        anchorDate: cycle === "CUSTOM" ? form.anchor || new Date().toISOString().slice(0, 10) : null,
        minThreshold: form.min === "" ? null : String(Math.max(0, Number(form.min) || 0)),
        settlementDelayDays: form.delay === "" ? null : Math.min(365, Math.max(0, Number(form.delay) || 0)),
        note: form.note.trim(),
      }).unwrap();
      setNote({ tone: "ok", text: `${target.storeName}: rule saved.` });
      setTarget(null);
    } catch (e) {
      setNote({ tone: "err", text: errText(e) });
    } finally {
      setBusy(false);
    }
  };

  const clearOverrides = async () => {
    if (!target) return;
    setBusy(true);
    setNote(null);
    try {
      await setRule({
        vendorId: target.vendorId, cycle: null, weekday: null, monthDays: [], customIntervalDays: null,
        anchorDate: null, minThreshold: null, settlementDelayDays: null, note: "",
      }).unwrap();
      setNote({ tone: "ok", text: `${target.storeName}: back on the platform schedule.` });
      setTarget(null);
    } catch (e) {
      setNote({ tone: "err", text: errText(e) });
    } finally {
      setBusy(false);
    }
  };

  const applyState = async (vendorId: string, action: "hold" | "release" | "pause" | "resume", reason?: string, until?: string) => {
    setBusy(true);
    setNote(null);
    try {
      await vendorState({ vendorId, action, reason, until }).unwrap();
      setNote({ tone: "ok", text: action === "hold" ? "Payouts held." : action === "pause" ? "Payouts paused." : action === "release" ? "Hold released." : "Payouts resumed." });
      setAsk(null);
    } catch (e) {
      setNote({ tone: "err", text: errText(e) });
    } finally {
      setBusy(false);
    }
  };

  const openAsk = (vendorId: string, storeName: string, action: "hold" | "pause") => {
    setAsk({ vendorId, storeName, action });
    setAskReason("");
    setAskUntil("");
    setAskError(null);
  };

  const exportCsv = () => {
    const head = ["Vendor ID", "Store", "Cycle", "Weekday", "Month days", "Custom interval", "Minimum", "Settlement delay", "Paused", "Hold until", "Note"];
    const lines = filtered.map((r) => [
      r.vendorId, r.vendor?.storeName ?? "", r.cycle ?? "", r.weekday === null ? "" : String(r.weekday),
      r.monthDays.join(" "), r.customIntervalDays === null ? "" : String(r.customIntervalDays),
      r.minThreshold ?? "", r.settlementDelayDays === null ? "" : String(r.settlementDelayDays),
      r.paused ? "Yes" : "No", r.holdUntil ?? "", r.note ?? "",
    ]);
    const csv = [head, ...lines].map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), "vendor-payout-rules.csv");
  };

  return (
    <>
      <div className="flex flex-col w-full space-y-space-lg">

        <div className="bg-surface-container-low p-space-md rounded-xl border border-surface-container flex flex-col md:flex-row md:items-center justify-between gap-space-md shadow-sm">
          <div className="flex items-start gap-space-md">
            <div className="w-9 h-9 rounded-lg bg-surface-container-highest text-primary flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
              <span className="material-symbols-outlined text-[20px]">policy</span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-space-sm flex-wrap">
                <span className="font-label-lg text-label-lg font-bold text-on-surface">Vendor Rule Scope</span>
                <span className="font-code-sm text-[10px] px-2 py-0.5 rounded bg-surface-container text-secondary font-bold uppercase tracking-wider">Circular compliance — Not enabled</span>
                <span className="font-code-sm text-xs px-2 py-0.5 rounded bg-primary-fixed text-primary font-semibold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary"></span>
                  {rules.length} vendor r{rules.length === 1 ? "ule" : "ules"} on file
                </span>
              </div>
              <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5 max-w-4xl">
                Per-vendor overrides change the cadence, minimum payout and settlement delay for verified online marketplace orders only. In-store POS sales are self-settled at the counter and are excluded from every rule here.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end md:self-center font-code-sm text-xs text-secondary bg-surface-container-lowest px-3 py-1.5 rounded-lg border border-surface-container">
            <span className="material-symbols-outlined text-[16px] text-secondary">verified</span>
            <span>Settlement rail — Not enabled</span>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-space-sm flex-wrap">
              <h1 className="font-headline-md text-headline-md text-on-surface font-bold tracking-tight">Vendor Rules &amp; Schedule Overrides</h1>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-fixed font-code-sm text-code-sm">
                <span className="w-2 h-2 rounded-full bg-primary"></span>
                <span className="font-bold">{scheduleCount + minCount + delayCount} active overrides</span>
                <span className="text-on-secondary-container font-medium">• Baseline: {baselineCycle(policy)}</span>
              </div>
            </div>
            <p className="font-body-md text-body-md text-secondary">
              Anything left blank on a vendor inherits the platform baseline configured under Cycle Settings. Overrides win over the baseline for that vendor only.
            </p>
          </div>

          <div className="flex items-center gap-space-sm shrink-0 flex-wrap">
            <Link
              className="h-9 px-3.5 py-1.5 rounded-lg bg-surface-container text-on-surface font-label-md text-label-md font-semibold hover:bg-surface-container-high transition-colors flex items-center gap-1.5 shadow-sm"
              href="/admin-dashboard/payouts?tab=settings"
            >
              <span className="material-symbols-outlined text-[16px] text-primary">settings_suggest</span>
              <span>Cycle Settings</span>
            </Link>
            <button
              className="h-9 px-3.5 py-1.5 rounded-lg bg-surface-container text-on-surface font-label-md text-label-md font-semibold hover:bg-surface-container-high transition-colors flex items-center gap-1.5 shadow-sm"
              onClick={exportCsv}
            >
              <span className="material-symbols-outlined text-[16px]">download</span>
              <span>Export CSV</span>
            </button>
            <button
              className="h-9 px-4 py-1.5 rounded-lg bg-primary-container text-on-primary font-label-md text-label-md font-semibold hover:bg-primary transition-all flex items-center gap-1.5 shadow-md hover:shadow-lg active:scale-95"
              onClick={() => { setPicking(true); setPickVendor(null); setPickQuery(""); }}
            >
              <span className="material-symbols-outlined text-[16px]">add</span>
              <span>Add Vendor Rule</span>
            </button>
          </div>
        </div>

        {note && (
          <div className={`px-space-md py-space-sm rounded-lg border font-body-sm text-body-sm ${note.tone === "ok" ? "bg-[#E9F8F0] border-[#A7E3C7] text-[#12805A]" : "bg-error-container border-error/30 text-on-error-container"}`}>
            {note.text}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-space-md">
          <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm border border-surface-container/60 flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <span className="font-code-sm text-[11px] uppercase tracking-wider text-secondary font-semibold">Vendors with Rules</span>
              <div className="w-7 h-7 rounded bg-surface-container-low text-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-[16px]">list_alt</span>
              </div>
            </div>
            <div className="mt-2">
              <div className="font-headline-sm text-headline-sm font-bold text-on-surface font-code-md">{rules.length}</div>
              <div className="font-body-sm text-body-sm text-secondary mt-0.5">Rows carrying any override or state</div>
            </div>
            <div className="mt-3 pt-2 border-t border-surface-container-low flex items-center justify-between text-[11px] font-code-sm text-secondary">
              <span>Shared baseline</span>
              <span className="font-semibold text-on-surface">{CYCLE_LABEL[policy.cycle]}</span>
            </div>
          </div>

          <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm border border-surface-container/60 flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <span className="font-code-sm text-[11px] uppercase tracking-wider text-secondary font-semibold">Schedule Overrides</span>
              <div className="w-7 h-7 rounded bg-primary-fixed text-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-[16px]">calendar_month</span>
              </div>
            </div>
            <div className="mt-2">
              <div className="font-headline-sm text-headline-sm font-bold text-primary font-code-md">{scheduleCount}</div>
              <div className="font-body-sm text-body-sm text-secondary mt-0.5">Custom cadence on file</div>
            </div>
            <div className="mt-3 pt-2 border-t border-surface-container-low flex items-center justify-between text-[11px] font-code-sm text-secondary">
              <span>Cadence</span>
              <span className="font-semibold text-on-surface text-right">Cycle · days</span>
            </div>
          </div>

          <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm border border-surface-container/60 flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <span className="font-code-sm text-[11px] uppercase tracking-wider text-secondary font-semibold">Minimum Overrides</span>
              <div className="w-7 h-7 rounded bg-tertiary-fixed text-tertiary flex items-center justify-center">
                <span className="material-symbols-outlined text-[16px]">toll</span>
              </div>
            </div>
            <div className="mt-2">
              <div className="font-headline-sm text-headline-sm font-bold text-on-surface font-code-md">{minCount}</div>
              <div className="font-body-sm text-body-sm text-secondary mt-0.5">Vendors above the platform floor</div>
            </div>
            <div className="mt-3 pt-2 border-t border-surface-container-low flex items-center justify-between text-[11px] font-code-sm text-secondary">
              <span>Baseline floor</span>
              <span className="font-semibold text-on-surface">{taka(policy.minThreshold)}</span>
            </div>
          </div>

          <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm border border-surface-container/60 flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <span className="font-code-sm text-[11px] uppercase tracking-wider text-secondary font-semibold">Delay Overrides</span>
              <div className="w-7 h-7 rounded bg-surface-container-high text-on-surface flex items-center justify-center">
                <span className="material-symbols-outlined text-[16px]">hourglass_top</span>
              </div>
            </div>
            <div className="mt-2">
              <div className="font-headline-sm text-headline-sm font-bold text-on-surface font-code-md">{delayCount}</div>
              <div className="font-body-sm text-body-sm text-secondary mt-0.5">Custom settlement buffers</div>
            </div>
            <div className="mt-3 pt-2 border-t border-surface-container-low flex items-center justify-between text-[11px] font-code-sm text-secondary">
              <span>Baseline buffer</span>
              <span className="font-semibold text-on-surface">D+{policy.settlementDelayDays}</span>
            </div>
          </div>

          <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm border border-surface-container/60 flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <span className="font-code-sm text-[11px] uppercase tracking-wider text-secondary font-semibold">Paused</span>
              <div className="w-7 h-7 rounded bg-amber-50 text-amber-700 flex items-center justify-center">
                <span className="material-symbols-outlined text-[16px]">pause_circle</span>
              </div>
            </div>
            <div className="mt-2">
              <div className="font-headline-sm text-headline-sm font-bold text-amber-800 font-code-md">{pausedCount}</div>
              <div className="font-body-sm text-body-sm text-secondary mt-0.5">Stopped until resumed</div>
            </div>
            <div className="mt-3 pt-2 border-t border-surface-container-low flex items-center justify-between text-[11px] font-code-sm text-secondary">
              <span>Balance impact</span>
              <span className="font-semibold text-secondary">Untouched</span>
            </div>
          </div>

          <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm border border-surface-container/60 flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <span className="font-code-sm text-[11px] uppercase tracking-wider text-secondary font-semibold">On Hold</span>
              <div className="w-7 h-7 rounded bg-rose-50 text-rose-700 flex items-center justify-center">
                <span className="material-symbols-outlined text-[16px]">front_hand</span>
              </div>
            </div>
            <div className="mt-2">
              <div className="font-headline-sm text-headline-sm font-bold text-rose-700 font-code-md">{heldCount}</div>
              <div className="font-body-sm text-body-sm text-secondary mt-0.5">Held until a date or released</div>
            </div>
            <div className="mt-3 pt-2 border-t border-surface-container-low flex items-center justify-between text-[11px] font-code-sm text-secondary">
              <span>Nearest release</span>
              <span className="font-semibold text-rose-700">
                {heldCount ? dateText(rules.filter(isHeld).map((r) => r.holdUntil!).sort()[0]) : "—"}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm border border-surface-container/60">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm pb-space-sm border-b border-surface-container">
            <div className="flex items-center gap-space-sm">
              <div className="w-8 h-8 rounded-lg bg-primary-container text-on-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-[18px]">tune</span>
              </div>
              <div>
                <h2 className="font-headline-sm text-headline-sm font-bold text-on-surface">Platform Baseline Reference</h2>
                <p className="font-body-sm text-body-sm text-secondary">Every blank rule field falls back to these platform values.</p>
              </div>
            </div>
            <Link className="h-8 px-3 rounded-lg bg-surface-container text-on-surface font-label-sm text-label-sm font-semibold hover:bg-surface-container-high transition-colors flex items-center gap-1" href="/admin-dashboard/payouts?tab=settings">
              <span className="material-symbols-outlined text-[15px]">edit</span>
              <span>Edit Baseline</span>
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-space-sm pt-space-sm">
            <div className="p-space-sm rounded-lg bg-surface-container-low border border-surface-container/80">
              <span className="font-code-sm text-[10px] uppercase tracking-wider text-secondary font-semibold">Master Cadence</span>
              <div className="font-label-lg text-label-lg font-bold text-on-surface mt-0.5">{baselineCycle(policy)}</div>
            </div>
            <div className="p-space-sm rounded-lg bg-surface-container-low border border-surface-container/80">
              <span className="font-code-sm text-[10px] uppercase tracking-wider text-secondary font-semibold">Cutoff Weekday</span>
              <div className="font-label-lg text-label-lg font-bold text-on-surface mt-0.5">{WEEKDAYS[policy.weekday] ?? "—"}</div>
            </div>
            <div className="p-space-sm rounded-lg bg-surface-container-low border border-surface-container/80">
              <span className="font-code-sm text-[10px] uppercase tracking-wider text-secondary font-semibold">Minimum Payout</span>
              <div className="font-label-lg text-label-lg font-bold text-on-surface mt-0.5 font-code-md">{taka(policy.minThreshold)}</div>
            </div>
            <div className="p-space-sm rounded-lg bg-surface-container-low border border-surface-container/80">
              <span className="font-code-sm text-[10px] uppercase tracking-wider text-secondary font-semibold">Settlement Delay</span>
              <div className="font-label-lg text-label-lg font-bold text-on-surface mt-0.5">D+{policy.settlementDelayDays} days</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-space-md items-start">
          <div className="xl:col-span-8 bg-surface-container-lowest rounded-xl shadow-sm border border-surface-container/60 overflow-hidden flex flex-col">
            <div className="p-space-md bg-surface-container-lowest border-b border-surface-container space-y-space-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-headline-sm text-headline-sm font-bold text-on-surface">Vendor Rule Directory</h3>
                    <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface font-code-sm text-code-sm font-bold">{filtered.length} of {rules.length}</span>
                  </div>
                  <p className="font-body-sm text-body-sm text-secondary">Edit a rule on the right, or hold and pause payouts without touching the balance.</p>
                </div>
                <div className="flex items-center gap-space-xs">
                  <span className="font-code-sm text-code-sm text-secondary">{isFetching ? "Refreshing…" : "Live from the payout ledger"}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-2 border-t border-surface-container/60">
                <div className="relative flex items-center">
                  <span className="material-symbols-outlined absolute left-2.5 text-secondary text-[16px]">search</span>
                  <input
                    className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-surface-container-low font-body-sm text-body-sm text-on-surface placeholder:text-secondary focus:outline-none focus:ring-1 focus:ring-primary"
                    placeholder="Search vendor or note..."
                    type="text"
                    value={query}
                    onChange={(e) => { setQuery(e.target.value); setPage(1); }}
                  />
                </div>
                <select
                  className="h-8 px-2 rounded-lg bg-surface-container-low text-on-surface font-body-sm text-body-sm border-0 focus:ring-1 focus:ring-primary"
                  value={stateFilter}
                  onChange={(e) => { setStateFilter(e.target.value); setPage(1); }}
                >
                  <option value="">State: All</option>
                  <option value="active">Active only</option>
                  <option value="paused">Paused</option>
                  <option value="held">On hold</option>
                </select>
                <select
                  className="h-8 px-2 rounded-lg bg-surface-container-low text-on-surface font-body-sm text-body-sm border-0 focus:ring-1 focus:ring-primary"
                  value={scheduleFilter}
                  onChange={(e) => { setScheduleFilter(e.target.value); setPage(1); }}
                >
                  <option value="">Overrides: All rules</option>
                  <option value="override">Has any override</option>
                  <option value="platform">Platform default only</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left font-body-md text-body-md">
                <thead>
                  <tr className="bg-surface-container-low text-secondary font-code-sm text-code-sm uppercase tracking-wider h-10 border-b border-surface-container whitespace-nowrap">
                    <th className="px-space-md py-2 font-medium">Merchant &amp; Note</th>
                    <th className="px-space-md py-2 font-medium">Assigned Schedule</th>
                    <th className="px-space-md py-2 font-medium text-right">Min. Payout</th>
                    <th className="px-space-md py-2 font-medium">Delay</th>
                    <th className="px-space-md py-2 font-medium text-center">State</th>
                    <th className="px-space-md py-2 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-container">
                  {visible.map((r, i) => {
                    const held = isHeld(r);
                    const overridden = hasAnyOverride(r);
                    const rowHue = held || r.paused
                      ? "bg-rose-50/40 hover:bg-rose-50/70"
                      : overridden
                        ? "bg-primary/5 hover:bg-primary/10"
                        : "hover:bg-surface-container-low/50";
                    const index = (safePage - 1) * pageSize + i;
                    return (
                      <tr key={r.vendorId} className={`${rowHue} transition-colors`}>
                        <td className="px-space-md py-3">
                          <div className="flex items-center gap-space-sm">
                            <div className={`w-9 h-9 rounded-lg flex items-center justify-center font-bold text-xs font-code-md shadow-sm ${AVATAR[index % AVATAR.length]}`}>
                              {initials(r.vendor?.storeName ?? "Vendor")}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-label-md text-label-md font-bold text-on-surface truncate max-w-[170px]" title={r.vendor?.storeName ?? ""}>{r.vendor?.storeName ?? "—"}</span>
                                <span className={`px-1.5 py-0.2 rounded font-code-sm text-[10px] font-bold ${overridden ? "bg-primary-fixed text-primary" : "bg-surface-container text-secondary"}`}>
                                  {overridden ? "CUSTOM" : "PLATFORM"}
                                </span>
                              </div>
                              <div className="font-code-sm text-xs text-secondary truncate max-w-[200px]" title={r.vendorId}>{r.note || r.vendorId}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-space-md py-3">
                          <span className={`font-code-sm text-xs font-bold px-2 py-0.5 rounded w-max inline-block ${r.cycle ? "bg-primary-fixed text-primary" : "bg-surface-container text-on-surface"}`}>
                            {ruleCycle(r)}
                          </span>
                          <span className="block font-code-sm text-[11px] text-secondary mt-0.5">
                            {r.cycle ? "Override active" : "Inherited from baseline"}
                          </span>
                        </td>
                        <td className="px-space-md py-3 text-right">
                          <span className="font-code-md text-xs font-bold text-on-surface">{r.minThreshold ? taka(r.minThreshold) : "Platform"}</span>
                          <span className="block font-code-sm text-[10px] text-secondary">{r.minThreshold ? "Override" : taka(policy.minThreshold)}</span>
                        </td>
                        <td className="px-space-md py-3">
                          <span className="font-code-sm text-xs font-semibold text-on-surface">{r.settlementDelayDays === null ? "Platform" : `${r.settlementDelayDays} days`}</span>
                          <span className="block font-code-sm text-[10px] text-secondary">{r.settlementDelayDays === null ? `D+${policy.settlementDelayDays}` : "Override"}</span>
                        </td>
                        <td className="px-space-md py-3 text-center">
                          <div className="flex flex-col items-center gap-0.5">
                            {r.paused && <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-code-sm text-[10px] font-bold">PAUSED</span>}
                            {held && <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-code-sm text-[10px] font-bold">HELD</span>}
                            {!r.paused && !held && <span className="px-1.5 py-0.5 rounded bg-[#E9F8F0] text-[#12805A] font-code-sm text-[10px] font-bold">ACTIVE</span>}
                            {(r.paused || held) && r.holdReason && (
                              <span className="font-code-sm text-[10px] text-secondary truncate max-w-[120px]" title={r.holdReason}>{r.holdReason}</span>
                            )}
                            {held && r.holdUntil && <span className="font-code-sm text-[10px] text-secondary">until {dateText(r.holdUntil)}</span>}
                          </div>
                        </td>
                        <td className="px-space-md py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              className={`h-7 px-2 rounded font-label-sm text-xs font-semibold transition-colors shadow-sm ${overridden ? "bg-primary text-on-primary hover:bg-primary-container" : "bg-surface-container text-on-surface hover:bg-surface-container-high"}`}
                              onClick={() => openEditor({ vendorId: r.vendorId, storeName: r.vendor?.storeName ?? "Vendor" })}
                              title="Edit rule"
                            >
                              Edit
                            </button>
                            {held ? (
                              <button className="h-7 w-7 rounded bg-[#E9F8F0] text-[#12805A] hover:bg-[#E9F8F0] transition-colors flex items-center justify-center" disabled={busy} onClick={() => applyState(r.vendorId, "release")} title="Release hold">
                                <span className="material-symbols-outlined text-[15px]">lock_open</span>
                              </button>
                            ) : (
                              <button className="h-7 w-7 rounded bg-surface-container text-secondary hover:text-on-surface transition-colors flex items-center justify-center" disabled={busy} onClick={() => openAsk(r.vendorId, r.vendor?.storeName ?? "Vendor", "hold")} title="Hold payouts">
                                <span className="material-symbols-outlined text-[15px]">lock</span>
                              </button>
                            )}
                            {r.paused ? (
                              <button className="h-7 w-7 rounded bg-[#E9F8F0] text-[#12805A] hover:bg-[#E9F8F0] transition-colors flex items-center justify-center" disabled={busy} onClick={() => applyState(r.vendorId, "resume")} title="Resume payouts">
                                <span className="material-symbols-outlined text-[15px]">play_arrow</span>
                              </button>
                            ) : (
                              <button className="h-7 w-7 rounded bg-surface-container text-secondary hover:text-on-surface transition-colors flex items-center justify-center" disabled={busy} onClick={() => openAsk(r.vendorId, r.vendor?.storeName ?? "Vendor", "pause")} title="Pause payouts">
                                <span className="material-symbols-outlined text-[15px]">pause</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {visible.length === 0 && (
                    <tr>
                      <td className="px-space-md py-10 text-center" colSpan={6}>
                        <div className="flex flex-col items-center gap-2">
                          <span className="material-symbols-outlined text-[28px] text-secondary">rule</span>
                          <span className="font-label-md text-label-md font-semibold text-on-surface">
                            {query || stateFilter || scheduleFilter ? "No rule matches these filters" : "Every vendor follows the platform schedule"}
                          </span>
                          <span className="font-body-sm text-body-sm text-secondary max-w-sm">
                            {query || stateFilter || scheduleFilter
                              ? "Clear the search and filters to list every rule."
                              : "Add a vendor rule to override the cadence, minimum payout or settlement delay."}
                          </span>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="p-space-md bg-surface-container-low border-t border-surface-container flex flex-col sm:flex-row items-center justify-between gap-space-sm font-body-sm text-body-sm text-secondary">
              <div className="flex items-center gap-2">
                <span>
                  Showing <strong>{filtered.length ? (safePage - 1) * pageSize + 1 : 0} to {Math.min(safePage * pageSize, filtered.length)}</strong> of {filtered.length} rules
                </span>
                <span className="text-secondary/40">•</span>
                <span className="flex items-center gap-1">
                  Rows per page:
                  <select
                    className="h-6 px-1.5 rounded bg-surface-container-lowest border border-surface-container text-xs font-semibold text-on-surface"
                    value={pageSize}
                    onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
                  >
                    {PAGE_SIZES.map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </span>
              </div>
              <div className="flex items-center gap-space-xs">
                <button
                  className="h-7 px-2.5 rounded bg-surface-container-lowest text-on-surface disabled:opacity-40 font-label-sm text-label-sm font-medium border border-surface-container shadow-sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage(safePage - 1)}
                >
                  Previous
                </button>
                <div className="flex items-center gap-1 px-1">
                  {pages.map((n) => (
                    <button
                      key={n}
                      className={`w-6 h-6 rounded font-code-sm text-xs font-bold flex items-center justify-center ${n === safePage ? "bg-primary text-on-primary" : "hover:bg-surface-container font-medium"}`}
                      onClick={() => setPage(n)}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <button
                  className="h-7 px-2.5 rounded bg-surface-container-lowest text-on-surface font-label-sm text-label-sm font-medium border border-surface-container shadow-sm hover:bg-surface-container transition-colors disabled:opacity-40"
                  disabled={safePage >= pageCount}
                  onClick={() => setPage(safePage + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </div>

          <div className="xl:col-span-4 bg-surface-container-lowest rounded-xl shadow-lg border-2 border-primary/20 p-space-md flex flex-col justify-between relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-primary to-primary-container"></div>
            {target ? (
              <div className="space-y-space-md">
                <div className="flex items-start justify-between pb-space-sm border-b border-surface-container">
                  <div className="flex items-center gap-space-sm">
                    <div className="w-10 h-10 rounded-lg bg-primary-container text-on-primary flex items-center justify-center font-bold text-sm shadow-sm">
                      {initials(target.storeName)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="font-headline-sm text-headline-sm font-bold text-on-surface truncate max-w-[170px]">{target.storeName}</h4>
                        <span className={`px-2 py-0.2 rounded font-code-sm text-[10px] font-bold ${hasAnyOverride(existing) ? "bg-primary-fixed text-primary" : "bg-surface-container text-secondary"}`}>
                          {hasAnyOverride(existing) ? "OVERRIDE" : "PLATFORM"}
                        </span>
                      </div>
                      <span className="font-code-sm text-xs text-secondary">{target.vendorId}</span>
                    </div>
                  </div>
                  <button className="p-1 rounded hover:bg-surface-container text-secondary hover:text-on-surface" onClick={() => setTarget(null)} title="Close">
                    <span className="material-symbols-outlined text-[18px]">close</span>
                  </button>
                </div>

                <div className="space-y-space-xs">
                  <label className="block font-code-sm text-[11px] uppercase tracking-wider text-secondary font-bold">Assigned Cycle</label>
                  <select
                    className="w-full h-9 px-3 rounded-lg bg-surface-container-low border border-surface-container text-on-surface font-body-sm text-body-sm focus:ring-1 focus:ring-primary focus:outline-none"
                    value={form.cycle}
                    onChange={(e) => setForm({ ...form, cycle: e.target.value })}
                  >
                    <option value="">Platform default ({baselineCycle(policy)})</option>
                    <option value="WEEKLY">Weekly (pick a weekday)</option>
                    <option value="BIWEEKLY">Bi-weekly (pick a weekday)</option>
                    <option value="MONTHLY">Monthly (pick days)</option>
                    <option value="QUARTERLY">Quarterly (pick a day)</option>
                    <option value="CUSTOM">Custom interval (days)</option>
                  </select>

                  {(form.cycle === "WEEKLY" || form.cycle === "BIWEEKLY") && (
                    <div>
                      <label className="block font-code-sm text-[10px] text-secondary uppercase mb-0.5 mt-1">Weekday</label>
                      <select
                        className="w-full h-8 px-2 rounded-lg bg-surface-container-low border border-surface-container text-on-surface font-body-sm text-body-sm focus:ring-1 focus:ring-primary"
                        value={form.weekday}
                        onChange={(e) => setForm({ ...form, weekday: e.target.value })}
                      >
                        <option value="">Platform ({WEEKDAYS[policy.weekday] ?? "—"})</option>
                        {WEEKDAYS.map((d, i) => (
                          <option key={d} value={i}>{d}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {(form.cycle === "MONTHLY" || form.cycle === "QUARTERLY") && (
                    <div>
                      <label className="block font-code-sm text-[10px] text-secondary uppercase mb-0.5 mt-1">Day(s) of month</label>
                      <input
                        className="w-full h-8 px-2 rounded-lg bg-surface-container-low border border-surface-container text-on-surface font-code-sm text-xs focus:ring-1 focus:ring-primary"
                        placeholder="e.g. 1, 15"
                        type="text"
                        value={form.monthDays}
                        onChange={(e) => setForm({ ...form, monthDays: e.target.value })}
                      />
                    </div>
                  )}

                  {form.cycle === "CUSTOM" && (
                    <div className="p-space-sm bg-surface-container-low rounded-lg p-2.5 border border-surface-container flex items-center justify-between gap-2 mt-1">
                      <span className="font-body-sm text-body-sm text-on-surface">Disburse every</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          className="w-16 h-8 text-center font-code-md text-sm font-bold bg-surface-container-lowest border border-surface-container rounded-md focus:ring-1 focus:ring-primary"
                          max={365}
                          min={1}
                          type="number"
                          value={form.interval}
                          onChange={(e) => setForm({ ...form, interval: e.target.value })}
                        />
                        <span className="font-body-sm text-body-sm text-secondary font-medium">Days</span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-space-sm">
                  <div>
                    <label className="block font-code-sm text-[11px] uppercase tracking-wider text-secondary font-bold mb-1">Minimum (BDT)</label>
                    <input
                      className="w-full h-8 px-2 font-code-md text-xs font-bold rounded-lg bg-surface-container-low border border-surface-container focus:ring-1 focus:ring-primary"
                      min={0}
                      placeholder={String(Number(policy.minThreshold))}
                      type="number"
                      value={form.min}
                      onChange={(e) => setForm({ ...form, min: e.target.value })}
                    />
                    <span className="font-code-sm text-[10px] text-secondary mt-0.5 block">Blank = {taka(policy.minThreshold)}</span>
                  </div>
                  <div>
                    <label className="block font-code-sm text-[11px] uppercase tracking-wider text-secondary font-bold mb-1">Settlement Delay</label>
                    <input
                      className="w-full h-8 px-2 font-code-md text-xs font-bold rounded-lg bg-surface-container-low border border-surface-container focus:ring-1 focus:ring-primary"
                      max={365}
                      min={0}
                      placeholder={String(policy.settlementDelayDays)}
                      type="number"
                      value={form.delay}
                      onChange={(e) => setForm({ ...form, delay: e.target.value })}
                    />
                    <span className="font-code-sm text-[10px] text-secondary mt-0.5 block">Blank = D+{policy.settlementDelayDays}</span>
                  </div>
                </div>

                <div>
                  <label className="block font-code-sm text-[11px] uppercase tracking-wider text-secondary font-bold mb-1">Internal Note</label>
                  <input
                    className="w-full h-8 px-2 rounded-lg bg-surface-container-low border border-surface-container text-on-surface font-body-sm text-body-sm focus:ring-1 focus:ring-primary"
                    placeholder="Why this vendor deviates"
                    type="text"
                    value={form.note}
                    onChange={(e) => setForm({ ...form, note: e.target.value })}
                  />
                </div>

                <div className="p-space-sm rounded-lg bg-primary/5 border border-primary/20 space-y-1">
                  <div className="flex items-center justify-between text-xs font-code-sm">
                    <span className="text-primary font-bold flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">calculate</span>
                      <span>Effective Schedule</span>
                    </span>
                    <span className="text-secondary font-semibold">{existing ? (isHeld(existing) ? "On hold" : existing.paused ? "Paused" : "Active") : "No rule yet"}</span>
                  </div>
                  <div className="font-label-md text-label-md font-bold text-on-surface">
                    Next payout: {existing && isHeld(existing) ? `Held until ${dateText(existing.holdUntil)}` : previewRow ? dateText(previewRow.nextPayoutDate) : "—"}
                  </div>
                  <p className="font-body-sm text-body-sm text-secondary text-xs">
                    {previewRow ? "From the live payout preview." : "Vendor has no payable balance right now."}
                  </p>
                </div>

                <div className="p-space-sm rounded-lg bg-surface-container-low border border-surface-container space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md font-semibold text-on-surface">Payout State</span>
                    <span className="font-code-sm text-[10px] text-secondary">{existing ? (existing.paused ? "PAUSED" : isHeld(existing) ? "HELD" : "ACTIVE") : "—"}</span>
                  </div>
                  {existing && (existing.paused || isHeld(existing)) ? (
                    <div className="flex items-center gap-2">
                      {existing.paused && (
                        <button className="h-8 flex-1 rounded-lg bg-[#E9F8F0] text-[#12805A] font-label-sm text-label-sm font-semibold hover:bg-[#E9F8F0]" disabled={busy} onClick={() => applyState(existing.vendorId, "resume")}>
                          Resume payouts
                        </button>
                      )}
                      {isHeld(existing) && (
                        <button className="h-8 flex-1 rounded-lg bg-[#E9F8F0] text-[#12805A] font-label-sm text-label-sm font-semibold hover:bg-[#E9F8F0]" disabled={busy} onClick={() => applyState(existing.vendorId, "release")}>
                          Release hold
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <button className="h-8 rounded-lg bg-amber-50 text-amber-900 font-label-sm text-label-sm font-semibold hover:bg-amber-100" disabled={busy} onClick={() => openAsk(target.vendorId, target.storeName, "hold")}>
                        Hold
                      </button>
                      <button className="h-8 rounded-lg bg-surface-container text-on-surface font-label-sm text-label-sm font-semibold hover:bg-surface-container-high" disabled={busy} onClick={() => openAsk(target.vendorId, target.storeName, "pause")}>
                        Pause
                      </button>
                    </div>
                  )}
                  {(existing?.paused || isHeld(existing)) && existing?.holdReason && (
                    <p className="font-code-sm text-[10px] text-secondary">{existing.holdReason}</p>
                  )}
                </div>

                <div className="p-space-xs px-space-sm rounded-lg bg-surface-container border border-surface-container flex items-center gap-2">
                  <span className="material-symbols-outlined text-secondary text-[18px]">info</span>
                  <span className="font-body-sm text-body-sm text-secondary text-xs">Blank fields inherit the platform baseline. Saving never moves money.</span>
                </div>

                <div className="pt-space-md mt-space-md border-t border-surface-container flex items-center justify-between gap-space-xs">
                  <button
                    className="h-8 px-2.5 rounded-lg bg-surface-container text-secondary font-label-sm text-label-sm hover:text-error hover:bg-error-container transition-colors flex items-center gap-1 disabled:opacity-60"
                    disabled={busy || !existing}
                    onClick={clearOverrides}
                    type="button"
                    title={existing ? "Clear every override for this vendor" : "No rule to clear"}
                  >
                    <span className="material-symbols-outlined text-[15px]">restart_alt</span>
                    <span>Reset to Platform</span>
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button className="h-8 px-3 rounded-lg bg-surface-container-high text-on-surface font-label-sm text-label-sm hover:bg-surface-container transition-colors" onClick={() => setTarget(null)} type="button">
                      Cancel
                    </button>
                    <button
                      className="h-8 px-3.5 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-semibold hover:bg-primary-container transition-colors shadow-sm disabled:opacity-60"
                      disabled={busy || ruleState.isLoading}
                      onClick={saveRule}
                      type="button"
                    >
                      Save Rule
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center text-center py-16 px-space-md">
                <div className="w-12 h-12 rounded-xl bg-surface-container text-secondary flex items-center justify-center mb-3">
                  <span className="material-symbols-outlined text-[22px]">rule</span>
                </div>
                <h4 className="font-headline-sm text-headline-sm font-bold text-on-surface">Vendor rule editor</h4>
                <p className="font-body-sm text-body-sm text-secondary mt-1 max-w-[260px]">
                  Pick <strong>Edit</strong> on a rule row, or add a new vendor rule, to change its cadence, minimum and settlement delay.
                </p>
                <button
                  className="mt-4 h-8 px-3 rounded-lg bg-surface-container text-on-surface font-label-sm text-label-sm font-semibold hover:bg-surface-container-high transition-colors flex items-center gap-1"
                  onClick={() => { setPicking(true); setPickVendor(null); setPickQuery(""); }}
                >
                  <span className="material-symbols-outlined text-[15px]">add</span>
                  <span>Add Vendor Rule</span>
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm border border-surface-container/60 flex flex-col md:flex-row md:items-center justify-between gap-space-md font-code-sm text-code-sm text-secondary">
          <div className="flex items-center gap-space-md flex-wrap">
            <div className="flex items-center gap-1.5">
              <span className="material-symbols-outlined text-primary text-[18px]">fingerprint</span>
              <span className="text-on-surface font-semibold">Rule Summary:</span>
              <span className="px-2 py-0.5 rounded bg-surface-container text-on-surface font-mono font-medium">{CYCLE_LABEL[policy.cycle]} · {scheduleCount + minCount + delayCount} overrides</span>
            </div>
            <span>•</span>
            <div className="flex items-center gap-1.5">
              <span className="text-on-surface">Paused:</span>
              <span className="font-semibold text-on-surface">{pausedCount}</span>
            </div>
            <span>•</span>
            <div>On hold: <strong className="text-on-surface">{heldCount}</strong></div>
          </div>
          <div className="flex items-center gap-space-sm shrink-0">
            <span>Rule revision tracking: <strong className="text-secondary">Not enabled</strong></span>
            <Link className="font-label-sm text-primary font-semibold hover:underline flex items-center gap-0.5" href="/admin-dashboard/payouts?tab=audit">
              <span>View Full Audit Log</span>
              <span className="material-symbols-outlined text-[13px]">arrow_outward</span>
            </Link>
          </div>
        </div>
      </div>

      {picking && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-on-surface/40 backdrop-blur-sm p-space-md">
          <div className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-surface-container bg-surface-container-lowest shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-surface-container px-space-md py-space-sm">
              <h3 className="font-headline-sm text-headline-sm font-bold text-on-surface">Add a vendor rule</h3>
              <button className="p-1 rounded hover:bg-surface-container text-secondary hover:text-on-surface" onClick={() => setPicking(false)} title="Close">
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-space-sm overflow-y-auto p-space-md">
              <div className="relative flex items-center">
                <span className="material-symbols-outlined absolute left-3 text-secondary text-[18px]">search</span>
                <input
                  autoFocus
                  className="w-full h-9 pl-9 pr-3 rounded-lg bg-surface-container-low font-body-sm text-body-sm text-on-surface placeholder:text-secondary focus:outline-none focus:ring-1 focus:ring-primary"
                  placeholder="Type at least 2 letters of the store name"
                  type="text"
                  value={pickQuery}
                  onChange={(e) => setPickQuery(e.target.value)}
                />
              </div>
              <div className="max-h-64 overflow-y-auto rounded-lg border border-surface-container divide-y divide-surface-container">
                {debouncedPick.trim().length < 2 && (
                  <p className="px-space-sm py-space-sm font-body-sm text-body-sm text-secondary">Start typing to search vendors.</p>
                )}
                {debouncedPick.trim().length >= 2 && searchBusy && (
                  <p className="px-space-sm py-space-sm font-body-sm text-body-sm text-secondary">Searching…</p>
                )}
                {debouncedPick.trim().length >= 2 && !searchBusy && (vendorSearch?.data ?? []).length === 0 && (
                  <p className="px-space-sm py-space-sm font-body-sm text-body-sm text-secondary">No vendor found.</p>
                )}
                {(vendorSearch?.data ?? []).map((v) => (
                  <button
                    key={v.id}
                    className={`w-full flex items-center justify-between gap-2 px-space-sm py-2 text-left hover:bg-surface-container-low transition-colors ${pickVendor?.vendorId === v.id ? "bg-primary/5" : ""}`}
                    onClick={() => setPickVendor({ vendorId: v.id, storeName: v.storeName ?? "Vendor" })}
                  >
                    <span className="min-w-0">
                      <span className="block font-label-md text-label-md font-semibold text-on-surface truncate">{v.storeName}</span>
                      <span className="block font-code-sm text-[10px] text-secondary truncate">{v.id}</span>
                    </span>
                    {pickVendor?.vendorId === v.id && <span className="material-symbols-outlined text-primary text-[16px]">check_circle</span>}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex shrink-0 items-center justify-between border-t border-surface-container px-space-md py-space-sm">
              <button className="h-8 px-3 rounded-lg bg-surface-container-high text-on-surface font-label-sm text-label-sm hover:bg-surface-container transition-colors" onClick={() => setPicking(false)}>
                Cancel
              </button>
              <button
                className="h-8 px-3.5 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-semibold hover:bg-primary-container transition-colors shadow-sm disabled:opacity-50"
                disabled={!pickVendor}
                onClick={() => {
                  if (!pickVendor) return;
                  setPicking(false);
                  openEditor(pickVendor);
                }}
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {ask && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-on-surface/40 backdrop-blur-sm p-space-md">
          <div className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-surface-container bg-surface-container-lowest shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-surface-container px-space-md py-space-sm">
              <h3 className="font-headline-sm text-headline-sm font-bold text-on-surface">
                {ask.action === "hold" ? "Hold payouts" : "Pause payouts"} — {ask.storeName}
              </h3>
              <button className="p-1 rounded hover:bg-surface-container text-secondary hover:text-on-surface" onClick={() => setAsk(null)} title="Close">
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-space-sm overflow-y-auto p-space-md">
              <p className="font-body-sm text-body-sm text-secondary">
                {ask.action === "hold"
                  ? "The balance stays untouched. The vendor is not paid until you release the hold or the date passes."
                  : "Payouts stop until you resume them. The balance is untouched and no money moves."}
              </p>
              {ask.action === "hold" && (
                <div>
                  <label className="block font-code-sm text-[11px] uppercase tracking-wider text-secondary font-bold mb-1">Hold until</label>
                  <input
                    className="w-full h-8 px-2 rounded-lg bg-surface-container-low border border-surface-container text-on-surface font-body-sm text-body-sm focus:ring-1 focus:ring-primary"
                    type="date"
                    value={askUntil}
                    onChange={(e) => setAskUntil(e.target.value)}
                  />
                  <span className="font-code-sm text-[10px] text-secondary mt-0.5 block">Leave empty to hold until you release it.</span>
                </div>
              )}
              <div>
                <label className="block font-code-sm text-[11px] uppercase tracking-wider text-secondary font-bold mb-1">Reason</label>
                <textarea
                  className="w-full h-16 resize-none px-2 py-1.5 rounded-lg bg-surface-container-low border border-surface-container text-on-surface font-body-sm text-body-sm focus:ring-1 focus:ring-primary"
                  placeholder="At least 5 characters; shown in the audit log"
                  value={askReason}
                  onChange={(e) => setAskReason(e.target.value)}
                />
              </div>
              {askError && (
                <div className="px-space-sm py-1.5 rounded-lg bg-error-container border border-error/30 text-on-error-container font-body-sm text-body-sm">{askError}</div>
              )}
            </div>
            <div className="flex shrink-0 items-center justify-between border-t border-surface-container px-space-md py-space-sm">
              <button className="h-8 px-3 rounded-lg bg-surface-container-high text-on-surface font-label-sm text-label-sm hover:bg-surface-container transition-colors" onClick={() => setAsk(null)}>
                Cancel
              </button>
              <button
                className="h-8 px-3.5 rounded-lg bg-error-container text-on-error-container font-label-sm text-label-sm font-semibold hover:bg-error hover:text-on-error transition-colors shadow-sm disabled:opacity-50"
                disabled={busy || askReason.trim().length < 5 || stateState.isLoading}
                onClick={() => {
                  if (!ask) return;
                  if (askReason.trim().length < 5) {
                    setAskError("A reason of at least 5 characters is required.");
                    return;
                  }
                  applyState(ask.vendorId, ask.action, askReason.trim(), askUntil ? new Date(`${askUntil}T23:59:59+06:00`).toISOString() : undefined);
                }}
              >
                {ask.action === "hold" ? "Hold payouts" : "Pause payouts"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
