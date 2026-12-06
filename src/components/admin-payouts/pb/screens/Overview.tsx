"use client";

// Stage 2 Overview — read-only. Every number comes from /admin/payouts/overview
// or /admin/payouts/preview; per-cycle gross/commission/reserve figures are not
// tracked by the ledger and are labelled, never zeroed.

import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Info,
  Layers,
  ShieldAlert,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { usePayoutBatchesQuery, usePayoutOverviewQuery, usePayoutPreviewQuery } from "@/features/billingApi";
import {
  CYCLE_LABEL,
  Card,
  EmptyState,
  MiniStat,
  MonthlyBars,
  PageHeader,
  Progress,
  Skeleton,
  StatCard,
  StatusChip,
  SubHead,
  Unavailable,
  WEEKDAYS,
  Badge,
  dateText,
  daysUntil,
  money,
  pct,
} from "@/components/admin-payouts/pb/atoms";

const OPEN = ["DRAFT", "PENDING_APPROVAL", "APPROVED", "EXPORTED"];

export function OverviewScreen() {
  const { data: overviewRes, isLoading } = usePayoutOverviewQuery();
  const { data: previewRes } = usePayoutPreviewQuery({ onlyDue: true });
  const { data: batchesRes } = usePayoutBatchesQuery({ pageSize: 8 });

  const o = overviewRes?.data;
  const preview = previewRes?.data;
  const policy = o?.policy ?? preview?.policy;
  // Overview-only counters live on o.totals; the shared balance fields fall
  // back to the preview payload when the overview has not loaded yet.
  const overviewTotals = o?.totals;
  const totals = overviewTotals ?? preview?.totals;
  const rows = preview?.rows ?? [];
  const batches = batchesRes?.data?.rows ?? [];
  const next = o?.nextPayoutDate;
  const openBatch = batches.find((b) => OPEN.includes(b.status));

  const months = (o?.paidByMonth ?? []).map((m) => ({ month: m.month, value: Number(m.paid) }));
  const batchBreakdown = Object.entries(o?.batchStatus ?? {}).sort((a, b) => Number(b[1]) - Number(a[1]));
  const itemBreakdown = Object.entries(o?.itemStatus ?? {}).sort((a, b) => Number(b[1]) - Number(a[1]));
  const awaiting = [...rows].sort((a, b) => Number(b.eligibility.available) - Number(a.eligibility.available)).slice(0, 6);

  const balance = Number(totals?.balance ?? 0);
  const available = Number(totals?.available ?? 0);
  const pending = Number(totals?.pendingInWindow ?? 0);
  const inBatches = Number(totals?.inOpenBatches ?? 0);
  const nextIn = daysUntil(next);

  if (isLoading) {
    return (
      <>
        <PageHeader title="Payout overview" subtitle="Loading the live payout ledger…" />
        <Skeleton rows={8} />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Payout overview"
        subtitle={
          <>
            What FinixMart owes vendors for marketplace orders, the refund-window hold, and the next scheduled
            disbursement. Currency is BDT; POS sales are outside the ledger.
          </>
        }
        badge={
          <Badge tone="violet" dot>
            {policy?.cycle ?? "WEEKLY"} cycle
          </Badge>
        }
        actions={
          <>
            <Link
              href="/admin-dashboard/payouts?tab=reports"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#C9D6E2] bg-white px-3 text-[12px] font-semibold text-[#15324B] transition-colors hover:bg-[#F6F9FC]"
            >
              <TrendingUp className="h-3.5 w-3.5" aria-hidden /> Reports
            </Link>
            <Link
              href="/admin-dashboard/payouts?tab=pending"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-primary bg-primary px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-primary-hover"
            >
              Review pending <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Payable now"
          value={money(totals?.payableNow)}
          hint={`${totals?.payableVendors ?? 0} vendors eligible for transfer`}
          icon={<Wallet />}
          accent="indigo"
          footer={<Link href="/admin-dashboard/payouts?tab=pending" className="font-semibold text-primary-hover hover:underline">Open pending payouts →</Link>}
        />
        <StatCard
          label="In settlement window"
          value={money(totals?.pendingInWindow)}
          hint={`Within the ${policy?.refundWindowDays ?? 0}-day refund hold`}
          icon={<Clock />}
          accent="sky"
          footer={`${overviewTotals?.heldItems ?? 0} item${(overviewTotals?.heldItems ?? 0) === 1 ? "" : "s"} held`}
        />
        <StatCard
          label="In open batches"
          value={money(totals?.inOpenBatches)}
          hint={`${overviewTotals?.openBatches ?? 0} batch${(overviewTotals?.openBatches ?? 0) === 1 ? "" : "es"} active`}
          icon={<Layers />}
          accent="violet"
          footer={openBatch ? <Link href="/admin-dashboard/payouts?tab=batches" className="font-semibold text-primary-hover hover:underline">Track {openBatch.batchNumber} →</Link> : "No open batch"}
        />
        <StatCard
          label="Next disbursement"
          value={dateText(next)}
          hint={`${CYCLE_LABEL[policy?.cycle ?? "WEEKLY"]} · ${WEEKDAYS[policy?.weekday ?? 1] ?? "—"}`}
          icon={<CalendarClock />}
          accent="green"
          footer={nextIn === null ? "Date unavailable" : nextIn === 0 ? "Due today" : `In ${nextIn} day${nextIn === 1 ? "" : "s"}`}
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MiniStat label="Awaiting approval" value={`${overviewTotals?.awaitingApproval ?? 0} batches`} hint="Maker-checker queue" />
        <MiniStat label="Failed / reversed items" value={`${overviewTotals?.failedItems ?? 0} items`} hint="Reversed back to payable" />
        <MiniStat label="Unverified accounts" value={`${overviewTotals?.unverifiedAccounts ?? 0} vendors`} hint="Cannot be paid until verified" />
        <MiniStat label="Paid · last 12 months" value={money(overviewTotals?.paid12m)} hint="Items marked paid" />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card
          className="lg:col-span-8"
          title="Paid to vendors · last 12 months"
          subtitle="Payout items marked paid, grouped by payment month (Asia/Dhaka)"
        >
          {months.length ? (
            <MonthlyBars data={months} label="Paid to vendors" />
          ) : (
            <EmptyState title="No disbursements recorded yet" body="Monthly totals appear once a payout item is marked paid." />
          )}
        </Card>

        <Card
          className="lg:col-span-4"
          title="Owed to vendors"
          subtitle="Ledger balance split by where each taka sits"
        >
          <div className="mb-3 flex items-baseline justify-between">
            <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#647789]">Total balance</span>
            <span className="text-[18px] font-bold tabular-nums text-[#172B3A]">{money(totals?.balance)}</span>
          </div>
          <Progress
            total={balance || 1}
            segments={[
              { label: "Available", value: available, color: "#2495E8" },
              { label: "Settlement window", value: pending, color: "#E9A23B" },
              { label: "In open batches", value: inBatches, color: "#1677C8" },
            ]}
          />
          <div className="mt-3 space-y-1.5 border-t border-[#EFF4F9] pt-3 text-[11px]">
            <div className="flex justify-between"><span className="text-[#647789]">Available share</span><span className="font-semibold tabular-nums text-[#33475B]">{pct(available, balance)}%</span></div>
            <div className="flex justify-between"><span className="text-[#647789]">Vendors in cycle</span><span className="font-semibold tabular-nums text-[#33475B]">{totals?.vendors ?? 0}</span></div>
            <div className="flex justify-between"><span className="text-[#647789]">Minimum threshold</span><span className="font-semibold tabular-nums text-[#33475B]">{money(policy?.minThreshold)}</span></div>
          </div>
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-4" title="Batch value by status" subtitle="Sum of batch totals, current ledger">
          {batchBreakdown.length ? (
            <ul className="space-y-2">
              {batchBreakdown.map(([status, amount]) => (
                <li key={status} className="flex items-center justify-between gap-2">
                  <StatusChip kind="batch" status={status} dot />
                  <span className="text-[12px] font-semibold tabular-nums text-[#172B3A]">{money(amount)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No batches yet" body="Batches appear here once a payout run is prepared." />
          )}
        </Card>

        <Card className="lg:col-span-4" title="Item value by status" subtitle="Sum of payout items, current ledger">
          {itemBreakdown.length ? (
            <ul className="space-y-2">
              {itemBreakdown.map(([status, amount]) => (
                <li key={status} className="flex items-center justify-between gap-2">
                  <StatusChip kind="item" status={status} dot />
                  <span className="text-[12px] font-semibold tabular-nums text-[#172B3A]">{money(amount)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No payout items yet" body="Item states appear when a batch has line items." />
          )}
        </Card>

        <Card className="lg:col-span-4" title="Cycle pipeline" subtitle="Derived from the live payout policy">
          <ol className="space-y-3">
            <li className="flex gap-2.5">
              <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary-tint text-[11px] font-bold text-primary-hover">1</span>
              <div>
                <div className="text-[12px] font-semibold text-[#172B3A]">Cycle cutoff</div>
                <div className="text-[11px] text-[#647789]">{CYCLE_LABEL[policy?.cycle ?? "WEEKLY"]} · {WEEKDAYS[policy?.weekday ?? 1] ?? "—"} · min {money(policy?.minThreshold)}</div>
              </div>
            </li>
            <li className="flex gap-2.5">
              <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary-tint text-[11px] font-bold text-primary-hover">2</span>
              <div>
                <div className="text-[12px] font-semibold text-[#172B3A]">{policy?.requireApproval ? "Second-admin approval" : "Batch auto-approved"}</div>
                <div className="text-[11px] text-[#647789]">Settlement delay {policy?.settlementDelayDays ?? 0}d · refund window {policy?.refundWindowDays ?? 0}d</div>
              </div>
            </li>
            <li className="flex gap-2.5">
              <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary-tint text-[11px] font-bold text-primary-hover">3</span>
              <div>
                <div className="text-[12px] font-semibold text-[#172B3A]">Disbursement</div>
                <div className="text-[11px] text-[#647789]">{dateText(next)} · {policy?.autoPropose ? "auto-proposed" : "manual run"} · transfers recorded manually</div>
              </div>
            </li>
          </ol>
          <div className="mt-3 flex items-center gap-1.5 rounded-md border border-border-strong bg-primary-tint px-2 py-1.5 text-[11px] text-primary">
            <Info className="h-3.5 w-3.5 shrink-0" aria-hidden /> Bank / MFS rails are not connected — export and manual marking only.
          </div>
        </Card>
      </div>

      <Card
        className="mt-4"
        title="Vendors in the current cycle"
        subtitle="Highest available balance first. Selection and disbursement happen on the Pending tab."
        action={<Link href="/admin-dashboard/payouts?tab=pending" className="text-[11px] font-semibold text-primary-hover hover:underline">View all →</Link>}
      >
        {awaiting.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[13px]">
              <thead>
                <tr className="text-[11px] uppercase tracking-[0.06em] text-[#647789]">
                  <th className="h-8 px-2 font-semibold">Vendor</th>
                  <th className="h-8 px-2 text-right font-semibold">Balance</th>
                  <th className="h-8 px-2 text-right font-semibold">Available</th>
                  <th className="h-8 px-2 text-right font-semibold">In window</th>
                  <th className="h-8 px-2 font-semibold">Eligibility</th>
                </tr>
              </thead>
              <tbody>
                {awaiting.map((r) => (
                  <tr key={r.vendorId} className="border-t border-[#EFF4F9]">
                    <td className="px-2 py-2">
                      <div className="font-medium text-[#172B3A]">{r.storeName}</div>
                      <div className="font-mono text-[10px] text-[#8AA0B2]">#{r.vendorId.slice(0, 8).toUpperCase()}</div>
                    </td>
                    <td className="px-2 py-2 text-right tabular-nums text-[#33475B]">{money(r.eligibility.balance)}</td>
                    <td className="px-2 py-2 text-right tabular-nums font-semibold text-[#172B3A]">{money(r.eligibility.available)}</td>
                    <td className="px-2 py-2 text-right tabular-nums text-[#647789]">{money(r.eligibility.pendingInWindow)}</td>
                    <td className="px-2 py-2">
                      {r.eligibility.payable ? (
                        <Badge tone="green" dot>Payable</Badge>
                      ) : (
                        <StatusChip kind="eligibility" status={r.eligibility.reasons[0] ?? "NOTHING_DUE"} dot />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="Nothing awaiting payout" body="No vendor has a payable balance in this cycle." />
        )}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFF4F9] pt-2 text-[11px] text-[#647789]">
          <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-[#16A36A]" aria-hidden /> {totals?.payableVendors ?? 0} vendors payable now</span>
          <span className="inline-flex items-center gap-1.5"><ShieldAlert className="h-3.5 w-3.5 text-[#E9A23B]" aria-hidden /> {overviewTotals?.unverifiedAccounts ?? 0} unverified account{(overviewTotals?.unverifiedAccounts ?? 0) === 1 ? "" : "s"}</span>
          <span className="inline-flex items-center gap-2"><Users className="h-3.5 w-3.5 text-muted-foreground" aria-hidden /> Reserved amount <Unavailable hint="Per-cycle reserve percentage is not tracked." /></span>
        </div>
      </Card>
    </>
  );
}
