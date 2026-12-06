"use client";

// Base markup generated from vendor_payouts_batches_clearing_manifests/code.html
// (Stitch), then hand-wired to /admin/payouts/batches. No clearing engine or bank
// rail is connected, so those slots keep their place with a muted "Not enabled".
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  usePayoutBatchQuery,
  usePayoutBatchesQuery,
  usePayoutCreateBatchMutation,
  usePayoutExportBatchMutation,
  usePayoutOverviewQuery,
  usePayoutPreviewQuery,
  type PayoutBatch,
} from "@/features/billingApi";

const money = (v: string | number | null | undefined) =>
  `৳${Number(v ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const shortDate = (iso?: string | null) => {
  const d = iso ? new Date(iso) : null;
  return d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
};
const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "VN";

const STATUS: Record<string, { label: string; tone: string }> = {
  DRAFT: { label: "Draft", tone: "bg-surface-container-high text-on-surface-variant" },
  PENDING_APPROVAL: { label: "Pending Approval", tone: "bg-amber-100 text-amber-900" },
  APPROVED: { label: "Approved", tone: "bg-primary-fixed text-primary" },
  EXPORTED: { label: "Exported", tone: "bg-primary-fixed text-primary" },
  PARTIALLY_PAID: { label: "Partially Paid", tone: "bg-amber-100 text-amber-900" },
  PAID: { label: "Paid", tone: "bg-emerald-50 text-emerald-800" },
  FAILED: { label: "Failed", tone: "bg-error-container text-error" },
  CANCELLED: { label: "Cancelled", tone: "bg-surface-container text-secondary" },
};
const ITEM_STATUS: Record<string, string> = {
  PENDING: "bg-surface-container text-on-surface-variant",
  APPROVED: "bg-primary-fixed text-primary",
  HELD: "bg-amber-100 text-amber-900",
  PAID: "bg-emerald-100 text-emerald-800",
  FAILED: "bg-error-container text-error",
  REVERSED: "bg-surface-container text-secondary",
  CANCELLED: "bg-surface-container text-secondary",
};
const PROCESSING = ["PENDING_APPROVAL", "APPROVED", "EXPORTED"];
const COMPLETED = ["PAID", "PARTIALLY_PAID"];
const OPEN = ["DRAFT", "PENDING_APPROVAL", "APPROVED"];

type Tab = "all" | "processing" | "completed" | "exceptions" | "drafts";

export function BatchesScreen() {
  const { data: batchesRes, refetch, isFetching } = usePayoutBatchesQuery();
  const { data: overviewRes } = usePayoutOverviewQuery();
  const { data: previewRes } = usePayoutPreviewQuery({ onlyDue: true });
  const [createBatch, createState] = usePayoutCreateBatchMutation();
  const [exportBatch] = usePayoutExportBatchMutation();

  const rows = batchesRes?.data?.rows ?? [];
  const overview = overviewRes?.data;
  const preview = previewRes?.data;
  const policy = overview?.policy ?? preview?.policy;
  const nextDate = overview?.nextPayoutDate;

  const [tab, setTab] = useState<Tab>("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const currentId = selectedId ?? rows[0]?.id ?? null;
  const { data: detailRes } = usePayoutBatchQuery(currentId ?? "", { skip: !currentId });
  const current = detailRes?.data ?? rows.find((b) => b.id === currentId) ?? null;
  const items = current?.items ?? [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((b) => {
      if (q && !b.batchNumber.toLowerCase().includes(q) && !(b.periodKey ?? "").toLowerCase().includes(q)) return false;
      if (tab === "processing") return PROCESSING.includes(b.status);
      if (tab === "completed") return COMPLETED.includes(b.status);
      if (tab === "exceptions") return b.status === "FAILED";
      if (tab === "drafts") return OPEN.includes(b.status);
      return true;
    });
  }, [rows, query, tab]);

  const total = (statuses: string[]) =>
    rows.filter((b) => statuses.includes(b.status)).reduce((s, b) => s + Number(b.totalAmount), 0);
  const countOf = (statuses: string[]) => rows.filter((b) => statuses.includes(b.status)).length;
  const inFlight = rows.filter((b) => PROCESSING.includes(b.status));

  const createManual = async () => {
    setNote(null);
    try {
      const res = await createBatch({}).unwrap();
      setSelectedId(res.data.id);
      setNote(`Batch ${res.data.batchNumber} drafted.`);
    } catch (e) {
      setNote((e as { data?: { message?: string } })?.data?.message ?? "Could not create a batch.");
    }
  };
  const download = async (id: string) => {
    setNote(null);
    try {
      const res = await exportBatch(id).unwrap();
      const url = URL.createObjectURL(res.blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.fileName;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setNote((e as { data?: { message?: string } })?.data?.message ?? "Export failed.");
    }
  };

  const tabs: { key: Tab; label: string; badge?: string; error?: boolean }[] = [
    { key: "all", label: `All Batches (${rows.length})` },
    { key: "processing", label: "Processing / In Flight", badge: String(countOf(PROCESSING)) },
    { key: "completed", label: `Completed (${countOf(COMPLETED)})` },
    { key: "exceptions", label: "Exceptions & Retries", badge: String(countOf(["FAILED"])), error: true },
  ];

  return (
    <>
<div className="flex flex-col w-full" >

<div className="mb-space-md p-space-sm bg-surface-container-low rounded-xl flex flex-wrap items-center justify-between gap-space-sm shadow-sm" >
<div className="flex items-center gap-space-sm" >
<div className="w-6 h-6 rounded bg-primary text-on-primary flex items-center justify-center shrink-0" >
<span className="material-symbols-outlined text-[16px]" >info</span>
</div>
<p className="font-body-sm text-body-sm text-on-surface" >
<strong className="font-label-md text-label-md text-primary" >Marketplace Scope Active:</strong> 
        Disbursement batches contain only verified digital marketplace transactions. In-store POS &amp; cash sales are self-collected directly at retail counters and excluded from central clearing.
      </p>
</div>
<div className="flex items-center gap-space-xs font-code-sm text-code-sm text-secondary shrink-0" >
<span className="w-2 h-2 rounded-full bg-emerald-500" ></span>
<span >Ledger v1 • No bank rail connected</span>
</div>
</div>

<div className="flex flex-col xl:flex-row xl:items-center justify-between gap-space-md mb-space-lg" >
<div >
<div className="flex items-center gap-space-sm flex-wrap" >
<h1 className="font-headline-lg text-headline-lg text-on-surface tracking-tight" >Disbursement &amp; Clearing Batches</h1>
<span className="px-2.5 py-0.5 rounded-full bg-surface-container-high text-primary font-label-sm text-label-sm uppercase tracking-wide flex items-center gap-1" >
<span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" ></span>
          {policy?.autoPropose ? "Automated" : "Manual"} {policy?.cycle ?? "WEEKLY"} Cycle
        </span>
</div>
<p className="font-body-md text-body-md text-secondary mt-1 max-w-3xl" >
        Track settlement batches, approved payouts, and exported bank manifests for marketplace orders. Payout providers are not connected — batches are approved, exported, then marked paid manually.
      </p>
</div>

<div className="flex items-center gap-space-sm flex-wrap shrink-0" >
<Link className="h-9 px-3.5 rounded bg-surface-container-lowest hover:bg-surface-container text-on-surface font-label-md text-label-md shadow-sm transition-colors flex items-center gap-1.5" href="/admin-dashboard/payouts?tab=settings" >
<span className="material-symbols-outlined text-[18px] text-secondary" >tune</span>
<span >Batch Settings</span>
</Link>
<Link className="h-9 px-3.5 rounded bg-surface-container-lowest hover:bg-surface-container text-on-surface font-label-md text-label-md shadow-sm transition-colors flex items-center gap-1.5" href="/admin-dashboard/payouts?tab=reports" >
<span className="material-symbols-outlined text-[18px] text-secondary" >file_download</span>
<span >Bank Manifest (XLSX)</span>
</Link>
<button className="h-9 px-4 rounded bg-primary hover:bg-primary-container text-on-primary font-label-md text-label-md shadow-sm transition-all flex items-center gap-1.5 active:scale-95 disabled:opacity-60" onClick={createManual} disabled={createState.isLoading} >
<span className="material-symbols-outlined text-[18px]" >add_circle</span>
<span >{createState.isLoading ? "Generating…" : "Generate Manual Batch"}</span>
</button>
</div>
</div>
{note && <div className="mb-space-md px-space-md py-space-sm rounded-lg bg-surface-container text-body-sm font-body-sm text-on-surface" >{note}</div>}

<div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-space-md mb-space-lg" >

<div className="p-space-lg bg-surface-container-lowest rounded-xl shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group" >
<div className="flex items-center justify-between mb-space-sm" >
<span className="font-code-sm text-code-sm uppercase tracking-wider text-secondary" >Total Paid Out</span>
<div className="w-8 h-8 rounded-lg bg-surface-container-low text-primary flex items-center justify-center" >
<span className="material-symbols-outlined text-[18px]" >check_circle</span>
</div>
</div>
<div className="flex items-baseline gap-1.5 mb-1" >
<span className="font-code-sm text-code-sm font-semibold text-secondary" >৳</span>
<span className="font-headline-md text-headline-md font-bold text-on-surface tracking-tight" >{money(total(COMPLETED)).replace("৳", "")}</span>
<span className="font-code-sm text-code-sm text-secondary" >BDT</span>
</div>
<div className="flex items-center gap-2 font-body-sm text-body-sm text-secondary" >
<span className="text-emerald-700 font-semibold flex items-center gap-0.5" >
<span className="material-symbols-outlined text-[14px]" >trending_up</span> {countOf(COMPLETED)} batches
        </span>
<span >•</span>
<span >{countOf(["PAID"])} fully paid</span>
</div>
<div className="mt-space-sm w-full bg-surface-container-low rounded-full h-1 overflow-hidden" >
<div className="bg-primary h-full rounded-full" style={{ width: "100%" }} ></div>
</div>
</div>

<div className="p-space-lg bg-surface-container-lowest rounded-xl shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group" >
<div className="flex items-center justify-between mb-space-sm" >
<span className="font-code-sm text-code-sm uppercase tracking-wider text-secondary" >In Clearing / Pending</span>
<div className="w-8 h-8 rounded-lg bg-surface-container text-primary flex items-center justify-center" >
<span className="material-symbols-outlined text-[18px]" >sync</span>
</div>
</div>
<div className="flex items-baseline gap-1.5 mb-1" >
<span className="font-code-sm text-code-sm font-semibold text-secondary" >৳</span>
<span className="font-headline-md text-headline-md font-bold text-primary tracking-tight" >{money(total(PROCESSING)).replace("৳", "")}</span>
<span className="font-code-sm text-code-sm text-secondary" >BDT</span>
</div>
<div className="flex items-center gap-1.5 font-body-sm text-body-sm text-secondary truncate" >
<span className="font-code-sm text-code-sm font-medium text-primary" >{inFlight[0]?.batchNumber ?? "—"}</span>
<span >•</span>
<span >{inFlight.reduce((s, b) => s + b.vendorCount, 0)} Vendors queued</span>
</div>
<div className="mt-space-sm flex items-center gap-1 text-[11px] text-secondary" >
<span className="w-1.5 h-1.5 rounded-full bg-primary" ></span>
<span >Bank rail status: Not enabled</span>
</div>
</div>

<div className="p-space-lg bg-surface-container-lowest rounded-xl shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group" >
<div className="flex items-center justify-between mb-space-sm" >
<span className="font-code-sm text-code-sm uppercase tracking-wider text-secondary" >Exceptions &amp; Failed</span>
<div className="w-8 h-8 rounded-lg bg-error-container text-error flex items-center justify-center" >
<span className="material-symbols-outlined text-[18px]" >report_problem</span>
</div>
</div>
<div className="flex items-baseline gap-1.5 mb-1" >
<span className="font-code-sm text-code-sm font-semibold text-secondary" >৳</span>
<span className="font-headline-md text-headline-md font-bold text-error tracking-tight" >{money(total(["FAILED"])).replace("৳", "")}</span>
<span className="font-code-sm text-code-sm text-secondary" >BDT</span>
</div>
<div className="flex items-center justify-between font-body-sm text-body-sm text-secondary" >
<span >{countOf(["FAILED"])} transfers flagged</span>
<Link className="font-label-sm text-label-sm text-error font-semibold hover:underline" href="/admin-dashboard/payouts?tab=transactions" >Review Item Queue →</Link>
</div>
<div className="mt-space-sm flex items-center gap-1 font-code-sm text-code-sm text-secondary truncate" >
<span >{rows.find((b) => b.status === "FAILED")?.failedReason ?? "No failed batch recorded"}</span>
</div>
</div>

<div className="p-space-lg bg-surface-container-lowest rounded-xl shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group" >
<div className="flex items-center justify-between mb-space-sm" >
<span className="font-code-sm text-code-sm uppercase tracking-wider text-secondary" >Next Auto-Batch Run</span>
<div className="w-8 h-8 rounded-lg bg-surface-container-high text-primary flex items-center justify-center" >
<span className="material-symbols-outlined text-[18px]" >schedule</span>
</div>
</div>
<div className="flex items-baseline gap-1.5 mb-1" >
<span className="font-headline-md text-headline-md font-bold text-on-surface tracking-tight" >{shortDate(nextDate)}</span>
</div>
<div className="flex items-center gap-1.5 font-body-sm text-body-sm text-secondary" >
<span className="px-1.5 py-0.5 rounded bg-surface-container font-code-sm text-code-sm text-primary font-medium" >{policy?.autoPropose ? "Auto-trigger OK" : "Manual approval"}</span>
<span >•</span>
<span >Est. {money(preview?.totals.payableNow)}</span>
</div>
<div className="mt-space-sm flex items-center justify-between font-code-sm text-code-sm text-secondary" >
<span >{preview?.totals.payableVendors ?? 0} vendors ready for clearing</span>
<span className="text-emerald-700 font-medium" >{policy?.cycle ?? "WEEKLY"} cycle</span>
</div>
</div>
</div>

<div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm mb-space-md space-y-space-md" >

<div className="flex flex-wrap items-center justify-between gap-space-sm pb-space-sm" >
<div className="flex items-center gap-space-xs bg-surface-container-low p-1 rounded-lg overflow-x-auto" >
{tabs.map((t) => (
<button key={t.key} className={tab === t.key ? "px-3 py-1.5 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm font-semibold shadow-sm transition-all whitespace-nowrap flex items-center gap-1.5" : "px-3 py-1.5 rounded-lg text-secondary hover:text-on-surface hover:bg-surface-container-high font-label-sm text-label-sm font-medium transition-colors whitespace-nowrap flex items-center gap-1.5"} onClick={() => setTab(t.key)} >
<span className={t.error && tab !== t.key ? "text-error" : undefined} >{t.label}</span>
{t.badge && t.badge !== "0" && <span className={t.error ? "px-1.5 py-0.2 rounded-full bg-error-container text-error font-code-sm text-[10px] font-bold" : "px-1.5 py-0.2 rounded-full bg-primary-fixed text-primary font-code-sm text-[10px]"} >{t.badge}</span>}
</button>
))}
</div>
<div className="flex items-center gap-space-sm font-code-sm text-code-sm text-secondary" >
<span >Displaying 1–{filtered.length} of {rows.length} Batches</span>
<button className="p-1 rounded hover:bg-surface-container text-secondary hover:text-on-surface" onClick={() => refetch()} title="Refresh" >
<span className={isFetching ? "material-symbols-outlined text-[18px] animate-spin" : "material-symbols-outlined text-[18px]"} >refresh</span>
</button>
</div>
</div>

<div className="grid grid-cols-1 md:grid-cols-12 gap-space-sm" >
<div className="md:col-span-5 relative" >
<span className="material-symbols-outlined absolute left-3 top-2.5 text-secondary text-[18px]" >search</span>
<input className="w-full h-9 pl-9 pr-4 rounded bg-surface font-body-sm text-body-sm text-on-surface placeholder:text-secondary focus:outline-none focus:ring-1 focus:ring-primary shadow-sm" placeholder="Search batch ID or period key..." type="text" value={query} onChange={(e) => setQuery(e.target.value)} />
</div>
<div className="md:col-span-3" >
<div className="relative" >
<select className="w-full h-9 pl-3 pr-8 rounded bg-surface font-body-sm text-body-sm text-secondary shadow-sm appearance-none cursor-not-allowed" disabled title="Not enabled" >
<option >All Clearing Rails — Not enabled</option>
</select>
<span className="material-symbols-outlined absolute right-2.5 top-2.5 text-secondary pointer-events-none text-[16px]" >expand_more</span>
</div>
</div>
<div className="md:col-span-2" >
<div className="relative" >
<select className="w-full h-9 pl-3 pr-8 rounded bg-surface font-body-sm text-body-sm text-on-surface focus:outline-none focus:ring-1 focus:ring-primary shadow-sm appearance-none cursor-pointer" >
<option >{policy?.cycle ?? "WEEKLY"} Cycle (Current)</option>
<option >All History</option>
</select>
<span className="material-symbols-outlined absolute right-2.5 top-2.5 text-secondary pointer-events-none text-[16px]" >calendar_month</span>
</div>
</div>
<div className="md:col-span-2 flex items-center justify-end gap-space-xs" >
<button className="h-9 px-3 w-full rounded bg-surface-container-high text-secondary font-label-md text-label-md flex items-center justify-center gap-1 opacity-60 cursor-not-allowed" disabled >
<span className="material-symbols-outlined text-[16px] text-secondary" >filter_list</span>
<span >More Filters</span>
</button>
</div>
</div>
</div>

<div className="grid grid-cols-1 2xl:grid-cols-12 gap-space-md mb-space-lg" >

<div className="2xl:col-span-8 bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden flex flex-col" >
<div className="px-space-md py-space-sm bg-surface-container-low flex items-center justify-between" >
<div className="flex items-center gap-2" >
<span className="font-label-lg text-label-lg text-on-surface" >Clearing Runs &amp; Batches</span>
{current && <span className="px-2 py-0.5 rounded bg-surface-container text-primary font-code-sm text-code-sm font-semibold" >Selected: {current.batchNumber}</span>}
</div>
<div className="flex items-center gap-space-sm font-code-sm text-code-sm text-secondary" >
<span className="flex items-center gap-1" >
<span className="w-2 h-2 rounded-full bg-emerald-500" ></span> Ledger connected • bank rails not enabled
          </span>
</div>
</div>

<div className="overflow-x-auto w-full" >
<table className="w-full text-left border-collapse" >
<thead >
<tr className="bg-surface-container-low font-code-sm text-code-sm text-secondary uppercase tracking-wider h-9" >
<th className="pl-space-md pr-space-xs font-medium" >Batch ID / Period</th>
<th className="px-space-xs font-medium" >Cycle / Window</th>
<th className="px-space-xs font-medium text-center" >Vendors &amp; Items</th>
<th className="px-space-xs font-medium text-right" >Batch Amount</th>
<th className="px-space-xs font-medium" >Clearing Rail</th>
<th className="px-space-xs font-medium" >Status &amp; Progress</th>
<th className="pr-space-md pl-space-xs font-medium text-right" >Actions</th>
</tr>
</thead>
<tbody className="divide-y divide-surface-container-low font-body-sm text-body-sm text-on-surface" >
{filtered.length === 0 ? (
<tr >
<td className="pl-space-md py-space-sm text-secondary" colSpan={7} >No batches match these filters.</td>
</tr>
) : filtered.map((b) => {
const meta = STATUS[b.status] ?? { label: b.status, tone: "bg-surface-container text-secondary" };
const progress = b.status === "PAID" ? 100 : b.status === "PARTIALLY_PAID" ? 50 : 0;
const selected = b.id === currentId;
return (
<tr key={b.id} onClick={() => setSelectedId(b.id)} className={selected ? "bg-surface-container-high/40 hover:bg-surface-container-high transition-colors cursor-pointer" : b.status === "FAILED" ? "hover:bg-surface-container-low transition-colors bg-error-container/10 cursor-pointer" : "hover:bg-surface-container-low transition-colors cursor-pointer"} >
<td className="pl-space-md py-space-sm" >
<div className="flex items-start gap-space-xs" >
<div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${b.status === "FAILED" ? "bg-error" : b.status === "PAID" ? "bg-emerald-500" : PROCESSING.includes(b.status) ? "bg-primary" : "bg-amber-500"}`} ></div>
<div >
<div className="font-label-md text-label-md font-bold text-primary flex items-center gap-1.5" >
<span className={b.status === "FAILED" ? "text-error" : selected ? "text-primary" : "text-on-surface"} >{b.batchNumber}</span>
{selected && <span className="px-1.5 py-0.2 rounded bg-surface-container text-primary font-code-sm text-[10px]" >SELECTED</span>}
</div>
<div className="font-code-sm text-code-sm text-secondary" >{b.periodKey ?? b.id.slice(0, 10)}</div>
<div className="font-code-sm text-[10px] text-secondary" >Created: {shortDate(b.createdAt)}</div>
</div>
</div>
</td>
<td className="px-space-xs py-space-sm" >
<div className="font-label-sm text-label-sm font-semibold text-on-surface" >{b.cycle ?? policy?.cycle ?? "WEEKLY"} Marketplace</div>
<div className="font-code-sm text-[10px] text-secondary" >Scheduled: {shortDate(b.scheduledFor)}</div>
<div className="font-code-sm text-[10px] text-secondary" >{b.systemCreated ? "Auto-generated" : "Manual batch"}</div>
</td>
<td className="px-space-xs py-space-sm text-center" >
<div className="font-label-md text-label-md font-bold text-on-surface" >{b.vendorCount}</div>
<div className="font-code-sm text-[10px] text-secondary" >{b.items?.length ?? "—"} items</div>
</td>
<td className="px-space-xs py-space-sm text-right" >
<div className={b.status === "FAILED" ? "font-code-md text-code-md font-bold text-error" : "font-code-md text-code-md font-bold text-on-surface"} >৳ {money(b.totalAmount).replace("৳", "")}</div>
<div className="font-code-sm text-[10px] text-secondary" >{b.exportedAt ? `Exported ${shortDate(b.exportedAt)}` : "Not exported"}</div>
</td>
<td className="px-space-xs py-space-sm" >
<div className="flex flex-col gap-0.5" >
<span className="font-label-sm text-label-sm font-medium text-secondary flex items-center gap-1" >
<span className="material-symbols-outlined text-[14px] text-secondary" >account_balance</span>
                    Not enabled
                  </span>
<span className="font-code-sm text-[10px] text-secondary" >No clearing rail connected</span>
</div>
</td>
<td className="px-space-xs py-space-sm" >
<div className="w-36" >
<div className="flex items-center justify-between text-[11px] mb-1" >
<span className={meta.tone.includes("erro") ? "font-semibold text-error" : "font-semibold text-primary"} >{meta.label}</span>
<span className="font-code-sm text-secondary" >{progress}%</span>
</div>
<div className="w-full bg-surface-container rounded-full h-1.5 overflow-hidden" >
<div className="bg-primary h-full rounded-full transition-all duration-500" style={{ width: `${progress}%` }} ></div>
</div>
<div className="font-code-sm text-[10px] text-secondary mt-1" >{b.approvedAt ? `Approved ${shortDate(b.approvedAt)}` : "Awaiting approval"}</div>
</div>
</td>
<td className="pr-space-md py-space-sm text-right" >
<div className="flex items-center justify-end gap-1" >
<button className="p-1 rounded hover:bg-surface-container-high text-primary" title="Inspect batch" onClick={() => setSelectedId(b.id)} >
<span className="material-symbols-outlined text-[18px]" >visibility</span>
</button>
<button className={b.status === "APPROVED" || b.status === "EXPORTED" || COMPLETED.includes(b.status) ? "p-1 rounded hover:bg-surface-container-high text-secondary hover:text-on-surface" : "p-1 rounded text-secondary/40 cursor-not-allowed"} disabled={!(b.status === "APPROVED" || b.status === "EXPORTED" || COMPLETED.includes(b.status))} title={b.status === "APPROVED" || b.status === "EXPORTED" || COMPLETED.includes(b.status) ? "Export bank sheet" : "Approve the batch before exporting"} onClick={() => download(b.id)} >
<span className="material-symbols-outlined text-[18px]" >download</span>
</button>
<Link className="p-1 rounded hover:bg-surface-container-high text-secondary hover:text-on-surface" href="/admin-dashboard/payouts?tab=audit" >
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

<div className="px-space-md py-space-sm bg-surface-container-lowest flex items-center justify-between border-t border-surface-container-low mt-auto" >
<div className="flex items-center gap-2 font-code-sm text-code-sm text-secondary" >
<span >Rows per page:</span>
<select className="h-7 px-2 bg-surface-container-low rounded text-on-surface font-code-sm text-code-sm focus:outline-none" >
<option >{rows.length || 10}</option>
</select>
</div>
<div className="flex items-center gap-1" >
<button className="w-8 h-8 rounded flex items-center justify-center text-secondary opacity-40" disabled >
<span className="material-symbols-outlined text-[18px]" >chevron_left</span>
</button>
<button className="w-8 h-8 rounded flex items-center justify-center bg-primary text-on-primary font-code-sm text-code-sm font-bold" >1</button>
<button className="w-8 h-8 rounded flex items-center justify-center text-secondary opacity-40" disabled >
<span className="material-symbols-outlined text-[18px]" >chevron_right</span>
</button>
</div>
</div>
</div>

<div className="2xl:col-span-4 bg-surface-container-lowest rounded-xl shadow-sm flex flex-col overflow-hidden" >

<div className="p-space-md bg-surface-container-low flex items-center justify-between" >
<div className="flex items-center gap-space-sm" >
<div className="w-7 h-7 rounded bg-primary text-on-primary flex items-center justify-center font-code-sm text-code-sm font-bold" >
<span className="material-symbols-outlined text-[16px]" >receipt</span>
</div>
<div >
<div className="flex items-center gap-1.5" >
<span className="font-label-lg text-label-lg font-bold text-on-surface" >Batch Inspection: {current?.batchNumber ?? "—"}</span>
{current && <span className="px-1.5 py-0.2 rounded bg-surface-container text-primary font-code-sm text-[10px]" >{(STATUS[current.status] ?? { label: current.status }).label.toUpperCase()}</span>}
</div>
<div className="font-code-sm text-code-sm text-secondary" >{current?.approvedSnapshotHash ? `Hash: ${current.approvedSnapshotHash.slice(0, 12)}…` : "Hash: not approved yet"}</div>
</div>
</div>
<Link className="p-1 rounded hover:bg-surface-container text-secondary hover:text-on-surface" href="/admin-dashboard/payouts?tab=batches" >
<span className="material-symbols-outlined text-[18px]" >close</span>
</Link>
</div>

<div className="p-space-md space-y-space-md overflow-y-auto" >

<div className="p-space-sm rounded-lg bg-surface-container-low space-y-space-xs font-code-sm text-code-sm" >
<div className="flex items-center justify-between text-secondary" >
<span >Scheduled for:</span>
<span className="font-bold text-on-surface" >{shortDate(current?.scheduledFor)}</span>
</div>
<div className="flex items-center justify-between text-secondary" >
<span >Vendor count:</span>
<span className="font-bold text-on-surface" >{current?.vendorCount ?? 0} vendors</span>
</div>
<div className="flex items-center justify-between text-secondary" >
<span >Exported:</span>
<span className={current?.exportedAt ? "text-on-surface font-semibold" : "text-secondary"} >{current?.exportedAt ? shortDate(current.exportedAt) : "Not exported"}</span>
</div>
<div className="flex items-center justify-between text-secondary" >
<span >Clearing session:</span>
<span className="text-secondary font-semibold inline-flex items-center gap-1" ><span className="material-symbols-outlined text-[14px]" >block</span> Not enabled</span>
</div>
</div>

<div >
<div className="flex items-center justify-between mb-space-xs" >
<span className="font-label-md text-label-md font-semibold text-on-surface" >Disbursement Channel Distribution</span>
<span className="font-code-sm text-code-sm text-secondary" >Not enabled</span>
</div>

<div className="w-full h-3 bg-surface-container-low rounded-full overflow-hidden flex mb-2" >
</div>
<div className="grid grid-cols-3 gap-2 font-code-sm text-[11px]" >
<div className="flex items-center gap-1.5" >
<span className="w-2 h-2 rounded bg-surface-dim shrink-0" ></span>
<div className="truncate" >
<div className="text-secondary truncate" >BEFTN</div>
<div className="font-semibold text-secondary" >Not enabled</div>
</div>
</div>
<div className="flex items-center gap-1.5" >
<span className="w-2 h-2 rounded bg-surface-dim shrink-0" ></span>
<div className="truncate" >
<div className="text-secondary truncate" >bKash</div>
<div className="font-semibold text-secondary" >Not enabled</div>
</div>
</div>
<div className="flex items-center gap-1.5" >
<span className="w-2 h-2 rounded bg-surface-dim shrink-0" ></span>
<div className="truncate" >
<div className="text-secondary truncate" >Nagad</div>
<div className="font-semibold text-secondary" >Not enabled</div>
</div>
</div>
</div>
</div>

<div >
<div className="flex items-center justify-between mb-space-xs" >
<span className="font-label-md text-label-md font-semibold text-on-surface" >Line Items ({items.length})</span>
<Link className="font-label-sm text-label-sm text-primary font-semibold hover:underline" href="/admin-dashboard/payouts?tab=transactions" >View All →</Link>
</div>
<div className="space-y-space-xs" >
{items.length === 0 ? (
<div className="p-space-sm rounded-lg bg-surface text-secondary font-body-sm text-body-sm" >No line items loaded for this batch.</div>
) : items.slice(0, 4).map((it) => (
<div key={it.id} className="p-space-sm rounded-lg bg-surface hover:bg-surface-container-low transition-colors flex items-center justify-between" >
<div className="flex items-center gap-space-xs min-w-0" >
<div className="w-7 h-7 rounded-full bg-surface-container text-on-surface font-label-sm text-label-sm font-bold flex items-center justify-center shrink-0" >
                  {initials(it.vendor?.storeName ?? it.vendorId.slice(0, 4))}
                </div>
<div className="min-w-0" >
<div className="font-label-sm text-label-sm font-bold text-on-surface truncate" >{it.vendor?.storeName ?? it.vendorId.slice(0, 12)}</div>
<div className="font-code-sm text-[10px] text-secondary truncate" >{it.paymentProviderName ?? "Provider: Not enabled"}</div>
</div>
</div>
<div className="text-right shrink-0" >
<div className="font-code-sm text-code-sm font-bold text-on-surface" >৳ {money(it.amount).replace("৳", "")}</div>
<span className={`px-1.5 py-0.2 rounded font-code-sm text-[10px] font-semibold ${ITEM_STATUS[it.status] ?? "bg-surface-container text-secondary"}`} >{it.status}</span>
</div>
</div>
))}
</div>
</div>

<div className="pt-space-sm border-t border-surface-container-low space-y-space-xs" >
<button className="w-full h-9 rounded bg-surface-container text-secondary font-label-md text-label-md font-semibold flex items-center justify-center gap-1.5 opacity-60 cursor-not-allowed" disabled title="Not enabled" >
<span className="material-symbols-outlined text-[18px]" >sync_alt</span>
<span >Re-query Bank API Status</span>
</button>
<div className="grid grid-cols-2 gap-space-xs" >
<button className="h-8 rounded bg-surface hover:bg-surface-container text-on-surface font-label-sm text-label-sm font-medium transition-colors flex items-center justify-center gap-1 disabled:opacity-50" disabled={!current} onClick={() => current && download(current.id)} >
<span className="material-symbols-outlined text-[16px] text-secondary" >file_download</span>
<span >Export Advices</span>
</button>
<Link className="h-8 rounded bg-surface hover:bg-surface-container text-on-surface font-label-sm text-label-sm font-medium transition-colors flex items-center justify-center gap-1" href="/admin-dashboard/payouts?tab=audit" >
<span className="material-symbols-outlined text-[16px] text-secondary" >history</span>
<span >Audit Trail</span>
</Link>
</div>
</div>
</div>
</div>
</div>

<div className="p-space-lg bg-surface-container-low rounded-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-space-md" >
<div className="flex items-center gap-space-md" >
<div className="w-10 h-10 rounded-lg bg-surface-container text-primary flex items-center justify-center shrink-0" >
<span className="material-symbols-outlined text-[24px]" >verified</span>
</div>
<div >
<div className="font-label-lg text-label-lg font-bold text-on-surface" >{policy?.cycle ?? "WEEKLY"} Payout Cycle Protocol</div>
<p className="font-body-sm text-body-sm text-secondary" >
          Batches are scheduled on{" "}
          {["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][policy?.weekday ?? 0] ?? "Monday"} at the cycle cutoff, with a {policy?.settlementDelayDays ?? 0}-day settlement delay and a {policy?.refundWindowDays ?? 0}-day refund window. Bank clearing files are exported as XLSX; transmission is manual.
        </p>
</div>
</div>
<div className="flex items-center gap-space-sm shrink-0" >
<Link className="h-8 px-3 rounded bg-surface-container-lowest hover:bg-surface-container text-on-surface font-label-sm text-label-sm transition-colors flex items-center gap-1" href="/admin-dashboard/payouts?tab=settings" >
<span className="material-symbols-outlined text-[16px]" >menu_book</span>
<span >Cycle Settings</span>
</Link>
<Link className="h-8 px-3 rounded bg-surface-container-lowest hover:bg-surface-container text-on-surface font-label-sm text-label-sm transition-colors flex items-center gap-1" href="/admin-dashboard/payouts?tab=reports" >
<span className="material-symbols-outlined text-[16px]" >help</span>
<span >Reports</span>
</Link>
</div>
</div>


</div>
    </>
  );
}
