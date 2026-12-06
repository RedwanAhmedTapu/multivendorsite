"use client";

// Base markup generated from vendor_payouts_vendor_earnings/code.html (Stitch),
// then hand-wired to /admin/payouts/preview. Gross GMV, commission, AIT and
// category splits are not tracked by the payout ledger, so those cells keep
// their place with a muted "Not enabled" instead of invented figures.
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  usePayoutBatchesQuery,
  usePayoutOverviewQuery,
  usePayoutPreviewQuery,
} from "@/features/billingApi";

const money = (v: string | number | null | undefined) =>
  `৳${Number(v ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const short = (v: string | number | null | undefined) => {
  const n = Number(v ?? 0);
  if (n >= 1_000_000) return `৳${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `৳${(n / 1_000).toFixed(1)}K`;
  return `৳${n.toFixed(0)}`;
};
const fullDate = (iso?: string | null) => {
  const d = iso ? new Date(iso) : null;
  return d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
};
const monthLabel = (m: string) => {
  if (!m) return "—";
  const d = new Date(`${m.length === 7 ? `${m}-01` : m}T00:00:00`);
  return Number.isNaN(d.getTime()) ? m : d.toLocaleDateString("en-US", { month: "short" });
};
const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "VN";
const AVATAR = [
  "bg-primary-fixed text-primary",
  "bg-surface-container-high text-on-surface",
  "bg-surface-container text-on-surface",
  "bg-surface-container text-secondary",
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

type Kind = "ready" | "hold" | "threshold" | "other";
function classify(payable: boolean, reasons: string[]): Kind {
  if (payable) return "ready";
  if (reasons.some((r) => ["PLATFORM_HOLD", "PAUSED", "ON_HOLD", "NO_VERIFIED_ACCOUNT"].includes(r))) return "hold";
  if (reasons.includes("BELOW_THRESHOLD")) return "threshold";
  return "other";
}
const KIND: Record<Kind, { label: string; tone: string }> = {
  ready: { label: "Ready", tone: "bg-tertiary-fixed text-on-tertiary-fixed" },
  hold: { label: "On Hold", tone: "bg-error-container text-on-error-container" },
  threshold: { label: "Below Threshold", tone: "bg-surface-container text-secondary" },
  other: { label: "Not Due", tone: "bg-surface-container text-on-surface" },
};

type Tab = "" | "ready" | "hold" | "threshold";
const PAGE = 8;

export function EarningsScreen() {
  const { data: previewRes } = usePayoutPreviewQuery({ onlyDue: false });
  const { data: overviewRes } = usePayoutOverviewQuery();
  const { data: batchesRes } = usePayoutBatchesQuery({ pageSize: 100 });

  const preview = previewRes?.data;
  const overview = overviewRes?.data;
  const totals = overview?.totals ?? preview?.totals;
  const rows = preview?.rows ?? [];
  const batches = batchesRes?.data?.rows ?? [];

  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<Tab>("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const months = useMemo(() => (overview?.paidByMonth ?? []).slice(-6), [overview]);
  const chart = useMemo(() => {
    const vals = months.map((m) => Number(m.paid));
    const max = Math.max(1, ...vals);
    const n = vals.length;
    const xAt = (i: number) => (n <= 1 ? 270 : 10 + (i * 520) / (n - 1));
    const yAt = (v: number) => 120 - (v / max) * 100;
    const pts = vals.map((v, i) => `${xAt(i)},${yAt(v)}`).join(" ");
    const area = n
      ? `M ${xAt(0)} ${yAt(vals[0])} ` + vals.map((v, i) => `L ${xAt(i)} ${yAt(v)}`).join(" ") + ` L ${xAt(n - 1)} 130 L ${xAt(0)} 130 Z`
      : "";
    return { vals, max, xAt, yAt, pts, area };
  }, [months]);

  const kindOf = (r: (typeof rows)[number]) => classify(r.eligibility.payable && Number(r.eligibility.amount) > 0, r.eligibility.reasons);
  const counts = useMemo(() => {
    const acc = { all: rows.length, ready: 0, hold: 0, threshold: 0, other: 0 };
    for (const r of rows) acc[kindOf(r)]++;
    return acc;
  }, [rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (q && !r.storeName.toLowerCase().includes(q) && !r.vendorId.toLowerCase().includes(q)) return false;
      if (tab && kindOf(r) !== tab) return false;
      return true;
    });
  }, [rows, query, tab]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE));
  const current = Math.min(page, pageCount);
  const slice = filtered.slice((current - 1) * PAGE, current * PAGE);

  const selected = rows.find((r) => r.vendorId === selectedId) ?? rows[0] ?? null;
  const selectedKind = selected ? kindOf(selected) : "other";

  const paid12m = Number(overview?.totals?.paid12m ?? 0);
  const balance = Number(totals?.balance ?? 0);
  const denom = balance + paid12m || 1;
  const balanceShare = Math.round((balance / denom) * 100);
  const paidShare = Math.round((paid12m / denom) * 100);
  const paidBatches = batches.filter((b) => ["PAID", "PARTIALLY_PAID"].includes(b.status)).length;

  const topVendors = useMemo(
    () => [...rows].sort((a, b) => Number(b.eligibility.available) - Number(a.eligibility.available)).slice(0, 4),
    [rows],
  );
  const topTotal = topVendors.reduce((s, r) => s + Number(r.eligibility.available), 0) || 1;
  const topBars = ["bg-primary", "bg-primary-container", "bg-tertiary", "bg-secondary"];

  const pickTab = (t: Tab) => { setTab(t); setPage(1); };
  const labels: { key: Tab; label: string; count: number }[] = [
    { key: "", label: "All Vendors", count: counts.all },
    { key: "ready", label: "Ready to Pay", count: counts.ready },
    { key: "hold", label: "On Hold", count: counts.hold },
    { key: "threshold", label: "Below Threshold", count: counts.threshold },
  ];

  return (
    <>
<div className="flex flex-col w-full space-y-space-md" >

<div className="p-space-md rounded-xl bg-surface-container-low shadow-sm flex flex-col lg:flex-row items-start lg:items-center justify-between gap-space-md" >
<div className="flex items-start gap-space-sm max-w-4xl" >
<div className="w-8 h-8 rounded-lg bg-primary-container text-on-primary-fixed flex items-center justify-center flex-shrink-0 mt-0.5" >
<span className="material-symbols-outlined text-[18px]" >verified_user</span>
</div>
<div className="space-y-0.5" >
<div className="flex items-center gap-2" >
<span className="font-label-lg text-label-lg text-on-surface font-semibold" >Marketplace Scope Active</span>
<span className="px-2 py-0.5 rounded bg-surface-container-highest text-primary font-code-sm text-code-sm font-semibold uppercase" >Manual Settlement</span>
<span className="px-2 py-0.5 rounded bg-surface-container text-secondary font-code-sm text-code-sm font-medium" >Rails: Not enabled</span>
</div>
<p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed" >
          Vendor earnings reflect completed marketplace sales recorded against the payout engine: gross balance, amount held in refund windows, amounts already queued in open batches, and the amount payable now. In-store POS and counter sales are self-collected directly by merchants and are not tracked as platform earnings or payables.
        </p>
</div>
</div>

<div className="flex flex-wrap items-center gap-space-sm self-end lg:self-center" >
<div className="flex items-center bg-surface-container-lowest px-3 py-1.5 rounded-lg shadow-sm gap-2 text-on-surface" >
<span className="material-symbols-outlined text-secondary text-[16px]" >date_range</span>
<span className="font-label-md text-label-md font-semibold text-on-surface" >Next payout: {fullDate(overview?.nextPayoutDate)}</span>
</div>
<Link href={`?tab=reports`} className="flex items-center gap-1.5 bg-primary hover:bg-primary-container text-on-primary px-3 py-1.5 rounded-lg font-label-md text-label-md transition-all shadow-sm" >
<span className="material-symbols-outlined text-[16px]" >assessment</span>
<span >Statement Report</span>
</Link>
</div>
</div>

<div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-space-md" >

<div className="p-space-lg rounded-xl bg-surface-container-lowest shadow-sm flex flex-col justify-between relative overflow-hidden group hover:shadow-md transition-shadow" >
<div className="flex items-center justify-between" >
<span className="font-label-sm text-label-sm uppercase tracking-wider text-secondary font-semibold" >Total Vendor Balance</span>
<span className="w-7 h-7 rounded-lg bg-surface-container flex items-center justify-center text-primary" >
<span className="material-symbols-outlined text-[16px]" >account_balance_wallet</span>
</span>
</div>
<div className="mt-3" >
<div className="font-headline-lg text-headline-lg text-on-surface font-bold tracking-tight" >{money(totals?.balance)}</div>
<div className="flex items-center gap-1.5 mt-1 font-body-sm text-body-sm text-secondary" >
<span className="inline-flex items-center text-tertiary font-semibold" >{totals?.vendors ?? 0} vendors</span>
<span >• {money(totals?.available)} available</span>
<span className="font-code-sm text-code-sm text-on-surface-variant font-medium" >({money(totals?.inOpenBatches)} in batches)</span>
</div>
</div>
<div className="w-full bg-surface-container h-1 rounded-full mt-3 overflow-hidden" >
<div className="bg-primary h-full rounded-full" style={{ width: `${balanceShare}%` }} ></div>
</div>
</div>

<div className="p-space-lg rounded-xl bg-surface-container-lowest shadow-sm flex flex-col justify-between relative overflow-hidden group hover:shadow-md transition-shadow" >
<div className="flex items-center justify-between" >
<span className="font-label-sm text-label-sm uppercase tracking-wider text-secondary font-semibold" >Paid to Vendors (12m)</span>
<span className="w-7 h-7 rounded-lg bg-secondary-container flex items-center justify-center text-primary-container" >
<span className="material-symbols-outlined text-[16px]" >payments</span>
</span>
</div>
<div className="mt-3" >
<div className="font-headline-lg text-headline-lg text-primary font-bold tracking-tight" >{money(paid12m)}</div>
<div className="flex items-center gap-1.5 mt-1 font-body-sm text-body-sm text-secondary" >
<span className="px-1.5 py-0.2 rounded bg-surface-container font-code-sm text-code-sm text-primary font-bold" >{paidShare}%</span>
<span >cleared via manual transfers</span>
<span className="font-code-sm text-code-sm text-on-surface-variant font-medium" >({paidBatches} batches)</span>
</div>
</div>
<div className="w-full bg-surface-container h-1 rounded-full mt-3 overflow-hidden" >
<div className="bg-primary-container h-full rounded-full" style={{ width: `${paidShare}%` }} ></div>
</div>
</div>

<div className="p-space-lg rounded-xl bg-surface-container-lowest shadow-sm flex flex-col justify-between relative overflow-hidden group hover:shadow-md transition-shadow" >
<div className="flex items-center justify-between" >
<span className="font-label-sm text-label-sm uppercase tracking-wider text-secondary font-semibold" >Platform Take / Fees</span>
<span className="w-7 h-7 rounded-lg bg-surface-container flex items-center justify-center text-secondary" >
<span className="material-symbols-outlined text-[16px]" >percent</span>
</span>
</div>
<div className="mt-3" >
<div className="font-headline-lg text-headline-lg text-on-surface-variant font-bold tracking-tight inline-flex items-center gap-1.5" ><span className="material-symbols-outlined text-[24px]" >block</span> Not enabled</div>
<div className="flex items-center gap-1.5 mt-1 font-body-sm text-body-sm text-secondary" >
<span className="font-code-sm text-code-sm text-on-surface-variant font-bold" >No commission ledger</span>
<span >is recorded on payouts</span>
</div>
</div>
<div className="w-full bg-surface-container h-1 rounded-full mt-3 overflow-hidden" >
<div className="bg-surface-dim h-full rounded-full" style={{ width: "0%" }} ></div>
</div>
</div>

<div className="p-space-lg rounded-xl bg-surface-container-lowest shadow-sm flex flex-col justify-between relative overflow-hidden group hover:shadow-md transition-shadow" >
<div className="flex items-center justify-between" >
<span className="font-label-sm text-label-sm uppercase tracking-wider text-secondary font-semibold" >NBR AIT Deductions (5%)</span>
<span className="w-7 h-7 rounded-lg bg-surface-container-high flex items-center justify-center text-secondary" >
<span className="material-symbols-outlined text-[16px]" >receipt</span>
</span>
</div>
<div className="mt-3" >
<div className="font-headline-lg text-headline-lg text-on-surface-variant font-bold tracking-tight inline-flex items-center gap-1.5" ><span className="material-symbols-outlined text-[24px]" >block</span> Not enabled</div>
<div className="flex items-center gap-1.5 mt-1 font-body-sm text-body-sm text-secondary" >
<span className="w-2 h-2 rounded-full bg-surface-dim" ></span>
<span className="font-label-sm text-label-sm text-secondary" >No e-TIN or AIT challan generation</span>
</div>
</div>
<div className="w-full bg-surface-container h-1 rounded-full mt-3 overflow-hidden" >
<div className="bg-surface-dim h-full rounded-full" style={{ width: "0%" }} ></div>
</div>
</div>
</div>

<div className="grid grid-cols-1 lg:grid-cols-12 gap-space-md" >

<div className="lg:col-span-7 p-space-lg rounded-xl bg-surface-container-lowest shadow-sm flex flex-col justify-between" >
<div className="flex items-center justify-between mb-2" >
<div >
<h2 className="font-headline-sm text-headline-sm font-bold text-on-surface" >Monthly Net Earnings Trajectory</h2>
<p className="font-body-sm text-body-sm text-secondary" >Cleared payouts recorded per month (Last 6 Months)</p>
</div>
<div className="flex items-center gap-3 font-code-sm text-code-sm" >
<div className="flex items-center gap-1.5" >
<span className="w-2.5 h-2.5 rounded bg-primary" ></span>
<span className="text-on-surface" >Net Seller Payout</span>
</div>
<div className="flex items-center gap-1.5" >
<span className="w-2.5 h-2.5 rounded bg-surface-dim" ></span>
<span className="text-secondary" >Gross GMV: Not enabled</span>
</div>
</div>
</div>

<div className="w-full pt-4 pb-2" >
{months.length === 0 ? (
<div className="h-44 flex items-center justify-center font-body-sm text-body-sm text-secondary" >No disbursements recorded yet</div>
) : (
<svg className="w-full h-44 overflow-visible" fill="none" preserveAspectRatio="none" viewBox="0 0 540 140" >
<defs >
<linearGradient id="netGradient" x1="0" x2="0" y1="0" y2="1" >
<stop offset="0%" stopColor="#2a14b4" stopOpacity="0.25" ></stop>
<stop offset="100%" stopColor="#2a14b4" stopOpacity="0.0" ></stop>
</linearGradient>
</defs>

<line stroke="#eff4ff" strokeWidth="1" x1="0" x2="540" y1="20" y2="20" ></line>
<line stroke="#eff4ff" strokeWidth="1" x1="0" x2="540" y1="60" y2="60" ></line>
<line stroke="#eff4ff" strokeWidth="1" x1="0" x2="540" y1="100" y2="100" ></line>

<path d={chart.area} fill="url(#netGradient)" ></path>

<polyline points={chart.pts} stroke="#2a14b4" strokeLinecap="round" strokeWidth="3" ></polyline>

{chart.vals.map((v, i) => (
<circle key={i} cx={chart.xAt(i)} cy={chart.yAt(v)} fill={i === chart.vals.length - 1 ? "#4338ca" : "#2a14b4"} r={i === chart.vals.length - 1 ? 4.5 : 3.5} stroke={i === chart.vals.length - 1 ? "#ffffff" : "none"} strokeWidth="2" ></circle>
))}
</svg>
)}
<div className="flex items-center justify-between text-secondary font-code-sm text-code-sm mt-1 px-1" >
{months.map((m, i) => (
<span key={m.month} className={i === months.length - 1 ? "text-primary font-bold" : ""} >{monthLabel(m.month)} ({short(m.paid)})</span>
))}
</div>
</div>
<div className="pt-2 flex items-center justify-between font-body-sm text-body-sm text-secondary bg-surface-container-low px-3 py-1.5 rounded-lg" >
<span className="flex items-center gap-1.5" >
<span className="material-symbols-outlined text-[16px] text-tertiary" >info</span>
          Peak month: <strong className="text-on-surface" >{short(Math.max(0, ...chart.vals))}</strong> • Latest: <strong className="text-on-surface" >{short(chart.vals[chart.vals.length - 1] ?? 0)}</strong>
        </span>
<span className="font-code-sm text-code-sm text-secondary" >NBR AIT: Not enabled</span>
</div>
</div>

<div className="lg:col-span-5 p-space-lg rounded-xl bg-surface-container-lowest shadow-sm flex flex-col justify-between" >
<div >
<div className="flex items-center justify-between mb-1" >
<h2 className="font-headline-sm text-headline-sm font-bold text-on-surface" >Vendor Balance Distribution</h2>
<span className="font-code-sm text-code-sm font-semibold text-secondary" >Top by available</span>
</div>
<p className="font-body-sm text-body-sm text-secondary mb-3" >Share of tracked vendor balance across the top sellers</p>

<div className="space-y-2.5" >
{topVendors.length === 0 ? (
<div className="font-body-sm text-body-sm text-secondary" >No vendor balances recorded yet.</div>
) : topVendors.map((r, i) => {
const pct = Math.round((Number(r.eligibility.available) / topTotal) * 100);
return (
<div key={r.vendorId} >
<div className="flex justify-between font-label-md text-label-md mb-1" >
<span className="text-on-surface font-medium flex items-center gap-1.5 truncate" >
<span className={`w-2 h-2 rounded-full ${topBars[i]}`} ></span> {r.storeName}
</span>
<span className="font-code-sm text-code-sm text-on-surface font-bold" >{pct}% • {short(r.eligibility.available)}</span>
</div>
<div className="w-full bg-surface-container h-1.5 rounded-full overflow-hidden" >
<div className={`${topBars[i]} h-full rounded-full`} style={{ width: `${pct}%` }} ></div>
</div>
</div>
);
})}
</div>
</div>

<div className="mt-4 p-space-sm rounded-lg bg-surface-container-high/60 flex items-start gap-2" >
<span className="material-symbols-outlined text-[18px] text-secondary mt-0.5" >storefront</span>
<p className="font-body-sm text-body-sm text-on-surface-variant" >
<strong className="text-on-surface" >In-Store Exclusion Notice:</strong> POS offline turnover is self-settled by merchants at retail counters and is excluded from marketplace payable calculations.
        </p>
</div>
</div>
</div>

<div className="p-space-md rounded-xl bg-surface-container-lowest shadow-sm space-y-space-sm" >

<div className="flex flex-wrap items-center justify-between gap-space-sm pb-space-xs" >
<div className="flex items-center gap-1 bg-surface-container-low p-1 rounded-lg overflow-x-auto" >
{labels.map((t) => (
<button key={t.key || "all"} onClick={() => pickTab(t.key)} className={tab === t.key
  ? "px-3 py-1 rounded-lg bg-surface-container-lowest text-primary font-label-md text-label-md font-bold shadow-sm whitespace-nowrap"
  : "px-3 py-1 rounded-lg hover:bg-surface-container-high text-secondary font-label-md text-label-md font-medium transition-colors whitespace-nowrap"} >
{t.label} ({t.count})
</button>
))}
</div>
<div className="flex items-center gap-2" >
<Link href={`?tab=reports`} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface font-label-md text-label-md transition-colors" >
<span className="material-symbols-outlined text-[16px]" >receipt_long</span>
<span >Statement Report</span>
</Link>
<Link href={`?tab=settings`} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface font-label-md text-label-md transition-colors" >
<span className="material-symbols-outlined text-[16px]" >tune</span>
<span >Cycle Settings</span>
</Link>
</div>
</div>

<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-space-sm pt-space-xs" >
<div className="lg:col-span-8 relative" >
<span className="material-symbols-outlined absolute left-3 top-2.5 text-secondary text-[16px]" >search</span>
<input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} className="w-full h-9 pl-9 pr-3 rounded-lg bg-surface-container-low font-body-sm text-body-sm text-on-surface placeholder:text-secondary focus:outline-none focus:bg-surface-container-lowest focus:ring-1 focus:ring-primary shadow-sm" placeholder="Search vendor name or vendor id..." type="text" />
</div>
<div className="lg:col-span-2" >
<div className="h-9 px-3 rounded-lg bg-surface-container-low flex items-center justify-between text-on-surface-variant font-label-md text-label-md opacity-70 cursor-not-allowed" >
<span className="truncate" >Category: Not enabled</span>
<span className="material-symbols-outlined text-[16px] text-secondary" >expand_more</span>
</div>
</div>
<div className="lg:col-span-2" >
<div className="h-9 px-3 rounded-lg bg-surface-container-low flex items-center justify-between text-on-surface-variant font-label-md text-label-md opacity-70 cursor-not-allowed" >
<span className="truncate" >Tier: Not enabled</span>
<span className="material-symbols-outlined text-[16px] text-secondary" >expand_more</span>
</div>
</div>
</div>
</div>

<div className="rounded-xl bg-surface-container-lowest shadow-sm overflow-hidden" >
<div className="overflow-x-auto" >
<table className="w-full text-left border-collapse" >
<thead >
<tr className="bg-surface-container-low h-9 text-secondary font-code-sm text-code-sm uppercase tracking-wider" >
<th className="px-space-md py-2 font-semibold" >Vendor &amp; Store</th>
<th className="px-space-md py-2 font-semibold text-center" >Marketplace Orders</th>
<th className="px-space-md py-2 font-semibold text-right" >Gross GMV (BDT)</th>
<th className="px-space-md py-2 font-semibold text-right" >Commission Fee</th>
<th className="px-space-md py-2 font-semibold text-right" >NBR AIT (5%)</th>
<th className="px-space-md py-2 font-semibold text-right" >Adjustments</th>
<th className="px-space-md py-2 font-semibold text-right" >Net Take-Home</th>
<th className="px-space-md py-2 font-semibold text-center" >Settlement Status</th>
<th className="px-space-md py-2 font-semibold text-right" >Actions</th>
</tr>
</thead>
<tbody className="divide-y divide-surface-container-low font-body-sm text-body-sm text-on-surface" >
{slice.length === 0 ? (
<tr >
<td colSpan={9} className="px-space-md py-10 text-center font-body-sm text-body-sm text-secondary" >No vendor earnings match this view.</td>
</tr>
) : slice.map((r) => {
const kind = kindOf(r);
const badge = KIND[kind];
const tone = AVATAR[rows.indexOf(r) % AVATAR.length] ?? AVATAR[0];
return (
<tr key={r.vendorId} onClick={() => setSelectedId(r.vendorId)} className={`hover:bg-surface-container-low/60 transition-colors cursor-pointer ${selected?.vendorId === r.vendorId ? "bg-surface-container-low/60" : ""} ${kind === "hold" ? "bg-error-container/10" : ""}`} >
<td className="px-space-md py-3" >
<div className="flex items-center gap-space-sm" >
<div className={`w-8 h-8 rounded-lg ${tone} flex items-center justify-center font-label-md font-bold text-label-md`} >{initials(r.storeName)}</div>
<div >
<div className="flex items-center gap-1.5" >
<span className="font-label-lg text-label-lg font-bold text-on-surface" >{r.storeName}</span>
<span className={`px-1.5 py-0.2 rounded font-code-sm text-code-sm font-semibold uppercase ${badge.tone}`} >{badge.label}</span>
</div>
<div className="flex items-center gap-2 font-code-sm text-code-sm text-secondary" >
<span >#{r.vendorId.slice(0, 8).toUpperCase()}</span>
<span >•</span>
<span >Marketplace</span>
</div>
</div>
</div>
</td>
<td className="px-space-md py-3 text-center text-on-surface-variant" >
<div className="font-code-md text-code-md font-semibold" >Not enabled</div>
<span className="font-code-sm text-code-sm" >No order linkage</span>
</td>
<td className="px-space-md py-3 text-right font-code-md text-code-md text-on-surface-variant font-semibold" >Not enabled</td>
<td className="px-space-md py-3 text-right text-on-surface-variant" >
<span className="font-code-md text-code-md font-medium" >Not enabled</span>
<div className="font-code-sm text-code-sm text-secondary" >No commission ledger</div>
</td>
<td className="px-space-md py-3 text-right text-on-surface-variant" >
<span className="font-code-md text-code-md font-medium" >Not enabled</span>
<div className="font-code-sm text-code-sm text-secondary" >No AIT challan</div>
</td>
<td className="px-space-md py-3 text-right text-on-surface-variant" >
<span className="font-code-md text-code-md" >Not enabled</span>
<div className="font-code-sm text-code-sm text-secondary" >No adjustments</div>
</td>
<td className="px-space-md py-3 text-right" >
<div className={`font-headline-sm text-headline-sm font-bold ${kind === "ready" ? "text-primary" : "text-on-surface"}`} >{money(r.eligibility.amount)}</div>
<span className="font-code-sm text-code-sm text-secondary" >{money(r.totalPaid)} paid all-time</span>
</td>
<td className="px-space-md py-3 text-center" >
<div className="inline-flex flex-col items-center" >
<span className={`px-2 py-0.5 rounded-full font-code-sm text-code-sm font-semibold ${badge.tone}`} >{kind === "ready" ? "Payable now" : reasonLabel(r.eligibility.reasons)}</span>
<span className="font-code-sm text-code-sm text-secondary mt-0.5" >Next: {fullDate(r.nextPayoutDate)}</span>
</div>
</td>
<td className="px-space-md py-3 text-right" >
<div className="flex items-center justify-end gap-1" >
<Link onClick={(e) => e.stopPropagation()} href={`?tab=pending`} className="p-1 rounded hover:bg-surface-container text-secondary hover:text-primary transition-colors" title="Review in pending payouts" >
<span className="material-symbols-outlined text-[18px]" >visibility</span>
</Link>
<Link onClick={(e) => e.stopPropagation()} href={`?tab=reports`} className="p-1 rounded hover:bg-surface-container text-secondary hover:text-on-surface transition-colors" title="Statement report" >
<span className="material-symbols-outlined text-[18px]" >download</span>
</Link>
<Link onClick={(e) => e.stopPropagation()} href={`?tab=rules`} className="p-1 rounded hover:bg-surface-container text-secondary hover:text-on-surface transition-colors" title="Vendor rules" >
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

<div className="px-space-md py-3 bg-surface-container-low flex flex-col sm:flex-row items-center justify-between gap-space-sm text-secondary font-label-md text-label-md" >
<div className="flex items-center gap-2" >
<span >Showing {filtered.length === 0 ? 0 : (current - 1) * PAGE + 1} to {Math.min(current * PAGE, filtered.length)} of {filtered.length} vendor earnings records</span>
<span className="text-secondary" >•</span>
<span className="font-code-sm text-code-sm" >Page {current} of {pageCount}</span>
</div>
<div className="flex items-center gap-1" >
<button onClick={() => setPage(Math.max(1, current - 1))} disabled={current <= 1} className="px-2 py-1 rounded bg-surface-container-lowest text-secondary disabled:opacity-50 disabled:cursor-not-allowed" >Previous</button>
{[...Array(pageCount)].slice(0, 3).map((_, i) => (
<button key={i} onClick={() => setPage(i + 1)} className={current === i + 1 ? "px-2.5 py-1 rounded bg-primary text-on-primary font-semibold" : "px-2.5 py-1 rounded bg-surface-container-lowest text-on-surface hover:bg-surface-container"} >{i + 1}</button>
))}
{pageCount > 3 ? <span className="px-1 text-secondary" >...</span> : null}
<button onClick={() => setPage(Math.min(pageCount, current + 1))} disabled={current >= pageCount} className="px-2 py-1 rounded bg-surface-container-lowest text-on-surface hover:bg-surface-container disabled:opacity-50 disabled:cursor-not-allowed" >Next</button>
</div>
</div>
</div>

<div className="p-space-lg rounded-xl bg-surface-container-lowest shadow-sm space-y-space-md" >
<div className="flex flex-col md:flex-row md:items-center justify-between gap-space-sm pb-space-sm border-b border-surface-container" >
<div className="flex items-center gap-space-sm" >
<div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-on-primary font-headline-sm font-bold" >{selected ? initials(selected.storeName) : "—"}</div>
<div >
<div className="flex items-center gap-2" >
<h3 className="font-headline-sm text-headline-sm font-bold text-on-surface" >Earnings Statement Summary: {selected?.storeName ?? "No vendor selected"}</h3>
{selected ? <span className="font-code-sm text-code-sm bg-surface-container px-2 py-0.5 rounded text-primary font-bold" >#{selected.vendorId.slice(0, 8).toUpperCase()}</span> : null}
</div>
<p className="font-body-sm text-body-sm text-secondary" >Next payout: {fullDate(selected?.nextPayoutDate)} • {selected?.rule.cycle ?? "—"} cycle</p>
</div>
</div>
<div className="flex items-center gap-2" >
<button disabled className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-low text-on-surface-variant font-label-md text-label-md opacity-60 cursor-not-allowed" title="No mail provider is connected" >
<span className="material-symbols-outlined text-[16px]" >mail</span>
<span >Send Statement: Not enabled</span>
</button>
<button disabled className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container text-on-surface-variant font-label-md text-label-md opacity-60 cursor-not-allowed" title="No AIT certificate generation" >
<span className="material-symbols-outlined text-[16px]" >file_open</span>
<span >Tax Certificate: Not enabled</span>
</button>
</div>
</div>

<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-space-md" >

<div className="p-space-md rounded-lg bg-surface-container-low/70 space-y-1" >
<div className="font-label-sm text-label-sm text-secondary uppercase font-semibold" >Available Balance</div>
<div className="font-headline-sm text-headline-sm font-bold text-on-surface" >{money(selected?.eligibility.available)}</div>
<p className="font-code-sm text-code-sm text-secondary" >{money(selected?.eligibility.pendingInWindow)} pending • {money(selected?.eligibility.inOpenBatches)} in batches</p>
</div>

<div className="p-space-md rounded-lg bg-surface-container-low/70 space-y-1" >
<div className="font-label-sm text-label-sm text-secondary uppercase font-semibold" >Withholdings &amp; Fee</div>
<div className="font-headline-sm text-headline-sm font-bold text-on-surface-variant inline-flex items-center gap-1.5" ><span className="material-symbols-outlined text-[20px]" >block</span> Not enabled</div>
<p className="font-code-sm text-code-sm text-secondary" >No commission or AIT lines are recorded.</p>
</div>

<div className="p-space-md rounded-lg bg-surface-container space-y-1" >
<div className="font-label-sm text-label-sm text-primary uppercase font-bold" >Net Receivable</div>
<div className="font-headline-sm text-headline-sm font-bold text-primary" >{money(selected?.eligibility.amount)}</div>
<p className="font-code-sm text-code-sm text-primary font-medium" >{selected && selected.eligibility.payable ? "Payable now" : reasonLabel(selected?.eligibility.reasons)}</p>
</div>

<div className="p-space-md rounded-lg bg-surface-container-low/70 space-y-1" >
<div className="font-label-sm text-label-sm text-secondary uppercase font-semibold" >Payment Execution</div>
<div className="font-label-lg text-label-lg font-bold text-on-surface" >Manual transfer</div>
<p className="font-code-sm text-code-sm text-secondary" >{money(selected?.totalPaid)} paid all-time • Last {fullDate(selected?.lastPayoutAt)}</p>
</div>
</div>

<div className="p-space-sm rounded-lg bg-surface-container-low flex flex-wrap items-center justify-between gap-space-sm font-code-sm text-code-sm text-secondary" >
<div className="flex items-center gap-4" >
<span ><strong className="text-on-surface" >Total balance:</strong> {money(selected?.eligibility.balance)}</span>
<span ><strong className="text-on-surface" >Next payout:</strong> {fullDate(selected?.nextPayoutDate)}</span>
<span ><strong className="text-on-surface" >Hold:</strong> {selected?.rule.holdReason ?? (selected?.rule.paused ? "Paused" : "None")}</span>
</div>
<div className="flex items-center gap-1 text-secondary font-semibold" >
<span className="material-symbols-outlined text-[16px]" >block</span>
<span >Tax documents: Not enabled</span>
</div>
</div>
</div>
</div>
    </>
  );
}
