"use client";

// Admin › Accounting overview: consolidated ADMIN-book dashboard from
// GET /accounting/admin/overview — KPIs, monthly trends, commission/AIT,
// payout paid-vs-pending, financial position and recent activity.
// All figures are ADMIN entity only; date filters drive the ledger-derived
// metrics while payable/position figures stay point-in-time.

import { useMemo, useRef, useState } from "react";
import type { DateRange } from "react-day-picker";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import {
  ArrowRight, BadgeCheck, CalendarDays, Landmark, ListOrdered, PiggyBank,
  Receipt, Scale, Wallet,
} from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  useGetAdminOverviewQuery,
  type AdminOverview,
  type AdminOverviewMonthlyPoint,
} from "@/features/accountingApi";
import type { AccountingTabKey } from "./types";
import { Badge, Card, EmptyState, ErrorNotice, Skeleton, StatCard, cx, fmtDate, money } from "./ui";

// ── Date-range presets ─────────────────────────────────────────────────

type Preset = "month" | "lastMonth" | "last3" | "year" | "custom";

const PRESETS: { key: Preset; label: string }[] = [
  { key: "month", label: "This Month" },
  { key: "lastMonth", label: "Last Month" },
  { key: "last3", label: "Last 3 Months" },
  { key: "year", label: "This Year" },
  { key: "custom", label: "Custom" },
];

const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const endOfDay = (d: Date) => { const x = new Date(d); x.setHours(23, 59, 59, 999); return x; };

function presetRange(p: Preset, custom?: DateRange): { start?: Date; end?: Date } {
  const now = new Date();
  switch (p) {
    case "month":
      return { start: startOfDay(new Date(now.getFullYear(), now.getMonth(), 1)), end: endOfDay(now) };
    case "lastMonth": {
      const s = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const e = new Date(now.getFullYear(), now.getMonth(), 0);
      return { start: startOfDay(s), end: endOfDay(e) };
    }
    case "last3": {
      const s = new Date(now.getFullYear(), now.getMonth() - 2, 1);
      return { start: startOfDay(s), end: endOfDay(now) };
    }
    case "year":
      return { start: startOfDay(new Date(now.getFullYear(), 0, 1)), end: endOfDay(now) };
    default:
      return { start: custom?.from ? startOfDay(custom.from) : undefined, end: custom?.to ? endOfDay(custom.to) : endOfDay(now) };
  }
}

function monthLabel(key: string): string {
  const [y, m] = key.split("-").map(Number);
  if (!y || !m) return key;
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", { month: "short", year: "2-digit" });
}

// ── Chart primitives (same visual language as AccountingCharts) ────────

const compact = (v: number) => (Math.abs(v) >= 1000 ? `৳${Math.round(v / 1000)}k` : `৳${Math.round(v)}`);

const tooltipStyle = {
  background: "#ffffff",
  border: "1px solid #e2e8f0",
  borderRadius: 10,
  fontSize: 11,
  color: "#0f172a",
} as const;

const AXIS_TICK = { fill: "#94a3b8", fontSize: 10 } as const;

function RevenueExpenseChart({ monthly }: { monthly: AdminOverviewMonthlyPoint[] }) {
  const data = useMemo(
    () => monthly.map((m) => ({
      month: monthLabel(m.month),
      revenue: Number(m.revenue),
      expenses: Number(m.expenses),
    })),
    [monthly],
  );
  return (
    <Card title="Revenue vs expenses" subtitle="Monthly platform income and costs (ADMIN books)">
      {!data.length ? (
        <EmptyState icon={<Scale />} title="No ledger activity in range" body="Post vouchers to see the monthly trend." />
      ) : (
        <div className="h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ left: -14, right: 8, top: 4, bottom: 0 }}>
              <defs>
                <linearGradient id="admRevFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2997E8" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#2997E8" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="admExpFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="month" tick={AXIS_TICK} axisLine={false} tickLine={false} />
              <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} tickFormatter={compact} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v, name) => [money(Number(v)), name === "revenue" ? "Revenue" : "Expenses"]} />
              <Area type="monotone" dataKey="revenue" stroke="#2997E8" strokeWidth={2.25} fill="url(#admRevFill)" name="Revenue" />
              <Area type="monotone" dataKey="expenses" stroke="#f43f5e" strokeWidth={2} fill="url(#admExpFill)" name="Expenses" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

function CommissionAITChart({ monthly }: { monthly: AdminOverviewMonthlyPoint[] }) {
  const data = useMemo(
    () => monthly.map((m) => ({
      month: monthLabel(m.month),
      commission: Number(m.commission),
      ait: Number(m.ait),
    })),
    [monthly],
  );
  const hasData = data.some((d) => d.commission !== 0 || d.ait !== 0);
  return (
    <Card title="Commission vs AIT" subtitle="Monthly commission income and AIT deducted">
      {!hasData ? (
        <EmptyState icon={<Receipt />} title="No commission activity in range" body="Commission postings will appear here once orders are delivered." />
      ) : (
        <div className="h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ left: -14, right: 8, top: 4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="month" tick={AXIS_TICK} axisLine={false} tickLine={false} />
              <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} tickFormatter={compact} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v, name) => [money(Number(v)), name === "commission" ? "Commission" : "AIT"]} cursor={{ fill: "#f1f5f9" }} />
              <Bar dataKey="commission" fill="#8b5cf6" radius={[4, 4, 0, 0]} barSize={18} name="Commission" />
              <Bar dataKey="ait" fill="#E9A23B" radius={[4, 4, 0, 0]} barSize={18} name="AIT" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      <div className="mt-2 flex items-center gap-4">
        <span className="flex items-center gap-1.5 text-[11px] text-slate-500"><span className="h-2.5 w-2.5 rounded-full bg-violet-500" />Commission</span>
        <span className="flex items-center gap-1.5 text-[11px] text-slate-500"><span className="h-2.5 w-2.5 rounded-full bg-[#E9A23B]" />AIT</span>
      </div>
    </Card>
  );
}

function PayoutChart({ data }: { data?: AdminOverview["payouts"] }) {
  const paid = Number(data?.paidAmount ?? 0);
  const pending = Number(data?.pendingAmount ?? 0);
  const total = paid + pending;
  const slices = [
    { name: "Paid", value: paid, color: "#22c55e" },
    { name: "Pending", value: pending, color: "#E9A23B" },
  ].filter((s) => s.value > 0);

  return (
    <Card
      title="Vendor payouts"
      subtitle="Paid in period vs currently pending"
      action={
        <div className="flex items-center gap-3 text-right">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">Paid</p>
            <p className="text-[13px] font-bold tabular-nums text-[#12805A]">{money(paid)}</p>
          </div>
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">Pending</p>
            <p className="text-[13px] font-bold tabular-nums text-amber-600">{money(pending)}</p>
          </div>
        </div>
      }
    >
      {!total ? (
        <EmptyState icon={<Wallet />} title="No payouts recorded" body="Paid and pending vendor payouts will show up here." />
      ) : (
        <div className="flex items-center gap-4">
          <div className="h-[180px] w-[180px] shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={slices} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={3} strokeWidth={0}>
                  {slices.map((s) => <Cell key={s.name} fill={s.color} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} formatter={(v, name) => [money(Number(v)), name]} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="min-w-0 flex-1 space-y-2.5">
            {slices.map((s) => (
              <li key={s.name}>
                <div className="mb-1 flex items-center justify-between text-[12px]">
                  <span className="flex items-center gap-1.5 font-medium text-slate-700">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />{s.name}
                  </span>
                  <span className="tabular-nums text-slate-500">{total ? Math.round((s.value / total) * 100) : 0}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100">
                  <div className="h-2 rounded-full" style={{ width: `${total ? (s.value / total) * 100 : 0}%`, background: s.color }} />
                </div>
              </li>
            ))}
            <li className="pt-1 text-[11px] text-slate-500">
              {data?.paidCount ?? 0} paid · {data?.pendingCount ?? 0} pending item{(data?.pendingCount ?? 0) === 1 ? "" : "s"}
            </li>
          </ul>
        </div>
      )}
    </Card>
  );
}

function PayoutTrendChart({ monthly }: { monthly: AdminOverviewMonthlyPoint[] }) {
  const data = useMemo(
    () => monthly.map((m) => ({ month: monthLabel(m.month), paid: Number(m.payoutPaid) })),
    [monthly],
  );
  const hasData = data.some((d) => d.paid !== 0);
  return (
    <Card title="Payout trend" subtitle="Vendor payouts paid per month">
      {!hasData ? (
        <EmptyState icon={<Landmark />} title="No payouts in range" body="Monthly payout totals will appear here." />
      ) : (
        <div className="h-[200px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ left: -14, right: 8, top: 4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="month" tick={AXIS_TICK} axisLine={false} tickLine={false} />
              <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} tickFormatter={compact} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => [money(Number(v)), "Paid"]} cursor={{ fill: "#f1f5f9" }} />
              <Bar dataKey="paid" fill="#2997E8" radius={[4, 4, 0, 0]} barSize={16} name="Paid" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

// ── Main section ───────────────────────────────────────────────────────

const PAYOUT_TONE: Record<string, "green" | "amber" | "red" | "slate"> = {
  PAID: "green",
  PENDING: "amber",
  APPROVED: "amber",
  HELD: "amber",
  FAILED: "red",
  CANCELLED: "slate",
  REVERSED: "red",
};

export default function AdminOverviewSection({ onNavigate }: { onNavigate: (tab: AccountingTabKey) => void }) {
  const [preset, setPreset] = useState<Preset>("month");
  const [custom, setCustom] = useState<DateRange | undefined>();
  const [rangeOpen, setRangeOpen] = useState(false);
  const rangeStarted = useRef(false);

  const { start, end } = useMemo(() => {
    if (preset === "custom") return presetRange("custom", custom);
    return presetRange(preset);
  }, [preset, custom]);

  const params = useMemo(
    () => ({
      startDate: start?.toISOString(),
      endDate: end?.toISOString(),
    }),
    [start, end],
  );

  const { data, isLoading, isError, error, refetch } = useGetAdminOverviewQuery(params);
  const d: AdminOverview | undefined = data?.data;

  const netProfit = Number(d?.kpis.netProfit ?? 0);
  const isProfit = netProfit >= 0;

  const onRangeSelect = (r: DateRange | undefined) => {
    setCustom(r);
    if (!r?.from) { rangeStarted.current = false; return; }
    if (r.to && r.from.getTime() !== r.to.getTime()) {
      rangeStarted.current = false;
      setRangeOpen(false);
      return;
    }
    if (rangeStarted.current && r.to) {
      rangeStarted.current = false;
      setRangeOpen(false);
    } else {
      rangeStarted.current = true;
    }
  };

  return (
    <div className="space-y-3">
      {isError && <ErrorNotice error={error} onRetry={refetch} />}

      {/* Date-range filter */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
          {PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => { setPreset(p.key); if (p.key !== "custom") setRangeOpen(false); }}
              className={cx(
                "rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition",
                preset === p.key ? "bg-primary-tint text-primary" : "text-slate-500 hover:bg-slate-50 hover:text-slate-700",
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        {preset === "custom" && (
          <Popover open={rangeOpen} onOpenChange={setRangeOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                className={cx(
                  "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium transition",
                  custom?.from ? "border-primary/30 bg-primary-tint/60 text-primary" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
                )}
              >
                <CalendarDays className="h-3.5 w-3.5" />
                {custom?.from
                  ? `${fmtDate(custom.from.toISOString())} → ${custom.to ? fmtDate(custom.to.toISOString()) : "…"}`
                  : "Pick date range"}
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="range"
                selected={custom}
                onSelect={onRangeSelect}
                numberOfMonths={2}
                defaultMonth={custom?.from}
              />
              {custom?.from && (
                <div className="flex items-center justify-between border-t border-slate-100 px-3 py-2">
                  <span className="text-[11px] text-slate-500">
                    {custom.to ? `${fmtDate(custom.from.toISOString())} → ${fmtDate(custom.to.toISOString())}` : "Select end date"}
                  </span>
                  <button
                    type="button"
                    className="text-[11px] font-medium text-primary hover:underline"
                    onClick={() => { setCustom(undefined); rangeStarted.current = false; }}
                  >
                    Clear
                  </button>
                </div>
              )}
            </PopoverContent>
          </Popover>
        )}
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Total revenue" value={isLoading ? "···" : money(d?.kpis.totalRevenue)} hint="Platform income (period)" icon={<PiggyBank />} tone="indigo" />
        <StatCard label="Total expenses" value={isLoading ? "···" : money(d?.kpis.totalExpenses)} hint="Platform costs (period)" icon={<Receipt />} tone="red" />
        <StatCard
          label={isProfit ? "Net profit" : "Net loss"}
          value={isLoading ? "···" : money(d?.kpis.netProfit)}
          hint={isProfit ? "Income minus expenses" : "Expenses exceed income"}
          icon={<Scale />}
          tone={isProfit ? "green" : "red"}
        />
        <StatCard label="Vendor payable" value={isLoading ? "···" : money(d?.kpis.totalVendorPayable)} hint={`${d?.vendorPayables.vendorCount ?? 0} vendors owed`} icon={<Wallet />} tone="amber" />
        <StatCard label="Commission" value={isLoading ? "···" : money(d?.kpis.totalCommission)} hint="Gross commission income" icon={<BadgeCheck />} tone="violet" />
        <StatCard label="AIT deducted" value={isLoading ? "···" : money(d?.kpis.totalAITDeducted)} hint="Advance income tax" icon={<Landmark />} tone="sky" />
      </div>

      {/* Trend charts */}
      <div className="grid gap-3 lg:grid-cols-2">
        <RevenueExpenseChart monthly={d?.monthly ?? []} />
        <CommissionAITChart monthly={d?.monthly ?? []} />
      </div>

      {/* Payouts + financial position */}
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-3">
          <PayoutChart data={d?.payouts} />
          <PayoutTrendChart monthly={d?.monthly ?? []} />
        </div>

        <div className="space-y-3">
          <Card title="Financial position" subtitle="ADMIN balance sheet (as of today)">
            {isLoading ? (
              <div className="p-4"><Skeleton rows={3} /></div>
            ) : (
              <ul className="space-y-2 px-4 py-3">
                {[
                  { label: "Total assets", value: d?.position.totalAssets, tone: "text-slate-800" },
                  { label: "Total liabilities", value: d?.position.totalLiabilities, tone: "text-amber-700" },
                  { label: "Total equity (incl. retained earnings)", value: d?.position.totalEquity, tone: "text-[#12805A]" },
                ].map((r) => (
                  <li key={r.label} className="flex items-center justify-between text-[13px]">
                    <span className="text-slate-600">{r.label}</span>
                    <span className={cx("font-semibold tabular-nums", r.tone)}>{money(r.value)}</span>
                  </li>
                ))}
                <li className="flex items-center justify-between border-t border-slate-100 pt-2 text-[12px]">
                  <span className="text-slate-500">Assets = Liabilities + Equity</span>
                  {d?.position.isBalanced
                    ? <Badge tone="green">Balanced</Badge>
                    : <Badge tone="red">Out of balance</Badge>}
                </li>
              </ul>
            )}
          </Card>

          <Card title="Commission & payout summary" subtitle="Period totals from ADMIN books">
            {isLoading ? (
              <div className="p-4"><Skeleton rows={4} /></div>
            ) : (
              <ul className="space-y-2 px-4 py-3">
                {[
                  { label: "Gross commission", value: d?.commission.grossCommission, tone: "text-slate-800" },
                  { label: "AIT deducted", value: d?.commission.aitDeducted, tone: "text-amber-700" },
                  { label: "Net commission", value: d?.commission.netCommission, tone: "text-[#12805A]" },
                  { label: "Vendor payables outstanding", value: d?.vendorPayables.totalBalance, tone: "text-slate-800" },
                  { label: "Payouts paid", value: d?.payouts.paidAmount, tone: "text-[#12805A]" },
                  { label: "Payouts pending", value: d?.payouts.pendingAmount, tone: "text-amber-700" },
                ].map((r) => (
                  <li key={r.label} className="flex items-center justify-between text-[13px]">
                    <span className="text-slate-600">{r.label}</span>
                    <span className={cx("font-semibold tabular-nums", r.tone)}>{money(r.value)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      {/* Recent activity */}
      <Card title="Recent activity" subtitle="Latest vouchers, ledger entries and vendor payouts" flush>
        {isLoading ? (
          <div className="p-4"><Skeleton rows={5} /></div>
        ) : (
          <div className="grid gap-0 lg:grid-cols-3">
            <div className="min-w-0 border-b border-slate-100 p-3 lg:border-b-0 lg:border-r">
              <p className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">Recent vouchers</p>
              {(d?.recent.vouchers.length ?? 0) === 0 ? (
                <p className="px-1 py-2 text-[12px] text-slate-400">No vouchers yet.</p>
              ) : (
                <ul className="space-y-1">
                  {d!.recent.vouchers.slice(0, 5).map((v) => (
                    <li key={v.id}>
                      <button type="button" onClick={() => onNavigate("vouchers")} className="group flex w-full items-center gap-2 rounded-lg px-1.5 py-1.5 text-left transition hover:bg-slate-50">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-mono text-[11px] font-semibold text-primary">{v.voucherNumber}</span>
                          <span className="block truncate text-[11px] text-slate-500">{v.narration || v.voucherType}</span>
                        </span>
                        <span className="shrink-0 text-right">
                          <span className="block text-[11px] font-semibold tabular-nums text-slate-700">{money(v.totalDebit)}</span>
                          <span className="block text-[10px] text-slate-400">{fmtDate(v.voucherDate)}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="min-w-0 border-b border-slate-100 p-3 lg:border-b-0 lg:border-r">
              <p className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">Ledger transactions</p>
              {(d?.recent.ledgerEntries.length ?? 0) === 0 ? (
                <p className="px-1 py-2 text-[12px] text-slate-400">No ledger entries yet.</p>
              ) : (
                <ul className="space-y-1">
                  {d!.recent.ledgerEntries.slice(0, 5).map((e) => (
                    <li key={e.id}>
                      <button type="button" onClick={() => onNavigate("ledger")} className="group flex w-full items-center gap-2 rounded-lg px-1.5 py-1.5 text-left transition hover:bg-slate-50">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[11px] font-medium text-slate-700">{e.account?.name ?? "—"}</span>
                          <span className="block truncate text-[10px] text-slate-400">
                            {e.voucher?.voucherNumber ?? ""}{e.description ? ` · ${e.description}` : ""}
                          </span>
                        </span>
                        <span className="shrink-0 text-right">
                          <span className={cx("block text-[11px] font-semibold tabular-nums", Number(e.debitAmount) > 0 ? "text-slate-700" : "text-[#12805A]")}>
                            {Number(e.debitAmount) > 0 ? `Dr ${money(e.debitAmount)}` : `Cr ${money(e.creditAmount)}`}
                          </span>
                          <span className="block text-[10px] text-slate-400">{fmtDate(e.entryDate)}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="min-w-0 p-3">
              <p className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">Vendor payouts</p>
              {(d?.recent.payouts.length ?? 0) === 0 ? (
                <p className="px-1 py-2 text-[12px] text-slate-400">No payouts yet.</p>
              ) : (
                <ul className="space-y-1">
                  {d!.recent.payouts.slice(0, 5).map((p) => (
                    <li key={p.id}>
                      <button type="button" onClick={() => onNavigate("vouchers")} className="group flex w-full items-center gap-2 rounded-lg px-1.5 py-1.5 text-left transition hover:bg-slate-50">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[11px] font-medium text-slate-700">{p.vendor?.storeName ?? "Vendor"}</span>
                          <span className="block truncate text-[10px] text-slate-400">{p.batch?.batchNumber ?? "—"}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5">
                          <Badge tone={PAYOUT_TONE[p.status] ?? "slate"}>{p.status}</Badge>
                          <span className="text-right">
                            <span className="block text-[11px] font-semibold tabular-nums text-slate-700">{money(p.amount)}</span>
                            <span className="block text-[10px] text-slate-400">{fmtDate(p.paidAt ?? p.createdAt)}</span>
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
