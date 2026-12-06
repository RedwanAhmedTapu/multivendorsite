"use client";

import { ArrowRight, FilePlus2, ListOrdered, Scale, TrendingUp, Wallet, Receipt, PiggyBank } from "lucide-react";
import type { AccountingTabKey } from "./types";
import {
  useGetVendorCommissionsQuery,
  useGetVendorDashboardQuery,
  useGetVendorPayablesQuery,
  useGetVendorSalesSummaryQuery,
} from "@/features/accountingApi";
import { Card, EmptyState, Skeleton, StatCard, cx, fmtDate, money } from "./ui";
import { CommissionStatusChart, ProfitLossChart, SalesTrendChart } from "./AccountingCharts";

const quickActions: { tab: AccountingTabKey; title: string; body: string; icon: typeof FilePlus2 }[] = [
  { tab: "new-voucher", title: "New voucher", body: "Record a manual journal entry", icon: FilePlus2 },
  { tab: "vouchers", title: "All vouchers", body: "Browse, post and reverse entries", icon: ListOrdered },
  { tab: "trial-balance", title: "Trial balance", body: "Check debits against credits", icon: Scale },
];

export default function OverviewSection({ onNavigate }: { onNavigate: (tab: AccountingTabKey) => void }) {
  const { data: dashboard, isLoading: loadingDashboard } = useGetVendorDashboardQuery();
  const { data: salesSummary, isLoading: loadingSales } = useGetVendorSalesSummaryQuery({});
  const { data: payables, isLoading: loadingPayables } = useGetVendorPayablesQuery();
  const { data: commissions, isLoading: loadingCommissions } = useGetVendorCommissionsQuery({});

  const loading = loadingDashboard || loadingSales || loadingPayables || loadingCommissions;

  const netProfit = dashboard?.data?.profitLoss?.netProfit;
  const totalSales = salesSummary?.data?.totalSales;
  const payableBalance = payables?.data?.summary?.balance;
  const totalCommission = commissions?.data?.totalCommission;
  const isProfit = Number(netProfit || 0) >= 0;
  const recent = payables?.data?.recentPayouts ?? [];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Total sales"
          value={loading ? "···" : money(totalSales)}
          hint={`${salesSummary?.data?.voucherCount ?? 0} vouchers`}
          icon={<TrendingUp />}
          tone="indigo"
        />
        <StatCard
          label="Net profit"
          value={loading ? "···" : money(netProfit)}
          hint={isProfit ? "Profitable period" : "Operating at a loss"}
          icon={<PiggyBank />}
          tone={isProfit ? "green" : "red"}
        />
        <StatCard
          label="Payable balance"
          value={loading ? "···" : money(payableBalance)}
          hint="Owed to you by the platform"
          icon={<Wallet />}
          tone="amber"
        />
        <StatCard
          label="Total commission"
          value={loading ? "···" : money(totalCommission)}
          hint={`${commissions?.data?.commissionCount ?? 0} records`}
          icon={<Receipt />}
          tone="violet"
        />
      </div>

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-3">
          <ProfitLossChart data={dashboard?.data?.profitLoss} />
          <SalesTrendChart vouchers={salesSummary?.data?.vouchers} />
        </div>

        <div className="space-y-3">
          <Card title="Quick actions" subtitle="Jump straight into a workflow" flush>
            <ul className="divide-y divide-slate-100">
              {quickActions.map((a) => {
                const Icon = a.icon;
                return (
                  <li key={a.tab}>
                    <button
                      type="button"
                      onClick={() => onNavigate(a.tab)}
                      className="group flex w-full items-center gap-2.5 px-4 py-2.5 text-left transition hover:bg-primary-tint/60"
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-primary-tint bg-primary-tint text-primary [&>svg]:h-4 [&>svg]:w-4">
                        <Icon />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-semibold text-slate-800">{a.title}</span>
                        <span className="block truncate text-[11px] text-slate-500">{a.body}</span>
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-primary" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>

          <CommissionStatusChart commissions={commissions?.data?.commissions} />
        </div>
      </div>

      <Card
        title="Recent payouts"
        subtitle="Latest settlement vouchers recorded for you"
        flush
      >
        {loadingPayables ? (
          <div className="p-4"><Skeleton rows={4} /></div>
        ) : recent.length === 0 ? (
          <div className="p-4">
            <EmptyState icon={<Wallet />} title="No payouts yet" body="Payout vouchers will show up here once settlements are posted." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
              <thead>
                <tr>
                  {["Voucher", "Date", "Type", "Narration", "Amount"].map((h, i) => (
                    <th
                      key={h}
                      className={cx(
                        "whitespace-nowrap border-b border-slate-200 bg-slate-50 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500",
                        i === 4 && "text-right",
                      )}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recent.slice(0, 6).map((v) => (
                  <tr key={v.id} className="transition hover:bg-slate-50/70">
                    <td className="h-11 border-b border-slate-100 px-4 font-mono text-[12px] font-semibold text-primary">{v.voucherNumber}</td>
                    <td className="h-11 border-b border-slate-100 px-4 text-slate-600">{fmtDate(v.voucherDate)}</td>
                    <td className="h-11 border-b border-slate-100 px-4">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                        {v.voucherType}
                      </span>
                    </td>
                    <td className="h-11 max-w-[280px] truncate border-b border-slate-100 px-4 text-slate-600">{v.narration || "—"}</td>
                    <td className="h-11 border-b border-slate-100 px-4 text-right font-semibold tabular-nums text-slate-800">{money(v.totalCredit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
