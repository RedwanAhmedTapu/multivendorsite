"use client";

// Stage 2 Pending Payouts — read-only queue with a vendor drawer. Selection is
// informational only: nothing here creates a batch or moves money.

import { useMemo, useState } from "react";
import Link from "next/link";
import { Eye, Info, ShieldAlert, Wallet } from "lucide-react";
import { usePayoutItemsQuery, usePayoutOverviewQuery, usePayoutPreviewQuery } from "@/features/billingApi";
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
  PageHeader,
  PillTabs,
  SearchBox,
  Skeleton,
  StatusChip,
  Unavailable,
  dateText,
  dateTimeText,
  money,
  taka,
} from "@/components/admin-payouts/pb/atoms";

type Kind = "ready" | "window" | "hold" | "threshold" | "idle";
const HOLD = ["PLATFORM_HOLD", "PAUSED", "ON_HOLD", "NO_VERIFIED_ACCOUNT"];

function kindOf(r: { eligibility: { payable: boolean; amount: string; pendingInWindow: string; reasons: string[] } }): Kind {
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
  window: "In settlement window",
  hold: "Held",
  threshold: "Below threshold",
  idle: "Nothing due",
};

type Row = {
  vendorId: string;
  storeName: string;
  nextPayoutDate: string;
  totalPaid: string;
  lastPayoutAt: string | null;
  eligibility: { balance: string; pendingInWindow: string; inOpenBatches: string; available: string; payable: boolean; amount: string; reasons: string[] };
  rule: { cycle: string; minThreshold: string; settlementDelayDays: number; refundWindowDays: number; paused: boolean; holdUntil: string | null; holdReason: string | null; overridden: string[] };
};

export function PendingScreen() {
  const { data: previewRes, isLoading } = usePayoutPreviewQuery({ onlyDue: false });
  const { data: overviewRes } = usePayoutOverviewQuery();
  const rows = (previewRes?.data?.rows ?? []) as Row[];
  const overviewTotals = overviewRes?.data?.totals;
  const totals = overviewTotals ?? previewRes?.data?.totals;

  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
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

  const selectedRows = rows.filter((r) => selected.has(r.vendorId));
  const selectedTotal = selectedRows.reduce((s, r) => s + Number(r.eligibility.amount), 0);
  const toggle = (r: Row) => {
    if (kindOf(r) !== "ready") return;
    setSelected((prev) => {
      const nextSet = new Set(prev);
      if (nextSet.has(r.vendorId)) nextSet.delete(r.vendorId);
      else nextSet.add(r.vendorId);
      return nextSet;
    });
  };

  const tabs = [
    { key: "", label: "All", count: rows.length },
    { key: "ready", label: "Ready", count: counts.ready },
    { key: "window", label: "Settlement window", count: counts.window },
    { key: "hold", label: "Held", count: counts.hold },
    { key: "threshold", label: "Below threshold", count: counts.threshold },
    { key: "idle", label: "Nothing due", count: counts.idle },
  ];

  return (
    <>
      <PageHeader
        title="Pending payouts"
        badge={counts.ready > 0 ? <Badge tone="green" dot>{counts.ready} ready</Badge> : <Badge tone="slate">No one ready</Badge>}
        actions={
          <Link
            href="/admin-dashboard/payouts?tab=batches"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#C9D6E2] bg-white px-3 text-[12px] font-semibold text-[#15324B] transition-colors hover:bg-[#F6F9FC]"
          >
            Open batches
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MiniStat label="Payable now" value={money(totals?.payableNow)} hint={`${totals?.payableVendors ?? 0} vendors`} />
        <MiniStat label="In settlement window" value={money(totals?.pendingInWindow)} hint={`${overviewTotals?.heldItems ?? 0} items held`} />
        <MiniStat label="Below threshold" value={String(counts.threshold)} hint={`Minimum ${money(rows[0]?.rule.minThreshold)}`} />
        <MiniStat label="Awaiting accounts" value={String(rows.filter((r) => r.eligibility.reasons.includes("NO_VERIFIED_ACCOUNT")).length)} hint="Cannot be paid" />
      </div>

      <Card className="mt-4" flush>
        <div className="p-3 pb-0 sm:p-4 sm:pb-0">
          <FilterBar
            right={
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E2EAF1] bg-[#F6F9FC] px-2 py-1 text-[11px] text-[#647789]">
                <Wallet className="h-3.5 w-3.5" aria-hidden /> {selected.size} selected · {money(selectedTotal)}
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
          <div className="p-4"><EmptyState title="No vendor matches this view" body="Clear the search or pick a different eligibility filter." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left text-[13px]">
              <thead>
                <tr className="bg-[#F6F9FC] text-[11px] uppercase tracking-[0.06em] text-[#647789]">
                  <th className="h-9 w-9 px-2" aria-label="Select" />
                  <th className="h-9 px-2 font-semibold">Vendor</th>
                  <th className="h-9 px-2 text-right font-semibold">Available</th>
                  <th className="h-9 px-2 text-right font-semibold">In window</th>
                  <th className="h-9 px-2 text-right font-semibold">Open batch</th>
                  <th className="h-9 px-2 font-semibold">Account / method</th>
                  <th className="h-9 px-2 font-semibold">Cycle</th>
                  <th className="h-9 px-2 font-semibold">Eligibility</th>
                  <th className="h-9 px-2 text-right font-semibold">Payable</th>
                  <th className="h-9 px-2 text-right font-semibold">View</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => {
                  const k = kindOf(r);
                  const checked = selected.has(r.vendorId);
                  return (
                    <tr key={r.vendorId} className={"border-t border-[#EFF4F9] " + (k === "hold" ? "bg-[#FDECEC]/40" : "hover:bg-[#F6F9FC]")}>
                      <td className="px-2 py-2 align-middle">
                        <input
                          type="checkbox"
                          className="h-3.5 w-3.5 accent-primary disabled:opacity-30"
                          checked={checked}
                          disabled={k !== "ready"}
                          onChange={() => toggle(r)}
                          aria-label={`Select ${r.storeName}`}
                        />
                      </td>
                      <td className="px-2 py-2">
                        <div className="flex items-center gap-2">
                          <Avatar name={r.storeName} />
                          <div className="min-w-0">
                            <div className="truncate font-medium text-[#172B3A]">{r.storeName}</div>
                            <div className="font-mono text-[10px] text-[#8AA0B2]">#{r.vendorId.slice(0, 8).toUpperCase()}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums text-[#172B3A]">{money(r.eligibility.available)}</td>
                      <td className="px-2 py-2 text-right tabular-nums text-[#647789]">{money(r.eligibility.pendingInWindow)}</td>
                      <td className="px-2 py-2 text-right tabular-nums text-[#647789]">{money(r.eligibility.inOpenBatches)}</td>
                      <td className="px-2 py-2"><Unavailable hint="The payout preview does not expose the vendor account; see Transactions for recorded accounts." /></td>
                      <td className="px-2 py-2 text-[12px] text-[#41566E]">{CYCLE_LABEL[r.rule.cycle] ?? r.rule.cycle}</td>
                      <td className="px-2 py-2">
                        <div className="flex flex-col gap-0.5">
                          <Badge tone={KIND_TONE[k]} dot>{KIND_LABEL[k]}</Badge>
                          {!r.eligibility.payable && r.eligibility.reasons[0] ? (
                            <StatusChip kind="eligibility" status={r.eligibility.reasons[0]} />
                          ) : null}
                        </div>
                      </td>
                      <td className="px-2 py-2 text-right font-semibold tabular-nums text-[#172B3A]">{money(r.eligibility.amount)}</td>
                      <td className="px-2 py-2 text-right">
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
            <Info className="h-3.5 w-3.5" aria-hidden /> Selection is informational only — this stage records no financial action.
          </span>
          <span>{visible.length} of {rows.length} vendors · {money(totals?.payableNow)} payable</span>
        </div>
      </Card>

      <PendingDrawer row={detail} onClose={() => setDetail(null)} />
    </>
  );
}

function PendingDrawer({ row, onClose }: { row: Row | null; onClose: () => void }) {
  const { data: itemsRes, isFetching } = usePayoutItemsQuery(
    { vendorId: row?.vendorId ?? "", pageSize: 6 },
    { skip: !row },
  );
  const items = itemsRes?.data?.items ?? [];
  if (!row) return null;
  const k = kindOf(row);
  const held = row.rule.paused || (row.rule.holdUntil ? new Date(row.rule.holdUntil) > new Date() : false);

  return (
    <Drawer
      open={!!row}
      onClose={onClose}
      title={row.storeName}
      subtitle={`#${row.vendorId.slice(0, 8).toUpperCase()} · ${CYCLE_LABEL[row.rule.cycle] ?? row.rule.cycle} · next ${dateText(row.nextPayoutDate)}`}
      width="md"
    >
      <div className="grid grid-cols-2 gap-2">
        <MiniStat label="Available" value={money(row.eligibility.available)} />
        <MiniStat label="Payable now" value={money(row.eligibility.amount)} />
        <MiniStat label="In settlement window" value={money(row.eligibility.pendingInWindow)} />
        <MiniStat label="In open batches" value={money(row.eligibility.inOpenBatches)} />
      </div>

      <section className="mt-3">
        <div className="flex items-center justify-between">
          <h4 className="text-[12px] font-semibold text-[#172B3A]">Eligibility</h4>
          <Badge tone={KIND_TONE[k]} dot>{KIND_LABEL[k]}</Badge>
        </div>
        <dl className="mt-1 divide-y divide-[#EFF4F9]">
          <KeyValue label="Total balance">{money(row.eligibility.balance)}</KeyValue>
          <KeyValue label="Reasons">
            {row.eligibility.reasons.length ? (
              <span className="inline-flex flex-wrap justify-end gap-1">
                {row.eligibility.reasons.map((x) => <StatusChip key={x} kind="eligibility" status={x} />)}
              </span>
            ) : "None"}
          </KeyValue>
          <KeyValue label="Reference / breakdown">AIT, commission split and daily gross <Unavailable /></KeyValue>
        </dl>
      </section>

      <section className="mt-3">
        <h4 className="text-[12px] font-semibold text-[#172B3A]">Schedule</h4>
        <dl className="mt-1 divide-y divide-[#EFF4F9]">
          <KeyValue label="Cycle">{CYCLE_LABEL[row.rule.cycle] ?? row.rule.cycle}</KeyValue>
          <KeyValue label="Minimum threshold">{money(row.rule.minThreshold)}</KeyValue>
          <KeyValue label="Settlement delay">{row.rule.settlementDelayDays} day{row.rule.settlementDelayDays === 1 ? "" : "s"}</KeyValue>
          <KeyValue label="Refund window">{row.rule.refundWindowDays} day{row.rule.refundWindowDays === 1 ? "" : "s"}</KeyValue>
          <KeyValue label="Paid all-time">{money(row.totalPaid)}</KeyValue>
          <KeyValue label="Last payout">{row.lastPayoutAt ? dateText(row.lastPayoutAt) : "Never"}</KeyValue>
        </dl>
      </section>

      <section className="mt-3">
        <h4 className="text-[12px] font-semibold text-[#172B3A]">Hold & overrides</h4>
        <dl className="mt-1 divide-y divide-[#EFF4F9]">
          <KeyValue label="Status">
            {held ? <span className="inline-flex items-center gap-1 text-[#9A6A0F]"><ShieldAlert className="h-3.5 w-3.5" aria-hidden /> {row.rule.holdReason ?? (row.rule.paused ? "Paused" : "On hold")}</span> : "Active"}
          </KeyValue>
          <KeyValue label="Hold until">{row.rule.holdUntil ? dateText(row.rule.holdUntil) : "—"}</KeyValue>
          <KeyValue label="Overridden fields">{row.rule.overridden.length ? row.rule.overridden.join(", ") : "Inherits platform policy"}</KeyValue>
        </dl>
      </section>

      <section className="mt-3">
        <div className="flex items-center justify-between">
          <h4 className="text-[12px] font-semibold text-[#172B3A]">Recent ledger entries</h4>
          <Link href="/admin-dashboard/payouts?tab=transactions" className="text-[11px] font-semibold text-primary-hover hover:underline">All transactions →</Link>
        </div>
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
                  <div className="truncate text-[11px] text-[#647789]">{it.batch?.batchNumber ?? "No batch"} · {dateTimeText(it.createdAt)}</div>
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
        Read-only detail. Creating, approving or paying a batch is out of scope for this stage.
      </div>
    </Drawer>
  );
}
