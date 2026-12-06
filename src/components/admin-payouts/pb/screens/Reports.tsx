"use client";

// Stage 2 Reports — read-only. Every figure is derived from the payout overview
// endpoint (monthly paid totals). No report generator, per-vendor statement
// PDF or commission/AIT report exists on the backend, so those slots are shown
// as unavailable rather than stubbed with fake data.

import { useMemo } from "react";
import { CalendarClock, Download, FileText, Info, Wallet } from "lucide-react";
import { usePayoutOverviewQuery } from "@/features/billingApi";
import {
  Card,
  EmptyState,
  MonthlyBars,
  PageHeader,
  Skeleton,
  StatCard,
  Unavailable,
  dateText,
  money,
  monthLabel,
  dateTimeText,
} from "@/components/admin-payouts/pb/atoms";

export function ReportsScreen() {
  const { data, isLoading } = usePayoutOverviewQuery();
  const overview = data?.data;
  const paidByMonth = useMemo(() => overview?.paidByMonth ?? [], [overview]);

  // paidByMonth arrives oldest → newest; the table lists newest first.
  const newestFirst = useMemo(() => [...paidByMonth].reverse(), [paidByMonth]);
  const chart = useMemo(() => paidByMonth.map((m) => ({ month: m.month, value: Number(m.paid) })), [paidByMonth]);
  const total = paidByMonth.reduce((s, m) => s + Number(m.paid), 0);
  const last = paidByMonth[paidByMonth.length - 1];

  if (isLoading) {
    return (
      <>
        <PageHeader title="Reports" subtitle="Loading payout reporting…" />
        <Skeleton rows={6} />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Reports"
        subtitle="Payout amounts cleared per month, by payment date (Asia/Dhaka). Only aggregates the ledger already records are shown; no report is generated or exported."
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Paid · last 12 months" value={money(total)} hint="Items marked paid" icon={<Wallet />} accent="green" />
        <StatCard label="Latest month" value={last ? money(last.paid) : "—"} hint={last ? monthLabel(last.month) : "No payouts recorded"} icon={<CalendarClock />} accent="indigo" />
        <StatCard label="Months reported" value={paidByMonth.length} hint="Calendar months with a row" icon={<FileText />} accent="slate" />
        <StatCard label="Export" value={<Unavailable label="Not available" />} hint="No server-side report export in this stage" icon={<Download />} accent="amber" />
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Paid to vendors per month" subtitle="Recorded disbursement totals">
          {chart.length ? (
            <MonthlyBars data={chart} label="Paid to vendors" />
          ) : (
            <EmptyState title="Nothing has been paid yet" body="Monthly payout totals will appear once vendors are paid." />
          )}
        </Card>

        <Card title="Coverage & limits" subtitle="What the payout ledger can and cannot report">
          <dl className="divide-y divide-[#EFF4F9] text-[12px]">
            <div className="flex items-start justify-between gap-3 py-1.5">
              <dt className="text-[#647789]">Paid by month</dt>
              <dd className="font-medium text-[#12805A]">Tracked</dd>
            </div>
            <div className="flex items-start justify-between gap-3 py-1.5">
              <dt className="text-[#647789]">Commission / AIT report</dt>
              <dd><Unavailable /></dd>
            </div>
            <div className="flex items-start justify-between gap-3 py-1.5">
              <dt className="text-[#647789]">Gateway reconciliation</dt>
              <dd><Unavailable /></dd>
            </div>
            <div className="flex items-start justify-between gap-3 py-1.5">
              <dt className="text-[#647789]">Per-vendor statement PDF</dt>
              <dd><Unavailable /></dd>
            </div>
            <div className="flex items-start justify-between gap-3 py-1.5">
              <dt className="text-[#647789]">As of</dt>
              <dd className="font-medium text-[#172B3A]">{dateText(new Date().toISOString())}</dd>
            </div>
          </dl>
        </Card>
      </div>

      <Card className="mt-3" title="Payout report" subtitle="Paid to vendors by payment month" flush>
        {newestFirst.length === 0 ? (
          <div className="p-4"><EmptyState title="Nothing has been paid yet" body="Payout rows will appear once transfers are confirmed." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-[13px]">
              <thead>
                <tr className="bg-[#F6F9FC] text-[11px] uppercase tracking-[0.06em] text-[#647789]">
                  <th className="h-9 px-3 font-semibold">Month</th>
                  <th className="h-9 px-3 text-right font-semibold">Paid to vendors</th>
                  <th className="h-9 px-3 text-right font-semibold">Share of 12m</th>
                </tr>
              </thead>
              <tbody>
                {newestFirst.map((m) => (
                  <tr key={m.month} className="border-t border-[#EFF4F9] hover:bg-[#F6F9FC]">
                    <td className="px-3 py-2 font-medium text-[#172B3A]">{monthLabel(m.month)}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-[#172B3A]">{money(m.paid)}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-[#647789]">
                      {total > 0 ? `${Math.round((Number(m.paid) / total) * 100)}%` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFF4F9] px-4 py-2.5 text-[11px] text-[#647789]">
          <span className="inline-flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5" aria-hidden /> Counts only items marked paid. Subscription revenue is reported separately and never mixed in.
          </span>
          <span>Generated {dateTimeText(new Date().toISOString())}</span>
        </div>
      </Card>
    </>
  );
}
