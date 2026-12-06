"use client";

// Base markup generated from vendor_payouts_transactions_ledger/code.html
// (Stitch), then hand-wired to /admin/payouts/items. No bank/gateway rail, no
// commission or AIT ledger, and no order linkage are connected, so those slots
// keep their place with a muted "Not enabled" instead of invented figures.
import { useMemo, useState } from "react";
import Link from "next/link";
import { downloadBlob } from "@/lib/billing/format";
import {
  usePayoutBatchesQuery,
  usePayoutItemProofsQuery,
  usePayoutItemsQuery,
  usePayoutOverviewQuery,
} from "@/features/billingApi";

const money = (v: string | number | null | undefined) =>
  `৳${Number(v ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const shortDate = (iso?: string | null) => {
  const d = iso ? new Date(iso) : null;
  return d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
};
const dateTime = (iso?: string | null) => {
  const d = iso ? new Date(iso) : null;
  return d
    ? `${d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}, ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`
    : "—";
};

const STATUS_TONE: Record<string, string> = {
  PENDING: "bg-surface-container text-on-surface-variant",
  APPROVED: "bg-primary-fixed text-primary",
  HELD: "bg-amber-100 text-amber-900",
  PAID: "bg-emerald-100 text-emerald-800",
  FAILED: "bg-error-container text-error",
  REVERSED: "bg-surface-container text-secondary",
  CANCELLED: "bg-surface-container text-secondary",
};
const STATUS_LABEL: Record<string, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  HELD: "Held",
  PAID: "Paid",
  FAILED: "Failed",
  REVERSED: "Reversed",
  CANCELLED: "Cancelled",
};
const ENTRY_TYPE: Record<string, { label: string; tone: string }> = {
  PAID: { label: "Disbursement (Credit)", tone: "bg-tertiary-fixed text-on-tertiary-fixed" },
  PENDING: { label: "Scheduled Payout", tone: "bg-secondary-container text-on-secondary-fixed" },
  APPROVED: { label: "Scheduled Payout", tone: "bg-secondary-container text-on-secondary-fixed" },
  HELD: { label: "Held Payout", tone: "bg-amber-100 text-amber-900" },
  FAILED: { label: "Failed Payout", tone: "bg-error-container text-on-error-container" },
  REVERSED: { label: "Reversal / Refund", tone: "bg-error-container text-on-error-container" },
  CANCELLED: { label: "Cancelled Payout", tone: "bg-surface-container text-secondary" },
};
const DOT: Record<string, string> = {
  PAID: "bg-primary",
  PENDING: "bg-secondary",
  APPROVED: "bg-primary",
  HELD: "bg-amber-500",
  FAILED: "bg-error",
  REVERSED: "bg-secondary",
  CANCELLED: "bg-secondary",
};

const TYPE_TO_STATUS: Record<string, string> = {
  paid: "PAID",
  pending: "PENDING",
  held: "HELD",
  failed: "FAILED",
  reversed: "REVERSED",
};
const STATUS_TO_TYPE: Record<string, string> = {
  PAID: "paid",
  PENDING: "pending",
  HELD: "held",
  FAILED: "failed",
  REVERSED: "reversed",
};

type Tab = "" | "PENDING" | "PAID" | "FAILED" | "REVERSED";

export function TransactionsScreen() {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<string>("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const { data: itemsRes, isFetching } = usePayoutItemsQuery({
    status: status || undefined,
    search: query.trim() || undefined,
    page,
    pageSize,
  });
  const { data: allRes } = usePayoutItemsQuery({ pageSize: 1 });
  const { data: paidRes } = usePayoutItemsQuery({ status: "PAID", pageSize: 1 });
  const { data: pendingRes } = usePayoutItemsQuery({ status: "PENDING", pageSize: 1 });
  const { data: failedRes } = usePayoutItemsQuery({ status: "FAILED", pageSize: 1 });
  const { data: reversedRes } = usePayoutItemsQuery({ status: "REVERSED", pageSize: 1 });
  const { data: batchesRes } = usePayoutBatchesQuery({ pageSize: 100 });
  const { data: overviewRes } = usePayoutOverviewQuery();

  const rows = itemsRes?.data?.items ?? [];
  const total = itemsRes?.data?.total ?? 0;
  const batches = batchesRes?.data?.rows ?? [];
  const overview = overviewRes?.data;

  const counts = {
    all: allRes?.data?.total ?? 0,
    paid: paidRes?.data?.total ?? 0,
    pending: pendingRes?.data?.total ?? 0,
    failed: failedRes?.data?.total ?? 0,
    reversed: reversedRes?.data?.total ?? 0,
  };

  const volume = batches.reduce((s, b) => s + Number(b.totalAmount), 0);
  const ledgerHash = batches.find((b) => b.approvedSnapshotHash || b.exportFileHash);
  const hash = ledgerHash?.approvedSnapshotHash ?? ledgerHash?.exportFileHash ?? null;

  const range = useMemo(() => {
    const times = rows.map((r) => new Date(r.createdAt).getTime());
    if (!times.length) return "All dates";
    return `${shortDate(new Date(Math.min(...times)).toISOString())} - ${shortDate(new Date(Math.max(...times)).toISOString())}`;
  }, [rows]);

  const selected = rows.find((r) => r.id === selectedId) ?? rows[0] ?? null;
  const { data: proofsRes } = usePayoutItemProofsQuery(selected?.id ?? "", { skip: !selected });
  const proofs = proofsRes?.data ?? [];

  const pages = Math.max(1, Math.ceil(total / pageSize));
  const goto = (p: number) => setPage(Math.min(pages, Math.max(1, p)));
  const changeFilter = (next: string) => {
    setStatus(next);
    setPage(1);
  };

  const pageNumbers = useMemo(() => {
    const set = new Set<number>([1]);
    for (let p = page; p <= Math.min(pages, page + 1); p++) set.add(p);
    set.add(pages);
    return [...set].filter((p) => p >= 1 && p <= pages).sort((a, b) => a - b);
  }, [page, pages]);

  const exportCsv = () => {
    const head = ["Txn", "Created", "Vendor", "Status", "Amount", "Method", "Reference", "Batch"];
    const lines = rows.map((r) => [
      `TXN-${r.id.slice(-8).toUpperCase()}`,
      r.createdAt,
      r.vendor?.storeName ?? r.vendorId,
      r.status,
      r.amount,
      r.method ?? "",
      r.reference ?? "",
      r.batch?.batchNumber ?? "",
    ]);
    const csv = [head, ...lines].map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), "payout-ledger.csv");
  };

  const copyJson = async () => {
    if (!selected) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(selected, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  const tabs: { key: Tab; label: string; error?: boolean }[] = [
    { key: "", label: `All (${counts.all})` },
    { key: "PENDING", label: `Pending (${counts.pending})` },
    { key: "PAID", label: `Paid (${counts.paid})` },
    { key: "FAILED", label: `Failed (${counts.failed})` },
    { key: "REVERSED", label: `Reversals (${counts.reversed})`, error: true },
  ];

  return (
    <>
<div className="flex flex-col w-full space-y-space-md" >

<div className="w-full bg-surface-container-low rounded-xl p-space-md shadow-sm" >
<div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-sm" >
<div className="flex items-start gap-space-sm" >
<div className="w-8 h-8 rounded-lg bg-surface-container-highest flex items-center justify-center shrink-0 text-primary" >
<span className="material-symbols-outlined text-[20px]" >account_balance</span>
</div>
<div >
<div className="flex items-center gap-space-xs flex-wrap" >
<span className="font-label-md text-label-md font-bold text-on-surface" >Marketplace Scope Active:</span>
<span className="font-body-sm text-body-sm text-secondary" >
              Transaction ledger records marketplace disbursements recorded against vendor payment accounts. Merchant in-store POS offline sales are self-settled at retail counters and excluded from the platform ledger.
            </span>
</div>
<div className="flex items-center gap-space-sm mt-1 flex-wrap" >
<span className="font-code-sm text-code-sm text-secondary flex items-center gap-1" >
<span className="w-1.5 h-1.5 rounded-full bg-primary" ></span>
              Payout Ledger • {counts.all} entries
            </span>
<span className="text-outline-variant font-code-sm text-code-sm" >•</span>
<span className="font-code-sm text-code-sm text-secondary" >
              Bank &amp; MFS settlement rails: <span className="font-semibold" >Not enabled</span>
            </span>
<span className="text-outline-variant font-code-sm text-code-sm" >•</span>
<span className="font-code-sm text-code-sm text-primary font-semibold" >{hash ? `Ledger Hash: #${hash.slice(0, 12).toUpperCase()}` : "Ledger Hash: Not enabled"}</span>
</div>
</div>
</div>
<div className="flex items-center gap-space-xs shrink-0 self-start lg:self-center" >
<button className="px-2.5 py-1.5 rounded-lg bg-surface-container-lowest font-label-sm text-label-sm font-medium text-on-surface-variant opacity-60 cursor-not-allowed shadow-sm transition-colors flex items-center gap-1.5" disabled title="No compliance document store is connected" >
<span className="material-symbols-outlined text-[15px]" >verified_user</span>
<span >Compliance Cert: Not enabled</span>
</button>
<button className="px-2.5 py-1.5 rounded-lg bg-surface-container font-label-sm text-label-sm font-semibold text-on-surface-variant opacity-60 cursor-not-allowed transition-colors flex items-center gap-1.5" disabled title="No bank clearing session is connected" >
<span className="material-symbols-outlined text-[15px]" >refresh</span>
<span >Sync Bank Clearing: Not enabled</span>
</button>
</div>
</div>
</div>

<div className="w-full bg-surface-container-lowest rounded-xl p-space-lg shadow-sm" >
<div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md" >
<div >
<div className="flex items-center gap-1.5 font-label-sm text-label-sm text-secondary mb-1" >
<span className="hover:text-on-surface cursor-pointer" >FinixMart</span>
<span className="material-symbols-outlined text-[13px]" >chevron_right</span>
<span className="hover:text-on-surface cursor-pointer" >Vendors</span>
<span className="material-symbols-outlined text-[13px]" >chevron_right</span>
<span className="hover:text-on-surface cursor-pointer" >Vendor Payouts</span>
<span className="material-symbols-outlined text-[13px]" >chevron_right</span>
<span className="text-primary font-semibold" >Transactions</span>
</div>
<h1 className="font-headline-md text-headline-md font-bold text-on-surface tracking-tight" >
          Disbursement &amp; Payout Transactions Ledger
        </h1>
<p className="font-body-sm text-body-sm text-secondary mt-0.5" >
          Live ledger of every recorded vendor transfer, its status, reference, and the payment account it was sent to.
        </p>
</div>
<div className="flex items-center gap-space-sm flex-wrap" >
<button onClick={exportCsv} disabled={!rows.length} className="px-3.5 py-2 rounded-lg bg-surface-container font-label-md text-label-md font-semibold text-on-surface hover:bg-surface-container-high shadow-sm transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed" >
<span className="material-symbols-outlined text-[17px]" >download</span>
<span >Export Ledger (CSV)</span>
</button>
<button className="px-3.5 py-2 rounded-lg bg-surface-container font-label-md text-label-md font-semibold text-on-surface-variant opacity-60 cursor-not-allowed shadow-sm transition-colors flex items-center gap-2" disabled title="No payment gateway is connected" >
<span className="material-symbols-outlined text-[17px]" >sync_alt</span>
<span >Reconcile Gateway: Not enabled</span>
</button>
<button className="px-3.5 py-2 rounded-lg bg-surface-container text-on-primary-container font-label-md text-label-md font-semibold opacity-60 cursor-not-allowed shadow-sm transition-colors flex items-center gap-2" disabled title="No adjustment-entry ledger is connected" >
<span className="material-symbols-outlined text-[17px]" >post_add</span>
<span >Adjustment Entry: Not enabled</span>
</button>
</div>
</div>
</div>

<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-space-md" >

<div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm relative overflow-hidden flex flex-col justify-between" >
<div className="flex items-start justify-between" >
<div >
<span className="font-code-sm text-code-sm uppercase tracking-wider text-secondary" >Total Volume Transacted</span>
<div className="font-headline-md text-headline-md font-bold text-on-surface mt-1" >{money(volume)}</div>
</div>
<div className="w-10 h-10 rounded-lg bg-surface-container-low flex items-center justify-center text-primary" >
<span className="material-symbols-outlined text-[20px]" >currency_exchange</span>
</div>
</div>
<div className="mt-space-md pt-space-xs flex items-center justify-between font-code-sm text-code-sm text-secondary" >
<span className="flex items-center gap-1 font-semibold text-on-surface-variant" >
<span className="material-symbols-outlined text-[14px]" >block</span>
          MoM trend: Not enabled
        </span>
<span className="bg-surface-container px-1.5 py-0.5 rounded text-on-surface-variant font-medium" >{batches.length} Batches • {counts.all} Entries</span>
</div>
</div>

<div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm relative overflow-hidden flex flex-col justify-between" >
<div className="flex items-start justify-between" >
<div >
<span className="font-code-sm text-code-sm uppercase tracking-wider text-secondary" >Net Disbursed to Vendors</span>
<div className="font-headline-md text-headline-md font-bold text-on-surface mt-1" >{money(overview?.totals.paid12m)}</div>
</div>
<div className="w-10 h-10 rounded-lg bg-surface-container-low flex items-center justify-center text-tertiary" >
<span className="material-symbols-outlined text-[20px]" >check_circle</span>
</div>
</div>
<div className="mt-space-md pt-space-xs flex items-center justify-between font-code-sm text-code-sm text-secondary" >
<span className="text-secondary truncate" >Cleared payouts (last 12 months)</span>
<span className="bg-surface-container px-1.5 py-0.5 rounded text-tertiary font-medium" >{counts.paid} Paid Entries</span>
</div>
</div>

<div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm relative overflow-hidden flex flex-col justify-between" >
<div className="flex items-start justify-between" >
<div >
<span className="font-code-sm text-code-sm uppercase tracking-wider text-secondary" >Platform Take &amp; Tax Withheld</span>
<div className="font-headline-md text-headline-md font-bold text-on-surface-variant mt-1 inline-flex items-center gap-1.5" >
<span className="material-symbols-outlined text-[22px]" >block</span> Not enabled
          </div>
</div>
<div className="w-10 h-10 rounded-lg bg-surface-container-low flex items-center justify-center text-secondary" >
<span className="material-symbols-outlined text-[20px]" >receipt_long</span>
</div>
</div>
<div className="mt-space-md pt-space-xs flex items-center justify-between font-code-sm text-code-sm text-secondary" >
<span className="text-secondary truncate" >Commission ledger: Not enabled</span>
<span className="bg-surface-container-high px-1.5 py-0.5 rounded text-on-surface-variant font-medium" >NBR AIT: Not enabled</span>
</div>
</div>

<div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm relative overflow-hidden flex flex-col justify-between" >
<div className="flex items-start justify-between" >
<div >
<span className="font-code-sm text-code-sm uppercase tracking-wider text-secondary" >Clearing Gateway Fees</span>
<div className="font-headline-md text-headline-md font-bold text-on-surface-variant mt-1 inline-flex items-center gap-1.5" >
<span className="material-symbols-outlined text-[22px]" >block</span> Not enabled
          </div>
</div>
<div className="w-10 h-10 rounded-lg bg-surface-container-low flex items-center justify-center text-secondary" >
<span className="material-symbols-outlined text-[20px]" >hub</span>
</div>
</div>
<div className="mt-space-md pt-space-xs flex items-center justify-between font-code-sm text-code-sm text-secondary" >
<span className="text-secondary truncate" >No gateway fee is charged on manual transfers</span>
<span className="bg-surface-container px-1.5 py-0.5 rounded text-on-surface-variant font-medium" >Not enabled</span>
</div>
</div>
</div>

<div className="w-full bg-surface-container-lowest rounded-xl p-space-md shadow-sm space-y-space-sm" >
<div className="grid grid-cols-1 lg:grid-cols-12 gap-space-sm" >

<div className="lg:col-span-4 relative flex items-center" >
<span className="material-symbols-outlined absolute left-3 text-secondary text-[18px]" >search</span>
<input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} className="w-full h-9 pl-9 pr-8 rounded-lg bg-surface-container-low font-body-sm text-body-sm text-on-surface placeholder:text-secondary focus:outline-none focus:ring-1 focus:ring-primary" placeholder="Search reference or masked account..." type="text" />
{query ? (
<button onClick={() => { setQuery(""); setPage(1); }} className="absolute right-2 text-secondary hover:text-on-surface" >
<span className="material-symbols-outlined text-[16px]" >close</span>
</button>
) : null}
</div>

<div className="lg:col-span-2 relative" >
<select value={STATUS_TO_TYPE[status] ?? ""} onChange={(e) => changeFilter(TYPE_TO_STATUS[e.target.value] ?? "")} className="w-full h-9 px-3 rounded-lg bg-surface-container-low font-label-md text-label-md text-on-surface focus:outline-none focus:ring-1 focus:ring-primary appearance-none cursor-pointer" >
<option value="" >Type: All Types</option>
<option value="paid" >Disbursement (Credit)</option>
<option value="pending" >Scheduled Payout</option>
<option value="held" >Held Payout</option>
<option value="failed" >Failed Payout</option>
<option value="reversed" >Reversal / Refund</option>
<option disabled >Commission Deduction — Not enabled</option>
<option disabled >NBR AIT 5% Withholding — Not enabled</option>
</select>
<span className="material-symbols-outlined absolute right-2.5 top-2.5 text-secondary text-[16px] pointer-events-none" >expand_more</span>
</div>

<div className="lg:col-span-2 relative" >
<select disabled className="w-full h-9 px-3 rounded-lg bg-surface-container-low font-label-md text-label-md text-on-surface-variant opacity-70 appearance-none cursor-not-allowed" >
<option >Rail: Not enabled</option>
</select>
<span className="material-symbols-outlined absolute right-2.5 top-2.5 text-secondary text-[16px] pointer-events-none" >expand_more</span>
</div>

<div className="lg:col-span-2 relative" >
<select value={status} onChange={(e) => changeFilter(e.target.value)} className="w-full h-9 px-3 rounded-lg bg-surface-container-low font-label-md text-label-md text-on-surface focus:outline-none focus:ring-1 focus:ring-primary appearance-none cursor-pointer" >
<option value="" >Status: All Statuses</option>
<option value="PENDING" >Pending</option>
<option value="APPROVED" >Approved</option>
<option value="HELD" >Held</option>
<option value="PAID" >Cleared / Settled</option>
<option value="FAILED" >Failed / Bounced</option>
<option value="REVERSED" >Reversed</option>
<option value="CANCELLED" >Cancelled</option>
</select>
<span className="material-symbols-outlined absolute right-2.5 top-2.5 text-secondary text-[16px] pointer-events-none" >expand_more</span>
</div>

<div className="lg:col-span-2 flex items-center justify-between h-9 px-3 rounded-lg bg-surface-container-low font-code-sm text-code-sm text-on-surface cursor-default" >
<div className="flex items-center gap-1.5 truncate" >
<span className="material-symbols-outlined text-[16px] text-secondary" >date_range</span>
<span className="truncate" >{range}</span>
</div>
<span className="material-symbols-outlined text-[16px] text-secondary shrink-0" >calendar_month</span>
</div>
</div>

<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm pt-space-xs" >
<div className="flex items-center gap-space-xs overflow-x-auto pb-1 sm:pb-0" >
{tabs.map((t) => {
const active = status === t.key;
return (
<button key={t.key || "all"} onClick={() => changeFilter(t.key)} className={active
  ? "px-2.5 py-1 rounded-lg bg-primary-container text-on-primary font-label-sm text-label-sm font-semibold whitespace-nowrap shadow-sm"
  : t.error
  ? "px-2.5 py-1 rounded-lg bg-surface-container font-label-sm text-label-sm font-medium text-error hover:bg-error-container whitespace-nowrap transition-colors"
  : "px-2.5 py-1 rounded-lg bg-surface-container font-label-sm text-label-sm font-medium text-secondary hover:text-on-surface whitespace-nowrap transition-colors"} >
{t.label}
</button>
);
})}
</div>
<div className="flex items-center gap-space-sm font-code-sm text-code-sm text-secondary shrink-0 self-end sm:self-auto" >
<span >Displaying: <strong >{rows.length}</strong> of <strong >{total}</strong></span>
{isFetching ? <span className="material-symbols-outlined text-[16px] animate-spin" >progress_activity</span> : null}
</div>
</div>
</div>

<div className="w-full bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden" >
<div className="overflow-x-auto" >
<table className="w-full text-left border-collapse" >
<thead >
<tr className="bg-surface-container-low text-secondary font-code-sm text-code-sm uppercase tracking-wider" >
<th className="py-2.5 px-space-md font-medium" >Txn ID &amp; Timestamp</th>
<th className="py-2.5 px-space-md font-medium" >Vendor &amp; Code</th>
<th className="py-2.5 px-space-md font-medium" >Entry Type</th>
<th className="py-2.5 px-space-md font-medium" >Channel / Destination</th>
<th className="py-2.5 px-space-md font-medium text-right" >Order Gross</th>
<th className="py-2.5 px-space-md font-medium text-right" >Debits (Fee+AIT)</th>
<th className="py-2.5 px-space-md font-medium text-right" >Net Amount</th>
<th className="py-2.5 px-space-md font-medium text-right" >GW Fee</th>
<th className="py-2.5 px-space-md font-medium text-center" >Status</th>
<th className="py-2.5 px-space-md font-medium text-center" >Actions</th>
</tr>
</thead>
<tbody className="divide-y divide-surface-container font-body-sm text-body-sm text-on-surface" >
{rows.length === 0 ? (
<tr >
<td colSpan={10} className="py-10 px-space-md text-center font-body-sm text-body-sm text-secondary" >
            No ledger entries match this view yet.
          </td>
</tr>
) : rows.map((r) => {
const type = ENTRY_TYPE[r.status] ?? { label: STATUS_LABEL[r.status] ?? r.status, tone: "bg-surface-container text-secondary" };
const active = selected?.id === r.id;
const positive = r.status === "PAID";
return (
<tr key={r.id} onClick={() => setSelectedId(r.id)} className={active ? "bg-surface-container-low/70 hover:bg-surface-container transition-colors cursor-pointer" : "hover:bg-surface-container transition-colors cursor-pointer"} >
<td className="py-3 px-space-md" >
<div className="flex items-center gap-1.5" >
<span className={`material-symbols-outlined text-[16px] ${active ? "text-primary" : "text-secondary"}`} >radio_button_checked</span>
<span className={`font-code-md text-code-md font-bold ${active ? "text-primary" : "text-on-surface"}`} >TXN-{r.id.slice(-8).toUpperCase()}</span>
</div>
<div className="font-code-sm text-code-sm text-secondary pl-5" >{dateTime(r.createdAt)} • Batch <span className="text-on-surface font-medium" >{r.batch?.batchNumber ?? "—"}</span></div>
</td>
<td className="py-3 px-space-md" >
<div className="font-label-md text-label-md font-semibold text-on-surface" >{r.vendor?.storeName ?? "Vendor"}</div>
<div className="font-code-sm text-code-sm text-secondary" >#{r.vendorId.slice(0, 8).toUpperCase()} • Marketplace</div>
</td>
<td className="py-3 px-space-md" >
<span className={`px-2 py-0.5 rounded font-code-sm text-code-sm font-semibold ${type.tone}`} >
                {type.label}
              </span>
</td>
<td className="py-3 px-space-md" >
<div className="font-label-sm text-label-sm font-medium text-on-surface flex items-center gap-1" >
<span className="material-symbols-outlined text-[14px] text-secondary" >account_balance</span>
                {r.paymentProviderName ?? "Manual transfer"}
              </div>
<div className="font-code-sm text-code-sm text-secondary" >{r.maskedNumberSnapshot ? `A/C: ${r.maskedNumberSnapshot}` : "Account: Not recorded"}</div>
</td>
<td className="py-3 px-space-md text-right font-code-sm text-code-sm text-on-surface-variant" >
              Not enabled
            </td>
<td className="py-3 px-space-md text-right font-code-sm text-code-sm text-on-surface-variant" >
              Not enabled
            </td>
<td className="py-3 px-space-md text-right" >
<span className={`font-code-md text-code-md font-bold ${positive ? "text-tertiary" : r.status === "REVERSED" || r.status === "FAILED" ? "text-error" : "text-on-surface"}`} >{positive ? "+" : ""}{money(r.amount)}</span>
<span className="block font-code-sm text-code-sm text-secondary" >BDT</span>
</td>
<td className="py-3 px-space-md text-right font-code-sm text-code-sm text-on-surface-variant" >
              Not enabled
            </td>
<td className="py-3 px-space-md text-center" >
<span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-code-sm text-code-sm font-semibold ${STATUS_TONE[r.status] ?? "bg-surface-container text-secondary"}`} >
<span className={`w-1.5 h-1.5 rounded-full ${DOT[r.status] ?? "bg-secondary"}`} ></span>
                {STATUS_LABEL[r.status] ?? r.status}
              </span>
</td>
<td className="py-3 px-space-md text-center" >
<div className="flex items-center justify-center gap-1 text-secondary" >
<button onClick={(e) => { e.stopPropagation(); setSelectedId(r.id); }} className="p-1 rounded hover:bg-surface-container hover:text-on-surface" title="Inspect voucher" >
<span className="material-symbols-outlined text-[17px]" >visibility</span>
</button>
<Link onClick={(e) => e.stopPropagation()} href={`?tab=reports`} className="p-1 rounded hover:bg-surface-container hover:text-on-surface" title="Reports" >
<span className="material-symbols-outlined text-[17px]" >receipt</span>
</Link>
<Link onClick={(e) => e.stopPropagation()} href={`?tab=audit`} className="p-1 rounded hover:bg-surface-container hover:text-on-surface" title="Audit trail" >
<span className="material-symbols-outlined text-[17px]" >more_vert</span>
</Link>
</div>
</td>
</tr>
);
})}
</tbody>
</table>
</div>

<div className="p-space-md bg-surface-container-low flex flex-col sm:flex-row items-center justify-between gap-space-sm" >
<div className="flex items-center gap-space-sm font-body-sm text-body-sm text-secondary" >
<span >Rows per page:</span>
<select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} className="h-8 px-2 rounded-lg bg-surface-container-lowest font-body-sm text-body-sm text-on-surface focus:outline-none" >
<option value={8} >8</option>
<option value={20} >20</option>
<option value={50} >50</option>
<option value={100} >100</option>
</select>
<span className="hidden sm:inline text-outline-variant" >•</span>
<span className="hidden sm:inline" >Showing {rows.length} of {total} records</span>
</div>
<div className="flex items-center gap-1" >
<button onClick={() => goto(1)} disabled={page <= 1} className="w-8 h-8 rounded-lg bg-surface-container-lowest flex items-center justify-center text-secondary hover:text-on-surface disabled:opacity-40" >
<span className="material-symbols-outlined text-[18px]" >first_page</span>
</button>
<button onClick={() => goto(page - 1)} disabled={page <= 1} className="w-8 h-8 rounded-lg bg-surface-container-lowest flex items-center justify-center text-secondary hover:text-on-surface disabled:opacity-40" >
<span className="material-symbols-outlined text-[18px]" >chevron_left</span>
</button>
{pageNumbers.map((p, i) => (
<span key={p} className="flex items-center gap-1" >
{i > 0 && p - pageNumbers[i - 1] > 1 ? <span className="px-1 text-secondary font-code-sm text-code-sm" >...</span> : null}
<button onClick={() => goto(p)} className={p === page
  ? "w-8 h-8 rounded-lg bg-primary-container text-on-primary font-code-sm text-code-sm font-bold flex items-center justify-center shadow-sm"
  : "w-8 h-8 rounded-lg bg-surface-container-lowest text-on-surface hover:bg-surface-container font-code-sm text-code-sm font-medium flex items-center justify-center"} >
{p}
</button>
</span>
))}
<button onClick={() => goto(page + 1)} disabled={page >= pages} className="w-8 h-8 rounded-lg bg-surface-container-lowest flex items-center justify-center text-secondary hover:text-on-surface disabled:opacity-40" >
<span className="material-symbols-outlined text-[18px]" >chevron_right</span>
</button>
<button onClick={() => goto(pages)} disabled={page >= pages} className="w-8 h-8 rounded-lg bg-surface-container-lowest flex items-center justify-center text-secondary hover:text-on-surface disabled:opacity-40" >
<span className="material-symbols-outlined text-[18px]" >last_page</span>
</button>
</div>
</div>
</div>

<div className="w-full bg-surface-container-lowest rounded-xl p-space-lg shadow-sm" >
<div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-sm pb-space-sm" >
<div className="flex items-center gap-space-sm" >
<div className="w-9 h-9 rounded-lg bg-surface-container-high flex items-center justify-center text-primary" >
<span className="material-symbols-outlined text-[20px]" >receipt</span>
</div>
<div >
<div className="flex items-center gap-2" >
<h2 className="font-headline-sm text-headline-sm font-bold text-on-surface" >
              Transaction Voucher: {selected ? `TXN-${selected.id.slice(-8).toUpperCase()}` : "No entry selected"}
            </h2>
{selected ? (
<span className={`px-2 py-0.5 rounded font-code-sm text-code-sm font-semibold ${STATUS_TONE[selected.status] ?? "bg-surface-container text-secondary"}`} >
              {STATUS_LABEL[selected.status] ?? selected.status}
            </span>
) : null}
</div>
<div className="font-code-sm text-code-sm text-secondary" >
            Reference: <span className="font-mono text-on-surface" >{selected?.reference ?? "Not recorded"}</span> • {selected ? `Batch ${selected.batch?.batchNumber ?? "—"}` : "Select a row above"}
          </div>
</div>
</div>
<div className="flex items-center gap-space-xs" >
<button onClick={() => window.print()} disabled={!selected} className="px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high font-label-sm text-label-sm font-semibold text-on-surface transition-colors flex items-center gap-1.5 disabled:opacity-50" >
<span className="material-symbols-outlined text-[16px]" >print</span>
<span >Print Voucher</span>
</button>
<button onClick={copyJson} disabled={!selected} className="px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high font-label-sm text-label-sm font-semibold text-on-surface transition-colors flex items-center gap-1.5 disabled:opacity-50" >
<span className="material-symbols-outlined text-[16px]" >{copied ? "check" : "data_object"}</span>
<span >{copied ? "Copied" : "Copy JSON"}</span>
</button>
<Link href={`?tab=batches`} className="px-3 py-1.5 rounded-lg bg-primary-container hover:bg-primary font-label-sm text-label-sm font-semibold text-on-primary transition-colors flex items-center gap-1.5" >
<span className="material-symbols-outlined text-[16px]" >link</span>
<span >Open Batch</span>
</Link>
</div>
</div>

<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-space-md pt-space-md" >

<div className="bg-surface-container-low rounded-lg p-space-md" >
<div className="font-code-sm text-code-sm uppercase tracking-wider text-secondary" >Transfer Reference</div>
<div className="font-code-md text-code-md font-bold text-on-surface mt-1 break-all" >{selected?.reference ?? "Not recorded"}</div>
<div className="mt-2 pt-2 text-secondary font-code-sm text-code-sm space-y-0.5" >
<div >Method: <span className="text-on-surface font-medium" >{selected?.method ?? "Not recorded"}</span></div>
<div >Provider: <span className="text-on-surface font-medium" >{selected?.paymentProviderName ?? "Not enabled"}</span></div>
<div >Account: <span className="text-on-surface font-medium" >{selected?.maskedNumberSnapshot ?? "Not on file"}</span></div>
<div >Paid at: <span className="text-on-surface font-medium" >{dateTime(selected?.paidAt)}</span></div>
</div>
</div>

<div className="bg-surface-container-low rounded-lg p-space-md" >
<div className="font-code-sm text-code-sm uppercase tracking-wider text-secondary" >Double-Entry Verification</div>
<div className="mt-2 flex flex-col items-start gap-1 text-secondary font-code-sm text-code-sm" >
<span className="material-symbols-outlined text-[20px] text-on-surface-variant" >block</span>
<span className="font-label-md text-label-md font-semibold text-on-surface-variant" >Not enabled</span>
<span >No commission, AIT, or escrow split lines are recorded against a manual transfer.</span>
</div>
</div>

<div className="bg-surface-container-low rounded-lg p-space-md" >
<div className="font-code-sm text-code-sm uppercase tracking-wider text-secondary" >Voucher &amp; Proofs ({proofs.length})</div>
<div className="mt-1 font-code-md text-code-md font-bold text-on-surface break-all" >{selected?.voucherId ?? "No voucher id"}</div>
{proofs.length === 0 ? (
<div className="mt-2 text-secondary font-code-sm text-code-sm" >No proof files on record yet.</div>
) : (
<div className="flex flex-wrap gap-1 mt-2" >
{proofs.slice(0, 5).map((p) => (
<span key={p.id} className="px-1.5 py-0.5 rounded bg-surface-container-lowest font-code-sm text-code-sm text-on-surface font-medium" >{p.trxId ?? p.type}</span>
))}
{proofs.length > 5 ? <span className="px-1.5 py-0.5 rounded bg-surface-container-lowest font-code-sm text-code-sm text-on-surface font-medium" >+{proofs.length - 5} more</span> : null}
</div>
)}
<div className="mt-2 text-secondary font-code-sm text-code-sm" >
          Upload proofs from the batch detail after the transfer clears.
        </div>
</div>

<div className="bg-surface-container-low rounded-lg p-space-md" >
<div className="font-code-sm text-code-sm uppercase tracking-wider text-secondary" >NBR Tax Withholding (AIT 5%)</div>
<div className="mt-2 flex flex-col items-start gap-1 text-secondary font-code-sm text-code-sm" >
<span className="material-symbols-outlined text-[20px] text-on-surface-variant" >block</span>
<span className="font-label-md text-label-md font-semibold text-on-surface-variant" >Not enabled</span>
<span >No e-TIN or AIT certificate is generated by the platform.</span>
</div>
</div>
</div>
</div>
</div>
    </>
  );
}
