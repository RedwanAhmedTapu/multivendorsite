"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  DollarSign, ShoppingCart, Users, Store, Clock, PackageX,
  RotateCcw, Truck, TrendingUp, TrendingDown, Minus, CalendarDays,
} from "lucide-react";
import { HrmWorkspaceEntry } from "@/components/hrm/HrmWorkspaceEntry";
import {
  useGetAdminDashboardSummaryQuery,
  type DashboardPreset,
  type DashboardQueryArgs,
} from "@/features/adminDashboardApi";
import {
  ChartCard, EmptyState, fmtMoney, Sparkline, RadialGauge, MiniBars,
  RevenueTrendChart, StatusDonut, PaymentDonut, CategoryBars, CustomerGrowthChart,
  TopVendorsList, TopProductsList, RecentOrdersList, PendingOrdersList,
  LowStockList, RecentPaymentsList, NewCustomersList,
  Card, Badge, type ChipTone,
} from "@/components/admin/dashboard/DashboardWidgets";

// ── delta chip ───────────────────────────────────────────────────────────────
function Delta({ current, previous }: { current: number; previous: number }) {
  if (!previous) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A7B6C6]">
        <Minus className="h-3 w-3" /> no prior data
      </span>
    );
  }
  const pct = ((current - previous) / previous) * 100;
  const up = pct >= 0;
  const Icon = pct === 0 ? Minus : up ? TrendingUp : TrendingDown;
  const tone: ChipTone = pct === 0 ? "slate" : up ? "green" : "red";
  return (
    <Badge tone={tone}>
      <Icon className="h-3 w-3" />
      {up && pct > 0 ? "+" : ""}
      {pct.toFixed(1)}%
    </Badge>
  );
}

// ── compact KPI card (dashboard-scoped; the shared payouts kit is untouched) ──
type Accent = "indigo" | "violet" | "cyan" | "amber" | "emerald" | "rose" | "purple";

function StatCard({
  icon: Icon, label, value, current, previous, href, visual,
}: {
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  label: string;
  value: string;
  current?: number;
  previous?: number;
  href?: string;
  accent?: Accent;
  visual?: React.ReactNode;
}) {
  const card = (
    <div className="rounded-lg border border-border bg-white p-3 motion-safe:transition-colors motion-safe:duration-150 hover:border-primary/50">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">{label}</p>
          <p className="mt-0.5 text-[20px] font-bold leading-6 text-foreground tabular-nums sm:truncate">{value}</p>
        </div>
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-primary-tint text-primary [&>svg]:h-3.5 [&>svg]:w-3.5">
          <Icon />
        </span>
      </div>
      <div className="mt-1.5 flex items-center gap-2">
        {current !== undefined && previous !== undefined ? (
          <Delta current={current} previous={previous} />
        ) : (
          <span className="flex-1" />
        )}
        {visual && <span className="ml-auto shrink-0">{visual}</span>}
      </div>
    </div>
  );
  return href ? <Link href={href} className="block">{card}</Link> : card;
}

function DashHeader({ title, subtitle, actions }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-[20px] font-bold leading-7 tracking-[-0.01em] text-foreground sm:text-[22px]">{title}</h1>
        {subtitle && <p className="mt-0.5 text-[12px] leading-5 text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

function StatCardSkeleton() {
  return (
    <div className="animate-pulse rounded-lg border border-border bg-white p-4 shadow-[0_1px_2px_rgba(23,43,69,0.04)]">
      <div className="flex justify-between">
        <div className="h-8 w-8 rounded-lg bg-primary-tint" />
        <div className="h-12 w-24 rounded bg-[#F5F8FC]" />
      </div>
      <div className="mt-2.5 h-6 w-24 rounded bg-primary-tint" />
      <div className="mt-2 h-3.5 w-32 rounded bg-[#EDF2F8]" />
    </div>
  );
}

function ChartSkeleton({ className = "" }: { className?: string }) {
  return (
    <div className={`animate-pulse rounded-lg border border-border bg-white p-4 shadow-[0_1px_2px_rgba(23,43,69,0.04)] ${className}`}>
      <div className="h-4 w-40 rounded bg-primary-tint" />
      <div className="mt-3 h-[200px] rounded-lg bg-[#F5F8FC]" />
    </div>
  );
}

// ── filter bar ───────────────────────────────────────────────────────────────
const PRESETS: { key: Exclude<DashboardPreset, "custom">; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "7d", label: "7D" },
  { key: "30d", label: "30D" },
  { key: "90d", label: "90D" },
  { key: "year", label: "Year" },
];

function FilterBar({
  preset, onPreset, customFrom, customTo, onCustom,
}: {
  preset: DashboardPreset;
  onPreset: (p: DashboardPreset) => void;
  customFrom: string;
  customTo: string;
  onCustom: (from: string, to: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-0.5 rounded-lg border border-border bg-white p-0.5 shadow-[0_1px_2px_rgba(23,43,69,0.04)]">
        {PRESETS.map((p) => (
          <button
            key={p.key}
            onClick={() => onPreset(p.key)}
            className={`rounded px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
              preset === p.key
                ? "bg-primary text-white"
                : "text-muted-foreground hover:bg-primary-tint hover:text-primary"
            }`}
          >
            {p.label}
          </button>
        ))}
        <button
          onClick={() => onPreset("custom")}
          className={`inline-flex items-center gap-1 rounded px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
            preset === "custom"
              ? "bg-primary text-white"
              : "text-muted-foreground hover:bg-primary-tint hover:text-primary"
          }`}
        >
          <CalendarDays className="h-3.5 w-3.5" /> Custom
        </button>
      </div>
      {preset === "custom" && (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-white p-1 shadow-[0_1px_2px_rgba(23,43,69,0.04)]">
          <input
            type="date"
            value={customFrom}
            onChange={(e) => onCustom(e.target.value, customTo)}
            className="h-8 rounded border border-border bg-white px-2 text-[11px] text-foreground outline-none focus:border-primary"
          />
          <span className="text-[11px] text-[#A7B6C6]">→</span>
          <input
            type="date"
            value={customTo}
            onChange={(e) => onCustom(customFrom, e.target.value)}
            className="h-8 rounded border border-border bg-white px-2 text-[11px] text-foreground outline-none focus:border-primary"
          />
        </div>
      )}
    </div>
  );
}

// ── accents on the payout console icon tones ────────────────────────────────
const ACCENT_HEX: Record<Accent, string> = {
  indigo: "#2495E8",
  violet: "#1677C8",
  cyan: "#16A36A",
  amber: "#E9A23B",
  emerald: "#16A36A",
  rose: "#E05252",
  purple: "#2495E8",
};

// ── page ─────────────────────────────────────────────────────────────────────
export default function AdminDashboard() {
  const [preset, setPreset] = useState<DashboardPreset>("30d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  const queryArgs: DashboardQueryArgs = useMemo(() => {
    if (preset === "custom" && customFrom && customTo) {
      return { preset: "custom", from: customFrom, to: `${customTo}T23:59:59.999Z` };
    }
    return { preset: preset === "custom" ? "30d" : preset };
  }, [preset, customFrom, customTo]);

  const { data, isLoading, isError, refetch, isFetching } = useGetAdminDashboardSummaryQuery(queryArgs);

  const s = data?.stats;

  // micro-visual series (all from the same real payload)
  const revenueSeries = data?.revenueTrend.map((d) => d.revenue) ?? [];
  const ordersSeries = data?.revenueTrend.map((d) => d.orders) ?? [];
  const customerSeries = data?.customerGrowth.map((d) => d.count) ?? [];
  const aovSeries = data
    ? data.revenueTrend.map((d) => (d.orders ? Math.round(d.revenue / Math.max(d.orders, 1)) : 0))
    : [];
  const lowStockSeries = data?.lists.lowStock.map((l) => l.available) ?? [];
  const pendingShare = s && s.orders > 0 ? Math.round((s.pendingOrders / Math.max(s.pendingOrders + s.orders, 1)) * 100) : 0;
  const vendorShare = s && s.totalVendors > 0 ? Math.round((s.activeVendors / s.totalVendors) * 100) : 0;

  return (
    <div className="payout-scope min-h-screen">
      <div className="mx-auto max-w-[1400px] space-y-2.5">
        <DashHeader
          title="Dashboard"
          subtitle={
            data
              ? `${new Date(data.range.from).toLocaleDateString("en-GB", { day: "numeric", month: "short" })} – ${new Date(data.range.to).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} · compared with the previous period`
              : "Platform performance at a glance"
          }
          actions={
            <>
              <HrmWorkspaceEntry />
              <FilterBar
                preset={preset}
                onPreset={setPreset}
                customFrom={customFrom}
                customTo={customTo}
                onCustom={(f, t) => { setCustomFrom(f); setCustomTo(t); }}
              />
            </>
          }
        />

        {isError ? (
          <Card>
            <div className="mx-auto max-w-md py-6 text-center">
              <p className="text-[13px] font-semibold text-[#E05252]">Couldn&apos;t load dashboard analytics.</p>
              <p className="mt-1 text-[12px] text-muted-foreground">Admin access is required for this data.</p>
              <button
                type="button"
                onClick={() => refetch()}
                className="mt-4 rounded-md bg-primary px-3 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-primary-hover"
              >
                Retry
              </button>
            </div>
          </Card>
        ) : (
          <>
            {/* primary stats */}
            <div className="grid grid-cols-1 gap-2 sm:gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {isLoading || !s ? (
                <>
                  <StatCardSkeleton /><StatCardSkeleton /><StatCardSkeleton /><StatCardSkeleton />
                </>
              ) : (
                <>
                  <StatCard
                    icon={DollarSign} label="Revenue (delivered)" value={fmtMoney(s.revenue)}
                    current={s.revenue} previous={s.previous.revenue}
                    href="/admin-dashboard/order" accent="indigo"
                    visual={<Sparkline values={revenueSeries} color={ACCENT_HEX.indigo} />}
                  />
                  <StatCard
                    icon={ShoppingCart} label="Orders" value={s.orders.toLocaleString()}
                    current={s.orders} previous={s.previous.orders}
                    href="/admin-dashboard/order" accent="violet"
                    visual={<Sparkline values={ordersSeries} color={ACCENT_HEX.violet} />}
                  />
                  <StatCard
                    icon={Users} label="New customers" value={s.newCustomers.toLocaleString()}
                    current={s.newCustomers} previous={s.previous.newCustomers}
                    href="/admin-dashboard/customer-manage/accountmanage" accent="cyan"
                    visual={<Sparkline values={customerSeries} color={ACCENT_HEX.cyan} />}
                  />
                  <StatCard
                    icon={TrendingUp} label="Avg. order value" value={fmtMoney(s.aov)}
                    href="/admin-dashboard/order" accent="amber"
                    visual={<Sparkline values={aovSeries} color={ACCENT_HEX.amber} />}
                  />
                </>
              )}
            </div>

            {/* secondary stats */}
            <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
              {isLoading || !s ? (
                <>
                  <StatCardSkeleton /><StatCardSkeleton /><StatCardSkeleton /><StatCardSkeleton />
                </>
              ) : (
                <>
                  <StatCard
                    icon={Clock} label="Pending orders" value={s.pendingOrders.toLocaleString()}
                    href="/admin-dashboard/order" accent="amber"
                    visual={<RadialGauge pct={pendingShare} color={ACCENT_HEX.amber} label={`${pendingShare}%`} />}
                  />
                  <StatCard
                    icon={Store} label="Active vendors" value={s.activeVendors.toLocaleString()}
                    href="/admin-dashboard/vendormanage/vendor-approval" accent="emerald"
                    visual={<RadialGauge pct={vendorShare} color={ACCENT_HEX.emerald} label={`${vendorShare}%`} />}
                  />
                  <StatCard
                    icon={PackageX} label="Low-stock variants" value={s.lowStockCount.toLocaleString()}
                    href="/admin-dashboard/products" accent="rose"
                    visual={<MiniBars values={lowStockSeries} color={ACCENT_HEX.rose} />}
                  />
                  <StatCard
                    icon={Truck} label="Avg. fulfillment" value={`${s.fulfillment.avgHours}h`}
                    href="/admin-dashboard/order" accent="purple"
                    visual={<RadialGauge pct={s.fulfillment.deliveredShare} color={ACCENT_HEX.purple} label={`${Math.round(s.fulfillment.deliveredShare)}%`} />}
                  />
                </>
              )}
            </div>

            {/* charts row 1 */}
            <div className="grid grid-cols-1 gap-2 sm:gap-3 xl:grid-cols-3">
              {isLoading || !data ? (
                <>
                  <ChartSkeleton className="xl:col-span-2" /><ChartSkeleton />
                </>
              ) : (
                <>
                  <ChartCard
                    title="Revenue trend"
                    subtitle="Delivered revenue & orders per day"
                    className="xl:col-span-2"
                    action={<Delta current={s!.revenue} previous={s!.previous.revenue} />}
                  >
                    <RevenueTrendChart data={data.revenueTrend} />
                  </ChartCard>
                  <ChartCard title="Order status" subtitle="Distribution in period">
                    <StatusDonut data={data.ordersByStatus} />
                  </ChartCard>
                </>
              )}
            </div>

            {/* charts row 2 */}
            <div className="grid grid-cols-1 gap-2 sm:gap-3 lg:grid-cols-2 xl:grid-cols-3">
              {isLoading || !data ? (
                <>
                  <ChartSkeleton /><ChartSkeleton /><ChartSkeleton />
                </>
              ) : (
                <>
                  <ChartCard title="Payment methods" subtitle="Order count & value by method">
                    <PaymentDonut data={data.paymentsByMethod} />
                  </ChartCard>
                  <ChartCard title="Sales by category" subtitle="Delivered revenue, top categories">
                    <CategoryBars data={data.salesByCategory} />
                  </ChartCard>
                  <ChartCard
                    title="Customer growth"
                    subtitle="New sign-ups per day"
                    action={<Delta current={s!.newCustomers} previous={s!.previous.newCustomers} />}
                  >
                    <CustomerGrowthChart data={data.customerGrowth} />
                  </ChartCard>
                </>
              )}
            </div>

            {/* leaders row */}
            <div className="grid grid-cols-1 gap-2 sm:gap-3 lg:grid-cols-2">
              {isLoading || !data ? (
                <>
                  <ChartSkeleton /><ChartSkeleton />
                </>
              ) : (
                <>
                  <ChartCard title="Top vendors" subtitle="By delivered revenue">
                    <TopVendorsList data={data.topVendors} />
                  </ChartCard>
                  <ChartCard title="Best-selling products" subtitle="By units sold (delivered)">
                    <TopProductsList data={data.topProducts} />
                  </ChartCard>
                </>
              )}
            </div>

            {/* operations row */}
            <div className="grid grid-cols-1 gap-2 sm:gap-3 md:grid-cols-2 xl:grid-cols-3">
              {isLoading || !data ? (
                <>
                  <ChartSkeleton /><ChartSkeleton /><ChartSkeleton />
                </>
              ) : (
                <>
                  <ChartCard title="Pending orders" subtitle="Newest first" action={
                    <Link href="/admin-dashboard/order" className="text-[11px] font-semibold text-primary hover:underline">View all</Link>
                  }>
                    <PendingOrdersList data={data.lists.pendingOrders} />
                  </ChartCard>
                  <ChartCard title="Low stock" subtitle="Variants at or below 5 available" action={
                    <Link href="/admin-dashboard/products" className="text-[11px] font-semibold text-primary hover:underline">Manage</Link>
                  }>
                    <LowStockList data={data.lists.lowStock} />
                  </ChartCard>
                  <ChartCard title="New customers" subtitle="Latest sign-ups" action={
                    <Link href="/admin-dashboard/customer-manage/accountmanage" className="text-[11px] font-semibold text-primary hover:underline">View all</Link>
                  }>
                    <NewCustomersList data={data.lists.newCustomers} />
                  </ChartCard>
                </>
              )}
            </div>

            {/* activity row */}
            <div className="grid grid-cols-1 gap-2 sm:gap-3 lg:grid-cols-2">
              {isLoading || !data ? (
                <>
                  <ChartSkeleton /><ChartSkeleton />
                </>
              ) : (
                <>
                  <ChartCard title="Recent orders" subtitle="Latest across all statuses" action={
                    <Link href="/admin-dashboard/order" className="text-[11px] font-semibold text-primary hover:underline">View all</Link>
                  }>
                    <RecentOrdersList data={data.lists.recentOrders} />
                  </ChartCard>
                  <ChartCard title="Recent transactions" subtitle="Latest completed payments">
                    <RecentPaymentsList data={data.lists.recentPayments} />
                  </ChartCard>
                </>
              )}
            </div>

            {/* refunds strip */}
            {!isLoading && data && s && (
              <ChartCard title="Refunds" subtitle="Requests in period">
                {data.refunds.byStatus.length ? (
                  <div className="flex flex-wrap items-center gap-5">
                    <div>
                      <p className="text-[22px] font-bold leading-7 tracking-[-0.01em] text-foreground tabular-nums">{fmtMoney(s.refundAmount)}</p>
                      <p className="mt-1 text-[11px] text-muted-foreground">{s.refundCount} requests · {s.refundRate}% of revenue</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {data.refunds.byStatus.map((r) => (
                        <Badge key={r.status} tone="slate">
                          <RotateCcw className="h-3 w-3" />
                          {r.status}: {r.count} ({fmtMoney(r.amount)})
                        </Badge>
                      ))}
                    </div>
                  </div>
                ) : (
                  <EmptyState label="No refund requests in this period" />
                )}
              </ChartCard>
            )}
          </>
        )}

        {isFetching && !isLoading && (
          <p className="text-right text-[11px] font-medium text-[#A7B6C6]">Refreshing…</p>
        )}
      </div>
    </div>
  );
}
