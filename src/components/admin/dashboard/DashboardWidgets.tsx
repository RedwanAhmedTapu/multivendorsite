"use client";

import Link from "next/link";
import {
  AreaChart, Area, LineChart, Line, PieChart, Pie, Cell,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { Inbox } from "lucide-react";
import type {
  AdminDashboardSummary,
} from "@/features/adminDashboardApi";

// ── palette (FinixMart Professional Blue — matches the admin sidebar) ────────
export const CHART_COLORS = [
  "#2495E8", "#1677C8", "#E9A23B", "#16A36A",
  "#E05252", "#71839A", "#172B45", "#8FC1F5",
];

export const STATUS_COLORS: Record<string, string> = {
  DELIVERED: "#16A36A",
  PENDING: "#E9A23B",
  CONFIRMED: "#2495E8",
  PROCESSING: "#1677C8",
  PACKAGING: "#71839A",
  SHIPPED: "#2495E8",
  CANCELLED: "#E05252",
  RETURNED: "#E9A23B",
  REFUNDED: "#E05252",
  FAILED_TO_DELIVER: "#71839A",
};

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(" ");

export type ChipTone = "green" | "amber" | "red" | "slate" | "violet" | "blue" | "teal";

const TONE_CLASSES: Record<ChipTone, string> = {
  green: "border-[#BFE8D4] bg-[#E8F7F0] text-[#16A36A]",
  amber: "border-[#F3DFC0] bg-[#FDF3E0] text-[#9A6A0F]",
  red: "border-[#F2B8B8] bg-[#FDECEC] text-[#E05252]",
  slate: "border-border bg-[#EDF2F8] text-muted-foreground",
  violet: "border-border-strong bg-primary-tint text-primary",
  blue: "border-border-strong bg-primary-tint text-primary",
  teal: "border-border-strong bg-primary-tint text-primary",
};

export function Badge({ tone = "slate", children }: { tone?: ChipTone; children: React.ReactNode }) {
  return (
    <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[10px] font-semibold leading-4", TONE_CLASSES[tone])}>
      {children}
    </span>
  );
}

export function Card({ children, className = "", title, subtitle, action }: {
  children: React.ReactNode; className?: string; title?: React.ReactNode; subtitle?: React.ReactNode; action?: React.ReactNode;
}) {
  return (
    <section className={cx("rounded-lg border border-border bg-white shadow-[0_1px_2px_rgba(23,43,69,0.04)]", className)}>
      {(title || action) && (
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-b border-[#EDF2F8] px-4 py-2">
          <div className="min-w-0">
            {title && <h2 className="text-[13px] font-semibold text-foreground">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function EmptyState({ label = "No data for this period" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-border bg-[#F5F8FC]/60 px-4 py-8 text-center">
      <Inbox className="mb-1.5 h-4 w-4 text-[#A7B6C6]" aria-hidden />
      <p className="text-[12px] font-medium text-muted-foreground">{label}</p>
    </div>
  );
}

function Avatar({ name }: { name: string }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
  return (
    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-border bg-primary-tint text-[10px] font-bold text-primary">
      {initials}
    </span>
  );
}

const prettyStatus = (s: string) =>
  s.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

export const fmtMoney = (n: number) =>
  `৳${Math.round(n).toLocaleString("en-IN")}`;

// ── shared card shell ────────────────────────────────────────────────────────
export function ChartCard({
  title,
  subtitle,
  children,
  className = "",
  action,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
  action?: React.ReactNode;
}) {
  return (
    <Card title={title} subtitle={subtitle} action={action} className={className}>
      {children}
    </Card>
  );
}

// ── stat-card micro visuals (all from real series/counts) ────────────────────
export function Sparkline({ values, color }: { values: number[]; color: string }) {
  const data = values.map((v, i) => ({ i, v }));
  const id = `spark-${color.replace("#", "")}`;
  if (!data.length) data.push({ i: 0, v: 0 });
  return (
    <div className="h-10 w-20 shrink-0">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.35} />
              <stop offset="100%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} fill={`url(#${id})`} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RadialGauge({ pct, color, label }: { pct: number; color: string; label: string }) {
  const clamped = Math.max(0, Math.min(100, pct));
  const data = [
    { name: "value", value: clamped },
    { name: "rest", value: 100 - clamped },
  ];
  return (
    <div className="relative h-12 w-12 shrink-0">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="value" innerRadius={16} outerRadius={22} startAngle={90} endAngle={-270} strokeWidth={0} cornerRadius={3} isAnimationActive={false}>
            <Cell fill={color} />
            <Cell fill="#E9F2FC" />
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <span className="text-[9px] font-bold" style={{ color }}>{label}</span>
      </div>
    </div>
  );
}

export function MiniBars({ values, color }: { values: number[]; color: string }) {
  const data = values.map((v, i) => ({ i, v }));
  if (!data.length) data.push({ i: 0, v: 0 });
  return (
    <div className="h-10 w-20 shrink-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 2, right: 0, left: 0, bottom: 0 }} barCategoryGap="25%">
          <Bar dataKey="v" radius={[3, 3, 0, 0]} isAnimationActive={false}>
            {data.map((_, i) => (
              <Cell key={i} fill={color} fillOpacity={0.45 + (0.55 * (i + 1)) / data.length} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── tooltips ─────────────────────────────────────────────────────────────────
function MoneyTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border bg-white px-2.5 py-1.5 text-[11px] shadow-sm">
      <p className="mb-1 font-semibold text-foreground">{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} style={{ color: p.color || p.fill }} className="font-medium">
          {p.name}: {p.dataKey === "revenue" || p.name === "Revenue" ? fmtMoney(p.value) : p.value}
        </p>
      ))}
    </div>
  );
}

// ── revenue trend ────────────────────────────────────────────────────────────
export function RevenueTrendChart({ data }: { data: AdminDashboardSummary["revenueTrend"] }) {
  if (!data.length) return <EmptyState />;
  const chartData = data.map((d) => ({
    ...d,
    label: new Date(d.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
  }));
  return (
    <ResponsiveContainer width="100%" height={240}>
      <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2495E8" stopOpacity={0.24} />
            <stop offset="100%" stopColor="#2495E8" stopOpacity={0.02} />
          </linearGradient>
          <linearGradient id="ordGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1677C8" stopOpacity={0.18} />
            <stop offset="100%" stopColor="#1677C8" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#E1EAF3" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#71839A" }} tickLine={false} axisLine={false} minTickGap={24} />
        <YAxis
          yAxisId="rev"
          tick={{ fontSize: 11, fill: "#71839A" }}
          tickLine={false}
          axisLine={false}
          width={60}
          tickFormatter={(v: number) => (v >= 1000 ? `৳${(v / 1000).toFixed(0)}k` : `৳${v}`)}
        />
        <YAxis yAxisId="ord" orientation="right" tick={{ fontSize: 11, fill: "#71839A" }} tickLine={false} axisLine={false} width={32} allowDecimals={false} />
        <Tooltip content={<MoneyTooltip />} />
        <Area yAxisId="rev" type="monotone" dataKey="revenue" name="Revenue" stroke="#2495E8" strokeWidth={2.5} fill="url(#revGrad)" />
        <Area yAxisId="ord" type="monotone" dataKey="orders" name="Orders" stroke="#1677C8" strokeWidth={2} fill="url(#ordGrad)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

// ── donuts ───────────────────────────────────────────────────────────────────
export function StatusDonut({ data }: { data: AdminDashboardSummary["ordersByStatus"] }) {
  const rows = data.filter((d) => d.count > 0);
  if (!rows.length) return <EmptyState />;
  const total = rows.reduce((a, r) => a + r.count, 0);
  return (
    <div className="flex flex-col items-center gap-3 sm:flex-row">
      <div className="relative h-[150px] w-[150px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={rows} dataKey="count" nameKey="status" innerRadius={46} outerRadius={68} paddingAngle={3} strokeWidth={0}>
              {rows.map((r) => (
                <Cell key={r.status} fill={STATUS_COLORS[r.status] ?? "#A7B6C6"} />
              ))}
            </Pie>
            <Tooltip content={<MoneyTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-bold text-foreground tabular-nums">{total}</span>
          <span className="text-[9px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">orders</span>
        </div>
      </div>
      <ul className="w-full space-y-1.5">
        {rows.map((r) => (
          <li key={r.status} className="flex items-center gap-2 text-xs">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: STATUS_COLORS[r.status] ?? "#A7B6C6" }} />
            <span className="flex-1 font-medium text-foreground">{prettyStatus(r.status)}</span>
            <span className="font-semibold text-foreground tabular-nums">{r.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PaymentDonut({ data }: { data: AdminDashboardSummary["paymentsByMethod"] }) {
  const rows = data.filter((d) => d.count > 0);
  if (!rows.length) return <EmptyState />;
  const total = rows.reduce((a, r) => a + r.count, 0);
  return (
    <div className="flex flex-col items-center gap-3 sm:flex-row">
      <div className="relative h-[150px] w-[150px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={rows} dataKey="count" nameKey="method" innerRadius={46} outerRadius={68} paddingAngle={3} strokeWidth={0}>
              {rows.map((r, i) => (
                <Cell key={r.method} fill={CHART_COLORS[i % CHART_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip content={<MoneyTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-bold text-foreground tabular-nums">{total}</span>
          <span className="text-[9px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">orders</span>
        </div>
      </div>
      <ul className="w-full space-y-1.5">
        {rows.map((r, i) => (
          <li key={r.method} className="flex items-center gap-2 text-xs">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
            <span className="flex-1 font-medium text-foreground">{r.method}</span>
            <span className="font-semibold text-foreground tabular-nums">{r.count}</span>
            <span className="font-medium text-muted-foreground tabular-nums">{fmtMoney(r.amount)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── category bars (horizontal) ───────────────────────────────────────────────
export function CategoryBars({ data }: { data: AdminDashboardSummary["salesByCategory"] }) {
  const rows = data.filter((d) => d.revenue > 0);
  if (!rows.length) return <EmptyState />;
  return (
    <ResponsiveContainer width="100%" height={Math.max(190, rows.length * 42)}>
      <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E1EAF3" horizontal={false} />
        <XAxis type="number" hide />
        <YAxis
          type="category"
          dataKey="name"
          tick={{ fontSize: 11, fill: "#172B45", fontWeight: 600 }}
          tickLine={false}
          axisLine={false}
          width={110}
        />
        <Tooltip content={<MoneyTooltip />} />
        <Bar dataKey="revenue" name="Revenue" radius={[0, 4, 4, 0]} barSize={16}>
          {rows.map((_, i) => (
            <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

// ── customer growth ──────────────────────────────────────────────────────────
export function CustomerGrowthChart({ data }: { data: AdminDashboardSummary["customerGrowth"] }) {
  if (!data.length) return <EmptyState />;
  const chartData = data.map((d) => ({
    ...d,
    label: new Date(d.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
  }));
  return (
    <ResponsiveContainer width="100%" height={180}>
      <LineChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E1EAF3" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#71839A" }} tickLine={false} axisLine={false} minTickGap={24} />
        <YAxis tick={{ fontSize: 11, fill: "#71839A" }} tickLine={false} axisLine={false} width={32} allowDecimals={false} />
        <Tooltip content={<MoneyTooltip />} />
        <Line type="monotone" dataKey="count" name="New customers" stroke="#2495E8" strokeWidth={2.5} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

// ── progress lists ───────────────────────────────────────────────────────────
export function TopVendorsList({ data }: { data: AdminDashboardSummary["topVendors"] }) {
  if (!data.length) return <EmptyState />;
  const max = Math.max(...data.map((v) => v.revenue), 1);
  return (
    <ul className="space-y-3">
      {data.map((v, i) => (
        <li key={v.vendorId}>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="font-semibold text-foreground">
              <span className="mr-2 tabular-nums text-[#A7B6C6]">{String(i + 1).padStart(2, "0")}</span>
              {v.storeName}
            </span>
            <span className="font-semibold text-foreground tabular-nums">{fmtMoney(v.revenue)}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-primary-tint">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${Math.round((v.revenue / max) * 100)}%`,
                background: CHART_COLORS[i % CHART_COLORS.length],
              }}
            />
          </div>
          <p className="mt-0.5 text-[11px] text-muted-foreground">{v.orders} delivered consignments</p>
        </li>
      ))}
    </ul>
  );
}

export function TopProductsList({ data }: { data: AdminDashboardSummary["topProducts"] }) {
  if (!data.length) return <EmptyState />;
  const max = Math.max(...data.map((p) => p.units), 1);
  return (
    <ul className="space-y-3">
      {data.map((p, i) => (
        <li key={p.productId}>
          <div className="mb-1 flex items-center justify-between gap-2 text-xs">
            <span className="truncate font-semibold text-foreground">
              <span className="mr-2 tabular-nums text-[#A7B6C6]">{String(i + 1).padStart(2, "0")}</span>
              {p.name}
            </span>
            <span className="shrink-0 font-semibold text-foreground tabular-nums">{p.units} sold</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-primary-tint">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${Math.round((p.units / max) * 100)}%`,
                background: CHART_COLORS[i % CHART_COLORS.length],
              }}
            />
          </div>
          <p className="mt-0.5 text-[11px] text-muted-foreground">{fmtMoney(p.revenue)} revenue</p>
        </li>
      ))}
    </ul>
  );
}

// ── premium bordered mini-tables ─────────────────────────────────────────────
function ListTable({
  head,
  children,
}: {
  head: React.ReactNode[];
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <div className="grid grid-cols-[1fr_auto_auto] items-center gap-3 border-b border-border bg-[#F5F8FC] px-3 py-2">
        {head.map((h, i) => (
          <span
            key={i}
            className={`text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground ${i === 2 ? "text-right" : i === 1 ? "text-center" : ""}`}
          >
            {h}
          </span>
        ))}
      </div>
      <div className="divide-y divide-[#EDF2F8]">{children}</div>
    </div>
  );
}

function RowLink({ href, children, hoverClass = "hover:bg-primary-tint" }: { href: string; children: React.ReactNode; hoverClass?: string }) {
  return (
    <Link href={href} className={`grid grid-cols-[1fr_auto_auto] items-center gap-3 px-3 py-2 transition-colors ${hoverClass}`}>
      {children}
    </Link>
  );
}

const STATUS_TONE: Record<string, ChipTone> = {
  DELIVERED: "green",
  PENDING: "amber",
  CONFIRMED: "violet",
  PROCESSING: "violet",
  PACKAGING: "violet",
  SHIPPED: "blue",
  CANCELLED: "red",
  RETURNED: "amber",
  REFUNDED: "red",
  FAILED_TO_DELIVER: "slate",
};

const statusPill = (status: string) => (
  <Badge tone={STATUS_TONE[status] ?? "slate"}>{prettyStatus(status)}</Badge>
);

export function RecentOrdersList({ data }: { data: AdminDashboardSummary["lists"]["recentOrders"] }) {
  if (!data.length) return <EmptyState label="No orders yet" />;
  return (
    <ListTable head={["Order", "Status", "Total"]}>
      {data.map((o) => (
        <RowLink key={o.id} href="/admin-dashboard/order">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-foreground">#{o.orderNumber}</p>
            <p className="truncate text-[11px] text-muted-foreground">
              {o.customer} · {new Date(o.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
            </p>
          </div>
          {statusPill(o.status)}
          <span className="w-20 text-right text-[13px] font-semibold tabular-nums text-foreground">{fmtMoney(o.totalAmount)}</span>
        </RowLink>
      ))}
    </ListTable>
  );
}

export function PendingOrdersList({ data }: { data: AdminDashboardSummary["lists"]["pendingOrders"] }) {
  if (!data.length) return <EmptyState label="No pending orders 🎉" />;
  return (
    <ListTable head={["Order", "Placed", "Total"]}>
      {data.map((o) => (
        <RowLink key={o.id} href="/admin-dashboard/order" hoverClass="hover:bg-[#FDF3E0]">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-foreground">#{o.orderNumber}</p>
            <p className="truncate text-[11px] text-muted-foreground">{o.customer}</p>
          </div>
          <span className="text-[11px] font-medium text-muted-foreground">
            {new Date(o.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
          </span>
          <span className="w-20 text-right text-[13px] font-semibold tabular-nums text-foreground">{fmtMoney(o.totalAmount)}</span>
        </RowLink>
      ))}
    </ListTable>
  );
}

export function LowStockList({ data }: { data: AdminDashboardSummary["lists"]["lowStock"] }) {
  if (!data.length) return <EmptyState label="Stock levels look healthy" />;
  return (
    <ListTable head={["Product", "Variant", "Available"]}>
      {data.map((s) => (
        <RowLink key={s.variantId} href="/admin-dashboard/products" hoverClass="hover:bg-[#FDECEC]">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-foreground">{s.productName}</p>
          </div>
          <span className="text-[11px] font-medium text-muted-foreground">…{s.variantId.slice(-6)}</span>
          <span className="inline-flex w-20 justify-self-end">
            <Badge tone={s.available <= 0 ? "red" : "amber"}>{s.available <= 0 ? "Out" : `${s.available} left`}</Badge>
          </span>
        </RowLink>
      ))}
    </ListTable>
  );
}

export function RecentPaymentsList({ data }: { data: AdminDashboardSummary["lists"]["recentPayments"] }) {
  if (!data.length) return <EmptyState label="No payments yet" />;
  return (
    <ListTable head={["Order", "Method", "Amount"]}>
      {data.map((p) => (
        <div key={p.id} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 px-3 py-2 transition-colors hover:bg-[#E8F7F0]">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-foreground">#{p.orderNumber}</p>
            <p className="truncate text-[11px] text-muted-foreground">
              {p.paidAt ? new Date(p.paidAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "—"}
            </p>
          </div>
          <Badge tone="slate">{p.method}</Badge>
          <span className="w-20 text-right text-[13px] font-semibold tabular-nums text-[#16A36A]">{fmtMoney(p.amount)}</span>
        </div>
      ))}
    </ListTable>
  );
}

export function NewCustomersList({ data }: { data: AdminDashboardSummary["lists"]["newCustomers"] }) {
  if (!data.length) return <EmptyState label="No new customers yet" />;
  return (
    <ListTable head={["Customer", "Contact", "Joined"]}>
      {data.map((u) => (
        <RowLink key={u.id} href="/admin-dashboard/customer-manage/accountmanage">
          <div className="flex min-w-0 items-center gap-2.5">
            <Avatar name={u.name ?? u.email ?? "?"} />
            <p className="truncate text-[13px] font-semibold text-foreground">{u.name ?? "Unnamed"}</p>
          </div>
          <span className="max-w-[120px] truncate text-[11px] font-medium text-muted-foreground">{u.email ?? "—"}</span>
          <span className="w-16 text-right text-[11px] font-medium text-muted-foreground">
            {new Date(u.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
          </span>
        </RowLink>
      ))}
    </ListTable>
  );
}
