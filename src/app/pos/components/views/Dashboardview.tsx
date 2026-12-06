// app/pos/components/views/DashboardView.tsx
"use client";

import {
  TrendingUp, Receipt, Wallet, Users, ArrowUpRight, ArrowDownRight, Package,
} from "lucide-react";
import { useGetDashboardQuery } from "@/features/posApi";
import { Badge, EmptyState, fmt } from "../../ui";

// NOTE: only `today.netBilling` / `today.salesCount` are confirmed fields on
// DashboardSummary elsewhere in the app. The rest of this view reads
// optional/extended fields defensively (via `d?.x ?? fallback`) so it degrades
// gracefully — wire up the matching keys on your DashboardSummary API type
// (week, month, dueOutstanding, customerCount, topProducts, recentSales,
// paymentBreakdown) to light everything up.

function StatCard({
  icon,
  label,
  value,
  delta,
  tone = "violet",
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  delta?: number;
  tone?: "violet" | "blue" | "amber" | "fuchsia";
}) {
  const toneCls: Record<string, string> = {
    violet: "from-violet-600 to-cyan-500",
    blue: "from-blue-600 to-primary",
    amber: "from-amber-500 to-orange-500",
    fuchsia: "from-fuchsia-500 to-violet-600",
  };
  return (
    <div className={`rounded-2xl bg-gradient-to-br ${toneCls[tone]} p-4 text-white shadow-sm`}>
      <div className="mb-3 flex items-start justify-between">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20">
          {icon}
        </div>
        {delta !== undefined && (
          <span className="flex items-center gap-0.5 rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-bold">
            {delta >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
            {Math.abs(delta).toFixed(1)}%
          </span>
        )}
      </div>
      <div className="text-lg font-extrabold tracking-tight">{value}</div>
      <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-widest text-white/70">{label}</div>
    </div>
  );
}

export default function DashboardView() {
  const { data: dashRes, isFetching } = useGetDashboardQuery();
  const dashboard = dashRes?.data;
  const d: any = dashboard ?? {};

  const today = d.today ?? { netBilling: 0, salesCount: 0 };
  const week = d.week ?? null;
  const month = d.month ?? null;
  const dueOutstanding = d.dueOutstanding ?? d.totalDue ?? 0;
  const customerCount = d.customerCount ?? d.customersCount ?? null;
  const topProducts: Array<{ name: string; qty: number; revenue: number }> = d.topProducts ?? [];
  const recentSales: Array<any> = d.recentSales ?? [];
  const paymentBreakdown: Array<{ method: string; amount: number }> = d.paymentBreakdown ?? [];

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      <div className="bg-white px-5 py-4 border-b border-slate-100 shrink-0">
        <div className="text-sm font-bold text-slate-800">Dashboard</div>
        <div className="text-[10px] text-slate-400">Sales performance at a glance</div>
      </div>

      <div className="p-5 space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard icon={<TrendingUp size={16} />} label="Today's Sales" value={fmt(today.netBilling ?? 0)} tone="violet" />
          <StatCard icon={<Receipt size={16} />} label="Today's Orders" value={String(today.salesCount ?? 0)} tone="blue" />
          <StatCard icon={<Wallet size={16} />} label="Outstanding Due" value={fmt(dueOutstanding)} tone="amber" />
          <StatCard icon={<Users size={16} />} label="Customers" value={customerCount === null ? "—" : String(customerCount)} tone="fuchsia" />
        </div>

        {(week || month) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {week && (
              <div className="rounded-2xl border border-violet-100 bg-gradient-to-br from-violet-50 to-cyan-50 p-4">
                <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-violet-500">This Week</div>
                <div className="flex items-baseline gap-2">
                  <span className="text-xl font-extrabold text-slate-900">{fmt(week.netBilling ?? 0)}</span>
                  <span className="text-xs text-slate-400">{week.salesCount ?? 0} orders</span>
                </div>
              </div>
            )}
            {month && (
              <div className="rounded-2xl border border-cyan-100 bg-gradient-to-br from-cyan-50 to-violet-50 p-4">
                <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-cyan-600">This Month</div>
                <div className="flex items-baseline gap-2">
                  <span className="text-xl font-extrabold text-slate-900">{fmt(month.netBilling ?? 0)}</span>
                  <span className="text-xs text-slate-400">{month.salesCount ?? 0} orders</span>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
            <div className="text-xs font-bold text-slate-700 mb-4 flex items-center gap-2">
              <Package size={14} className="text-violet-500" /> Top Products
            </div>
            {!topProducts.length ? (
              <EmptyState icon={<span className="text-3xl">📦</span>} text="No product data yet" />
            ) : (
              <div className="space-y-2.5">
                {topProducts.slice(0, 6).map((p, i) => (
                  <div key={p.name + i} className="flex items-center gap-3">
                    <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-violet-100 to-cyan-100 text-[10px] font-bold text-violet-700">
                      {i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-slate-700 truncate">{p.name}</div>
                      <div className="text-[10px] text-slate-400">{p.qty} sold</div>
                    </div>
                    <div className="text-xs font-bold text-violet-600">{fmt(p.revenue)}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
            <div className="text-xs font-bold text-slate-700 mb-4 flex items-center gap-2">
              <Receipt size={14} className="text-cyan-500" /> Recent Sales
            </div>
            {isFetching && !recentSales.length ? (
              <div className="text-center text-xs text-slate-400 py-6">Loading...</div>
            ) : !recentSales.length ? (
              <EmptyState icon={<span className="text-3xl">🧾</span>} text="No recent sales" />
            ) : (
              <div className="space-y-2">
                {recentSales.slice(0, 6).map((s) => (
                  <div key={s.id} className="flex items-center justify-between border-b border-slate-50 last:border-0 pb-2 last:pb-0">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-700 truncate">{s.invoiceNo}</div>
                      <div className="text-[10px] text-slate-400 truncate">{s.customer?.name ?? "Walk-in"}</div>
                    </div>
                    <div className="text-right shrink-0 ml-2">
                      <div className="text-xs font-bold text-slate-800">{fmt(s.netBilling)}</div>
                      {s.dueAmount > 0 ? <Badge color="amber">Due</Badge> : <Badge color="green">Paid</Badge>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {paymentBreakdown.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
            <div className="text-xs font-bold text-slate-700 mb-4">Payment Method Breakdown</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {paymentBreakdown.map((p, i) => (
                <div key={p.method} className={`rounded-xl bg-gradient-to-br ${["from-violet-500 to-cyan-500", "from-blue-500 to-primary", "from-fuchsia-500 to-violet-500", "from-cyan-500 to-primary"][i % 4]} p-3 text-white`}>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-white/70">{p.method}</div>
                  <div className="mt-0.5 text-sm font-extrabold">{fmt(p.amount)}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}