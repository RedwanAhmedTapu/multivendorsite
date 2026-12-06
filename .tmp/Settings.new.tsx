"use client";

// Base markup generated from vendor_payouts_cycle_settings_vendor_schedules/code.html
// (Stitch), then hand-wired to the real payout policy / preview / per-vendor rule
// endpoints. Bank rails, weekend auto-routing and dry-run simulation keep their
// visual slots but read "Not enabled" because no such engine is connected.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  usePayoutOverviewQuery,
  usePayoutPolicyQuery,
  usePayoutPreviewQuery,
  usePayoutSetPolicyMutation,
  usePayoutSetRuleMutation,
  usePayoutVendorStateMutation,
  type PayoutPolicy,
  type PreviewRow,
} from "@/features/billingApi";
import { CYCLE_LABEL, WEEKDAYS, dateText, downloadBlob, taka, takaShort } from "@/lib/billing/format";

const AVATAR = [
  "bg-primary text-on-primary",
  "bg-emerald-100 text-emerald-800",
  "bg-tertiary-container text-on-tertiary",
  "bg-rose-100 text-rose-800",
  "bg-amber-100 text-amber-900",
  "bg-surface-container text-primary",
];
const PAGE_SIZES = [6, 15, 50];
const DEFAULT_POLICY: PayoutPolicy = {
  cycle: "WEEKLY", weekday: 1, monthDays: [], customIntervalDays: null, anchorDate: null, minThreshold: "0",
  settlementDelayDays: 0, refundWindowDays: 0, autoPropose: false, requireApproval: true, holdAll: false,
};

const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "VN";
const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
const errText = (e: unknown) =>
  (e as { data?: { message?: string } })?.data?.message ?? (e as { message?: string })?.message ?? "Something went wrong.";
const parseDays = (text: string) =>
  text.split(/[,\s]+/).map((t) => Number(t)).filter((n) => Number.isInteger(n) && n >= 1 && n <= 28).slice(0, 4);

function cycleText(r: PayoutPolicy) {
  if (r.cycle === "CUSTOM") return `Custom · every ${r.customIntervalDays ?? "—"} days`;
  if (r.cycle === "BIWEEKLY") return `Bi-Monthly (${(r.monthDays.length ? r.monthDays : [1, 15]).join(" & ")})`;
  if (r.cycle === "MONTHLY") return `Monthly (${(r.monthDays.length ? r.monthDays : [1]).join(", ")})`;
  return CYCLE_LABEL[r.cycle] ?? r.cycle;
}
const rowStatus = (r: PreviewRow) => (r.rule.paused ? "Paused" : r.rule.holdUntil ? "On Hold" : "Active");

type Drawer = {
  row: PreviewRow;
  mode: "inherit" | "custom";
  cycle: PayoutPolicy["cycle"];
  interval: number;
  monthDays: string;
  min: string;
  delay: number;
};

export function SettingsScreen() {
  const { data: policyRes } = usePayoutPolicyQuery();
  const { data: previewRes } = usePayoutPreviewQuery({ onlyDue: false });
  const { data: overviewRes } = usePayoutOverviewQuery();
  const [setPolicy] = usePayoutSetPolicyMutation();
  const [setRule] = usePayoutSetRuleMutation();
  const [vendorState] = usePayoutVendorStateMutation();

  const live = policyRes?.data;
  const overview = overviewRes?.data;
  const preview = previewRes?.data;
  const rows = preview?.rows ?? [];
  const totals = overview?.totals ?? preview?.totals;

  const [draft, setDraft] = useState<PayoutPolicy | null>(null);
  useEffect(() => {
    setDraft((d) => d ?? live ?? null);
  }, [live]);
  const p = draft ?? live ?? DEFAULT_POLICY;
  const set = (patch: Partial<PayoutPolicy>) => setDraft({ ...p, ...patch });

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [cycleFilter, setCycleFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [drawer, setDrawer] = useState<Drawer | null>(null);
  const [note, setNote] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const nextRun = overview?.nextPayoutDate ?? preview?.date ?? "";
  const customRows = rows.filter((r) => r.rule.overridden.length > 0);
  const heldRows = rows.filter((r) => r.rule.paused || !!r.rule.holdUntil);
  const heldBalance = heldRows.reduce((s, r) => s + Number(r.eligibility.balance), 0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      const st = rowStatus(r);
      if (q && !r.storeName.toLowerCase().includes(q) && !r.vendorId.toLowerCase().includes(q)) return false;
      if (statusFilter === "active" && st !== "Active") return false;
      if (statusFilter === "hold" && st === "Active") return false;
      if (cycleFilter === "custom" && r.rule.overridden.length === 0) return false;
      if (cycleFilter === "inherited" && r.rule.overridden.length > 0) return false;
      return true;
    });
  }, [rows, query, statusFilter, cycleFilter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const visible = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const pages = useMemo(() => {
    const out: number[] = [];
    const start = Math.max(1, Math.min(safePage - 2, pageCount - 4));
    for (let i = start; i <= Math.min(pageCount, start + 4); i += 1) out.push(i);
    return out;
  }, [safePage, pageCount]);

  const normalize = (base: PayoutPolicy): PayoutPolicy => {
    const out: PayoutPolicy = { ...base };
    if (out.cycle === "CUSTOM") {
      out.customIntervalDays = Math.min(365, Math.max(1, Number(out.customIntervalDays) || 7));
      out.anchorDate = out.anchorDate || new Date().toISOString().slice(0, 10);
    }
    if (out.cycle === "BIWEEKLY" || out.cycle === "MONTHLY") {
      const days = out.monthDays.filter((d) => d >= 1 && d <= 28);
      out.monthDays = days.length ? days.slice(0, 4) : out.cycle === "BIWEEKLY" ? [1, 15] : [1];
    }
    out.settlementDelayDays = Math.min(365, Math.max(0, Number(out.settlementDelayDays) || 0));
    out.refundWindowDays = Math.min(365, Math.max(0, Number(out.refundWindowDays) || 0));
    if (!Number.isFinite(Number(out.minThreshold)) || Number(out.minThreshold) < 0) out.minThreshold = "0";
    return out;
  };

  const saveGlobal = async () => {
    setBusy(true);
    setNote(null);
    try {
      const res = await setPolicy(normalize(p)).unwrap();
      setDraft(res.data);
      setNote({ tone: "ok", text: "Cycle configurations saved. Every vendor inherits this baseline unless overridden." });
    } catch (e) {
      setNote({ tone: "err", text: errText(e) });
    } finally {
      setBusy(false);
    }
  };

  const toggleHold = async () => {
    const next = !p.holdAll;
    if (next && !window.confirm("Pause every automated payout run platform-wide?")) return;
    setBusy(true);
    setNote(null);
    try {
      const res = await setPolicy({ ...normalize(p), holdAll: next }).unwrap();
      setDraft(res.data);
      setNote({ tone: "ok", text: next ? "Global hold applied. No payout batch will be proposed." : "Global hold released." });
    } catch (e) {
      setNote({ tone: "err", text: errText(e) });
    } finally {
      setBusy(false);
    }
  };

  const toggleVendor = async (r: PreviewRow) => {
    const action = r.rule.paused ? "resume" : r.rule.holdUntil ? "release" : "pause";
    setBusy(true);
    setNote(null);
    try {
      await vendorState({ vendorId: r.vendorId, action }).unwrap();
      setNote({ tone: "ok", text: `${r.storeName}: ${action === "pause" ? "payouts paused" : "payouts resumed"}.` });
    } catch (e) {
      setNote({ tone: "err", text: errText(e) });
    } finally {
      setBusy(false);
    }
  };

  const bulkHold = async () => {
    const targets = rows.filter((r) => selected.has(r.vendorId));
    if (!targets.length) return;
    const allHeld = targets.every((r) => r.rule.paused || !!r.rule.holdUntil);
    setBusy(true);
    setNote(null);
    try {
      for (const r of targets) {
        const action = allHeld ? (r.rule.paused ? "resume" : "release") : "pause";
        await vendorState({ vendorId: r.vendorId, action }).unwrap();
      }
      setSelected(new Set());
      setNote({ tone: "ok", text: allHeld ? `Released ${targets.length} vendors.` : `Paused ${targets.length} vendors.` });
    } catch (e) {
      setNote({ tone: "err", text: errText(e) });
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => {
    const head = ["Vendor ID", "Store", "Cycle", "Override", "Next payout", "Min payout", "Settlement delay", "Status"];
    const lines = filtered.map((r) => [
      r.vendorId, r.storeName, cycleText(r.rule), r.rule.overridden.length ? "Yes" : "No",
      dateText(r.nextPayoutDate), Number(r.rule.minThreshold).toFixed(2), String(r.rule.settlementDelayDays), rowStatus(r),
    ]);
    const csv = [head, ...lines].map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), "vendor-payout-cycles.csv");
  };

  const openDrawer = (r: PreviewRow) => {
    setDrawer({
      row: r,
      mode: r.rule.overridden.length > 0 ? "custom" : "inherit",
      cycle: r.rule.cycle,
      interval: r.rule.customIntervalDays ?? 7,
      monthDays: (r.rule.monthDays.length ? r.rule.monthDays : [1, 15]).join(", "),
      min: String(Number(r.rule.minThreshold)),
      delay: r.rule.settlementDelayDays,
    });
  };

  const saveOverride = async () => {
    if (!drawer) return;
    const { row } = drawer;
    const md = parseDays(drawer.monthDays);
    const body: Record<string, unknown> =
      drawer.mode === "inherit"
        ? { cycle: null, weekday: null, monthDays: [], customIntervalDays: null, anchorDate: null, minThreshold: null, settlementDelayDays: null }
        : {
            cycle: drawer.cycle,
            weekday: row.rule.weekday,
            monthDays:
              drawer.cycle === "BIWEEKLY" ? (md.length ? md : [1, 15])
              : drawer.cycle === "MONTHLY" ? (md.length ? md : [1])
              : [],
            customIntervalDays: drawer.cycle === "CUSTOM" ? Math.min(365, Math.max(1, Number(drawer.interval) || 7)) : null,
            anchorDate: drawer.cycle === "CUSTOM" ? row.rule.anchorDate ?? new Date().toISOString().slice(0, 10) : null,
            minThreshold: Number(drawer.min) >= 0 ? String(Number(drawer.min)) : null,
            settlementDelayDays: Math.min(365, Math.max(0, Number(drawer.delay) || 0)),
          };
    setBusy(true);
    setNote(null);
    try {
      await setRule({ vendorId: row.vendorId, ...body }).unwrap();
      setNote({
        tone: "ok",
        text: drawer.mode === "inherit" ? `${row.storeName} now inherits the platform baseline.` : `${row.storeName}: schedule override saved.`,
      });
      setDrawer(null);
    } catch (e) {
      setNote({ tone: "err", text: errText(e) });
    } finally {
      setBusy(false);
    }
  };

  const restoreDefaults = async () => {
    if (!drawer) return;
    setBusy(true);
    setNote(null);
    try {
      await setRule({
        vendorId: drawer.row.vendorId, cycle: null, weekday: null, monthDays: [], customIntervalDays: null,
        anchorDate: null, minThreshold: null, settlementDelayDays: null,
      }).unwrap();
      setNote({ tone: "ok", text: `${drawer.row.storeName}: back on platform defaults.` });
      setDrawer(null);
    } catch (e) {
      setNote({ tone: "err", text: errText(e) });
    } finally {
      setBusy(false);
    }
  };

  const toggleSelected = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <>
      <div className="flex flex-col w-full space-y-space-lg">

        <div className="bg-surface-container-low p-space-md rounded-xl border border-surface-container flex flex-col md:flex-row md:items-center justify-between gap-space-md shadow-sm">
          <div className="flex items-start gap-space-md">
            <div className="w-9 h-9 rounded-lg bg-surface-container-highest text-primary flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
              <span className="material-symbols-outlined text-[20px]">account_balance</span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-space-sm flex-wrap">
                <span className="font-label-lg text-label-lg font-bold text-on-surface">Bangladesh Bank Interbank Settlement Scope</span>
                <span className="font-code-sm text-[10px] px-2 py-0.5 rounded bg-surface-container text-secondary font-bold uppercase tracking-wider">Circular compliance — Not enabled</span>
                <span className={`font-code-sm text-xs px-2 py-0.5 rounded font-semibold flex items-center gap-1 ${p.holdAll ? "bg-rose-100 text-rose-800" : "bg-emerald-100 text-emerald-800"}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${p.holdAll ? "bg-rose-600" : "bg-emerald-600"}`}></span>
                  {p.holdAll ? "Global Hold Active" : "Auto-Disbursement On"}
                </span>
              </div>
              <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5 max-w-4xl">
                Settlement cycles and auto-clearing triggers apply strictly to verified online marketplace orders. Offline in-store POS retail sales are self-settled at merchant terminals and are excluded from multi-vendor clearing cycles.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end md:self-center font-code-sm text-xs text-secondary bg-surface-container-lowest px-3 py-1.5 rounded-lg border border-surface-container">
            <span className="material-symbols-outlined text-[16px] text-secondary">verified</span>
            <span>Clearing rail — Not enabled</span>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-space-sm flex-wrap">
              <h1 className="font-headline-md text-headline-md text-on-surface font-bold tracking-tight">Disbursement Cycle &amp; Schedule Configurations</h1>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-fixed font-code-sm text-code-sm">
                <span className={`w-2 h-2 rounded-full ${p.holdAll ? "bg-rose-600" : "bg-primary animate-pulse"}`}></span>
                <span className="font-bold">{p.holdAll ? "Auto-Scheduler: HELD" : "Auto-Scheduler: RUNNING"}</span>
                <span className="text-on-secondary-container font-medium">• Next Cycle: {nextRun ? dateText(nextRun) : "—"}</span>
              </div>
            </div>
            <p className="font-body-md text-body-md text-secondary">
              Centralized orchestration of automated disbursement cadences, banking transmission windows, escrow holding delays, and merchant-level schedule overrides.
            </p>
          </div>

          <div className="flex items-center gap-space-sm shrink-0 flex-wrap">
            <button
              className="h-9 px-3.5 py-1.5 rounded-lg bg-error-container text-on-error-container font-label-md text-label-md font-semibold hover:bg-error hover:text-on-error transition-all flex items-center gap-1.5 shadow-sm active:scale-95 disabled:opacity-60"
              disabled={busy}
              onClick={toggleHold}
              title={p.holdAll ? "Release the platform-wide payout hold" : "Halts all pending automated batch processing"}
            >
              <span className="material-symbols-outlined text-[16px]">{p.holdAll ? "play_circle" : "pause_circle"}</span>
              <span>{p.holdAll ? "Release Global Hold" : "Emergency Global Hold"}</span>
            </button>
            <button
              className="h-9 px-3.5 py-1.5 rounded-lg bg-surface-container text-on-surface font-label-md text-label-md font-semibold transition-colors flex items-center gap-1.5 shadow-sm opacity-60 cursor-not-allowed"
              disabled
              title="Not enabled — no settlement simulation engine is connected"
            >
              <span className="material-symbols-outlined text-[16px] text-secondary">play_arrow</span>
              <span>Simulate Next Run</span>
              <span className="font-code-sm text-[10px] uppercase tracking-wide text-secondary">Not enabled</span>
            </button>
            <button
              className="h-9 px-4 py-1.5 rounded-lg bg-primary-container text-on-primary font-label-md text-label-md font-semibold hover:bg-primary transition-all flex items-center gap-1.5 shadow-md hover:shadow-lg active:scale-95 disabled:opacity-60"
              disabled={busy || !draft}
              onClick={saveGlobal}
            >
              <span className="material-symbols-outlined text-[16px]">save</span>
              <span>Save Cycle Configurations</span>
            </button>
          </div>
        </div>

        {note && (
          <div className={`px-space-md py-space-sm rounded-lg border font-body-sm text-body-sm ${note.tone === "ok" ? "bg-emerald-50 border-emerald-200 text-emerald-900" : "bg-error-container border-error/30 text-on-error-container"}`}>
            {note.text}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-space-md">
          <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm border border-surface-container/60 flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <span className="font-code-sm text-[11px] uppercase tracking-wider text-secondary font-semibold">Total Vendor Payable</span>
              <div className="w-7 h-7 rounded bg-surface-container-low text-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-[16px]">account_balance_wallet</span>
              </div>
            </div>
            <div className="mt-2">
              <div className="font-headline-sm text-headline-sm font-bold text-on-surface font-code-md">{taka(totals?.balance)}</div>
              <div className="font-body-sm text-body-sm text-secondary mt-0.5">Across {totals?.vendors ?? rows.length} merchants with balance</div>
            </div>
            <div className="mt-3 pt-2 border-t border-surface-container-low flex items-center justify-between text-[11px] font-code-sm text-secondary">
              <span>Payable now</span>
              <span className="font-semibold text-on-surface">{taka(totals?.payableNow)}</span>
            </div>
          </div>

          <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm border border-surface-container/60 flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <span className="font-code-sm text-[11px] uppercase tracking-wider text-secondary font-semibold">Eligible for Payout</span>
              <div className="w-7 h-7 rounded bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <span className="material-symbols-outlined text-[16px]">check_circle</span>
              </div>
            </div>
            <div className="mt-2">
              <div className="font-headline-sm text-headline-sm font-bold text-emerald-800 font-code-md">{taka(totals?.payableNow)}</div>
              <div className="font-body-sm text-body-sm text-secondary mt-0.5">{totals?.payableVendors ?? 0} vendors ready</div>
            </div>
            <div className="mt-3 pt-2 border-t border-surface-container-low flex items-center justify-between text-[11px] font-code-sm text-secondary">
              <span>Execution</span>
              <span className="font-semibold text-primary">{nextRun ? dateText(nextRun) : "—"}</span>
            </div>
          </div>

          <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm border border-surface-container/60 flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <span className="font-code-sm text-[11px] uppercase tracking-wider text-secondary font-semibold">Pending Payouts</span>
              <div className="w-7 h-7 rounded bg-amber-50 text-amber-700 flex items-center justify-center">
                <span className="material-symbols-outlined text-[16px]">pending_actions</span>
              </div>
            </div>
            <div className="mt-2">
              <div className="font-headline-sm text-headline-sm font-bold text-on-surface font-code-md">{taka(totals?.inOpenBatches)}</div>
              <div className="font-body-sm text-body-sm text-secondary mt-0.5">{overview?.totals?.openBatches ?? 0} open batches · {overview?.totals?.heldItems ?? 0} held items</div>
            </div>
            <div className="mt-3 pt-2 border-t border-surface-container-low flex items-center justify-between text-[11px] font-code-sm text-secondary">
              <span>Rail status</span>
              <span className="font-semibold text-secondary">Not enabled</span>
            </div>
          </div>

          <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm border border-surface-container/60 flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <span className="font-code-sm text-[11px] uppercase tracking-wider text-secondary font-semibold">Upcoming (Next 7D)</span>
              <div className="w-7 h-7 rounded bg-surface-container-low text-tertiary flex items-center justify-center">
                <span className="material-symbols-outlined text-[16px]">calendar_view_week</span>
              </div>
            </div>
            <div className="mt-2">
              <div className="font-headline-sm text-headline-sm font-bold text-secondary font-code-md">Not enabled</div>
              <div className="font-body-sm text-body-sm text-secondary mt-0.5">No forward cashflow projection</div>
            </div>
            <div className="mt-3 pt-2 border-t border-surface-container-low flex items-center justify-between text-[11px] font-code-sm text-secondary">
              <span>Projected cashflow</span>
              <span className="font-semibold text-secondary">Not enabled</span>
            </div>
          </div>

          <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm border border-surface-container/60 flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <span className="font-code-sm text-[11px] uppercase tracking-wider text-secondary font-semibold">Custom Cycles</span>
              <div className="w-7 h-7 rounded bg-secondary-container text-on-secondary-fixed flex items-center justify-center">
                <span className="material-symbols-outlined text-[16px]">tune</span>
              </div>
            </div>
            <div className="mt-2">
              <div className="font-headline-sm text-headline-sm font-bold text-on-surface font-code-md">{customRows.length} Vendors</div>
              <div className="font-body-sm text-body-sm text-secondary mt-0.5">Overriding global cadence</div>
            </div>
            <div className="mt-3 pt-2 border-t border-surface-container-low flex items-center justify-between text-[11px] font-code-sm text-secondary">
              <span>Override ratio</span>
              <span className="font-semibold text-primary">{pct(customRows.length, rows.length)}% of payable</span>
            </div>
          </div>

          <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm border border-surface-container/60 flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <span className="font-code-sm text-[11px] uppercase tracking-wider text-secondary font-semibold">Vendors on Hold</span>
              <div className="w-7 h-7 rounded bg-rose-50 text-rose-700 flex items-center justify-center">
                <span className="material-symbols-outlined text-[16px]">front_hand</span>
              </div>
            </div>
            <div className="mt-2">
              <div className="font-headline-sm text-headline-sm font-bold text-rose-700 font-code-md">{heldRows.length} Vendors</div>
              <div className="font-body-sm text-body-sm text-secondary mt-0.5">Paused or on hold</div>
            </div>
            <div className="mt-3 pt-2 border-t border-surface-container-low flex items-center justify-between text-[11px] font-code-sm text-secondary">
              <span>Frozen balance</span>
              <span className="font-semibold text-rose-700">{taka(heldBalance)}</span>
            </div>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm border border-surface-container/60 space-y-space-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm pb-space-sm border-b border-surface-container">
            <div className="flex items-center gap-space-sm">
              <div className="w-8 h-8 rounded-lg bg-primary-container text-on-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-[18px]">settings_suggest</span>
              </div>
              <div>
                <h2 className="font-headline-sm text-headline-sm font-bold text-on-surface">Global Payout Settings (Platform Master Baseline)</h2>
                <p className="font-body-sm text-body-sm text-secondary">These default parameters apply automatically to all active merchants unless explicitly overridden at the vendor profile level.</p>
              </div>
            </div>
            <div className="flex items-center gap-space-xs">
              <button
                className="h-8 px-3 rounded-lg bg-surface-container text-secondary font-label-sm text-label-sm font-semibold flex items-center gap-1 opacity-60 cursor-not-allowed"
                disabled
                title="Not enabled — no dry-run engine is connected"
              >
                <span className="material-symbols-outlined text-[15px]">science</span>
                <span>Dry Run — Not enabled</span>
              </button>
              <button
                className="h-8 px-3 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-semibold hover:bg-primary-container transition-colors flex items-center gap-1 disabled:opacity-60"
                disabled={!live}
                onClick={() => setDraft(live ?? null)}
              >
                <span className="material-symbols-outlined text-[15px]">edit</span>
                <span>Reset Edits</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-space-md">
            <div className="p-space-md rounded-lg bg-surface-container-low border border-surface-container/80 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-code-sm text-code-sm uppercase tracking-wider text-secondary font-semibold">Master Frequency</span>
                  <span className="px-2 py-0.5 rounded bg-surface-container-high text-primary font-code-sm text-xs font-bold">{CYCLE_LABEL[p.cycle]}</span>
                </div>
                <div className="font-label-lg text-label-lg font-bold text-on-surface mt-1">{cycleText(p)}</div>
                <p className="font-body-sm text-body-sm text-secondary mt-1 text-xs">Standard platform payout cadence for all newly onboarded general merchants.</p>
              </div>
              <div className="mt-3">
                <label className="block font-code-sm text-[11px] text-secondary uppercase mb-1">Cadence Mode</label>
                <select
                  className="w-full h-8 px-2 rounded bg-surface-container-lowest border border-surface-container text-on-surface font-label-sm text-label-sm focus:ring-1 focus:ring-primary focus:outline-none"
                  value={p.cycle}
                  onChange={(e) => set({ cycle: e.target.value as PayoutPolicy["cycle"] })}
                >
                  <option value="WEEKLY">Weekly (D-7 Standard)</option>
                  <option value="BIWEEKLY">Biweekly (1st &amp; 15th)</option>
                  <option value="MONTHLY">Monthly</option>
                  <option value="QUARTERLY">Quarterly</option>
                  <option value="CUSTOM">Custom Cadence</option>
                </select>
              </div>
            </div>

            <div className="p-space-md rounded-lg bg-surface-container-low border border-surface-container/80 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-code-sm text-code-sm uppercase tracking-wider text-secondary font-semibold">Processing Cutoff</span>
                  <span className="material-symbols-outlined text-secondary text-[16px]">alarm</span>
                </div>
                <div className="font-label-lg text-label-lg font-bold text-on-surface mt-1">{WEEKDAYS[p.weekday] ?? "—"} snapshot day</div>
                <p className="font-body-sm text-body-sm text-secondary mt-1 text-xs">Snapshot time when pending order balances lock and convert into disbursement batches.</p>
              </div>
              <div className="mt-3">
                <label className="block font-code-sm text-[11px] text-secondary uppercase mb-1">Cutoff weekday</label>
                <select
                  className="w-full h-8 px-2 rounded bg-surface-container-lowest border border-surface-container text-on-surface font-label-sm text-label-sm focus:ring-1 focus:ring-primary focus:outline-none"
                  value={p.weekday}
                  onChange={(e) => set({ weekday: Number(e.target.value) })}
                >
                  {WEEKDAYS.map((d, i) => (
                    <option key={d} value={i}>{d}</option>
                  ))}
                </select>
                <div className="flex items-center justify-between pt-2 mt-1 border-t border-surface-container">
                  <span className="font-code-sm text-code-sm text-secondary">Bank transmission</span>
                  <span className="font-code-sm text-code-sm font-semibold text-secondary">Not enabled</span>
                </div>
              </div>
            </div>

            <div className="p-space-md rounded-lg bg-surface-container-low border border-surface-container/80 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-code-sm text-code-sm uppercase tracking-wider text-secondary font-semibold">Escrow &amp; Return Buffer</span>
                  <span className="material-symbols-outlined text-secondary text-[16px]">hourglass_top</span>
                </div>
                <div className="font-label-lg text-label-lg font-bold text-on-surface mt-1">{p.settlementDelayDays} Days Settlement / {p.refundWindowDays}D Reserve</div>
                <p className="font-body-sm text-body-sm text-secondary mt-1 text-xs">Post-delivery customer acceptance escrow with a rolling return claim buffer.</p>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-code-sm text-[10px] text-secondary uppercase mb-0.5">Settlement (days)</label>
                  <input
                    className="w-full h-8 px-2 rounded bg-surface-container-lowest border border-surface-container text-on-surface font-code-sm text-xs font-bold focus:ring-1 focus:ring-primary"
                    min={0}
                    max={365}
                    type="number"
                    value={p.settlementDelayDays}
                    onChange={(e) => set({ settlementDelayDays: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="block font-code-sm text-[10px] text-secondary uppercase mb-0.5">Return (days)</label>
                  <input
                    className="w-full h-8 px-2 rounded bg-surface-container-lowest border border-surface-container text-on-surface font-code-sm text-xs font-bold focus:ring-1 focus:ring-primary"
                    min={0}
                    max={365}
                    type="number"
                    value={p.refundWindowDays}
                    onChange={(e) => set({ refundWindowDays: Number(e.target.value) })}
                  />
                </div>
                <div className="col-span-2 flex items-center justify-between pt-1">
                  <span className="font-code-sm text-code-sm text-secondary">Return safety ratio</span>
                  <span className="font-code-sm text-code-sm font-semibold text-secondary">Not enabled</span>
                </div>
              </div>
            </div>

            <div className="p-space-md rounded-lg bg-surface-container-low border border-surface-container/80 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-code-sm text-code-sm uppercase tracking-wider text-secondary font-semibold">Min. Payout Amount</span>
                  <span className="material-symbols-outlined text-secondary text-[16px]">toll</span>
                </div>
                <div className="font-label-lg text-label-lg font-bold text-on-surface mt-1 font-code-md">{taka(p.minThreshold)} BDT</div>
                <p className="font-body-sm text-body-sm text-secondary mt-1 text-xs">Balances below the minimum roll over to the subsequent cycle automatically.</p>
              </div>
              <div className="mt-3">
                <label className="block font-code-sm text-[11px] text-secondary uppercase mb-1">Minimum (BDT)</label>
                <input
                  className="w-full h-8 px-2 rounded bg-surface-container-lowest border border-surface-container text-on-surface font-code-sm text-xs font-bold focus:ring-1 focus:ring-primary"
                  min={0}
                  type="number"
                  value={p.minThreshold}
                  onChange={(e) => set({ minThreshold: e.target.value })}
                />
                <div className="flex items-center justify-between pt-2 mt-1 border-t border-surface-container">
                  <span className="font-code-sm text-code-sm text-secondary">Rollover fee</span>
                  <span className="font-code-sm text-code-sm font-semibold text-secondary">Not enabled</span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-space-sm pt-space-xs font-body-sm text-body-sm">
            <button
              className="flex items-center justify-between p-space-sm rounded-lg bg-surface-container/50 border border-surface-container text-left"
              onClick={() => set({ autoPropose: !p.autoPropose })}
              type="button"
            >
              <div className="flex items-center gap-space-xs">
                <span className="material-symbols-outlined text-emerald-600 text-[18px]">verified</span>
                <div>
                  <span className="font-label-md text-label-md font-semibold text-on-surface">Auto-Batch Generation</span>
                  <span className="text-xs text-secondary block">Propose a batch on the snapshot day</span>
                </div>
              </div>
              <span className={`px-2 py-0.5 rounded font-code-sm text-xs font-bold ${p.autoPropose ? "bg-emerald-100 text-emerald-800" : "bg-surface-container-high text-secondary"}`}>
                {p.autoPropose ? "ENABLED" : "OFF"}
              </span>
            </button>
            <button
              className="flex items-center justify-between p-space-sm rounded-lg bg-surface-container/50 border border-surface-container text-left"
              onClick={() => set({ requireApproval: !p.requireApproval })}
              type="button"
            >
              <div className="flex items-center gap-space-xs">
                <span className="material-symbols-outlined text-primary text-[18px]">fingerprint</span>
                <div>
                  <span className="font-label-md text-label-md font-semibold text-on-surface">Manual Approval Guard</span>
                  <span className="text-xs text-secondary block">Batches need an admin approval before export</span>
                </div>
              </div>
              <span className={`px-2 py-0.5 rounded font-code-sm text-xs font-bold ${p.requireApproval ? "bg-primary-container text-on-primary" : "bg-surface-container-high text-secondary"}`}>
                {p.requireApproval ? "REQUIRED" : "OPTIONAL"}
              </span>
            </button>
            <div className="flex items-center justify-between p-space-sm rounded-lg bg-surface-container/50 border border-surface-container">
              <div className="flex items-center gap-space-xs">
                <span className="material-symbols-outlined text-secondary text-[18px]">emergency</span>
                <div>
                  <span className="font-label-md text-label-md font-semibold text-on-surface">Circuit Breaker Tripwire</span>
                  <span className="text-xs text-secondary block">Halt on oversized cycle or dispute spike</span>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded bg-surface-container text-secondary font-code-sm text-xs font-bold">Not enabled</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-md">
          <div className="lg:col-span-8 bg-surface-container-low border border-surface-container rounded-xl p-space-md flex flex-col justify-between shadow-sm">
            <div className="flex items-start gap-space-md">
              <div className="w-8 h-8 rounded-lg bg-surface-container-high text-secondary flex items-center justify-center shrink-0 mt-0.5">
                <span className="material-symbols-outlined text-[20px]">warning</span>
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-label-lg text-label-lg font-bold text-on-surface">Schedule Conflict Routing: Not enabled</span>
                  <span className="font-code-sm text-xs px-2 py-0.5 rounded bg-surface-container-high text-secondary font-semibold">Not enabled</span>
                </div>
                <p className="font-body-sm text-body-sm text-secondary mt-1">
                  Weekend and banking-holiday auto-routing is not connected. Cycles land on exactly the dates their policy computes; nothing is rolled forward automatically.
                </p>
              </div>
            </div>
            <div className="mt-3 pt-2 border-t border-surface-container flex items-center justify-between text-xs text-secondary">
              <span className="font-code-sm">Rule applied: none</span>
              <Link className="font-semibold text-primary hover:underline flex items-center gap-1" href="/admin-dashboard/payouts?tab=audit">
                <span>View payout audit</span>
                <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-4 bg-surface-container-lowest border border-surface-container rounded-xl p-space-md flex flex-col justify-between shadow-sm">
            <div className="flex items-center justify-between pb-1 border-b border-surface-container">
              <div className="flex items-center gap-1.5 font-label-md text-label-md font-bold text-on-surface">
                <span className="material-symbols-outlined text-[16px] text-primary">calendar_month</span>
                <span>Settlement Timeline</span>
              </div>
              <span className="font-code-sm text-[10px] uppercase font-bold text-secondary">{customRows.length} overrides</span>
            </div>
            <div className="grid grid-cols-4 gap-2 my-2">
              <div className="p-2 rounded-lg bg-primary-container/10 border border-primary/20 text-center">
                <span className="block font-code-sm text-[10px] text-primary font-bold">TODAY</span>
                <span className="block font-headline-sm text-sm font-bold text-primary truncate">{dateText(new Date().toISOString())}</span>
                <span className="block font-code-sm text-[9px] text-on-surface font-semibold">{WEEKDAYS[p.weekday]?.slice(0, 3) ?? "—"} cutoff</span>
              </div>
              <div className="p-2 rounded-lg bg-secondary-container/50 border border-secondary-container text-center">
                <span className="block font-code-sm text-[10px] text-on-secondary-fixed font-bold">NEXT RUN</span>
                <span className="block font-headline-sm text-sm font-bold text-on-secondary-fixed truncate">{nextRun ? dateText(nextRun) : "—"}</span>
                <span className="block font-code-sm text-[9px] text-secondary font-semibold">Scheduled</span>
              </div>
              <div className="p-2 rounded-lg bg-surface-container-low border border-surface-container text-center">
                <span className="block font-code-sm text-[10px] text-tertiary font-bold">REFUND</span>
                <span className="block font-headline-sm text-sm font-bold text-tertiary">{p.refundWindowDays}d</span>
                <span className="block font-code-sm text-[9px] text-secondary font-semibold">Window</span>
              </div>
              <div className="p-2 rounded-lg bg-surface-container text-center">
                <span className="block font-code-sm text-[10px] text-secondary font-bold">MIN</span>
                <span className="block font-headline-sm text-sm font-bold text-on-surface truncate">{takaShort(p.minThreshold)}</span>
                <span className="block font-code-sm text-[9px] text-secondary">Payout</span>
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] font-code-sm text-secondary pt-1 border-t border-surface-container">
              <span>Settlement delay: <strong>D+{p.settlementDelayDays}</strong></span>
              <span className="text-primary font-semibold">{CYCLE_LABEL[p.cycle]}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-space-md items-start">
          <div className="xl:col-span-8 bg-surface-container-lowest rounded-xl shadow-sm border border-surface-container/60 overflow-hidden flex flex-col">
            <div className="p-space-md bg-surface-container-lowest border-b border-surface-container space-y-space-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-headline-sm text-headline-sm font-bold text-on-surface">Vendor-wise Payout Cycle Management</h3>
                    <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface font-code-sm text-code-sm font-bold">{rows.length} Vendors</span>
                  </div>
                  <p className="font-body-sm text-body-sm text-secondary">Manage merchant cadence assignments, settlement buffers and payout pauses.</p>
                </div>

                <div className="flex items-center gap-space-xs flex-wrap">
                  <button
                    className="h-8 px-2.5 rounded-lg bg-surface-container text-secondary font-label-sm text-label-sm font-semibold flex items-center gap-1 shadow-sm opacity-60 cursor-not-allowed"
                    disabled
                    title="Not enabled — bulk reassignment is not connected"
                  >
                    <span className="material-symbols-outlined text-[15px]">low_priority</span>
                    <span>Bulk Reassign</span>
                  </button>
                  <button
                    className="h-8 px-2.5 rounded-lg bg-surface-container text-on-surface font-label-sm text-label-sm font-semibold hover:bg-surface-container-high transition-colors flex items-center gap-1 shadow-sm disabled:opacity-50"
                    disabled={busy || selected.size === 0}
                    onClick={bulkHold}
                    title="Pause selected vendors (or resume them if all are already held)"
                  >
                    <span className="material-symbols-outlined text-[15px]">pause</span>
                    <span>Bulk Hold / Release</span>
                  </button>
                  <button
                    className="h-8 px-2.5 rounded-lg bg-surface-container text-on-surface font-label-sm text-label-sm font-semibold hover:bg-surface-container-high transition-colors flex items-center gap-1 shadow-sm"
                    onClick={exportCsv}
                  >
                    <span className="material-symbols-outlined text-[15px]">download</span>
                    <span>Export CSV</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 pt-2 border-t border-surface-container/60">
                <div className="relative flex items-center">
                  <span className="material-symbols-outlined absolute left-2.5 text-secondary text-[16px]">search</span>
                  <input
                    className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-surface-container-low font-body-sm text-body-sm text-on-surface placeholder:text-secondary focus:outline-none focus:ring-1 focus:ring-primary"
                    placeholder="Search vendor, store ID..."
                    type="text"
                    value={query}
                    onChange={(e) => { setQuery(e.target.value); setPage(1); }}
                  />
                </div>

                <select
                  className="h-8 px-2 rounded-lg bg-surface-container-low text-on-surface font-body-sm text-body-sm border-0 focus:ring-1 focus:ring-primary"
                  value={statusFilter}
                  onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                >
                  <option value="">Status: All</option>
                  <option value="active">Active Only</option>
                  <option value="hold">Paused / On Hold</option>
                </select>

                <select
                  className="h-8 px-2 rounded-lg bg-surface-container-low text-on-surface font-body-sm text-body-sm border-0 focus:ring-1 focus:ring-primary"
                  value={cycleFilter}
                  onChange={(e) => { setCycleFilter(e.target.value); setPage(1); }}
                >
                  <option value="">Cycle: All Profiles</option>
                  <option value="custom">Custom Overrides ({customRows.length})</option>
                  <option value="inherited">Inherited Default</option>
                </select>

                <select
                  className="h-8 px-2 rounded-lg bg-surface-container-low text-secondary font-body-sm text-body-sm border-0 opacity-60 cursor-not-allowed"
                  disabled
                  title="Not enabled — no settlement rail is connected"
                >
                  <option>Rail: Not enabled</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left font-body-md text-body-md">
                <thead>
                  <tr className="bg-surface-container-low text-secondary font-code-sm text-code-sm uppercase tracking-wider h-10 border-b border-surface-container">
                    <th className="px-3 py-2 w-8"></th>
                    <th className="px-space-md py-2 font-medium">Merchant &amp; Store</th>
                    <th className="px-space-md py-2 font-medium">Assigned Cycle &amp; Interval</th>
                    <th className="px-space-md py-2 font-medium">Next Payout</th>
                    <th className="px-space-md py-2 font-medium">Min. Payout</th>
                    <th className="px-space-md py-2 font-medium">Delay Buffer</th>
                    <th className="px-space-md py-2 font-medium">Rail Channel</th>
                    <th className="px-space-md py-2 font-medium text-center">Status</th>
                    <th className="px-space-md py-2 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-container">
                  {visible.map((r, i) => {
                    const overridden = r.rule.overridden.length > 0;
                    const status = rowStatus(r);
                    const rowHue = status !== "Active"
                      ? "bg-rose-50/40 hover:bg-rose-50/70"
                      : overridden
                        ? "bg-primary/5 hover:bg-primary/10"
                        : "hover:bg-surface-container-low/50";
                    const index = (safePage - 1) * pageSize + i;
                    return (
                      <tr key={r.vendorId} className={`${rowHue} transition-colors`}>
                        <td className="px-3 py-3">
                          <input
                            className="rounded text-primary focus:ring-primary h-3.5 w-3.5"
                            type="checkbox"
                            checked={selected.has(r.vendorId)}
                            onChange={() => toggleSelected(r.vendorId)}
                          />
                        </td>
                        <td className="px-space-md py-3">
                          <div className="flex items-center gap-space-sm">
                            <div className={`w-9 h-9 rounded-lg flex items-center justify-center font-bold text-xs font-code-md shadow-sm ${AVATAR[index % AVATAR.length]}`}>
                              {initials(r.storeName)}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-label-md text-label-md font-bold text-on-surface truncate max-w-[180px]" title={r.storeName}>{r.storeName}</span>
                                <span className={`px-1.5 py-0.2 rounded font-code-sm text-[10px] font-bold ${overridden ? "bg-primary-fixed text-primary" : "bg-surface-container text-secondary"}`}>
                                  {overridden ? "CUSTOM" : "INHERIT"}
                                </span>
                              </div>
                              <div className="font-code-sm text-xs text-secondary truncate max-w-[200px]" title={r.vendorId}>{r.vendorId}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-space-md py-3">
                          <div className="inline-flex flex-col">
                            <span className={`font-code-sm text-xs font-bold px-2 py-0.5 rounded w-max ${overridden ? "bg-primary-fixed text-primary" : "bg-surface-container text-on-surface"}`}>
                              {cycleText(r.rule)}
                            </span>
                            <span className="font-code-sm text-[11px] text-secondary mt-0.5">{overridden ? "Override active" : "Inherited default"}</span>
                          </div>
                        </td>
                        <td className="px-space-md py-3">
                          {status === "Active" ? (
                            <>
                              <div className="font-label-md text-label-md text-on-surface font-semibold">{dateText(r.nextPayoutDate)}</div>
                              <div className="font-code-sm text-xs text-primary font-medium">Scheduled run</div>
                            </>
                          ) : (
                            <>
                              <div className="font-label-md text-label-md text-rose-700 font-bold flex items-center gap-1">
                                <span className="material-symbols-outlined text-[15px]">lock</span>
                                <span>{status}</span>
                              </div>
                              <div className="font-code-sm text-xs text-secondary truncate max-w-[160px]" title={r.rule.holdReason ?? undefined}>
                                {r.rule.holdReason ?? (r.rule.paused ? "Paused by admin" : "On hold")}
                              </div>
                            </>
                          )}
                        </td>
                        <td className="px-space-md py-3">
                          <span className="font-code-md text-xs font-bold text-on-surface">{taka(r.rule.minThreshold)}</span>
                          <span className="block font-code-sm text-[10px] text-secondary">{r.rule.overridden.includes("minThreshold") ? "Override" : "Global default"}</span>
                        </td>
                        <td className="px-space-md py-3">
                          <span className="font-code-sm text-xs font-semibold text-on-surface">{r.rule.settlementDelayDays} Days</span>
                          <span className="block font-code-sm text-[10px] text-secondary">{r.rule.overridden.includes("settlementDelayDays") ? "Override" : "Global default"}</span>
                        </td>
                        <td className="px-space-md py-3">
                          <div className="font-label-sm text-label-sm font-medium text-secondary">Settlement rail</div>
                          <div className="font-code-sm text-[11px] text-secondary">Not enabled</div>
                        </td>
                        <td className="px-space-md py-3 text-center">
                          <label className="relative inline-flex items-center cursor-pointer" title={status === "Active" ? "Pause payouts" : "Resume payouts"}>
                            <input
                              className="sr-only peer"
                              type="checkbox"
                              checked={status === "Active"}
                              disabled={busy}
                              onChange={() => toggleVendor(r)}
                            />
                            <div className="w-8 h-4 bg-surface-variant peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:border-surface peer-checked:bg-emerald-600 after:content-[''] after:absolute after:top-[1px] after:start-[1px] after:bg-surface-container-lowest after:rounded-full after:h-3.5 after:w-3.5 after:transition-all"></div>
                          </label>
                          <span className={`block font-code-sm text-[10px] font-bold uppercase ${status === "Active" ? "text-emerald-700" : "text-rose-700"}`}>{status}</span>
                        </td>
                        <td className="px-space-md py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              className={`h-7 px-2 rounded font-label-sm text-xs font-semibold transition-colors shadow-sm ${overridden ? "bg-primary text-on-primary hover:bg-primary-container" : "bg-surface-container text-on-surface hover:bg-surface-container-high"}`}
                              onClick={() => openDrawer(r)}
                              title="Edit schedule override"
                            >
                              Configure
                            </button>
                            <Link
                              className="h-7 w-7 rounded bg-surface-container text-secondary hover:text-on-surface transition-colors flex items-center justify-center"
                              href="/admin-dashboard/payouts?tab=audit"
                              title="Audit trail"
                            >
                              <span className="material-symbols-outlined text-[15px]">history</span>
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {visible.length === 0 && (
                    <tr>
                      <td className="px-space-md py-8 text-center text-secondary" colSpan={9}>
                        No vendors with a payable balance match these filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="p-space-md bg-surface-container-low border-t border-surface-container flex flex-col sm:flex-row items-center justify-between gap-space-sm font-body-sm text-body-sm text-secondary">
              <div className="flex items-center gap-2">
                <span>
                  Showing <strong>{filtered.length ? (safePage - 1) * pageSize + 1 : 0} to {Math.min(safePage * pageSize, filtered.length)}</strong> of {filtered.length} vendors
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
            {drawer ? (
              <div className="space-y-space-md">
                <div className="flex items-start justify-between pb-space-sm border-b border-surface-container">
                  <div className="flex items-center gap-space-sm">
                    <div className="w-10 h-10 rounded-lg bg-primary-container text-on-primary flex items-center justify-center font-bold text-sm shadow-sm">
                      {initials(drawer.row.storeName)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="font-headline-sm text-headline-sm font-bold text-on-surface truncate max-w-[180px]">{drawer.row.storeName}</h4>
                        <span className={`px-2 py-0.2 rounded font-code-sm text-[10px] font-bold ${drawer.mode === "custom" ? "bg-primary-fixed text-primary" : "bg-surface-container text-secondary"}`}>
                          {drawer.mode === "custom" ? "OVERRIDE" : "INHERIT"}
                        </span>
                      </div>
                      <span className="font-code-sm text-xs text-secondary">{drawer.row.vendorId} • {rowStatus(drawer.row)}</span>
                    </div>
                  </div>
                  <button
                    className="p-1 rounded hover:bg-surface-container text-secondary hover:text-on-surface"
                    onClick={() => setDrawer(null)}
                    title="Close"
                  >
                    <span className="material-symbols-outlined text-[18px]">close</span>
                  </button>
                </div>

                <div className="bg-surface-container-low p-space-sm rounded-lg border border-surface-container">
                  <label className="block font-code-sm text-[11px] uppercase tracking-wider text-secondary font-bold mb-1.5">Schedule Governance Mode</label>
                  <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-surface-container-high/60">
                    <button
                      className={`py-1.5 text-xs font-label-md rounded transition-colors text-center ${drawer.mode === "inherit" ? "bg-primary text-on-primary font-bold shadow-sm" : "font-medium text-secondary hover:text-on-surface"}`}
                      onClick={() => setDrawer({ ...drawer, mode: "inherit" })}
                      type="button"
                    >
                      Inherit Global Defaults
                    </button>
                    <button
                      className={`py-1.5 text-xs font-label-md rounded transition-colors text-center ${drawer.mode === "custom" ? "bg-primary text-on-primary font-bold shadow-sm" : "font-medium text-secondary hover:text-on-surface"}`}
                      onClick={() => setDrawer({ ...drawer, mode: "custom" })}
                      type="button"
                    >
                      Custom Override Active
                    </button>
                  </div>
                </div>

                <div className="space-y-space-xs">
                  <label className="block font-code-sm text-[11px] uppercase tracking-wider text-secondary font-bold">Disbursement Frequency</label>
                  <select
                    className="w-full h-9 px-3 rounded-lg bg-surface-container-low border border-surface-container text-on-surface font-body-sm text-body-sm focus:ring-1 focus:ring-primary focus:outline-none disabled:opacity-60"
                    disabled={drawer.mode === "inherit"}
                    value={drawer.cycle}
                    onChange={(e) => setDrawer({ ...drawer, cycle: e.target.value as PayoutPolicy["cycle"] })}
                  >
                    <option value="WEEKLY">Weekly</option>
                    <option value="BIWEEKLY">Bi-weekly (two days per month)</option>
                    <option value="MONTHLY">Monthly</option>
                    <option value="QUARTERLY">Quarterly</option>
                    <option value="CUSTOM">Custom interval (days)</option>
                  </select>

                  {drawer.mode === "custom" && drawer.cycle === "CUSTOM" && (
                    <div className="p-space-sm bg-surface-container-low rounded-lg p-2.5 border border-surface-container flex items-center justify-between gap-2 mt-1">
                      <span className="font-body-sm text-body-sm text-on-surface">Disburse automatically every</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          className="w-16 h-8 text-center font-code-md text-sm font-bold bg-surface-container-lowest border border-surface-container rounded-md focus:ring-1 focus:ring-primary"
                          max={365}
                          min={1}
                          type="number"
                          value={drawer.interval}
                          onChange={(e) => setDrawer({ ...drawer, interval: Number(e.target.value) })}
                        />
                        <span className="font-body-sm text-body-sm text-secondary font-medium">Days</span>
                      </div>
                    </div>
                  )}

                  {drawer.mode === "custom" && (drawer.cycle === "BIWEEKLY" || drawer.cycle === "MONTHLY") && (
                    <div className="p-space-sm bg-surface-container-low rounded-lg p-2.5 border border-surface-container flex items-center justify-between gap-2 mt-1">
                      <span className="font-body-sm text-body-sm text-on-surface">Days of the month</span>
                      <input
                        className="w-28 h-8 px-2 text-center font-code-md text-sm font-bold bg-surface-container-lowest border border-surface-container rounded-md focus:ring-1 focus:ring-primary"
                        placeholder="1, 15"
                        type="text"
                        value={drawer.monthDays}
                        onChange={(e) => setDrawer({ ...drawer, monthDays: e.target.value })}
                      />
                    </div>
                  )}
                </div>

                <div className="p-space-sm rounded-lg bg-primary/5 border border-primary/20 space-y-1">
                  <div className="flex items-center justify-between text-xs font-code-sm">
                    <span className="text-primary font-bold flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">calculate</span>
                      <span>Live Schedule Projection</span>
                    </span>
                    <span className="text-secondary font-semibold">{rowStatus(drawer.row)}</span>
                  </div>
                  <div className="font-label-md text-label-md font-bold text-on-surface">Next settlement: {dateText(drawer.row.nextPayoutDate)}</div>
                  <p className="font-body-sm text-body-sm text-secondary text-xs">
                    {drawer.mode === "custom"
                      ? `${cycleText({ ...drawer.row.rule, cycle: drawer.cycle, customIntervalDays: drawer.interval })} · D+${drawer.delay} settlement delay.`
                      : `Platform baseline ${cycleText(p)} · D+${p.settlementDelayDays} settlement delay.`}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-space-sm">
                  <div>
                    <label className="block font-code-sm text-[11px] uppercase tracking-wider text-secondary font-bold mb-1">Custom Minimum (BDT)</label>
                    <div className="relative">
                      <span className="absolute left-2.5 top-2 text-secondary font-code-sm text-xs">৳</span>
                      <input
                        className="w-full h-8 pl-6 pr-2 font-code-md text-xs font-bold rounded-lg bg-surface-container-low border border-surface-container focus:ring-1 focus:ring-primary disabled:opacity-60"
                        disabled={drawer.mode === "inherit"}
                        type="number"
                        min={0}
                        value={drawer.min}
                        onChange={(e) => setDrawer({ ...drawer, min: e.target.value })}
                      />
                    </div>
                    <span className="font-code-sm text-[10px] text-secondary mt-0.5 block">Global default: {taka(p.minThreshold)}</span>
                  </div>
                  <div>
                    <label className="block font-code-sm text-[11px] uppercase tracking-wider text-secondary font-bold mb-1">Settlement Delay</label>
                    <div className="relative">
                      <input
                        className="w-full h-8 px-2 font-code-md text-xs font-bold rounded-lg bg-surface-container-low border border-surface-container focus:ring-1 focus:ring-primary disabled:opacity-60"
                        disabled={drawer.mode === "inherit"}
                        type="number"
                        min={0}
                        max={365}
                        value={drawer.delay}
                        onChange={(e) => setDrawer({ ...drawer, delay: Number(e.target.value) })}
                      />
                    </div>
                    <span className="font-code-sm text-[10px] text-secondary mt-0.5 block">Global default: {p.settlementDelayDays} days</span>
                  </div>
                </div>

                <div>
                  <label className="block font-code-sm text-[11px] uppercase tracking-wider text-secondary font-bold mb-1">Disbursement Channel &amp; Account</label>
                  <select
                    className="w-full h-8 px-2 rounded-lg bg-surface-container-low border border-surface-container text-secondary font-body-sm text-body-sm opacity-60 cursor-not-allowed"
                    disabled
                    title="Not enabled — no payout account is attached to this preview"
                  >
                    <option>Not enabled — no settlement rail connected</option>
                  </select>
                </div>

                <div className="p-space-xs px-space-sm rounded-lg bg-emerald-50 border border-emerald-200 flex items-center gap-2">
                  <span className="material-symbols-outlined text-emerald-700 text-[18px]">verified</span>
                  <span className="font-body-sm text-body-sm text-emerald-900 text-xs font-medium">Changes apply on save. Batches already in flight keep their snapshot.</span>
                </div>

                <div className="pt-space-md mt-space-md border-t border-surface-container flex items-center justify-between gap-space-xs">
                  <button
                    className="h-8 px-2.5 rounded-lg bg-surface-container text-secondary font-label-sm text-label-sm hover:text-error hover:bg-error-container transition-colors flex items-center gap-1 disabled:opacity-60"
                    disabled={busy}
                    onClick={restoreDefaults}
                    type="button"
                  >
                    <span className="material-symbols-outlined text-[15px]">restart_alt</span>
                    <span>Restore Defaults</span>
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      className="h-8 px-3 rounded-lg bg-surface-container-high text-on-surface font-label-sm text-label-sm hover:bg-surface-container transition-colors"
                      onClick={() => setDrawer(null)}
                      type="button"
                    >
                      Cancel
                    </button>
                    <button
                      className="h-8 px-3.5 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-semibold hover:bg-primary-container transition-colors shadow-sm disabled:opacity-60"
                      disabled={busy}
                      onClick={saveOverride}
                      type="button"
                    >
                      Save Override
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center text-center py-16 px-space-md">
                <div className="w-12 h-12 rounded-xl bg-surface-container text-secondary flex items-center justify-center mb-3">
                  <span className="material-symbols-outlined text-[22px]">tune</span>
                </div>
                <h4 className="font-headline-sm text-headline-sm font-bold text-on-surface">Vendor schedule drawer</h4>
                <p className="font-body-sm text-body-sm text-secondary mt-1 max-w-[260px]">
                  Pick <strong>Configure</strong> on a vendor row to edit its cadence, settlement buffer and payout pause.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm border border-surface-container/60 flex flex-col md:flex-row md:items-center justify-between gap-space-md font-code-sm text-code-sm text-secondary">
          <div className="flex items-center gap-space-md flex-wrap">
            <div className="flex items-center gap-1.5">
              <span className="material-symbols-outlined text-primary text-[18px]">fingerprint</span>
              <span className="text-on-surface font-semibold">Config Signature:</span>
              <span className="px-2 py-0.5 rounded bg-surface-container text-on-surface font-mono font-medium">{CYCLE_LABEL[p.cycle]} · {WEEKDAYS[p.weekday] ?? "—"} · D+{p.settlementDelayDays}</span>
            </div>
            <span>•</span>
            <div className="flex items-center gap-1.5">
              <span className="text-on-surface">Source:</span>
              <span className="font-semibold text-on-surface">Live platform policy</span>
            </div>
            <span>•</span>
            <div>Overrides: <strong className="text-on-surface">{customRows.length} vendors</strong></div>
          </div>
          <div className="flex items-center gap-space-sm shrink-0">
            <span>Revision tracking: <strong className="text-secondary">Not enabled</strong></span>
            <Link className="font-label-sm text-primary font-semibold hover:underline flex items-center gap-0.5" href="/admin-dashboard/payouts?tab=audit">
              <span>View Full Audit Log</span>
              <span className="material-symbols-outlined text-[13px]">arrow_outward</span>
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
