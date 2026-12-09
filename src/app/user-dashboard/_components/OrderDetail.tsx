"use client";

import Image from "next/image";
import Link from "next/link";
import { Package } from "lucide-react";
import type { OrderSummary, OrderItem, VendorOrderSummary } from "@/features/userorderApi";

const money = (v: number | string | null | undefined) =>
  `৳ ${Number(v ?? 0).toLocaleString("en-BD", { minimumFractionDigits: 0 })}`;

const METHOD_LABEL: Record<string, string> = {
  COD: "Cash on delivery",
  SSLCommerz: "SSLCommerz",
  bKash: "bKash",
  Nagad: "Nagad",
  Rocket: "Rocket",
  COD_ON_DELIVERY: "Cash on delivery",
};

function methodLabel(m?: string | null) {
  if (!m) return "—";
  return METHOD_LABEL[m] ?? m;
}

/** Paid = sum of payments the server recorded as received; due = remainder. */
export function orderPaidDue(order: OrderSummary) {
  const paid = (order.payments ?? [])
    .filter((p) => p.status === "PAID" || p.status === "PARTIALLY_REFUNDED")
    .reduce((s, p) => s + Number(p.amount), 0);
  const total = Number(order.totalAmount ?? 0);
  return { paid, due: Math.max(0, total - paid) };
}

function ItemRow({ item, shop }: { item: OrderItem; shop: string }) {
  const img = item.variant?.images?.[0]?.url ?? null;
  const unit = Number(item.price);
  const list = item.listPrice != null ? Number(item.listPrice) : null;
  const hasDiscount = list != null && list > unit;
  const lineTotal = unit * item.quantity;

  return (
    <div className="flex items-center gap-3 py-2.5">
      <div className="w-11 h-11 rounded-lg border border-slate-200 bg-slate-50 overflow-hidden flex-shrink-0">
        {img ? (
          <Image src={img} alt={item.variant?.product?.name ?? "Product"} width={44} height={44} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Package className="w-4 h-4 text-slate-300" />
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-slate-800 truncate">
          {item.variant?.product?.slug ? (
            <Link href={`/products/${item.variant.product.slug}`} className="hover:text-primary">{item.variant.product.name}</Link>
          ) : (
            item.variant?.product?.name ?? "Product"
          )}
        </p>
        <p className="text-xs text-slate-400 truncate">
          {[item.variant?.name, shop].filter(Boolean).join(" · ")}
        </p>
      </div>
      <div className="text-right flex-shrink-0">
        <p className="text-sm text-slate-700 whitespace-nowrap">
          {hasDiscount && <span className="text-slate-400 line-through mr-1.5 text-xs">{money(list)}</span>}
          {money(unit)}
          <span className="text-slate-400"> × {item.quantity}</span>
        </p>
        <p className="text-sm font-semibold text-slate-800 whitespace-nowrap">{money(lineTotal)}</p>
      </div>
    </div>
  );
}

/** Expanded order body: per-item lines grouped by shop + saved order summary. */
export function OrderDetail({ order }: { order: OrderSummary }) {
  const { paid, due } = orderPaidDue(order);
  const discount = Number(order.discountAmount ?? 0);

  return (
    <div className="bg-slate-50/60 px-4 sm:px-6 py-4">
      <div className="space-y-4">
        {(order.vendorOrders as VendorOrderSummary[]).map((vo) => (
          <div key={vo.id}>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">
              {vo.vendor?.storeName ?? "Shop"}
            </p>
            <div className="divide-y divide-slate-100">
              {vo.items.map((item) => (
                <ItemRow key={item.id} item={item} shop={vo.vendor?.storeName ?? ""} />
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 max-w-xs ml-auto space-y-1.5 text-sm">
        <div className="flex justify-between">
          <span className="text-slate-500">Subtotal</span>
          <span className="text-slate-800">{money(order.subtotal)}</span>
        </div>
        {discount > 0 && (
          <div className="flex justify-between">
            <span className="text-slate-500">Discount</span>
            <span className="text-green-600">− {money(discount)}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span className="text-slate-500">Delivery charge</span>
          <span className="text-slate-800">{money(order.shippingCost)}</span>
        </div>
        <div className="flex justify-between border-t border-dashed border-slate-200 pt-1.5 font-semibold">
          <span className="text-slate-800">Grand total</span>
          <span className="text-slate-900">{money(order.totalAmount)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Paid</span>
          <span className="text-green-600">{money(paid)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Due</span>
          <span className={due > 0 ? "text-amber-600 font-medium" : "text-slate-800"}>{money(due)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Payment method</span>
          <span className="text-slate-800">{methodLabel(order.paymentmethod)}</span>
        </div>
      </div>
    </div>
  );
}
