"use client";

// Base markup generated from vendor_payouts_pending_payouts/code.html (Stitch),
// then hand-wired to /admin/payouts/preview. Slots the backend does not track
// (bank rails, TIN holds, per-order gross/commission) show a muted "Not enabled".
import { useMemo, useState } from "react";
import Link from "next/link";
import { usePayoutOverviewQuery, usePayoutPreviewQuery } from "@/features/billingApi";

const DAY = 86_400_000;
const money = (v: string | number | null | undefined) =>
  `৳${Number(v ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fullDate = (iso?: string | null) => {
  const d = iso ? new Date(iso) : null;
  return d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
};
const daysUntil = (iso?: string | null) => {
  const d = iso ? new Date(iso) : null;
  return d ? Math.max(0, Math.ceil((d.getTime() - Date.now()) / DAY)) : 0;
};
const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "VN";
const AVATAR = [
  "bg-surface-container text-primary",
  "bg-surface-variant text-primary",
  "bg-surface-container-high text-primary",
  "bg-primary/10 text-primary",
];
const REASON: Record<string, string> = {
  PLATFORM_HOLD: "Platform Hold",
  PAUSED: "Paused by Admin",
  ON_HOLD: "On Hold",
  NO_VERIFIED_ACCOUNT: "No Verified Account",
  NOTHING_DUE: "Nothing Due",
  BELOW_THRESHOLD: "Below Threshold",
};
const reasonLabel = (reasons?: string[]) => (reasons?.length ? REASON[reasons[0]] ?? reasons[0] : "Not Eligible");
const has = (reasons: string[] | undefined, key: string) => Boolean(reasons?.includes(key));

type Status = "" | "ready" | "settlement" | "compliance" | "threshold";
type View = "all" | "ready" | "settlement" | "compliance" | "high";

export function PendingScreen() {
  const { data: previewRes } = usePayoutPreviewQuery({ onlyDue: false });
  const { data: overviewRes } = usePayoutOverviewQuery();
  const preview = previewRes?.data;
  const overview = overviewRes?.data;
  const totals = preview?.totals ?? overview?.totals;
  const policy = preview?.policy ?? overview?.policy;
  const rows = preview?.rows ?? [];
  const nextDate = overview?.nextPayoutDate;

  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Status>("");
  const [view, setView] = useState<View>("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const classify = (r: (typeof rows)[number]): Status => {
    if (r.eligibility.payable && Number(r.eligibility.amount) > 0) return "ready";
    if (has(r.eligibility.reasons, "BELOW_THRESHOLD")) return "threshold";
    if (has(r.eligibility.reasons, "PLATFORM_HOLD") || has(r.eligibility.reasons, "PAUSED") || has(r.eligibility.reasons, "ON_HOLD") || has(r.eligibility.reasons, "NO_VERIFIED_ACCOUNT")) return "compliance";
    return "settlement";
  };
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (q && !r.storeName.toLowerCase().includes(q) && !r.vendorId.toLowerCase().includes(q)) return false;
      const kind = classify(r);
      if (status && kind !== status) return false;
      if (view === "ready" && kind !== "ready") return false;
      if (view === "settlement" && kind !== "settlement") return false;
      if (view === "compliance" && kind !== "compliance") return false;
      if (view === "high" && Number(r.eligibility.available) < 50_000) return false;
      return true;
    });
  }, [rows, query, status, view]);

  const count = (kind: Status) => rows.filter((r) => classify(r) === kind).length;
  const selectedRows = rows.filter((r) => selected.has(r.vendorId));
  const selectedTotal = selectedRows.reduce((s, r) => s + Number(r.eligibility.amount), 0);
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <>
<div className="flex flex-col w-full space-y-space-md" >

<div className="w-full bg-surface-container-low rounded-lg p-space-md shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-space-md" >
<div className="flex items-center gap-space-md min-w-0" >
<div className="w-10 h-10 rounded-lg bg-surface-container flex items-center justify-center shrink-0" >
<span className="material-symbols-outlined text-primary text-[22px]" >policy</span>
</div>
<div className="flex flex-col min-w-0" >
<div className="flex items-center gap-space-sm flex-wrap" >
<span className="font-headline-sm text-headline-sm text-on-surface font-semibold tracking-tight" >Pending Payouts Queue</span>
<span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary font-code-sm text-code-sm font-semibold tracking-wide flex items-center gap-1" >
<span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" ></span>
            {policy?.cycle ?? "WEEKLY"} Cycle Active
          </span>
<span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-fixed font-label-sm text-label-sm" >
            Marketplace Orders Only
          </span>
</div>
<p className="font-body-sm text-body-sm text-secondary mt-0.5 truncate" >
          POS offline / in-store retail collections are self-settled by vendors and explicitly excluded from platform clearing.
        </p>
</div>
</div>
<div className="flex items-center gap-space-xs shrink-0 self-stretch md:self-auto justify-end" >
<Link className="px-3.5 py-1.5 rounded-lg bg-surface-container-lowest text-on-surface font-label-md text-label-md shadow-sm hover:bg-surface-container transition-colors flex items-center gap-1.5" href="/admin-dashboard/payouts?tab=reports" >
<span className="material-symbols-outlined text-[16px] text-secondary" >file_download</span>
<span >Export CSV</span>
</Link>
<button className="px-3.5 py-1.5 rounded-lg bg-surface-container-lowest text-secondary font-label-md text-label-md shadow-sm opacity-60 cursor-not-allowed flex items-center gap-1.5" disabled title="Not enabled" >
<span className="material-symbols-outlined text-[16px]" >pause_circle</span>
<span >Hold High Risk</span>
</button>
<Link className="px-3.5 py-1.5 rounded-lg bg-primary-container text-on-primary font-label-md text-label-md shadow hover:bg-primary transition-all flex items-center gap-1.5 active:scale-95" href="/admin-dashboard/payouts?tab=batches" >
<span className="material-symbols-outlined text-[16px]" >bolt</span>
<span >Disburse Selected ({money(selectedTotal)})</span>
</Link>
</div>
</div>

<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-space-md" >

<div className="bg-surface-container-lowest rounded-lg p-space-md shadow-sm flex flex-col justify-between relative overflow-hidden group hover:shadow-md transition-shadow" >
<div className="absolute right-0 top-0 w-24 h-24 bg-primary/5 rounded-full blur-2xl -mr-6 -mt-6 pointer-events-none" ></div>
<div className="flex items-center justify-between gap-space-sm mb-space-sm" >
<span className="font-label-sm text-label-sm uppercase tracking-wider text-secondary font-code-sm" >Ready to Disburse</span>
<span className="px-2 py-0.5 rounded-full bg-secondary-container text-primary font-code-sm text-code-sm font-semibold flex items-center gap-1" >
<span className="w-1.5 h-1.5 rounded-full bg-primary" ></span>
          {totals?.payableVendors ?? 0} Vendors
        </span>
</div>
<div >
<div className="flex items-baseline gap-1" >
<span className="font-headline-lg text-headline-lg font-bold text-on-surface tracking-tight" >{money(totals?.payableNow)}</span>
<span className="font-code-sm text-code-sm text-secondary" >BDT</span>
</div>
<div className="mt-space-xs flex items-center justify-between text-body-sm font-body-sm text-secondary" >
<span >{rows.length} Vendors in cycle</span>
<span className="text-primary font-medium flex items-center gap-0.5" >
<span className="material-symbols-outlined text-[14px]" >verified</span> {totals?.payableVendors ?? 0} Ready
          </span>
</div>
</div>
<div className="mt-space-md pt-space-xs bg-surface-container-low/60 rounded px-space-sm py-1 flex items-center justify-between" >
<span className="font-code-sm text-code-sm text-secondary" >MFS &amp; BEFTN Rails</span>
<span className="font-code-sm text-code-sm text-secondary" >Not enabled</span>
</div>
</div>

<div className="bg-surface-container-lowest rounded-lg p-space-md shadow-sm flex flex-col justify-between relative overflow-hidden group hover:shadow-md transition-shadow" >
<div className="flex items-center justify-between gap-space-sm mb-space-sm" >
<span className="font-label-sm text-label-sm uppercase tracking-wider text-secondary font-code-sm" >Settlement Hold Window</span>
<span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface font-code-sm text-code-sm font-medium" >
          Buffer {policy?.refundWindowDays ?? 0}d
        </span>
</div>
<div >
<div className="flex items-baseline gap-1" >
<span className="font-headline-lg text-headline-lg font-bold text-on-surface tracking-tight" >{money(totals?.pendingInWindow)}</span>
<span className="font-code-sm text-code-sm text-secondary" >BDT</span>
</div>
<div className="mt-space-xs flex items-center justify-between text-body-sm font-body-sm text-secondary" >
<span >{rows.filter((r) => Number(r.eligibility.pendingInWindow) > 0).length} Vendors under buffer</span>
<span className="text-tertiary-container font-medium" >Auto-release {policy?.refundWindowDays ?? 0}d</span>
</div>
</div>
<div className="mt-space-md pt-space-xs bg-surface-container-low/60 rounded px-space-sm py-1 flex items-center justify-between" >
<span className="font-code-sm text-code-sm text-secondary" >Buyer Dispute Guard</span>
<span className="font-label-sm text-label-sm font-semibold text-secondary" >Active Buffer</span>
</div>
</div>

<div className="bg-surface-container-lowest rounded-lg p-space-md shadow-sm flex flex-col justify-between relative overflow-hidden group hover:shadow-md transition-shadow" >
<div className="flex items-center justify-between gap-space-sm mb-space-sm" >
<span className="font-label-sm text-label-sm uppercase tracking-wider text-secondary font-code-sm" >Blocked Compliance</span>
<span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant font-code-sm text-code-sm font-semibold" >
          Not enabled
        </span>
</div>
<div >
<div className="flex items-baseline gap-1" >
<span className="font-headline-lg text-headline-lg font-bold text-secondary tracking-tight" >Not enabled</span>
</div>
<div className="mt-space-xs flex items-center justify-between text-body-sm font-body-sm text-secondary" >
<span >TIN / KYC hold tracking</span>
<span >Not connected</span>
</div>
</div>
<div className="mt-space-md pt-space-xs bg-surface-container-low/60 rounded px-space-sm py-1 flex items-center justify-between" >
<span className="font-code-sm text-code-sm text-secondary" >Audit Flag</span>
<span className="font-label-sm text-label-sm font-semibold text-secondary" >Not enabled</span>
</div>
</div>

<div className="bg-surface-container-lowest rounded-lg p-space-md shadow-sm flex flex-col justify-between relative overflow-hidden group hover:shadow-md transition-shadow" >
<div className="flex items-center justify-between gap-space-sm mb-space-sm" >
<span className="font-label-sm text-label-sm uppercase tracking-wider text-secondary font-code-sm" >Next Batch Cutoff</span>
<span className="px-2 py-0.5 rounded-full bg-surface-container-high text-on-surface font-code-sm text-code-sm" >
          {policy?.autoPropose ? "Automated" : "Manual"}
        </span>
</div>
<div >
<div className="flex flex-col" >
<span className="font-headline-md text-headline-md font-bold text-on-surface tracking-tight" >{fullDate(nextDate)}</span>
<span className="font-code-sm text-code-sm text-secondary" >Bangladesh Standard Time (BST)</span>
</div>
<div className="mt-space-xs flex items-center justify-between text-body-sm font-body-sm text-secondary" >
<span >{policy?.cycle ?? "WEEKLY"} payout cycle</span>
<span className="text-primary font-medium" >In {daysUntil(nextDate)}d</span>
</div>
</div>
<div className="mt-space-md pt-space-xs bg-surface-container-low/60 rounded px-space-sm py-1 flex items-center justify-between" >
<span className="font-code-sm text-code-sm text-secondary" >Min payout threshold</span>
<span className="font-label-sm text-label-sm font-semibold text-on-surface" >{money(policy?.minThreshold)}</span>
</div>
</div>
</div>

<div className="bg-surface-container-lowest rounded-lg p-space-md shadow-sm space-y-space-sm" >
<div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-space-sm" >

<div className="relative flex-1 min-w-[280px]" >
<span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-secondary text-[18px]" >search</span>
<input className="w-full h-9 pl-9 pr-4 rounded-lg bg-surface-container-low font-body-sm text-body-sm text-on-surface placeholder:text-secondary focus:outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 transition-all" placeholder="Search by vendor name or store ID..." type="text" value={query} onChange={(e) => setQuery(e.target.value)} />
</div>

<div className="flex flex-wrap items-center gap-space-xs" >
<select className="h-9 px-3 rounded-lg bg-surface-container-low font-label-md text-label-md text-on-surface focus:outline-none cursor-pointer" value={status} onChange={(e) => setStatus(e.target.value as Status)} >
<option value="" >Status: All Conditions</option>
<option value="ready" >Ready to Disburse ({count("ready")})</option>
<option value="settlement" >Settlement Window Hold ({count("settlement")})</option>
<option value="compliance" >Compliance Hold ({count("compliance")})</option>
<option value="threshold" >Below Min {money(policy?.minThreshold)} ({count("threshold")})</option>
</select>
<select className="h-9 px-3 rounded-lg bg-surface-container-low font-label-md text-label-md text-secondary cursor-not-allowed" disabled title="Not enabled" >
<option >Channel: Not enabled</option>
</select>
<select className="h-9 px-3 rounded-lg bg-surface-container-low font-label-md text-label-md text-on-surface focus:outline-none cursor-pointer" >
<option >Cycle: {policy?.cycle ?? "WEEKLY"} (Current)</option>
</select>
<button className="h-9 px-3 rounded-lg bg-surface-container-low text-secondary font-label-md text-label-md flex items-center gap-1.5 opacity-60 cursor-not-allowed" disabled >
<span className="material-symbols-outlined text-[16px] text-secondary" >filter_list</span>
<span >More Filters</span>
</button>
</div>
</div>

<div className="pt-space-xs flex flex-wrap items-center justify-between gap-space-sm" >
<div className="flex flex-wrap items-center gap-1.5" >
<span className="font-code-sm text-code-sm uppercase tracking-wider text-secondary mr-1" >Views:</span>
<button className={view === "ready" ? "px-2.5 py-1 rounded bg-primary text-on-primary font-label-sm text-label-sm font-semibold transition-all shadow-sm" : "px-2.5 py-1 rounded bg-surface-container hover:bg-surface-container-high text-on-surface-variant font-label-sm text-label-sm transition-colors"} onClick={() => setView(view === "ready" ? "all" : "ready")} >
          Ready to Pay ({count("ready")})
        </button>
<button className={view === "settlement" ? "px-2.5 py-1 rounded bg-primary text-on-primary font-label-sm text-label-sm font-semibold transition-all shadow-sm" : "px-2.5 py-1 rounded bg-surface-container hover:bg-surface-container-high text-on-surface-variant font-label-sm text-label-sm transition-colors"} onClick={() => setView(view === "settlement" ? "all" : "settlement")} >
          Settlement Buffer ({count("settlement")})
        </button>
<button className={view === "compliance" ? "px-2.5 py-1 rounded bg-primary text-on-primary font-label-sm text-label-sm font-semibold transition-all shadow-sm" : "px-2.5 py-1 rounded bg-surface-container hover:bg-surface-container-high text-on-surface-variant font-label-sm text-label-sm transition-colors"} onClick={() => setView(view === "compliance" ? "all" : "compliance")} >
          Held / Blocked ({count("compliance")})
        </button>
<button className={view === "high" ? "px-2.5 py-1 rounded bg-primary text-on-primary font-label-sm text-label-sm font-semibold transition-all shadow-sm" : "px-2.5 py-1 rounded bg-surface-container hover:bg-surface-container-high text-on-surface-variant font-label-sm text-label-sm transition-colors"} onClick={() => setView(view === "high" ? "all" : "high")} >
          High Value (&gt; ৳50,000)
        </button>
</div>

<div className="flex items-center gap-2 px-space-sm py-1 rounded-lg bg-surface-container-high" >
<span className="font-code-sm text-code-sm text-on-surface font-semibold flex items-center gap-1.5" >
<span className="w-2 h-2 rounded-full bg-primary" ></span>
<span >{selected.size}</span> Selected ({money(selectedTotal)})
        </span>
<div className="h-4 w-px bg-outline-variant/60" ></div>
<Link className="px-2 py-0.5 rounded bg-surface-container-lowest hover:bg-primary hover:text-on-primary text-primary font-label-sm text-label-sm font-medium transition-colors" href="/admin-dashboard/payouts?tab=batches" >
          Batch Approve
        </Link>
<button className="px-2 py-0.5 rounded bg-surface-container-lowest text-secondary font-label-sm text-label-sm font-medium opacity-60 cursor-not-allowed" disabled title="Not enabled" >
          Defer to Next Cycle
        </button>
<button className="px-2 py-0.5 rounded bg-surface-container-lowest text-secondary font-label-sm text-label-sm font-medium opacity-60 cursor-not-allowed" disabled title="Not enabled" >
          Put on Hold
        </button>
</div>
</div>
</div>

<div className="bg-surface-container-lowest rounded-lg shadow-sm overflow-hidden flex flex-col" >
<div className="overflow-x-auto" >
<table className="w-full text-left border-collapse" >
<thead >
<tr className="bg-surface-container-low text-secondary font-code-sm text-code-sm uppercase tracking-wider h-10 select-none" >
<th className="w-10 px-4 py-2 text-center" >
<input className="w-4 h-4 rounded text-primary-container focus:ring-0 cursor-pointer accent-primary" type="checkbox" aria-label="Select all" />
</th>
<th className="px-4 py-2 font-medium" >Vendor &amp; Store ID</th>
<th className="px-4 py-2 font-medium" >Marketplace Performance (Net Basis)</th>
<th className="px-4 py-2 font-medium" >Disbursement Rail &amp; Account</th>
<th className="px-4 py-2 font-medium text-right" >Net Payable</th>
<th className="px-4 py-2 font-medium" >Settlement Status</th>
<th className="px-4 py-2 font-medium text-center" >Actions</th>
</tr>
</thead>
<tbody className="divide-y divide-surface-container-high/40 font-body-sm text-body-sm" >
{visible.length === 0 ? (
<tr >
<td className="px-4 py-6 text-secondary" colSpan={7} >No pending vendor payouts match these filters.</td>
</tr>
) : visible.map((r, i) => {
const kind = classify(r);
const ready = kind === "ready";
const amount = ready ? r.eligibility.amount : r.eligibility.available;
const checked = selected.has(r.vendorId);
return (
<tr key={r.vendorId} className={kind === "compliance" ? "hover:bg-error-container/10 transition-colors bg-error-container/5" : "hover:bg-surface-container-low/50 transition-colors group"} >
<td className="w-10 px-4 py-3 text-center" >
<input className={ready ? "w-4 h-4 rounded accent-primary cursor-pointer" : "w-4 h-4 rounded text-secondary/30 cursor-not-allowed"} checked={checked} disabled={!ready} onChange={() => toggle(r.vendorId)} type="checkbox" aria-label={`Select ${r.storeName}`} />
</td>
<td className="px-4 py-3" >
<div className="flex items-center gap-space-sm min-w-0" >
<div className={`w-9 h-9 rounded-lg flex items-center justify-center font-label-md text-label-md font-bold shrink-0 ${kind === "compliance" ? "bg-error-container text-on-error-container" : AVATAR[i % AVATAR.length] ?? AVATAR[0]}`} >
                {initials(r.storeName)}
              </div>
<div className="flex flex-col min-w-0" >
<div className="flex items-center gap-1.5" >
<span className="font-label-lg text-label-lg font-semibold text-on-surface truncate" >{r.storeName}</span>
{ready ? <span className="material-symbols-outlined text-primary text-[15px]" title="Eligible" >verified</span> : <span className="px-1.5 py-0.2 rounded bg-error-container text-error font-code-sm text-code-sm font-semibold" >{reasonLabel(r.eligibility.reasons)}</span>}
</div>
<div className="flex items-center gap-2 font-code-sm text-code-sm text-secondary" >
<span >#{r.vendorId.slice(0, 8)}</span>
<span >•</span>
<span className="text-on-surface-variant" >Marketplace</span>
</div>
</div>
</div>
</td>
<td className="px-4 py-3" >
<div className="flex flex-col" >
<div className="flex items-center gap-1.5" >
<span className="font-semibold text-on-surface font-label-md text-label-md" >{money(r.eligibility.balance)} balance</span>
<span className="px-1.5 py-0.2 rounded bg-surface-container text-on-surface-variant font-code-sm text-code-sm" >100% Marketplace</span>
</div>
<div className="font-code-sm text-code-sm text-secondary flex items-center gap-1 mt-0.5" >
<span >Available: {money(r.eligibility.available)}</span>
<span >|</span>
<span >Pending: {money(r.eligibility.pendingInWindow)}</span>
<span >|</span>
<span >In batch: {money(r.eligibility.inOpenBatches)}</span>
</div>
</div>
</td>
<td className="px-4 py-3" >
<div className="flex flex-col" >
<div className="flex items-center gap-1 font-label-md text-label-md text-secondary" >
<span className="material-symbols-outlined text-[16px] text-secondary" >account_balance</span>
<span className="font-medium" >Not enabled</span>
</div>
<div className="font-code-sm text-code-sm text-secondary flex items-center gap-1 mt-0.5" >
<span >No payout provider connected</span>
</div>
</div>
</td>
<td className="px-4 py-3 text-right" >
<div className="font-headline-sm text-headline-sm font-bold text-on-surface tracking-tight" >{money(amount)}</div>
<span className="font-code-sm text-code-sm text-secondary" >Fee: Not enabled</span>
</td>
<td className="px-4 py-3" >
<div className="flex flex-col items-start gap-1" >
{ready ? (
<span className="px-2 py-0.5 rounded-full bg-secondary-container text-primary font-label-sm text-label-sm font-semibold flex items-center gap-1" >
<span className="w-1.5 h-1.5 rounded-full bg-primary" ></span>
                  Ready to Pay
                </span>
) : kind === "compliance" ? (
<span className="px-2 py-0.5 rounded-full bg-error-container text-on-error-container font-label-sm text-label-sm font-semibold flex items-center gap-1" >
<span className="material-symbols-outlined text-[13px]" >error</span>
                  Compliance Hold
                </span>
) : (
<span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface font-label-sm text-label-sm font-medium flex items-center gap-1" >
<span className="material-symbols-outlined text-[13px] text-primary" >schedule</span>
                  {reasonLabel(r.eligibility.reasons)}
                </span>
)}
<span className="font-code-sm text-code-sm text-secondary" >
{ready ? "Eligible for next batch" : kind === "threshold" ? `Min ${money(r.rule.minThreshold ?? policy?.minThreshold)}` : `Releases ${fullDate(r.nextPayoutDate)}`}
                </span>
</div>
</td>
<td className="px-4 py-3 text-center" >
<div className="flex items-center justify-center gap-1" >
<Link className={ready ? "px-2.5 py-1 rounded bg-primary-container text-on-primary font-label-md text-label-md font-semibold hover:bg-primary transition-all shadow-sm active:scale-95" : "px-2.5 py-1 rounded bg-surface-container hover:bg-surface-container-high text-on-surface font-label-md text-label-md font-medium transition-colors"} href="/admin-dashboard/payouts?tab=batches" >
                  {ready ? "Approve" : "Review"}
                </Link>
<Link className="p-1 rounded hover:bg-surface-container text-secondary hover:text-on-surface transition-colors" href="/admin-dashboard/payouts?tab=rules" >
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

<div className="p-space-md bg-surface-container-low flex flex-col md:flex-row items-center justify-between gap-space-md border-t border-surface-container-high/40" >
<div className="flex items-center gap-space-sm text-secondary font-code-sm text-code-sm" >
<span className="flex items-center gap-1" >
<span className="material-symbols-outlined text-[16px] text-primary" >account_balance</span>
          Bangladesh Bank Directives: BEFTN batches processed during banking windows (10:00 AM - 4:00 PM BST).
        </span>
</div>
<div className="flex items-center gap-space-md font-label-md text-label-md text-secondary" >
<span >Showing {visible.length} of {rows.length} Pending Vendor Payouts</span>
<div className="flex items-center gap-1" >
<button className="p-1 rounded bg-surface-container text-secondary opacity-40" disabled >
<span className="material-symbols-outlined text-[16px]" >chevron_left</span>
</button>
<span className="px-2 py-0.5 rounded bg-surface-container-lowest font-code-sm text-code-sm text-on-surface font-semibold shadow-sm" >1</span>
<button className="p-1 rounded bg-surface-container text-secondary opacity-40" disabled >
<span className="material-symbols-outlined text-[16px]" >chevron_right</span>
</button>
</div>
</div>
</div>
</div>

<div className="sticky bottom-4 z-30 w-full bg-surface-container-lowest/95 backdrop-blur-md rounded-lg p-space-md shadow-lg flex flex-col md:flex-row items-center justify-between gap-space-md" >
<div className="flex items-center gap-space-md w-full md:w-auto" >
<div className="w-10 h-10 rounded-lg bg-primary-container text-on-primary flex items-center justify-center shrink-0" >
<span className="material-symbols-outlined text-[20px]" >account_balance_wallet</span>
</div>
<div className="flex flex-col min-w-0" >
<div className="flex items-center gap-space-md flex-wrap" >
<span className="font-label-lg text-label-lg font-bold text-on-surface" >
            Clearing Queue Summary
          </span>
<span className="font-code-sm text-code-sm text-secondary" >
            Selected: <strong className="text-on-surface" >{selected.size} Vendors</strong>
</span>
<span className="font-code-sm text-code-sm text-secondary" >
            Gross Payable: <strong className="text-on-surface" >{money(selectedTotal)}</strong>
</span>
<span className="font-code-sm text-code-sm text-secondary" >
            Est. Rail Fees: <strong className="text-on-surface" >Not enabled</strong>
</span>
<span className="font-code-sm text-code-sm text-primary font-semibold" >
            Net Clearing Debit: <strong className="text-primary font-bold" >{money(selectedTotal)} BDT</strong>
</span>
</div>
<div className="text-body-sm font-body-sm text-secondary mt-0.5" >
          Payout providers are not connected in this build; selected vendors are approved and exported as a batch manifest.
        </div>
</div>
</div>
<div className="flex items-center gap-space-sm shrink-0 w-full md:w-auto justify-end" >
<Link className="px-3.5 py-2 rounded-lg bg-surface-container text-on-surface font-label-md text-label-md hover:bg-surface-container-high transition-colors flex items-center gap-1.5" href="/admin-dashboard/payouts?tab=batches" >
<span className="material-symbols-outlined text-[16px]" >visibility</span>
<span >Review Breakdown</span>
</Link>
<Link className="px-5 py-2 rounded-lg bg-primary-container text-on-primary font-label-md text-label-md font-semibold hover:bg-primary transition-all shadow-md active:scale-95 flex items-center gap-2" href="/admin-dashboard/payouts?tab=batches" >
<span className="material-symbols-outlined text-[18px]" >send</span>
<span >Approve Selected ({money(selectedTotal)})</span>
</Link>
</div>
</div>
</div>

    </>
  );
}
