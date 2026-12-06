"use client";

// Base markup from vendor_payouts_overview/code.html (Stitch); values are wired
// to the payout API. Anything the backend does not track keeps its slot and
// shows a muted "Not enabled" instead of an invented number.
import { useState } from "react";
import Link from "next/link";
import {
  usePayoutBatchesQuery,
  usePayoutOverviewQuery,
  usePayoutPreviewQuery,
} from "@/features/billingApi";

const DAY = 86_400_000;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const OPEN_STATUSES = ["DRAFT", "PENDING_APPROVAL", "APPROVED", "EXPORTED"];

const money = (v: string | number | null | undefined) =>
  `৳${Number(v ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const parse = (iso?: string | null) => (iso ? new Date(iso) : null);
const dayMonth = (iso?: string | null) => {
  const d = parse(iso);
  return d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "—";
};
const fullDate = (iso?: string | null) => {
  const d = parse(iso);
  return d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
};
const daysUntil = (iso?: string | null) => {
  const d = parse(iso);
  return d ? Math.max(0, Math.ceil((d.getTime() - Date.now()) / DAY)) : 0;
};
const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "VN";
const monthLabel = (m: string) => {
  if (!m) return "—";
  const d = new Date(`${m.length === 7 ? `${m}-01` : m}T00:00:00`);
  return Number.isNaN(d.getTime()) ? m : d.toLocaleDateString("en-US", { month: "short" });
};
const AVATAR = [
  "bg-primary/10 text-primary",
  "bg-tertiary-container/20 text-tertiary-container",
  "bg-surface-variant text-on-surface-variant",
  "bg-[#E9F8F0] text-[#12805A]",
];
const REASON: Record<string, string> = {
  PLATFORM_HOLD: "Platform Hold",
  PAUSED: "Paused",
  ON_HOLD: "On Hold",
  NO_VERIFIED_ACCOUNT: "No Verified Account",
  NOTHING_DUE: "Nothing Due",
  BELOW_THRESHOLD: "Below Threshold",
};
const reasonLabel = (reasons?: string[]) => (reasons?.length ? REASON[reasons[0]] ?? reasons[0] : "Not Eligible");
const isoWeek = (d: Date) => {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const start = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t.getTime() - start.getTime()) / DAY + 1) / 7);
};

export function OverviewScreen() {
  const { data: overviewRes } = usePayoutOverviewQuery();
  const { data: previewRes } = usePayoutPreviewQuery({ onlyDue: true });
  const { data: batchesRes } = usePayoutBatchesQuery();
  const [filter, setFilter] = useState("");

  const overview = overviewRes?.data;
  const totals = overview?.totals;
  const policy = overview?.policy;
  const preview = previewRes?.data;
  const rows = preview?.rows ?? [];
  const openBatch = (batchesRes?.data?.rows ?? []).find((b) => OPEN_STATUSES.includes(b.status));
  const months = overview?.paidByMonth ?? [];
  const maxPaid = Math.max(1, ...months.map((m) => Number(m.paid)));
  const paidTotal = months.reduce((s, m) => s + Number(m.paid), 0);
  const nextDate = overview?.nextPayoutDate;
  const cutoff = nextDate
    ? new Date(new Date(nextDate).getTime() - (policy?.settlementDelayDays ?? 0) * DAY)
    : null;
  const filtered = rows.filter((r) => {
    const q = filter.trim().toLowerCase();
    return !q || r.storeName.toLowerCase().includes(q) || r.vendorId.toLowerCase().includes(q);
  });

  return (
    <>
<div className="flex flex-col w-full space-y-space-lg pb-space-xl" >

<div className="flex flex-col md:flex-row md:items-center justify-between gap-space-md" >
<div className="space-y-0.5" >
<div className="flex items-center gap-space-sm" >
<h1 className="font-headline-lg text-headline-lg text-on-surface tracking-tight" >Vendor Payouts</h1>
<span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary font-code-sm text-code-sm uppercase tracking-wider font-semibold" >Live Ledger</span>
</div>
<p className="font-body-md text-body-md text-secondary" >What FinixMart owes vendors for Marketplace orders, settlement holding windows, and automated disbursements across Bangladesh gateways (POS offline sales excluded).</p>
</div>

<div className="flex flex-wrap items-center gap-space-sm" >
<Link className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-surface-container-lowest text-on-surface hover:bg-surface-container-high transition-colors shadow-sm font-label-md text-label-md" href="/admin-dashboard/payouts?tab=reports">
<span className="material-symbols-outlined text-[18px] text-secondary" >file_download</span>
<span >Export Ledger</span>
</Link>
<Link className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-surface-container-lowest text-on-surface hover:bg-surface-container-high transition-colors shadow-sm font-label-md text-label-md" href="/admin-dashboard/payouts?tab=settings">
<span className="material-symbols-outlined text-[18px] text-secondary" >settings</span>
<span >Payout Settings</span>
</Link>
<Link className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary transition-all shadow-md hover:shadow-lg font-label-lg text-label-lg active:scale-95" href="/admin-dashboard/payouts?tab=batches">
<span className="material-symbols-outlined text-[18px]" >bolt</span>
<span >Disburse Next Batch</span>
</Link>
</div>
</div>

<div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-space-md" >

<div className="group relative p-space-lg rounded-xl bg-surface-container-lowest shadow-sm hover:shadow-md transition-all flex flex-col justify-between overflow-hidden" >
<div className="absolute -right-6 -bottom-6 w-24 h-24 bg-primary/5 rounded-full pointer-events-none group-hover:scale-125 transition-transform duration-500" >
</div>
<div >
<div className="flex items-center justify-between mb-space-sm" >
<span className="font-code-sm text-code-sm uppercase tracking-wider text-secondary font-semibold" >Payable Now</span>
<div className="w-8 h-8 rounded-lg bg-secondary-container/60 text-primary flex items-center justify-center" >
<span className="material-symbols-outlined text-[20px]" >account_balance_wallet</span>
</div>
</div>
<div className="flex items-baseline gap-2 mb-1" >
<span className="font-headline-lg text-headline-lg font-bold text-on-surface tracking-tight" >{money(totals?.payableNow)}</span>
<span className="font-label-sm text-label-sm px-1.5 py-0.5 rounded-full bg-surface-container text-secondary font-semibold inline-flex items-center gap-0.5" >
<span className="material-symbols-outlined text-[13px]" >block</span> Not enabled
          </span>
</div>
<p className="font-body-sm text-body-sm text-secondary" >{totals?.payableVendors ?? 0} vendors eligible for immediate transfer</p>
</div>
<div className="mt-space-md pt-space-xs flex items-center justify-between" >
<Link className="inline-flex items-center gap-1 font-label-sm text-label-sm font-semibold text-primary hover:text-primary-container transition-colors" href="/admin-dashboard/payouts?tab=pending" >
<span >Review Pending Payouts</span>
<span className="material-symbols-outlined text-[14px]" >arrow_forward</span>
</Link>
<span className="w-2 h-2 rounded-full bg-[#16A36A] animate-pulse" >
</span>
</div>
</div>

<div className="p-space-lg rounded-xl bg-surface-container-lowest shadow-sm hover:shadow-md transition-all flex flex-col justify-between" >
<div >
<div className="flex items-center justify-between mb-space-sm" >
<span className="font-code-sm text-code-sm uppercase tracking-wider text-secondary font-semibold" >In Settlement Window</span>
<div className="w-8 h-8 rounded-lg bg-surface-container text-on-surface-variant flex items-center justify-center" >
<span className="material-symbols-outlined text-[20px]" >schedule</span>
</div>
</div>
<div className="flex items-baseline gap-2 mb-1" >
<span className="font-headline-lg text-headline-lg font-bold text-on-surface tracking-tight" >{money(totals?.pendingInWindow)}</span>
<span className="font-label-sm text-label-sm px-2 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant font-medium" >Normal Flow</span>
</div>
<p className="font-body-sm text-body-sm text-secondary" >Orders within return / refund hold window ({policy?.refundWindowDays ?? 0} days)</p>
</div>
<div className="mt-space-md pt-space-xs flex items-center justify-between font-code-sm text-code-sm text-secondary" >
<span >Hold window: {policy?.refundWindowDays ?? 0} days</span>
<span className="text-on-surface font-semibold" >{totals?.heldItems ?? 0} held items</span>
</div>
</div>

<div className="p-space-lg rounded-xl bg-surface-container-lowest shadow-sm hover:shadow-md transition-all flex flex-col justify-between" >
<div >
<div className="flex items-center justify-between mb-space-sm" >
<span className="font-code-sm text-code-sm uppercase tracking-wider text-secondary font-semibold" >In Open Batches</span>
<div className="w-8 h-8 rounded-lg bg-tertiary-fixed text-on-tertiary-fixed flex items-center justify-center" >
<span className="material-symbols-outlined text-[20px]" >layers</span>
</div>
</div>
<div className="flex items-baseline gap-2 mb-1" >
<span className="font-headline-lg text-headline-lg font-bold text-on-surface tracking-tight" >{money(totals?.inOpenBatches)}</span>
<span className="font-label-sm text-label-sm px-2 py-0.5 rounded-full bg-tertiary text-on-tertiary font-medium" >Processing</span>
</div>
<p className="font-body-sm text-body-sm text-secondary" >{totals?.openBatches ?? 0} batch active • {totals?.heldItems ?? 0} held • Awaiting execution</p>
</div>
<div className="mt-space-md pt-space-xs flex items-center justify-between" >
<Link className="inline-flex items-center gap-1 font-label-sm text-label-sm font-semibold text-tertiary hover:underline" href="/admin-dashboard/payouts?tab=batches" >
<span >{openBatch ? `Track Batch ${openBatch.batchNumber}` : "Open Batches"}</span>
<span className="material-symbols-outlined text-[14px]" >open_in_new</span>
</Link>
<span className="font-code-sm text-code-sm text-secondary font-medium" >Not enabled</span>
</div>
</div>

<div className="p-space-lg rounded-xl bg-surface-container-low shadow-sm hover:shadow-md transition-all flex flex-col justify-between" >
<div >
<div className="flex items-center justify-between mb-space-sm" >
<span className="font-code-sm text-code-sm uppercase tracking-wider text-primary font-semibold" >Next Disbursement</span>
<div className="w-8 h-8 rounded-lg bg-primary text-on-primary flex items-center justify-center" >
<span className="material-symbols-outlined text-[20px]" >event</span>
</div>
</div>
<div className="flex items-baseline gap-2 mb-1" >
<span className="font-headline-lg text-headline-lg font-bold text-on-surface tracking-tight" >{fullDate(nextDate)}</span>
<span className="font-label-sm text-label-sm px-2 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed font-bold" >{daysUntil(nextDate) === 0 ? "Due today" : `In ${daysUntil(nextDate)} days`}</span>
</div>
<p className="font-body-sm text-body-sm text-secondary" >Every {WEEKDAYS[policy?.weekday ?? 0]} • {policy?.cycle ?? "WEEKLY"} cycle</p>
</div>
<div className="mt-space-md pt-space-xs flex items-center justify-between font-label-sm text-label-sm text-on-surface-variant" >
<span >Cutoff: {cutoff ? dayMonth(cutoff.toISOString()) : "—"}</span>
<span className="font-code-sm text-code-sm font-bold text-primary" >{policy?.autoPropose ? "AUTO-RUN" : "MANUAL RUN"}</span>
</div>
</div>
</div>

<div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-desktop items-start" >

<div className="lg:col-span-8 space-y-space-lg" >

<div className="rounded-xl bg-surface-container-lowest shadow-sm p-space-lg" >
<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm pb-space-md" >
<div >
<div className="flex items-center gap-space-sm" >
<span className="font-code-sm text-code-sm uppercase tracking-wider text-secondary font-semibold" >Trend Analysis</span>
<span className="font-label-sm text-label-sm px-2 py-0.5 rounded bg-surface-container text-on-surface-variant font-medium" >Fiscal 2026</span>
<span className="font-label-sm text-label-sm px-2 py-0.5 rounded bg-surface-container-high text-primary font-semibold" >Marketplace Only • POS Self-Collected</span>
</div>
<h2 className="font-headline-md text-headline-md text-on-surface font-bold mt-0.5" >Paid to Vendors (Last 12 Months)</h2>
</div>
<div className="flex items-center gap-space-sm" >
<div className="inline-flex p-0.5 bg-surface-container-low rounded-lg" >
<button className="px-2.5 py-1 text-label-sm font-semibold rounded-md bg-surface-container-lowest text-primary shadow-xs" >Monthly</button>
<button className="px-2.5 py-1 text-label-sm text-secondary hover:text-on-surface rounded-md transition-colors" >Quarterly</button>
<button className="px-2.5 py-1 text-label-sm text-secondary hover:text-on-surface rounded-md transition-colors" >Annual</button>
</div>
</div>
</div>
<div className="flex items-center justify-between py-space-sm px-space-md rounded-lg bg-surface-container-low" >
<div >
<span className="font-code-sm text-code-sm text-secondary" >Cumulative Disbursed <span className="text-primary font-medium" >(Online Marketplace Orders only)</span>
</span>
<div className="font-headline-sm text-headline-sm font-bold text-on-surface" >{money(paidTotal)}</div>
</div>
<div className="flex items-center gap-space-lg font-label-sm text-label-sm" >
<div className="flex items-center gap-1.5" >
<span className="w-3 h-3 rounded-sm bg-primary" >
</span>
<span className="text-on-surface-variant" >Net Marketplace Orders</span>
</div>
<div className="flex items-center gap-1.5" >
<span className="w-3 h-3 rounded-sm bg-tertiary-container" >
</span>
<span className="text-on-surface-variant" >Gateway Processing Fees</span>
<span className="px-1.5 py-0.5 rounded bg-surface-container text-secondary text-[10px] font-semibold" >Not enabled</span>
</div>
<div className="flex items-center gap-1.5" >
<span className="w-3 h-3 rounded-sm bg-surface-dim" >
</span>
<span className="text-on-surface-variant" >AIT &amp; Platform Deductions</span>
<span className="px-1.5 py-0.5 rounded bg-surface-container text-secondary text-[10px] font-semibold" >Not enabled</span>
</div>
</div>
</div>

<div className="mt-space-md pt-space-xs" >
<div className="h-60 w-full flex items-end justify-between gap-2 px-1" >
{months.length === 0 ? (
<div className="w-full h-full flex items-center justify-center font-body-sm text-body-sm text-secondary" >No disbursements recorded yet</div>
) : months.map((m, i) => {
const value = Number(m.paid);
const pct = 12 + Math.round((value / maxPaid) * 68);
const last = i === months.length - 1;
return (
<div key={m.month} className="flex-1 flex flex-col items-center gap-2 group h-full justify-end" >
<div className="text-[10px] font-code-sm text-secondary opacity-0 group-hover:opacity-100 transition-opacity" >{money(value)}</div>
<div className="w-full max-w-[34px] rounded-t flex flex-col justify-end overflow-hidden bg-surface-container-low" style={{ height: `${pct}%` }} >
<div className="w-full bg-primary rounded-t h-full" >
</div>
</div>
<span className={last ? "font-code-sm text-code-sm text-primary font-semibold" : "font-code-sm text-code-sm text-secondary"} >{monthLabel(m.month)}</span>
</div>
);
})}

<div className="flex-1 flex flex-col items-center gap-2 group h-full justify-end" >
<div className="text-[10px] font-code-sm text-secondary opacity-0 group-hover:opacity-100 transition-opacity" >Forecast • Not enabled</div>
<div className="w-full max-w-[34px] rounded-t flex flex-col justify-end items-center bg-surface-container-high/60 h-28 border-t-2 border-dashed border-primary/40" >
<span className="material-symbols-outlined text-secondary text-[14px] mb-1" >block</span>
</div>
<span className="font-code-sm text-code-sm text-secondary" >Forecast</span>
</div>
</div>
</div>

<div className="mt-space-md py-space-xs px-space-md rounded-lg bg-surface-container-low/70 flex items-center justify-between text-body-sm font-body-sm text-secondary" >
<div className="flex items-center gap-2" >
<span className="material-symbols-outlined text-primary text-[18px]" >info</span>
<span >
<strong >Payout Scope:</strong> Marketplace Orders Only • POS In-Store Sales are self-collected by merchant directly and not held or disbursed by FinixMart.</span>
</div>
<span className="font-code-sm text-code-sm text-on-surface font-semibold uppercase" >Direct Vendor POS</span>
</div>
<div className="mt-space-lg pt-space-md grid grid-cols-1 sm:grid-cols-3 gap-space-md bg-surface-container-low/60 rounded-xl p-space-md" >
<div className="flex items-center gap-space-sm" >
<span className="material-symbols-outlined text-primary text-[20px]" >timer</span>
<div >
<div className="font-code-sm text-code-sm text-secondary" >Turnaround Time</div>
<div className="font-label-lg text-label-lg font-bold text-on-surface inline-flex items-center gap-1" ><span className="material-symbols-outlined text-[16px] text-secondary" >block</span> Not enabled</div>
</div>
</div>
<div className="flex items-center gap-space-sm" >
<span className="material-symbols-outlined text-[#12805A] text-[20px]" >verified</span>
<div >
<div className="font-code-sm text-code-sm text-secondary" >Settlement Reliability</div>
<div className="font-label-lg text-label-lg font-bold text-on-surface inline-flex items-center gap-1" ><span className="material-symbols-outlined text-[16px] text-secondary" >block</span> Not enabled</div>
</div>
</div>
<div className="flex items-center gap-space-sm" >
<span className="material-symbols-outlined text-tertiary text-[20px]" >receipt</span>
<div >
<div className="font-code-sm text-code-sm text-secondary" >Disputed Escrow</div>
<div className="font-label-lg text-label-lg font-bold text-on-surface inline-flex items-center gap-1" ><span className="material-symbols-outlined text-[16px] text-secondary" >block</span> Not enabled</div>
</div>
</div>
</div>
</div>

<div className="rounded-xl bg-surface-container-lowest shadow-sm p-space-lg" >
<div className="flex items-center justify-between mb-space-lg" >
<div >
<div className="flex items-center gap-2" >
<span className="font-code-sm text-code-sm uppercase tracking-wider text-secondary font-semibold" >Automated Pipeline</span>
<span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-fixed font-code-sm text-code-sm font-semibold" >{policy?.cycle ?? "WEEKLY"} Cycle #W-{isoWeek(new Date())}</span>
</div>
<h2 className="font-headline-md text-headline-md text-on-surface font-bold mt-1" >Disbursement Pipeline &amp; Cutoff Timeline</h2>
</div>
<Link className="inline-flex items-center gap-1 font-label-md text-label-md text-primary hover:underline" href="/admin-dashboard/payouts?tab=settings" >
<span >Cycle Rulebook</span>
<span className="material-symbols-outlined text-[16px]" >chevron_right</span>
</Link>
</div>

<div className="relative grid grid-cols-1 md:grid-cols-4 gap-space-md" >

<div className="relative p-space-md rounded-lg bg-surface-container-low flex flex-col justify-between" >
<div >
<div className="flex items-center justify-between mb-space-xs" >
<span className="w-6 h-6 rounded-full bg-[#16A36A] text-on-primary flex items-center justify-center font-code-sm text-code-sm font-bold" >✓</span>
<span className="font-code-sm text-code-sm text-[#12805A] font-semibold uppercase" >Completed</span>
</div>
<h3 className="font-label-lg text-label-lg text-on-surface font-bold" >1. Cycle Cutoff</h3>
<p className="font-body-sm text-body-sm text-secondary mt-1" >{cutoff ? fullDate(cutoff.toISOString()) : "—"}</p>
</div>
<div className="mt-3 font-code-sm text-code-sm text-on-surface-variant" >{daysUntil(cutoff?.toISOString()) === 0 ? "Cutoff reached" : `Cutoff in ${daysUntil(cutoff?.toISOString())} days`}</div>
</div>

<div className="relative p-space-md rounded-lg bg-primary-fixed/30 ring-2 ring-primary flex flex-col justify-between" >
<div >
<div className="flex items-center justify-between mb-space-xs" >
<span className="w-6 h-6 rounded-full bg-primary text-on-primary flex items-center justify-center font-code-sm text-code-sm font-bold animate-pulse" >2</span>
<span className="font-code-sm text-code-sm text-primary font-bold uppercase" >Active Stage</span>
</div>
<h3 className="font-label-lg text-label-lg text-on-surface font-bold" >2. Reconciliation</h3>
<p className="font-body-sm text-body-sm text-secondary mt-1" >{policy?.refundWindowDays ?? 0}-day refund window</p>
</div>
<div className="mt-3 font-code-sm text-code-sm text-primary font-medium" >{totals?.heldItems ?? 0} items in return hold</div>
</div>

<div className="relative p-space-md rounded-lg bg-surface-container-low flex flex-col justify-between opacity-80" >
<div >
<div className="flex items-center justify-between mb-space-xs" >
<span className="w-6 h-6 rounded-full bg-surface-variant text-on-surface-variant flex items-center justify-center font-code-sm text-code-sm font-semibold" >3</span>
<span className="font-code-sm text-code-sm text-secondary uppercase" >Upcoming</span>
</div>
<h3 className="font-label-lg text-label-lg text-on-surface font-semibold" >3. Batch Approval</h3>
<p className="font-body-sm text-body-sm text-secondary mt-1" >{nextDate ? fullDate(nextDate) : "—"}</p>
</div>
<div className="mt-3 font-code-sm text-code-sm text-secondary" >{policy?.autoPropose ? "Auto-generation ready" : "Manual approval required"}</div>
</div>

<div className="relative p-space-md rounded-lg bg-surface-container-low flex flex-col justify-between opacity-80" >
<div >
<div className="flex items-center justify-between mb-space-xs" >
<span className="w-6 h-6 rounded-full bg-surface-variant text-on-surface-variant flex items-center justify-center font-code-sm text-code-sm font-semibold" >4</span>
<span className="font-code-sm text-code-sm text-secondary uppercase" >Execution</span>
</div>
<h3 className="font-label-lg text-label-lg text-on-surface font-semibold" >4. Disbursement</h3>
<p className="font-body-sm text-body-sm text-secondary mt-1" >No payout provider connected</p>
</div>
<div className="mt-3 font-code-sm text-code-sm text-secondary inline-flex items-center gap-1" ><span className="material-symbols-outlined text-[14px]" >block</span> Not enabled</div>
</div>
</div>
</div>
</div>

<div className="lg:col-span-4 space-y-space-lg" >

<div className="rounded-xl bg-surface-container-lowest shadow-sm p-space-lg" >
<div className="flex items-center justify-between pb-space-sm" >
<div >
<span className="font-code-sm text-code-sm uppercase tracking-wider text-secondary font-semibold" >FinixMart Escrow • Marketplace Liability</span>
<h2 className="font-headline-md text-headline-md font-bold text-on-surface mt-0.5" >Owed to Vendors</h2>
</div>
<span className="material-symbols-outlined text-primary text-[24px]" >account_balance</span>
</div>
<div className="py-space-md" >
<div className="font-headline-lg text-headline-lg font-bold text-on-surface tracking-tight" >{money(totals?.balance)}</div>
<span className="font-body-sm text-body-sm text-secondary" >Total online marketplace liability tracked (POS in-store sales excluded)</span>
</div>

<div className="space-y-space-sm pt-space-xs" >
<div className="flex items-center justify-between p-space-sm rounded-lg bg-surface-container-low/70" >
<div className="flex items-center gap-space-sm" >
<span className="w-2.5 h-2.5 rounded-full bg-[#16A36A]" >
</span>
<span className="font-body-md text-body-md text-on-surface font-medium" >Available Immediately</span>
</div>
<span className="font-label-lg text-label-lg font-bold text-on-surface" >{money(totals?.available)}</span>
</div>
<div className="flex items-center justify-between p-space-sm rounded-lg bg-surface-container-low/70" >
<div className="flex items-center gap-space-sm" >
<span className="w-2.5 h-2.5 rounded-full bg-tertiary" >
</span>
<span className="font-body-md text-body-md text-on-surface font-medium" >Settlement Hold Window</span>
</div>
<span className="font-label-lg text-label-lg font-bold text-on-surface" >{money(totals?.pendingInWindow)}</span>
</div>
<div className="flex items-center justify-between p-space-sm rounded-lg bg-surface-container-low/70" >
<div className="flex items-center gap-space-sm" >
<span className="w-2.5 h-2.5 rounded-full bg-primary" >
</span>
<span className="font-body-md text-body-md text-on-surface font-medium" >Queued in Batch {openBatch?.batchNumber ?? "—"}</span>
</div>
<span className="font-label-lg text-label-lg font-bold text-on-surface" >{money(totals?.inOpenBatches)}</span>
</div>
<div className="flex items-center justify-between p-space-sm rounded-lg bg-surface-container-low/70" >
<div className="flex items-center gap-space-sm" >
<span className="w-2.5 h-2.5 rounded-full bg-secondary" >
</span>
<span className="font-body-md text-body-md text-on-surface font-medium" >AIT / Tax Reserve (5%)</span>
</div>
<span className="font-code-sm text-code-sm text-secondary inline-flex items-center gap-1" ><span className="material-symbols-outlined text-[14px]" >block</span> Not enabled</span>
</div>
</div>

<div className="mt-space-lg pt-space-sm" >
<div className="flex justify-between font-code-sm text-code-sm text-secondary mb-1.5" >
<span >Gateway Distribution</span>
<span className="inline-flex items-center gap-1" ><span className="material-symbols-outlined text-[14px]" >block</span> Not enabled</span>
</div>
<div className="w-full h-2 rounded-full overflow-hidden bg-surface-container" >
</div>
</div>

<div className="mt-space-lg space-y-space-xs" >
<Link className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-lg text-label-lg font-semibold transition-all shadow-sm" href="/admin-dashboard/payouts?tab=pending" >
<span >Review Pending Payouts ({totals?.payableVendors ?? 0})</span>
<span className="material-symbols-outlined text-[18px]" >arrow_forward</span>
</Link>
<Link className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-surface-container-lowest text-on-surface hover:bg-surface-container font-label-lg text-label-lg font-medium transition-colors" href="/admin-dashboard/payouts?tab=batches" >
<span >Inspect Processing Batches</span>
</Link>
</div>
</div>

<div className="rounded-xl bg-surface-container-lowest shadow-sm p-space-lg space-y-space-md" >
<div className="flex items-center justify-between" >
<h2 className="font-label-lg text-label-lg font-bold text-on-surface flex items-center gap-2" >
<span className="material-symbols-outlined text-error text-[18px]" >notifications_active</span>
<span >Operations &amp; Compliance Alerts</span>
</h2>
<span className="w-2 h-2 rounded-full bg-error" >
</span>
</div>

<div className="p-space-sm rounded-lg bg-error-container/40 text-on-error-container space-y-2" >
<div className="flex items-start gap-2" >
<span className="material-symbols-outlined text-error text-[18px] mt-0.5" >warning</span>
<div className="text-xs" >
<span className="font-bold" >Compliance &amp; KYC holds</span> — <span className="inline-flex items-center gap-1" ><span className="material-symbols-outlined text-[14px]" >block</span> Not enabled</span>
<div className="mt-1 opacity-80" >TIN certificate and KYC hold monitoring is not connected.</div>
            </div>
</div>
<div className="flex justify-end" >
<button className="px-2.5 py-1 rounded bg-surface-container-high text-secondary font-label-sm text-label-sm font-semibold cursor-not-allowed" disabled >
              Not enabled
            </button>
</div>
</div>

<div className="p-space-sm rounded-lg bg-surface-container-low text-on-surface space-y-1" >
<div className="flex items-start gap-2" >
<span className="material-symbols-outlined text-primary text-[18px] mt-0.5" >info</span>
<div className="text-xs text-on-surface-variant" >
<span className="font-semibold text-on-surface" >Bank clearing notices:</span> <span className="inline-flex items-center gap-1" ><span className="material-symbols-outlined text-[14px]" >block</span> Not enabled</span>
<div className="mt-1 opacity-80" >National clearing-holiday feeds are not connected.</div>
            </div>
</div>
</div>
</div>
</div>
</div>

<div className="rounded-xl bg-surface-container-lowest shadow-sm overflow-hidden" >
<div className="p-space-lg flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm" >
<div >
<div className="flex items-center gap-2" >
<span className="font-code-sm text-code-sm uppercase tracking-wider text-secondary font-semibold" >Immediate Execution</span>
<span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant font-code-sm text-code-sm" >{rows.length} Vendors</span>
</div>
<h2 className="font-headline-sm text-headline-sm font-bold text-on-surface mt-0.5" >Vendors Awaiting Payout (Marketplace Orders Only)</h2>
</div>
<div className="flex items-center gap-space-sm" >
<div className="relative" >
<input className="h-8 pl-8 pr-3 rounded-lg bg-surface-container-low font-body-sm text-body-sm text-on-surface placeholder:text-secondary focus:outline-none focus:ring-1 focus:ring-primary w-48 sm:w-64" placeholder="Filter merchant or ID..." type="text" value={filter} onChange={(e) => setFilter(e.target.value)} />
<span className="material-symbols-outlined absolute left-2 top-1.5 text-secondary text-[16px]" >filter_list</span>
</div>
<Link className="px-3 py-1.5 rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface font-label-sm text-label-sm font-semibold transition-colors" href="/admin-dashboard/payouts?tab=pending" >
          View All ({rows.length})
        </Link>
</div>
</div>

<div className="overflow-x-auto" >
<table className="w-full text-left border-collapse" >
<thead >
<tr className="bg-surface-container-low/70 font-code-sm text-code-sm uppercase tracking-wider text-secondary" >
<th className="py-3 px-space-lg font-semibold" >Vendor &amp; ID</th>
<th className="py-3 px-space-md font-semibold" >Method &amp; Account</th>
<th className="py-3 px-space-md font-semibold text-right" >Marketplace Orders</th>
<th className="py-3 px-space-md font-semibold text-right" >Marketplace Payable</th>
<th className="py-3 px-space-md font-semibold text-center" >Status</th>
<th className="py-3 px-space-lg font-semibold text-right" >Actions</th>
</tr>
</thead>
<tbody className="divide-y divide-surface-container-low font-body-md text-body-md text-on-surface" >
{filtered.length === 0 ? (
<tr >
<td className="py-6 px-space-lg font-body-sm text-body-sm text-secondary" colSpan={6} >No vendors are due for payout right now.</td>
</tr>
) : filtered.map((r, i) => {
const ready = r.eligibility.payable && Number(r.eligibility.amount) > 0;
const tone = AVATAR[i % AVATAR.length] ?? "bg-primary/10 text-primary";
return (
<tr key={r.vendorId} className="hover:bg-surface-container-low/40 transition-colors" >
<td className="py-3.5 px-space-lg" >
<div className="flex items-center gap-space-sm" >
<div className={`w-8 h-8 rounded-lg flex items-center justify-center font-label-md text-label-md font-bold ${tone}`} >{initials(r.storeName)}</div>
<div >
<div className="font-label-lg text-label-lg font-semibold text-on-surface" >{r.storeName}</div>
<div className={ready ? "font-code-sm text-code-sm text-secondary" : "font-code-sm text-code-sm text-error font-medium"} >#{r.vendorId.slice(0, 8)} • Marketplace</div>
</div>
</div>
</td>
<td className="py-3.5 px-space-md" >
<div className="flex items-center gap-2" >
<span className="material-symbols-outlined text-[18px] text-secondary" >account_balance</span>
<div >
<div className="font-label-md text-label-md font-medium text-secondary inline-flex items-center gap-1" ><span className="material-symbols-outlined text-[14px]" >block</span> Not enabled</div>
<div className="font-code-sm text-code-sm text-secondary" >No payout provider connected</div>
</div>
</div>
</td>
<td className="py-3.5 px-space-md text-right font-code-sm text-code-sm font-medium text-secondary" >Not enabled</td>
<td className="py-3.5 px-space-md text-right font-headline-sm text-headline-sm font-bold text-on-surface" >{money(r.eligibility.amount)}</td>
<td className="py-3.5 px-space-md text-center" >
{ready ? (
<span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E9F8F0] text-[#12805A] font-label-sm text-label-sm font-semibold" >
<span className="w-1.5 h-1.5 rounded-full bg-[#16A36A]" >
</span> Ready
              </span>
) : (
<span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-error-container text-on-error-container font-label-sm text-label-sm font-semibold" >
<span className="w-1.5 h-1.5 rounded-full bg-error" >
</span> {reasonLabel(r.eligibility.reasons)}
              </span>
)}
</td>
<td className="py-3.5 px-space-lg text-right" >
<div className="flex items-center justify-end gap-2" >
<Link className="px-2.5 py-1 rounded bg-primary hover:bg-primary-container text-on-primary font-label-sm text-label-sm font-semibold transition-colors" href="/admin-dashboard/payouts?tab=pending" >
                  Approve
                </Link>
<Link className="p-1 rounded text-secondary hover:text-on-surface hover:bg-surface-container transition-colors" href="/admin-dashboard/payouts?tab=pending" >
<span className="material-symbols-outlined text-[18px]" >more_vert</span>
</Link>
</div>
</td>
</tr>
);
})}
</tbody>
</table>
</div>

<div className="px-space-lg py-space-sm bg-surface-container-low flex flex-col sm:flex-row items-center justify-between gap-space-sm" >
<div className="flex items-center gap-space-sm font-code-sm text-code-sm text-secondary" >
<span >Showing {filtered.length} of {rows.length} merchants</span>
<span >•</span>
<span >Immediate Total: <strong className="text-on-surface" >{money(preview?.totals.payableNow)}</strong>
</span>
</div>
<div className="flex items-center gap-2" >
<Link className="px-3 py-1 rounded bg-surface-container-lowest text-on-surface font-label-sm text-label-sm font-semibold hover:bg-surface-container transition-colors shadow-xs" href="/admin-dashboard/payouts?tab=pending" >
          Review in Pending
        </Link>
<Link className="px-3 py-1 rounded bg-primary text-on-primary font-label-sm text-label-sm font-semibold hover:bg-primary-container transition-colors" href="/admin-dashboard/payouts?tab=batches" >
          Create Micro-Batch
        </Link>
</div>
</div>
</div>
</div>
    </>
  );
}
