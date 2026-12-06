"use client";

// Light-theme accounting charts (indigo/slate), used by the vendor accounting
// overview. Hue carries the series; all text stays in slate ink colours.

import { useMemo } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { TrendingUp, LineChart as LineChartIcon, PieChart as PieChartIcon } from "lucide-react";
import type { CommissionRecord, ProfitAndLoss, Voucher } from "@/features/accountingApi";
import { Card, EmptyState, cx, money } from "./ui";

const compact = (v: number) => (v >= 1000 ? `৳${Math.round(v / 1000)}k` : `৳${Math.round(v)}`);

const tooltipStyle = {
  background: "#ffffff",
  border: "1px solid #e2e8f0",
  borderRadius: 10,
  fontSize: 11,
  color: "#0f172a",
} as const;

export function ProfitLossChart({ data }: { data?: ProfitAndLoss }) {
  const chartData = useMemo(() => {
    if (!data) return [];
    const income = data.income.accounts.map((a) => ({ name: a.accountName, amount: Number(a.amount), type: "income" as const }));
    const expenses = data.expenses.accounts.map((a) => ({ name: a.accountName, amount: Number(a.amount), type: "expense" as const }));
    return [...income, ...expenses].sort((a, b) => b.amount - a.amount).slice(0, 6);
  }, [data]);

  const net = data ? Number(data.netProfit) : 0;
  const isProfit = net >= 0;
  return (
    <Card
      title="Profit & loss breakdown"
      subtitle="Top income and expense accounts for the period"
      action={<span className={cx("text-[13px] font-bold tabular-nums", isProfit ? "text-[#12805A]" : "text-rose-600")}>{isProfit ? "+" : ""}{money(net)}</span>}
    >
      {!chartData.length ? (
        <EmptyState icon={<TrendingUp />} title="No data for this period" body="Post a voucher to see the profit and loss breakdown." />
      ) : (
        <>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} layout="vertical" margin={{ left: 4, right: 12, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" tick={{ fill: "#94a3b8", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={compact} />
                <YAxis type="category" dataKey="name" width={104} tick={{ fill: "#64748b", fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => [money(Number(v)), "Amount"]} cursor={{ fill: "#f1f5f9" }} />
                <Bar dataKey="amount" radius={[0, 6, 6, 0]} barSize={14}>
                  {chartData.map((e, i) => <Cell key={i} fill={e.type === "income" ? "#2997E8" : "#f43f5e"} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex items-center gap-4">
            <span className="flex items-center gap-1.5 text-[11px] text-slate-500"><span className="h-2.5 w-2.5 rounded-full bg-primary" />Income</span>
            <span className="flex items-center gap-1.5 text-[11px] text-slate-500"><span className="h-2.5 w-2.5 rounded-full bg-rose-500" />Expense</span>
          </div>
        </>
      )}
    </Card>
  );
}

export function SalesTrendChart({ vouchers }: { vouchers?: Voucher[] }) {
  const chartData = useMemo(() => {
    if (!vouchers?.length) return [];
    const byMonth = new Map<string, number>();
    [...vouchers]
      .sort((a, b) => new Date(a.voucherDate).getTime() - new Date(b.voucherDate).getTime())
      .forEach((v) => {
        const d = new Date(v.voucherDate);
        const key = d.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
        byMonth.set(key, (byMonth.get(key) || 0) + Number(v.totalCredit || 0));
      });
    return Array.from(byMonth.entries()).map(([month, amount]) => ({ month, amount }));
  }, [vouchers]);

  return (
    <Card title="Sales trend" subtitle="Revenue recorded per month">
      {!chartData.length ? (
        <EmptyState icon={<LineChartIcon />} title="No sales recorded yet" body="Monthly revenue will appear here once vouchers are posted." />
      ) : (
        <div className="h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ left: -14, right: 8, top: 4, bottom: 0 }}>
              <defs>
                <linearGradient id="accSalesFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2997E8" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#2997E8" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="month" tick={{ fill: "#94a3b8", fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "#94a3b8", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={compact} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => [money(Number(v)), "Revenue"]} />
              <Area type="monotone" dataKey="amount" stroke="#2997E8" strokeWidth={2.25} fill="url(#accSalesFill)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

export function CommissionStatusChart({ commissions }: { commissions?: CommissionRecord[] }) {
  const rows = useMemo(() => {
    const map = new Map<string, number>();
    (commissions ?? []).forEach((c) => {
      const key = (c.status || "UNKNOWN").toUpperCase();
      map.set(key, (map.get(key) || 0) + Number(c.commissionAmount || 0));
    });
    return Array.from(map.entries()).map(([label, value]) => ({ label, value }));
  }, [commissions]);
  const total = rows.reduce((s, r) => s + r.value, 0);
  const colors = ["#2997E8", "#22c55e", "#E9A23B", "#f43f5e", "#0ea5e9", "#8b5cf6"];

  return (
    <Card title="Commission status" subtitle="Commission recorded by status">
      {!rows.length ? (
        <EmptyState icon={<PieChartIcon />} title="No commission records" body="Commission entries will appear here once generated." />
      ) : (
        <ul className="space-y-2.5">
          {rows.map((r, i) => (
            <li key={r.label}>
              <div className="mb-1 flex items-center justify-between text-[12px]">
                <span className="font-medium capitalize text-slate-700">{r.label.toLowerCase()}</span>
                <span className="tabular-nums text-slate-500">{money(r.value)}</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100">
                <div className="h-2 rounded-full" style={{ width: `${total ? (r.value / total) * 100 : 0}%`, background: colors[i % colors.length] }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
