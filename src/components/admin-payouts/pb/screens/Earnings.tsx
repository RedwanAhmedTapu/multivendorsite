"use client";

// Stage 2 Vendor Earnings — read-only view over the payout preview + overview.
// Current-cycle payable (eligibility.amount) is kept visually separate from
// lifetime totals (totalPaid). Commission, AIT, reserves and category splits
// are not tracked by the payout ledger and render as "Not tracked". There is
// no admin-side per-vendor statement export endpoint, so it is not offered.

import { useMemo, useState } from "react";
import { Banknote, CircleDollarSign, Eye, Info, Landmark, Wallet } from "lucide-react";
import {
  usePayoutItemsQuery,
  usePayoutOverviewQuery,
  usePayoutPreviewQuery,
} from "@/features/billingApi";
import {
  Avatar,
  Badge,
  Button,
  CYCLE_LABEL,
  Card,
  Drawer,
  EmptyState,
  FilterBar,
  KeyValue,
  MiniStat,
  MonthlyBars,
  PageHeader,
  PillTabs,
  SearchBox,
  Skeleton,
  StatCard,
  StatusChip,
  Unavailable,
  dateText,
  money,
  taka,
} from "@/components/admin-payouts/pb/atoms";

type Kind = "ready" | "window" | "hold" | "threshold" | "idle";
const HOLD = ["PLATFORM_HOLD", "PAUSED", "ON_HOLD", "NO_VERIFIED_ACCOUNT"];

type Row = {
  vendorId: string;
  storeName: string;
  nextPayoutDate: string;
  totalPaid: string;
  lastPayoutAt: string | null;
  eligibility: { balance: string; pendingInWindow: string; inOpenBatches: string; available: string; payable: boolean; amount: string; reasons: string[] };
  rule: { cycle: string; minThreshold: string; settlementDelayDays: number; refundWindowDays: number; paused: boolean; holdUntil: string | null; holdReason: string | null; overridden: string[] };
};

function kindOf(r: Row): Kind {
  if (r.eligibility.payable && Number(r.eligibility.amount) > 0) return "ready";
  if (r.eligibility.reasons.some((x) => HOLD.includes(x))) return "hold";
  if (r.eligibility.reasons.includes("BELOW_THRESHOLD")) return "threshold";
  if (Number(r.eligibility.pendingInWindow) > 0) return "window";
  return "idle";
}
const KIND_TONE: Record<Kind, "green" | "amber" | "red" | "slate" | "violet"> = {
  ready: "green",
  window: "violet",
  hold: "red",
  threshold: "amber",
  idle: "slate",
};
const KIND_LABEL: Record<Kind, string> = {
  ready: "Ready",
  window: "In window",
  hold: "Held",
  threshold: "Below threshold",
  idle: "Nothing due",
};

export function EarningsScreen() {
  const { data: previewRes, isLoading } = usePayoutPreviewQuery({ onlyDue: false });
  const { data: overviewRes } = usePayoutOverviewQuery();
  const rows = (previewRes?.data?.rows ?? []) as Row[];
  const totals = overviewRes?.data?.totals ?? previewRes?.data?.totals;
  const paidByMonth = overviewRes?.data?.paidByMonth ?? [];

  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("");
  const [detail, setDetail] = useState<Row | null>(null);

  const counts = useMemo(() => {
    const acc: Record<Kind, number> = { ready: 0, window: 0, hold: 0, threshold: 0, idle: 0 };
    for (const r of rows) acc[kindOf(r)]++;
    return acc;
  }, [rows]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (q && !r.storeName.toLowerCase().includes(q) && !r.vendorId.toLowerCase().includes(q)) return false;
      if (kind && kindOf(r) !== kind) return false;
      return true;
    });
  }, [rows, query, kind]);

  const chart = useMemo(
    () => [...paidByMonth].slice(-6).map((m) => ({ month: m.month, value: Number(m.paid) })),
    [paidByMonth],
  );

  const tabs = [
    { key: "", label: "All", count: rows.length },
    { key: "ready", label: "Ready", count: counts.ready },
    { key: "window", label: "In window", count: counts.window },
    { key: "hold", label: "Held", count: counts.hold },
    { key: "threshold", label: "Below threshold", count: counts.threshold },
    { key: "idle", label: "Nothing due", count: counts.idle },
  ];

  return (
    <>
      <PageHeader
        title="Vendor earnings"
        subtitle="Current marketplace balance, the portion inside the refund settlement window, and what is payable to each vendor. Lifetime payouts are shown separately from this cycle's payable."
        badge={<Badge tone="slate">{rows.length} vendors</Badge>}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total vendor balance" value={money(totals?.balance)} hint={`${totals?.vendors ?? 0} vendors with a ledger balance`} icon={<Wallet />} accent="indigo" />
        <StatCard label="Available now" value={money(totals?.available)} hint="Cleared outside hold and open batches" icon={<CircleDollarSign />} accent="green" />
        <StatCard label="In settlement window" value={money(totals?.pendingInWindow)} hint="Held by the refund window" icon={<Landmark />} accent="amber" />
        <StatCard label="In open batches" value={money(totals?.inOpenBatches)} hint="Queued but not yet paid" icon={<Banknote />} accent="sky" />
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Payouts cleared per month" subtitle="Last 6 months of recorded disbursements">
          <MonthlyBars data={chart} label="Paid to vendors" />
        </Card>
        <Card title="Lifetime vs current cycle" subtitle="Kept separate so the two are not confused">
          <dl className="divide-y divide-[#EFF4F9]">
            <KeyValue label="Payable this run">{money(totals?.payableNow)}</KeyValue>
            <KeyValue label="Vendors payable">{totals?.payableVendors ?? 0}</KeyValue>
            <KeyValue label="Lifetime cleared (12m)">{money(overviewRes?.data?.totals?.paid12m)}</KeyValue>
            <KeyValue label="Commission / AIT split"><Unavailable /></KeyValue>
            <KeyValue label="Reserve held by platform"><Unavailable /></KeyValue>
          </dl>
          <p className="mt-2 text-[11px] leading-4 text-[#8AA0B2]">
            Lifetime totals aggregate every cleared transfer; the payable figure is only what is eligible on the next run.
          </p>
        </Card>
      </div>

      <Card className="mt-4" flush>
        <div className="p-3 pb-0 sm:p-4 sm:pb-0">
          <FilterBar
            right={
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E2EAF1] bg-[#F6F9FC] px-2 py-1 text-[11px] text-[#647789]">
                <Info className="h-3.5 w-3.5" aria-hidden /> Read-only
              </span>
            }
          >
            <SearchBox value={query} onChange={setQuery} placeholder="Search vendor name or ID" className="w-full sm:w-64" />
            <PillTabs options={tabs} value={kind} onChange={setKind} />
          </FilterBar>
        </div>

        {isLoading ? (
          <div className="p-4"><Skeleton rows={7} /></div>
        ) : visible.length === 0 ? (
          <div className="p-4"><EmptyState title="No vendor matches this view" body="Clear the search or choose a different eligibility filter." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-[13px]">
              <thead>
                <tr className="bg-[#F6F9FC] text-[11px] uppercase tracking-[0.06em] text-[#647789]">
                  <th className="h-9 px-3 font-semibold">Vendor</th>
                  <th className="h-9 px-3 text-right font-semibold">Available</th>
                  <th className="h-9 px-3 text-right font-semibold">In window</th>
                  <th className="h-9 px-3 text-right font-semibold">Open batch</th>
                  <th className="h-9 px-3 text-right font-semibold">Payable this run</th>
                  <th className="h-9 px-3 text-right font-semibold">Lifetime paid</th>
                  <th className="h-9 px-3 font-semibold">Eligibility</th>
                  <th className="h-9 px-3 font-semibold">Cycle</th>
                  <th className="h-9 px-3 text-right font-semibold">View</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => {
                  const k = kindOf(r);
                  return (
                    <tr key={r.vendorId} className="border-t border-[#EFF4F9] hover:bg-[#F6F9FC]">
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <Avatar name={r.storeName} />
                          <div className="min-w-0">
                            <div className="truncate font-medium text-[#172B3A]">{r.storeName}</div>
                            <div className="font-mono text-[10px] text-[#8AA0B2]">#{r.vendorId.slice(0, 8).toUpperCase()}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-[#172B3A]">{money(r.eligibility.available)}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-[#647789]">{money(r.eligibility.pendingInWindow)}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-[#647789]">{money(r.eligibility.inOpenBatches)}</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums text-[#172B3A]">{money(r.eligibility.amount)}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-[#647789]">{money(r.totalPaid)}</td>
                      <td className="px-3 py-2">
                        <div className="flex flex-col gap-0.5">
                          <Badge tone={KIND_TONE[k]} dot>{KIND_LABEL[k]}</Badge>
                          {!r.eligibility.payable && r.eligibility.reasons[0] ? (
                            <StatusChip kind="eligibility" status={r.eligibility.reasons[0]} />
                          ) : null}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-[12px] text-[#41566E]">{CYCLE_LABEL[r.rule.cycle] ?? r.rule.cycle}</td>
                      <td className="px-3 py-2 text-right">
                        <Button size="sm" variant="secondary" onClick={() => setDetail(r)} aria-label={`Open ${r.storeName}`}>
                          <Eye className="h-3.5 w-3.5" aria-hidden /> Open
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFF4F9] px-4 py-2.5 text-[11px] text-[#647789]">
          <span className="inline-flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5" aria-hidden /> Lifetime paid is a running total; payable this run is only what is eligible now.
          </span>
          <span>{visible.length} of {rows.length} vendors</span>
        </div>
      </Card>

      <EarningsDrawer row={detail} onClose={() => setDetail(null)} />
    </>
  );
}

function EarningsDrawer({ row, onClose }: { row: Row | null; onClose: () => void }) {
  const { data: itemsRes, isFetching } = usePayoutItemsQuery(
    { vendorId: row?.vendorId ?? "", pageSize: 8 },
    { skip: !row },
  );
  const items = itemsRes?.data?.items ?? [];
  if (!row) return null;
  const k = kindOf(row);

  return (
    <Drawer
      open={!!row}
      onClose={onClose}
      title={row.storeName}
      subtitle={`#${row.vendorId.slice(0, 8).toUpperCase()} · ${CYCLE_LABEL[row.rule.cycle] ?? row.rule.cycle} · next ${dateText(row.nextPayoutDate)}`}
      width="md"
    >
      <div className="grid grid-cols-2 gap-2">
        <MiniStat label="Total balance" value={money(row.eligibility.balance)} />
        <MiniStat label="Available now" value={money(row.eligibility.available)} />
        <MiniStat label="Payable this run" value={money(row.eligibility.amount)} hint={<Badge tone={KIND_TONE[k]} dot>{KIND_LABEL[k]}</Badge>} />
        <MiniStat label="Lifetime paid" value={money(row.totalPaid)} hint={row.lastPayoutAt ? `Last ${dateText(row.lastPayoutAt)}` : "Never paid"} />
      </div>

      <section className="mt-3">
        <h4 className="text-[12px] font-semibold text-[#172B3A]">Balance breakdown</h4>
        <dl className="mt-1 divide-y divide-[#EFF4F9]">
          <KeyValue label="In settlement window">{money(row.eligibility.pendingInWindow)}</KeyValue>
          <KeyValue label="In open batches">{money(row.eligibility.inOpenBatches)}</KeyValue>
          <KeyValue label="Commission deducted"><Unavailable /></KeyValue>
          <KeyValue label="AIT / tax withheld"><Unavailable /></KeyValue>
          <KeyValue label="Reserve held"><Unavailable /></KeyValue>
        </dl>
      </section>

      <section className="mt-3">
        <h4 className="text-[12px] font-semibold text-[#172B3A]">Schedule</h4>
        <dl className="mt-1 divide-y divide-[#EFF4F9]">
          <KeyValue label="Cycle">{CYCLE_LABEL[row.rule.cycle] ?? row.rule.cycle}</KeyValue>
          <KeyValue label="Minimum threshold">{money(row.rule.minThreshold)}</KeyValue>
          <KeyValue label="Settlement delay">{row.rule.settlementDelayDays} day{row.rule.settlementDelayDays === 1 ? "" : "s"}</KeyValue>
          <KeyValue label="Refund window">{row.rule.refundWindowDays} day{row.rule.refundWindowDays === 1 ? "" : "s"}</KeyValue>
          <KeyValue label="Overrides">{row.rule.overridden.length ? row.rule.overridden.join(", ") : "Inherits platform policy"}</KeyValue>
        </dl>
      </section>

      <section className="mt-3">
        <h4 className="text-[12px] font-semibold text-[#172B3A]">Recent payout items</h4>
        {isFetching ? (
          <div className="mt-1"><Skeleton rows={3} /></div>
        ) : items.length === 0 ? (
          <p className="mt-1 text-[11px] text-[#8AA0B2]">No payout items recorded for this vendor yet.</p>
        ) : (
          <ul className="mt-1 divide-y divide-[#EFF4F9]">
            {items.map((it) => (
              <li key={it.id} className="flex items-center justify-between gap-2 py-1.5">
                <div className="min-w-0">
                  <div className="font-mono text-[10px] text-[#8AA0B2]">TXN-{it.id.slice(-8).toUpperCase()}</div>
                  <div className="truncate text-[11px] text-[#647789]">{it.batch?.batchNumber ?? "No batch"} · {dateText(it.createdAt)}</div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusChip kind="item" status={it.status} dot />
                  <span className="text-[12px] font-semibold tabular-nums text-[#172B3A]">{taka(it.amount)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-3 rounded-md border border-border-strong bg-primary-tint px-2.5 py-2 text-[11px] text-primary">
        Read-only detail. A per-vendor statement export is not available to admins in this stage.
      </div>
    </Drawer>
  );
}
