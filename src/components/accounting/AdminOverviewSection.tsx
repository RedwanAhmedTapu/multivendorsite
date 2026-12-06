"use client";

// Admin › Accounting overview: platform-books summary from
// GET /accounting/admin/dashboard (balance sheet, recent vouchers,
// pending settlements, commission total).

import { ArrowRight, FilePlus2, Landmark, ListOrdered, Receipt, Scale, Wallet } from "lucide-react";
import type { AccountingTabKey } from "./types";
import { useGetAdminDashboardQuery } from "@/features/accountingApi";
import { Card, EmptyState, ErrorNotice, Skeleton, StatCard, cx, fmtDate, money } from "./ui";

const quickActions: { tab: AccountingTabKey; title: string; body: string; icon: typeof FilePlus2 }[] = [
  { tab: "new-voucher", title: "New voucher", body: "Record a manual journal entry", icon: FilePlus2 },
  { tab: "vouchers", title: "All vouchers", body: "Browse, post, lock and reverse entries", icon: ListOrdered },
  { tab: "trial-balance", title: "Trial balance", body: "Check debits against credits", icon: Scale },
];

export default function AdminOverviewSection({ onNavigate }: { onNavigate: (tab: AccountingTabKey) => void }) {
  const { data, isLoading, isError, error, refetch } = useGetAdminDashboardQuery();

  const d = data?.data;
  const bs = d?.platformSummary;
  const recent = d?.recentTransactions ?? [];
  const settlements = d?.pendingSettlements ?? [];

  return (
    <div className="space-y-3">
      {isError && <ErrorNotice error={error} onRetry={refetch} />}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Total assets"
          value={isLoading ? "···" : money(bs?.totalAssets)}
          hint="Platform balance sheet"
          icon={<Landmark />}
          tone="indigo"
        />
        <StatCard
          label="Total liabilities"
          value={isLoading ? "···" : money(bs?.liabilities?.total)}
          hint="Includes amounts owed to vendors"
          icon={<Wallet />}
          tone="amber"
        />
        <StatCard
          label="Equity"
          value={isLoading ? "···" : money(bs?.equity?.totalWithRetainedEarnings)}
          hint="Retained earnings included"
          icon={<Scale />}
          tone="green"
        />
        <StatCard
          label="Pending settlements"
          value={isLoading ? "···" : settlements.length}
          hint={`${d?.vendorPayables?.vendorCount ?? 0} vendors with payables`}
          icon={<Receipt />}
          tone="violet"
        />
      </div>

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card
          title="Recent transactions"
          subtitle="Latest posted vouchers on the platform books"
          flush
        >
          {isLoading ? (
            <div className="p-4"><Skeleton rows={5} /></div>
          ) : recent.length === 0 ? (
            <div className="p-4">
              <EmptyState icon={<Receipt />} title="No vouchers yet" body="Posted platform vouchers will show up here." />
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
                  {recent.slice(0, 8).map((v) => (
                    <tr key={v.id} className="transition hover:bg-slate-50/70">
                      <td className="h-11 border-b border-slate-100 px-4 font-mono text-[12px] font-semibold text-primary">{v.voucherNumber}</td>
                      <td className="h-11 border-b border-slate-100 px-4 text-slate-600">{fmtDate(v.voucherDate)}</td>
                      <td className="h-11 border-b border-slate-100 px-4">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                          {v.voucherType}
                        </span>
                      </td>
                      <td className="h-11 max-w-[280px] truncate border-b border-slate-100 px-4 text-slate-600">{v.narration || "—"}</td>
                      <td className="h-11 border-b border-slate-100 px-4 text-right font-semibold tabular-nums text-slate-800">{money(v.totalDebit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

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
      </div>
    </div>
  );
}
