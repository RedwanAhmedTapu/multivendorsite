"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Wallet,
  DollarSign,
  Plus,
  ArrowRight,
  TrendingUp,
  Clock,
  CheckCircle2,
  XCircle,
  Truck,
  RotateCcw,
  Star,
  Store,
  ChevronRight,
} from "lucide-react";
import {
  useGetCompleteVendorProfileQuery,
  useGetVendorPerformanceQuery,
} from "@/features/vendorManageApi";
import {
  useGetVendorOrderStatisticsQuery,
  useGetVendorOrderRevenueQuery,
  useGetVendorOrdersQuery,
  type VendorOrder,
  type RevenueDataPoint,
} from "@/features/vendorOrderApi";
import { useGetVendorStatisticsQuery } from "@/features/productApi";
import { useVendorPayoutSummaryQuery } from "@/features/billingApi";
import { getFileUrl } from "@/lib/media";

const GRADIENT = "linear-gradient(135deg, #2495E8, #7c3aed)";

const taka = (n: number | string | null | undefined) => {
  const v = typeof n === "string" ? parseFloat(n) : n ?? 0;
  return `৳${(v || 0).toLocaleString("en-BD", { maximumFractionDigits: 0 })}`;
};

const num = (n: number | string | null | undefined) => {
  const v = typeof n === "string" ? parseFloat(n) : n ?? 0;
  return v || 0;
};

const ORDER_STATUS_STYLE: Record<string, { bg: string; fg: string; label: string }> = {
  PENDING: { bg: "#FEF3C7", fg: "#92400E", label: "Pending" },
  CONFIRMED: { bg: "#DBEAFE", fg: "#1D4ED8", label: "Confirmed" },
  PROCESSING: { bg: "#E0E7FF", fg: "#4338CA", label: "Processing" },
  PACKAGING: { bg: "#EDE9FE", fg: "#6D28D9", label: "Packaging" },
  SHIPPED: { bg: "#E0F2FE", fg: "#0369A1", label: "Shipped" },
  DELIVERED: { bg: "#DCFCE7", fg: "#15803D", label: "Delivered" },
  RETURNED: { bg: "#FFEDD5", fg: "#C2410C", label: "Returned" },
  FAILED_TO_DELIVER: { bg: "#FEE2E2", fg: "#B91C1C", label: "Failed" },
  CANCELLED: { bg: "#FEE2E2", fg: "#B91C1C", label: "Cancelled" },
  REFUNDED: { bg: "#F1F5F9", fg: "#475569", label: "Refunded" },
};

const statusBadge = (status: string) =>
  ORDER_STATUS_STYLE[status] || { bg: "#F1F5F9", fg: "#475569", label: status };

const Card = ({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) => (
  <div
    className={`rounded-xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${className}`}
  >
    {children}
  </div>
);

const SectionTitle = ({
  icon,
  title,
  subtitle,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) => (
  <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
    <div className="flex items-center gap-3 min-w-0">
      <div
        className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-white"
        style={{ background: GRADIENT }}
      >
        {icon}
      </div>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-slate-900 truncate">{title}</h3>
        {subtitle && <p className="text-[11px] text-slate-400">{subtitle}</p>}
      </div>
    </div>
    {action}
  </div>
);

const KpiCard = ({
  icon,
  label,
  value,
  hint,
  href,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint?: string;
  href?: string;
}) => {
  const inner = (
    <div className="group rounded-xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-shadow hover:shadow-md h-full">
      <div className="flex items-start justify-between gap-2">
        <div className="p-2 rounded-lg bg-[#E9F2FC] text-primary">{icon}</div>
        {href && (
          <ChevronRight
            size={14}
            className="text-slate-300 group-hover:text-primary transition-colors mt-1"
          />
        )}
      </div>
      <p className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </p>
      <p className="mt-0.5 text-xl font-semibold text-slate-900 tabular-nums">
        {value}
      </p>
      {hint && <p className="mt-1 text-[11px] text-slate-400">{hint}</p>}
    </div>
  );
  return href ? <Link href={href}>{inner}</Link> : inner;
};

const EmptyState = ({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
}) => (
  <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
    <div className="w-11 h-11 rounded-full bg-slate-50 flex items-center justify-center text-slate-300 mb-3">
      {icon}
    </div>
    <p className="text-sm font-semibold text-slate-600">{title}</p>
    <p className="mt-1 text-xs text-slate-400 max-w-xs">{body}</p>
  </div>
);

interface Props {
  vendorId: string;
}

/**
 * Post-verification vendor workspace. Every figure comes from a live vendor
 * API — nothing is fabricated. Rendered only for VERIFIED vendors whose
 * onboarding checklist is complete (see vendor-dashboard/@main/page.tsx).
 */
export default function VendorDashboardHome({ vendorId }: Props) {
  const { data: profileRes } = useGetCompleteVendorProfileQuery(vendorId);
  const profile = (profileRes as any)?.data || profileRes;

  const { data: perfRes } = useGetVendorPerformanceQuery(vendorId);
  const performance = (perfRes as any)?.data || perfRes;

  const { data: orderStatsRes } = useGetVendorOrderStatisticsQuery();
  const orderStats = (orderStatsRes as any)?.data || orderStatsRes;

  const { data: revenueRes, isLoading: revenueLoading } =
    useGetVendorOrderRevenueQuery({ period: "weekly" });
  const revenue: RevenueDataPoint[] = useMemo(() => {
    const d = (revenueRes as any)?.data || revenueRes;
    return Array.isArray(d) ? d : [];
  }, [revenueRes]);

  const { data: ordersRes, isLoading: ordersLoading } =
    useGetVendorOrdersQuery({ limit: 6 });
  const recentOrders: VendorOrder[] = useMemo(() => {
    const d = (ordersRes as any)?.data || ordersRes;
    return Array.isArray(d) ? d : [];
  }, [ordersRes]);

  const { data: productStatsRes } = useGetVendorStatisticsQuery(vendorId);
  const productStats = (productStatsRes as any)?.data || productStatsRes;

  const { data: payoutRes } = useVendorPayoutSummaryQuery();
  const payout = (payoutRes as any)?.data || payoutRes;

  // ── Derived metrics (all real) ──
  const totalRevenue = num(orderStats?.totalRevenue);
  const pendingOrders =
    (orderStats?.byStatus?.pending || 0) +
    (orderStats?.byStatus?.confirmed || 0) +
    (orderStats?.byStatus?.processing || 0) +
    (orderStats?.byStatus?.packaging || 0);
  const deliveredOrders = orderStats?.byStatus?.delivered || 0;
  const cancelledOrders = orderStats?.byStatus?.cancelled || 0;
  const totalOrders = orderStats?.total || performance?.totalOrders || 0;

  const topItems = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    recentOrders.forEach((o) =>
      (o.items || []).forEach((it) => {
        const name = it.variant?.product?.name || "Unknown product";
        const cur = map.get(name) || { name, qty: 0, revenue: 0 };
        cur.qty += it.quantity || 0;
        cur.revenue += num(it.price) * (it.quantity || 0);
        map.set(name, cur);
      }),
    );
    return [...map.values()].sort((a, b) => b.qty - a.qty).slice(0, 5);
  }, [recentOrders]);

  const maxRevenue = Math.max(...revenue.map((r) => num(r.revenue)), 1);
  const storeName = profile?.storeName || "Your Store";
  const avatarUrl = getFileUrl(profile?.avatar);

  return (
    <div className="space-y-5 pb-8">
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={storeName}
              className="w-11 h-11 rounded-xl object-cover border border-slate-200"
            />
          ) : (
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center text-white"
              style={{ background: GRADIENT }}
            >
              <Store size={20} />
            </div>
          )}
          <div className="min-w-0">
            <h1 className="text-lg font-semibold text-slate-900 truncate">
              {storeName}
            </h1>
            <p className="text-xs text-slate-400 flex items-center gap-1">
              <LayoutDashboard size={11} /> Vendor workspace
              {performance?.avgRating ? (
                <span className="inline-flex items-center gap-0.5 text-amber-500 ml-1">
                  <Star size={11} fill="currentColor" />
                  {num(performance.avgRating).toFixed(1)}
                </span>
              ) : null}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link
            href="/vendor-dashboard/orders"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <ShoppingCart size={14} /> Orders
          </Link>
          <Link
            href="/vendor-dashboard/products/add"
            className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
            style={{ background: GRADIENT }}
          >
            <Plus size={14} /> Add Product
          </Link>
        </div>
      </div>

      {/* ── KPI cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          icon={<DollarSign size={18} />}
          label="Total Revenue"
          value={taka(totalRevenue)}
          hint={orderStats?.today ? `${taka(orderStats.today.revenue)} today` : undefined}
          href="/vendor-dashboard/orders"
        />
        <KpiCard
          icon={<ShoppingCart size={18} />}
          label="Total Orders"
          value={totalOrders.toLocaleString()}
          hint={`${orderStats?.today?.orders ?? 0} today`}
          href="/vendor-dashboard/orders"
        />
        <KpiCard
          icon={<Clock size={18} />}
          label="Pending Orders"
          value={pendingOrders.toLocaleString()}
          hint={orderStats?.pendingCodConfirmations ? `${orderStats.pendingCodConfirmations} COD to confirm` : "Needs action"}
          href="/vendor-dashboard/orders"
        />
        <KpiCard
          icon={<Wallet size={18} />}
          label="Available Balance"
          value={taka(payout?.available)}
          hint={payout?.pending ? `${taka(payout.pending)} pending payout` : "Wallet"}
          href="/vendor-dashboard/payouts"
        />
      </div>

      {/* ── Products strip + revenue chart ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-1">
          <SectionTitle
            icon={<Package size={15} />}
            title="Products"
            subtitle="Catalog snapshot"
            action={
              <Link
                href="/vendor-dashboard/products/product-manage"
                className="text-[11px] font-semibold text-primary hover:underline inline-flex items-center gap-0.5"
              >
                Manage <ArrowRight size={11} />
              </Link>
            }
          />
          <div className="px-5 pb-5 grid grid-cols-2 gap-3">
            {[
              { label: "Total", value: productStats?.total ?? profile?._count?.products ?? 0, cls: "text-slate-900" },
              { label: "Active", value: productStats?.active ?? 0, cls: "text-emerald-600" },
              { label: "Pending", value: productStats?.pending ?? 0, cls: "text-amber-600" },
              { label: "Rejected", value: productStats?.rejected ?? 0, cls: "text-rose-500" },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2.5"
              >
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  {s.label}
                </p>
                <p className={`text-lg font-semibold tabular-nums ${s.cls}`}>
                  {num(s.value).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <SectionTitle
            icon={<TrendingUp size={15} />}
            title="Revenue Trend"
            subtitle="Delivered order revenue · last 12 weeks"
          />
          <div className="px-5 pb-5">
            {revenueLoading ? (
              <div className="h-44 flex items-center justify-center">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              </div>
            ) : revenue.length === 0 ? (
              <EmptyState
                icon={<TrendingUp size={20} />}
                title="No delivered sales yet"
                body="Your weekly revenue will appear here once orders are delivered."
              />
            ) : (
              <div className="h-44 flex items-end gap-1.5">
                {revenue.slice(-12).map((r, i) => {
                  const h = Math.max(4, (num(r.revenue) / maxRevenue) * 100);
                  const d = new Date(r.date);
                  return (
                    <div
                      key={r.date}
                      className="flex-1 flex flex-col items-center justify-end h-full group"
                      title={`${d.toLocaleDateString()} — ${taka(r.revenue)} · ${r.orders} order(s)`}
                    >
                      <div
                        className="w-full rounded-t-md transition-all group-hover:opacity-80"
                        style={{
                          height: `${h}%`,
                          background: i === revenue.slice(-12).length - 1 ? GRADIENT : "#2495E81f",
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            )}
            {!revenueLoading && revenue.length > 0 && (
              <div className="mt-2 flex justify-between text-[10px] text-slate-400">
                <span>{new Date(revenue[revenue.length - 12]?.date || revenue[0].date).toLocaleDateString()}</span>
                <span>Weekly delivered revenue</span>
                <span>{new Date(revenue[revenue.length - 1].date).toLocaleDateString()}</span>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* ── Recent orders + side column ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2 overflow-hidden">
          <SectionTitle
            icon={<ShoppingCart size={15} />}
            title="Recent Orders"
            subtitle="Latest vendor orders"
            action={
              <Link
                href="/vendor-dashboard/orders"
                className="text-[11px] font-semibold text-primary hover:underline inline-flex items-center gap-0.5"
              >
                View all <ArrowRight size={11} />
              </Link>
            }
          />
          {ordersLoading ? (
            <div className="py-12 flex justify-center">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            </div>
          ) : recentOrders.length === 0 ? (
            <EmptyState
              icon={<ShoppingCart size={20} />}
              title="No orders yet"
              body="When customers buy your products, orders will show up here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-y border-slate-100 bg-slate-50/60">
                    <th className="px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Order</th>
                    <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Customer</th>
                    <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400 hidden sm:table-cell">Items</th>
                    <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Total</th>
                    <th className="px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map((o) => {
                    const st = statusBadge(o.status);
                    const itemCount = (o.items || []).reduce((s, i) => s + (i.quantity || 0), 0);
                    return (
                      <tr key={o.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50">
                        <td className="px-5 py-3 font-semibold text-slate-800 whitespace-nowrap">
                          #{o.order?.orderNumber || o.id.slice(-6)}
                          <span className="block text-[10px] font-normal text-slate-400">
                            {new Date(o.createdAt).toLocaleDateString()}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-slate-600 max-w-[140px] truncate">
                          {o.order?.user?.name || "Customer"}
                        </td>
                        <td className="px-3 py-3 text-slate-500 hidden sm:table-cell">{itemCount}</td>
                        <td className="px-3 py-3 font-semibold text-slate-800 tabular-nums whitespace-nowrap">
                          {taka(o.subtotal)}
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                            style={{ backgroundColor: st.bg, color: st.fg }}
                          >
                            {o.status === "DELIVERED" ? <CheckCircle2 size={10} /> : o.status === "CANCELLED" || o.status === "FAILED_TO_DELIVER" ? <XCircle size={10} /> : o.status === "SHIPPED" ? <Truck size={10} /> : o.status === "RETURNED" ? <RotateCcw size={10} /> : <Clock size={10} />}
                            {st.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="space-y-4">
          {/* Order status mix */}
          <Card>
            <SectionTitle icon={<Bar3Icon />} title="Order Status" subtitle="All-time breakdown" />
            <div className="px-5 pb-5 space-y-2.5">
              {[
                { label: "Delivered", value: deliveredOrders, cls: "bg-emerald-500" },
                { label: "Pending action", value: pendingOrders, cls: "bg-amber-500" },
                { label: "Cancelled", value: cancelledOrders, cls: "bg-rose-400" },
              ].map((row) => {
                const pct = totalOrders > 0 ? Math.round((row.value / totalOrders) * 100) : 0;
                return (
                  <div key={row.label}>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-slate-500 font-medium">{row.label}</span>
                      <span className="font-semibold text-slate-700 tabular-nums">
                        {row.value} <span className="text-slate-400 font-normal">({pct}%)</span>
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div className={`h-full rounded-full ${row.cls}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
              {totalOrders === 0 && (
                <p className="text-xs text-slate-400 pt-1">No orders yet — stats appear after your first sale.</p>
              )}
            </div>
          </Card>

          {/* Top items (from recent orders — real data only) */}
          <Card>
            <SectionTitle icon={<Star size={15} />} title="Top Items" subtitle="By quantity in recent orders" />
            <div className="px-5 pb-5 space-y-2.5">
              {topItems.length === 0 ? (
                <p className="text-xs text-slate-400">No order items yet.</p>
              ) : (
                topItems.map((it, i) => (
                  <div key={it.name} className="flex items-center gap-2.5">
                    <span className="w-5 h-5 rounded-md bg-[#E9F2FC] text-primary text-[10px] font-bold flex items-center justify-center flex-shrink-0">
                      {i + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-slate-800 truncate">{it.name}</p>
                      <p className="text-[10px] text-slate-400">{it.qty} sold · {taka(it.revenue)}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* ── Payout snapshot ── */}
      <Card>
        <SectionTitle
          icon={<Wallet size={15} />}
          title="Payouts"
          subtitle={payout?.nextPayoutDate ? `Next payout ${new Date(payout.nextPayoutDate).toLocaleDateString()}` : "Earnings payouts"}
          action={
            <Link
              href="/vendor-dashboard/payouts"
              className="text-[11px] font-semibold text-primary hover:underline inline-flex items-center gap-0.5"
            >
              Payouts <ArrowRight size={11} />
            </Link>
          }
        />
        <div className="px-5 pb-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Available", value: taka(payout?.available), cls: "text-emerald-600" },
            { label: "Pending", value: taka(payout?.pending), cls: "text-amber-600" },
            { label: "On hold", value: taka(payout?.onHold), cls: "text-rose-500" },
            { label: "Total paid", value: taka(payout?.totalPaid), cls: "text-slate-900" },
          ].map((s) => (
            <div key={s.label} className="rounded-lg border border-slate-100 px-3 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{s.label}</p>
              <p className={`text-base font-semibold tabular-nums ${s.cls}`}>{s.value}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* ── Quick actions ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { href: "/vendor-dashboard/products/add", icon: <Plus size={16} />, label: "Add Product" },
          { href: "/vendor-dashboard/orders", icon: <ShoppingCart size={16} />, label: "Manage Orders" },
          { href: "/vendor-dashboard/products/product-manage", icon: <Package size={16} />, label: "Products" },
          { href: "/vendor-dashboard/payouts", icon: <Wallet size={16} />, label: "Payouts" },
        ].map((a) => (
          <Link
            key={a.label}
            href={a.href}
            className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-primary/40 hover:text-primary transition-colors"
          >
            <span className="text-primary">{a.icon}</span>
            {a.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

const Bar3Icon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M3 3v18h18" />
    <path d="M7 14l4-4 3 3 5-6" />
  </svg>
);
