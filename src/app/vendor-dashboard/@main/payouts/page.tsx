"use client";

// Vendor › Payouts: the store owner's own earnings balance, what is payable,
// pending or on hold, the next payout day and payout history. Figures come
// from FinixMart's ledger; subscription payments are a separate page.

import { useState } from "react";
import { CalendarClock, CheckCircle2, Clock, Download, Hourglass, Lock, ShieldCheck, Wallet } from "lucide-react";
import { apiError, useVendorPayoutStatementExportMutation, useVendorPayoutSummaryQuery } from "@/features/billingApi";
import { CYCLE_LABEL, dateText, downloadBlob, taka } from "@/lib/billing/format";
import {
  Badge, Breadcrumb, Button, Card, EmptyState, KeyValue, MethodIcon, Notice, PageHeader, PayoutShell, Skeleton, StatCard, StatusChip, codeCls, cx, tableCls, tdCls, thCls,
} from "@/components/payouts/ui";

const STATUS_TEXT: Record<string, string> = {
  ELIGIBLE: "You'll be included in the next payout.",
  BELOW_THRESHOLD: "Your available balance is below the minimum payout. It carries over to the next payout day.",
  NOTHING_DUE: "Nothing is payable yet. New earnings become payable after the settlement window.",
  ON_HOLD: "Your payouts are on hold. Contact FinixMart support for details.",
};

export default function VendorPayoutsPage() {
  const { data, isLoading, isError } = useVendorPayoutSummaryQuery();
  const [exportStatement, { isLoading: exporting }] = useVendorPayoutStatementExportMutation();
  const [msg, setMsg] = useState<{ tone: "green" | "red"; text: string } | null>(null);
  const download = async () => {
    setMsg(null);
    try {
      const out = await exportStatement().unwrap();
      downloadBlob(out.blob, out.fileName);
      setMsg({ tone: "green", text: "Statement downloaded." });
    } catch (e) {
      setMsg({ tone: "red", text: apiError(e) });
    }
  };
  if (isLoading) return <PayoutShell scope><Skeleton rows={6} /></PayoutShell>;
  if (isError || !data) {
    return (
      <PayoutShell scope>
        <Breadcrumb items={["FinixMart", "Vendor", "Payouts"]} />
        <Notice tone="red">Payout information isn&apos;t available right now. Only the store owner can open this page.</Notice>
      </PayoutShell>
    );
  }
  const s = data.data;
  const pct = Number(s.totalBalance) > 0 ? Math.min(100, Math.round((Number(s.available) / Number(s.totalBalance)) * 100)) : 0;
  return (
    <PayoutShell scope>
      <Breadcrumb items={["FinixMart", "Vendor", "Payouts"]} />
      <PageHeader
        title="Payouts"
        subtitle="Your earnings from FinixMart orders and when they're paid"
        icon={<Wallet />}
        badge={<StatusChip kind="eligibility" status={s.status} dot />}
      />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="Available" value={taka(s.available)} hint="Payable on the next payout day" icon={<CheckCircle2 />} accent="green" />
        <StatCard label="Pending" value={taka(s.pending)} hint={`Inside the ${s.schedule.holdWindowDays}-day settlement window`} icon={<Hourglass />} accent="amber" />
        <StatCard label="On hold" value={taka(s.onHold)} hint={Number(s.inProcess) > 0 ? `${taka(s.inProcess)} being processed` : "Not held by FinixMart"} icon={<Lock />} accent="rose" />
        <StatCard label="Total paid" value={taka(s.totalPaid)} hint={s.lastPayoutAt ? `Last on ${dateText(s.lastPayoutAt)}` : "No payouts yet"} icon={<Wallet />} accent="indigo" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Next payout day" action={<StatusChip kind="eligibility" status={s.status} dot />}>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#64748B]"><CalendarClock className="h-3.5 w-3.5" />Scheduled for</p>
              <p className="mt-1 text-[24px] font-semibold leading-8 tracking-tight text-[#0b1c30] tabular-nums">{dateText(s.nextPayoutDate)}</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#64748B]">Available</p>
              <p className="mt-1 text-[24px] font-semibold leading-8 tracking-tight text-[#0b1c30] tabular-nums">{taka(s.available)}</p>
            </div>
          </div>
          <p className="mt-2.5 text-[12px] leading-5 text-[#475569]">{STATUS_TEXT[s.status]}</p>
          <div className="mt-3.5">
            <div className="flex items-center justify-between text-[11px] text-[#64748B]"><span>Available share of total balance</span><span className="font-semibold text-[#334155] tabular-nums">{pct}%</span></div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E5EEFF]"><span className="block h-full rounded-full bg-primary" style={{ width: `${pct}%` }} /></div>
          </div>
          <dl className="mt-4 grid gap-x-6 border-t border-[#F1F5F9] pt-2 sm:grid-cols-2">
            <KeyValue label="Schedule">{CYCLE_LABEL[s.schedule.cycle]}</KeyValue>
            <KeyValue label="Minimum payout" mono>{taka(s.schedule.minThreshold)}</KeyValue>
            <KeyValue label="Settlement window">{s.schedule.holdWindowDays} days</KeyValue>
            <KeyValue label="Total balance" mono>{taka(s.totalBalance)}</KeyValue>
          </dl>
        </Card>
        <Card title="How payouts work">
          <ul className="space-y-2.5 text-[12px] leading-5 text-[#475569]">
            <li className="flex gap-2"><Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />Earnings count once an order is delivered, after commission, refunds and returns.</li>
            <li className="flex gap-2"><Hourglass className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />New earnings wait {s.schedule.holdWindowDays} days for returns and refunds.</li>
            <li className="flex gap-2"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />An admin approves each payout before any money moves.</li>
            <li className="flex gap-2"><Wallet className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />FinixMart transfers to your verified account and records the reference here.</li>
            <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />Balances below the minimum carry over to the next payout day.</li>
          </ul>
        </Card>
      </div>

      <div className="mt-4">
        <Card
          title="Payout history"
          subtitle="Transfers FinixMart has made to your store"
          action={<Button size="sm" variant="secondary" loading={exporting} onClick={download}><Download className="h-3.5 w-3.5" />Download statement</Button>}
        >
          {msg && <div className="mb-3"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
          {!s.history.length ? <EmptyState icon={<Wallet />} title="No payouts yet" body="Your payouts will be listed here with their bank reference." /> : (
            <div className="-mx-4 overflow-x-auto border-y border-[#F1F5F9]">
              <table className={tableCls}>
                <thead><tr><th className={thCls}>Payout day</th><th className={`${thCls} text-right`}>Amount</th><th className={thCls}>Status</th><th className={thCls}>Method</th><th className={thCls}>Paid on</th><th className={thCls}>Reference</th></tr></thead>
                <tbody>
                  {s.history.map((h) => (
                    <tr key={h.id} className="hover:bg-[#F8FAFC]">
                      <td className={tdCls}><span className="block font-medium text-[#0b1c30]">{dateText(h.batch.scheduledFor)}</span><span className={cx(codeCls, "block text-[11px] text-[#64748B]")}>{h.batch.batchNumber}</span></td>
                      <td className={`${tdCls} text-right font-semibold tabular-nums text-[#0b1c30]`}>{taka(h.amount)}</td>
                      <td className={tdCls}>
                        {h.status === "PAID" || h.status === "FAILED" || h.status === "REVERSED" || h.status === "CANCELLED"
                          ? <StatusChip kind="item" status={h.status} dot />
                          : <Badge tone="amber" dot>Processing</Badge>}
                      </td>
                      <td className={tdCls}><MethodIcon method={h.method} /></td>
                      <td className={`${tdCls} text-[#475569]`}>{dateText(h.paidAt)}</td>
                      <td className={tdCls}>{h.reference ? <span className={cx(codeCls, "text-[12px] text-[#334155]")}>{h.reference}</span> : <span className="text-[#94A3B8]">—</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-3 text-[11px] leading-4 text-[#64748B]">Only transfers to a verified account are listed. Failed transfers are reversed and the amount returns to your payable balance.</p>
        </Card>
      </div>
    </PayoutShell>
  );
}
