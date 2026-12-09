"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Eye, Package, ChevronDown } from "lucide-react";
import { OrderSummary, OrderStatus, PaymentStatus } from "@/features/userorderApi";
import { OrderDetail } from "./OrderDetail";

interface Props {
  orders: OrderSummary[];
  loading?: boolean;
}

const statusConfig: Record<OrderStatus, { label: string; className: string }> = {
  PENDING:           { label: "Pending",            className: "bg-amber-50 text-amber-700" },
  CONFIRMED:         { label: "Confirmed",           className: "bg-blue-50 text-primary" },
  PROCESSING:        { label: "Processing",          className: "bg-blue-50 text-primary" },
  PACKAGING:         { label: "Packaging",           className: "bg-purple-50 text-purple-700" },
  SHIPPED:           { label: "Shipped",             className: "bg-primary-tint text-primary" },
  DELIVERED:         { label: "Delivered",           className: "bg-green-50 text-green-700" },
  RETURNED:          { label: "Returned",            className: "bg-orange-50 text-orange-700" },
  FAILED_TO_DELIVER: { label: "Failed to deliver",   className: "bg-red-50 text-red-600" },
  CANCELLED:         { label: "Cancelled",           className: "bg-slate-100 text-slate-500" },
  REFUNDED:          { label: "Refunded",            className: "bg-primary-tint text-primary" },
};

const payConfig: Record<string, { label: string; className: string }> = {
  PAID:                 { label: "Paid",                 className: "bg-green-50 text-green-700" },
  PENDING:              { label: "Unpaid",               className: "bg-amber-50 text-amber-700" },
  REFUNDED:             { label: "Refunded",             className: "bg-primary-tint text-primary" },
  PARTIALLY_REFUNDED:   { label: "Partially refunded",   className: "bg-orange-50 text-orange-700" },
  FAILED:               { label: "Failed",               className: "bg-red-50 text-red-600" },
};

function StatusBadge({ status }: { status: OrderStatus }) {
  const cfg = statusConfig[status] ?? { label: status, className: "bg-slate-100 text-slate-500" };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium whitespace-nowrap ${cfg.className}`}>
      {cfg.label}
    </span>
  );
}

function PaymentBadge({ order }: { order: OrderSummary }) {
  if (order.paymentmethod === "COD") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium whitespace-nowrap bg-sky-50 text-sky-700">
        COD
      </span>
    );
  }
  const cfg = payConfig[order.paymentStatus] ?? { label: order.paymentStatus, className: "bg-slate-100 text-slate-500" };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium whitespace-nowrap ${cfg.className}`}>
      {cfg.label}
    </span>
  );
}

function ThumbStrip({ order }: { order: OrderSummary }) {
  const imgs = order.vendorOrders
    .flatMap((vo) => vo.items)
    .map((i) => i.variant?.images?.[0]?.url ?? null);
  const extra = imgs.length - 3;
  return (
    <div className="flex items-center gap-1">
      {imgs.slice(0, 3).map((src, idx) => (
        <div key={idx} className="w-8 h-8 rounded-md border border-slate-200 bg-slate-50 overflow-hidden flex-shrink-0">
          {src ? (
            <Image src={src} alt="" width={32} height={32} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Package className="w-3 h-3 text-slate-300" />
            </div>
          )}
        </div>
      ))}
      {extra > 0 && (
        <span className="text-[10px] font-semibold text-slate-400">+{extra}</span>
      )}
    </div>
  );
}

function orderDate(order: OrderSummary) {
  return new Date(order.createdAt).toLocaleDateString("en-GB", {
    day: "2-digit", month: "short", year: "numeric",
  });
}

function SkeletonRow() {
  return (
    <tr>
      {[...Array(8)].map((_, i) => (
        <td key={i} className="px-4 py-3.5">
          <div className="h-3.5 bg-slate-100 rounded-full animate-pulse w-3/4" />
        </td>
      ))}
    </tr>
  );
}

export function RecentOrdersTable({ orders, loading }: Props) {
  const [open, setOpen] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });

  // Desktop table
  const tableView = (
    <div className="overflow-x-auto hidden sm:block">
      <table className="w-full text-sm" style={{ tableLayout: "fixed" }}>
        <colgroup>
          <col style={{ width: "36px" }} />
          <col style={{ width: "170px" }} />
          <col style={{ width: "110px" }} />
          <col style={{ width: "150px" }} />
          <col style={{ width: "110px" }} />
          <col style={{ width: "100px" }} />
          <col style={{ width: "90px" }} />
          <col style={{ width: "80px" }} />
        </colgroup>
        <thead>
          <tr className="border-b border-slate-100 bg-[#f5f7f8]">
            <th className="px-2 py-2.5" />
            <th className="px-4 py-2.5 text-left text-[11px] font-medium text-slate-400 uppercase tracking-wide">Order no.</th>
            <th className="px-4 py-2.5 text-left text-[11px] font-medium text-slate-400 uppercase tracking-wide">Date</th>
            <th className="px-4 py-2.5 text-left text-[11px] font-medium text-slate-400 uppercase tracking-wide">Items</th>
            <th className="px-4 py-2.5 text-left text-[11px] font-medium text-slate-400 uppercase tracking-wide">Total</th>
            <th className="px-4 py-2.5 text-left text-[11px] font-medium text-slate-400 uppercase tracking-wide">Payment</th>
            <th className="px-4 py-2.5 text-left text-[11px] font-medium text-slate-400 uppercase tracking-wide">Status</th>
            <th className="px-4 py-2.5 text-left text-[11px] font-medium text-slate-400 uppercase tracking-wide">View</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {loading ? (
            [...Array(4)].map((_, i) => <SkeletonRow key={i} />)
          ) : orders.length === 0 ? (
            <tr>
              <td colSpan={8} className="px-4 py-10 text-center">
                <div className="flex flex-col items-center gap-2">
                  <Package className="w-8 h-8 text-slate-300" />
                  <p className="text-sm text-slate-400">No orders yet</p>
                  <Link href="/products" className="text-xs text-primary hover:underline">Browse products</Link>
                </div>
              </td>
            </tr>
          ) : (
            orders.flatMap((order) => [
              <tr
                key={order.id}
                onClick={() => toggle(order.id)}
                className="hover:bg-[#f5f7f8] transition-colors cursor-pointer"
              >
                <td className="px-2 py-3.5">
                  <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${open.has(order.id) ? "rotate-180" : ""}`} />
                </td>
                <td className="px-4 py-3.5">
                  <span className="font-medium text-slate-800 text-xs break-words">
                    {order.orderNumber ?? `#${order.id.slice(-8).toUpperCase()}`}
                  </span>
                </td>
                <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">{orderDate(order)}</td>
                <td className="px-4 py-3.5"><ThumbStrip order={order} /></td>
                <td className="px-4 py-3.5 text-xs font-semibold text-slate-800 whitespace-nowrap">
                  ৳ {Number(order.totalAmount).toLocaleString("en-BD", { minimumFractionDigits: 0 })}
                </td>
                <td className="px-4 py-3.5"><PaymentBadge order={order} /></td>
                <td className="px-4 py-3.5"><StatusBadge status={order.status} /></td>
                <td className="px-4 py-3.5">
                  <Link
                    href={`/user-dashboard/orders/${order.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1.5 text-xs text-primary bg-primary/10 hover:bg-primary/20 px-2.5 py-1 rounded-lg transition-colors font-medium"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    View
                  </Link>
                </td>
              </tr>,
              open.has(order.id) && (
                <tr key={`${order.id}-detail`}>
                  <td colSpan={8} className="p-0">
                    <OrderDetail order={order} />
                  </td>
                </tr>
              ),
            ])
          )}
        </tbody>
      </table>
    </div>
  );

  // Mobile cards — tap to expand
  const mobileView = (
    <div className="block sm:hidden space-y-3">
      {loading ? (
        [...Array(4)].map((_, i) => (
          <div key={i} className="bg-white border border-slate-100 rounded-lg p-4 mb-3">
            <div className="h-4 bg-slate-100 rounded w-1/3 mb-2 animate-pulse" />
            <div className="h-3 bg-slate-100 rounded w-1/2 mb-1 animate-pulse" />
            <div className="h-3 bg-slate-100 rounded w-2/3 animate-pulse" />
          </div>
        ))
      ) : orders.length === 0 ? (
        <div className="bg-white border border-slate-100 rounded-lg p-8 text-center">
          <Package className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm text-slate-400">No orders yet</p>
          <Link href="/products" className="text-xs text-primary hover:underline">Browse products</Link>
        </div>
      ) : (
        orders.map((order) => (
          <div key={order.id} className="bg-white border border-slate-100 rounded-lg overflow-hidden">
            <button
              type="button"
              onClick={() => toggle(order.id)}
              className="w-full text-left p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-800 text-sm break-words">
                      {order.orderNumber ?? `#${order.id.slice(-8).toUpperCase()}`}
                    </span>
                    <StatusBadge status={order.status} />
                    <PaymentBadge order={order} />
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{orderDate(order)}</p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <ThumbStrip order={order} />
                  <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${open.has(order.id) ? "rotate-180" : ""}`} />
                </div>
              </div>
              <div className="flex items-center justify-between mt-3">
                <p className="text-sm font-semibold text-slate-800">
                  ৳ {Number(order.totalAmount).toLocaleString("en-BD", { minimumFractionDigits: 0 })}
                </p>
                <Link
                  href={`/user-dashboard/orders/${order.id}`}
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 text-xs text-primary bg-primary/10 hover:bg-primary/20 px-2.5 py-1 rounded-lg transition-colors font-medium"
                >
                  <Eye className="w-3.5 h-3.5" />
                  View
                </Link>
              </div>
            </button>
            {open.has(order.id) && <OrderDetail order={order} />}
          </div>
        ))
      )}
    </div>
  );

  return (
    <>
      {tableView}
      {mobileView}
    </>
  );
}
