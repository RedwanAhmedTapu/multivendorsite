"use client";

// Vendor order list — one row per VendorOrder (the vendor's slice of a master
// order). `md`+ renders a table with expandable item subsections; phones get
// cards with the same expand interaction. Rows come from GET /api/vendor-orders
// (scoped to the signed-in store by the backend). Expansion uses only the
// items already present in the list payload — no extra requests.

import { Fragment, useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ChevronDown,
  Truck,
  Package,
  AlertCircle,
  ShoppingBag,
  Loader2,
  ArrowRight,
  RefreshCw,
  SearchX,
} from "lucide-react";
import { toast } from "sonner";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
  FulfillmentStatusBadge,
  CourierStatusBadge,
} from "@/components/orders/OrderStatusBadge";
import {
  useUpdateVendorOrderStatusMutation,
  type Pagination,
  type VendorOrder,
  type OrderItem,
} from "@/features/vendorOrderApi";
import {
  formatTaka,
  formatPaymentMethod,
  rowNextAction,
  vendorActionError,
} from "@/lib/orders/vendor-order-actions";
import { CourierProviderBrand } from "@/components/courier/CourierProviderLogo";
import type { VendorOrderUiFilters } from "./useVendorOrderFilters";

// ── Helpers ──────────────────────────────────────────────────────────────────

function fmtDate(iso: string) {
  return new Intl.DateTimeFormat("en-BD", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

const orderRef = (o: VendorOrder) => `#${o.order.orderNumber || o.orderId.slice(-8).toUpperCase()}`;
const customerName = (o: VendorOrder) => o.order.user?.name || o.order.address?.receiverFullName || "Guest";
const latestCourier = (o: VendorOrder) => o.courierOrders?.[0] ?? o.courierOrder;

/** "Color: Red · Size: M" from the variant's attribute tree (already in payload). */
function variantLabel(item: OrderItem): string {
  return (item.variant.attributes ?? [])
    .map((a) => {
      const name = a.attributeValue?.attribute?.name;
      const value = a.attributeValue?.value;
      return name && value ? `${name}: ${value}` : null;
    })
    .filter(Boolean)
    .join(" · ");
}

// ── Next action ──────────────────────────────────────────────────────────────

function NextAction({ order, onOpen, block = false }: { order: VendorOrder; onOpen: () => void; block?: boolean }) {
  const [update, { isLoading }] = useUpdateVendorOrderStatusMutation();
  const action = rowNextAction(order);
  if (!action) return <span className="text-xs text-slate-400">—</span>;
  if (action.kind === "info") return <span className="text-xs font-medium text-slate-500">{action.text}</span>;

  const size = block ? "h-11 w-full px-3 text-sm" : "h-8 px-2.5 text-xs";
  if (action.kind === "open") {
    return (
      <Button
        type="button"
        variant="outline"
        onClick={(e) => {
          e.stopPropagation();
          onOpen();
        }}
        className={`${size} gap-1.5 border-sky-200 text-sky-700 hover:bg-sky-50`}
      >
        <Truck className="size-3.5" aria-hidden />
        {action.label}
      </Button>
    );
  }
  return (
    <Button
      type="button"
      variant="outline"
      disabled={isLoading}
      onClick={async (e) => {
        e.stopPropagation();
        try {
          await update({ vendorOrderId: order.id, status: action.to }).unwrap();
          toast.success(action.to === "PROCESSING" ? "Order marked as processing" : "Order marked as packed");
        } catch (err) {
          toast.error(vendorActionError(err, "Couldn't update the order status."));
        }
      }}
      className={`${size} gap-1.5 border-border-strong text-primary hover:bg-primary-tint`}
    >
      {isLoading ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <ArrowRight className="size-3.5" aria-hidden />}
      {action.label}
    </Button>
  );
}

// ── Expanded items subsection ────────────────────────────────────────────────

function OrderItemsDetail({ order }: { order: VendorOrder }) {
  const vendorTotal = Number(order.subtotal) + Number(order.shippingCost || 0);
  const courier = latestCourier(order);
  return (
    <div className="px-4 py-4 sm:px-6">
      <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
            Order items · {order.items.length} product{order.items.length === 1 ? "" : "s"}
          </p>
          <div className="flex items-center gap-2">
            {courier ? (
              <span className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <CourierProviderBrand
                  name={courier.courier_providers?.name}
                  displayName={courier.courier_providers?.displayName}
                  logo={courier.courier_providers?.logo}
                  size={16}
                />
                <span className="max-w-[110px] truncate">
                  {courier.courier_providers?.displayName || courier.courier_providers?.name || "Courier"}
                </span>
                <CourierStatusBadge status={courier.status} />
              </span>
            ) : null}
            <p className="font-mono text-[11px] font-semibold text-slate-500">{orderRef(order)}</p>
          </div>
        </div>
        {order.items.length === 0 ? (
          <p className="px-4 py-6 text-center text-xs text-slate-400">
            No item records for this order.
          </p>
        ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-[13px]">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                <th className="px-4 py-2">Product</th>
                <th className="px-3 py-2">Variant</th>
                <th className="px-3 py-2">SKU</th>
                <th className="px-3 py-2 text-right">Qty</th>
                <th className="px-3 py-2 text-right">Unit price</th>
                <th className="px-4 py-2 text-right">Line total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {order.items.map((item) => {
                const src = item.variant.product.images?.[0]?.url ?? item.variant.images?.[0]?.url;
                const variant = variantLabel(item);
                const delivered = item.deliveredQuantity ?? 0;
                const returned = item.returnedQuantity ?? 0;
                return (
                  <tr key={item.id} className="align-top">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                          {src ? (
                            <img src={src} alt="" className="size-full object-cover" />
                          ) : (
                            <Package className="size-4 text-slate-300" aria-hidden />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-800">{item.variant.product.name}</p>
                          {(delivered > 0 || returned > 0) && (
                            <div className="mt-0.5 flex flex-wrap gap-1">
                              {delivered > 0 && (
                                <span className="rounded border border-[#A7E3C7] bg-[#E9F8F0] px-1 py-px text-[10px] font-medium text-[#12805A]">
                                  Delivered {delivered}
                                </span>
                              )}
                              {returned > 0 && (
                                <span className="rounded border border-orange-200 bg-orange-50 px-1 py-px text-[10px] font-medium text-orange-700">
                                  Returned {returned}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      {variant ? (
                        <span className="text-xs text-slate-600">{variant}</span>
                      ) : (
                        <span className="text-xs text-slate-300">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs text-slate-500">{item.variant.sku || "—"}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">{item.quantity}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">
                      {formatTaka(item.price)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-[13px] font-semibold tabular-nums text-slate-900">
                      {formatTaka(Number(item.price) * item.quantity)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        )}

        {/* Vendor financial summary — VendorOrder-scoped amounts only.
            The master Order.totalAmount covers ALL vendors and is never shown here. */}
        <div className="border-t border-slate-100 bg-slate-50/50 px-4 py-3 sm:px-5">
          <dl className="ml-auto max-w-[280px] space-y-1.5 text-[13px]">
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">Your items subtotal</dt>
              <dd className="font-mono tabular-nums text-slate-700">{formatTaka(order.subtotal)}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">Shipping</dt>
              <dd className="font-mono tabular-nums text-slate-700">{formatTaka(order.shippingCost)}</dd>
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 pt-1.5">
              <dt className="font-semibold text-slate-700">Your order total</dt>
              <dd className="font-mono text-sm font-bold tabular-nums text-slate-900">{formatTaka(vendorTotal)}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}

// ── Item thumbnails (list cell) ──────────────────────────────────────────────

function ItemThumbs({ order, hideThumbsBelowLg = false }: { order: VendorOrder; hideThumbsBelowLg?: boolean }) {
  return (
    <div className="flex items-center gap-1.5 overflow-hidden">
      <div className={`flex shrink-0 -space-x-1 ${hideThumbsBelowLg ? "max-lg:hidden" : ""}`}>
        {order.items.slice(0, 3).map((item) => {
          const src = item.variant.product.images?.[0]?.url ?? item.variant.images?.[0]?.url;
          return (
            <div key={item.id} className="flex size-6 items-center justify-center overflow-hidden rounded-md border-2 border-white bg-slate-100">
              {src ? <img src={src} alt="" className="size-full object-cover" /> : <Package className="size-3 text-slate-300" aria-hidden />}
            </div>
          );
        })}
      </div>
      <span className="truncate text-[11px] text-slate-500">
        {order.items.length} item{order.items.length === 1 ? "" : "s"}
      </span>
    </div>
  );
}

// ── Expand chevron ───────────────────────────────────────────────────────────

function ExpandButton({
  expanded,
  onToggle,
  label,
}: {
  expanded: boolean;
  onToggle: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      aria-expanded={expanded}
      aria-label={expanded ? `Collapse ${label}` : `Expand ${label}`}
      className="grid size-11 place-items-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 sm:size-8"
    >
      <ChevronDown
        className={`size-4 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}
        aria-hidden
      />
    </button>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

interface Props {
  orders: VendorOrder[];
  pagination: Pagination | undefined;
  isLoading: boolean;
  isError: boolean;
  filters: VendorOrderUiFilters;
  setFilter: <K extends keyof VendorOrderUiFilters>(key: K, value: VendorOrderUiFilters[K]) => void;
  onViewOrder: (order: VendorOrder) => void;
  onRetry?: () => void;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
}

const COLUMN_COUNT = 9;

export function VendorOrdersTable({ orders, pagination, isLoading, isError, filters, setFilter, onViewOrder, onRetry, hasActiveFilters, onClearFilters }: Props) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const toggleExpanded = (id: string) =>
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const totalPages = Math.max(1, pagination?.totalPages ?? 1);
  const currentPage = pagination?.page ?? 1;

  const state = isLoading ? (
    <div className="space-y-3 p-4" role="status" aria-busy="true" aria-label="Loading orders">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-100" />
      ))}
    </div>
  ) : isError ? (
    <div role="alert" className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <AlertCircle className="size-8 text-red-400" aria-hidden />
      <p className="text-sm font-medium text-slate-700">Couldn&apos;t load your orders.</p>
      {onRetry ? (
        <Button type="button" variant="outline" onClick={onRetry} className="h-11 gap-2 sm:h-9">
          <RefreshCw className="size-4" aria-hidden />
          Try again
        </Button>
      ) : null}
    </div>
  ) : orders.length === 0 ? (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center text-slate-400">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-slate-50 ring-1 ring-slate-100">
        {hasActiveFilters ? <SearchX className="size-5 text-slate-400" aria-hidden /> : <ShoppingBag className="size-5 text-slate-400" aria-hidden />}
      </span>
      <p className="mt-1 text-sm font-semibold text-slate-700">
        {hasActiveFilters ? "No orders match your filters" : "No orders yet"}
      </p>
      <p className="text-xs">
        {hasActiveFilters
          ? "Try a different search or clear the filters."
          : "Orders from customers will appear here."}
      </p>
      {hasActiveFilters && onClearFilters ? (
        <Button type="button" variant="outline" onClick={onClearFilters} className="mt-2 h-9 gap-2">
          <RefreshCw className="size-4" aria-hidden />
          Clear filters
        </Button>
      ) : onRetry ? (
        <Button type="button" variant="outline" onClick={onRetry} className="mt-2 h-9 gap-2">
          <RefreshCw className="size-4" aria-hidden />
          Refresh
        </Button>
      ) : null}
    </div>
  ) : null;

  return (
    <div className="relative overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] [&_[data-slot=table-cell]]:py-2 [&_[data-slot=table-head]]:h-9">
      {state ?? (
        <>
          {/* Phones / small tablets: cards with the same expand interaction */}
          <ul className="divide-y divide-slate-100 md:hidden">
            {orders.map((order) => {
              const courier = latestCourier(order);
              const expanded = expandedIds.has(order.id);
              return (
                <li key={order.id} className={expanded ? "bg-slate-50/50" : ""}>
                  <div className="flex items-start gap-1 p-4">
                    <ExpandButton expanded={expanded} onToggle={() => toggleExpanded(order.id)} label={orderRef(order)} />
                    <button
                      type="button"
                      onClick={() => onViewOrder(order)}
                      className="min-w-0 flex-1 rounded-xl text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:bg-slate-50/70"
                      aria-label={`Open order ${orderRef(order)}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="break-all font-mono text-sm font-bold text-slate-800">{orderRef(order)}</p>
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            {customerName(order)} · {fmtDate(order.createdAt)}
                          </p>
                        </div>
                        <p className="shrink-0 font-mono text-sm font-bold text-slate-900">{formatTaka(order.subtotal)}</p>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <OrderStatusBadge status={order.status} />
                        <PaymentStatusBadge status={order.order.paymentStatus} />
                        {formatPaymentMethod(order.order.paymentmethod) && (
                          <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                            {formatPaymentMethod(order.order.paymentmethod)}
                          </span>
                        )}
                        {courier ? <CourierStatusBadge status={courier.status} /> : null}
                      </div>
                      <div className="mt-2">
                        <ItemThumbs order={order} />
                      </div>
                    </button>
                  </div>
                  <div className="px-4 pb-4 pl-[60px]">
                    <NextAction order={order} onOpen={() => onViewOrder(order)} block />
                  </div>
                  {expanded && (
                    <div className="border-t border-slate-100">
                      <OrderItemsDetail order={order} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {/* md and up: table with expandable item rows. Courier details live
              in the expanded section; the order number opens the detail drawer.
              The shadcn Table already provides the overflow-x-auto wrapper. */}
          <div className="hidden md:block">
            <Table className="w-full min-w-[600px] table-fixed">
              <TableHeader>
                <TableRow className="border-b border-slate-100 bg-slate-50/80 hover:bg-slate-50">
                  <TableHead className="w-11 pl-4" aria-label="Expand" />
                  {([
                    ["Order", "w-[10%]"],
                    ["Customer", "w-[12%]"],
                    ["Items", "w-[8%] lg:w-[12%]"],
                    ["Order value", "w-[10%] lg:w-[11%]"],
                    ["Payment", "hidden w-[11%] xl:table-cell"],
                    ["Status", "w-[22%] xl:w-[10%]"],
                    ["Fulfillment", "hidden w-[9%] xl:table-cell"],
                    ["Next action", ""],
                  ] as const).map(([h, cls], i) => (
                    <TableHead
                      key={i}
                      className={`text-[11px] font-semibold uppercase tracking-wide text-slate-500 ${cls}`}
                    >
                      {h}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((order) => {
                  const expanded = expandedIds.has(order.id);
                  return (
                    <Fragment key={order.id}>
                      <TableRow
                        className={`cursor-pointer transition-colors ${expanded ? "bg-primary-tint/40 hover:bg-primary-tint/50" : "hover:bg-slate-50/80"}`}
                        onClick={() => toggleExpanded(order.id)}
                        aria-expanded={expanded}
                      >
                        <TableCell className="w-11 pl-4" onClick={(e) => e.stopPropagation()}>
                          <ExpandButton expanded={expanded} onToggle={() => toggleExpanded(order.id)} label={orderRef(order)} />
                        </TableCell>
                        <TableCell>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onViewOrder(order);
                            }}
                            className="block max-w-full truncate rounded text-left font-mono text-sm font-bold text-slate-800 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                          >
                            {orderRef(order)}
                          </button>
                          <p className="truncate text-[11px] text-slate-400">{fmtDate(order.createdAt)}</p>
                        </TableCell>
                        <TableCell className="overflow-hidden">
                          <p className="truncate text-sm font-medium text-slate-700">{customerName(order)}</p>
                          <p className="truncate text-[11px] text-slate-400">{order.order.address?.phone || order.order.user?.phone || "—"}</p>
                        </TableCell>
                        <TableCell>
                          <ItemThumbs order={order} hideThumbsBelowLg />
                        </TableCell>
                        <TableCell className="overflow-hidden">
                          <p className="font-mono text-sm font-bold tabular-nums text-slate-900">{formatTaka(order.subtotal)}</p>
                          {Number(order.shippingCost) > 0 ? <p className="hidden truncate text-[11px] text-slate-400 lg:block">+{formatTaka(order.shippingCost)} shipping</p> : null}
                        </TableCell>
                        <TableCell className="hidden xl:table-cell">
                          <div className="space-y-1">
                            <PaymentStatusBadge status={order.order.paymentStatus} />
                            {formatPaymentMethod(order.order.paymentmethod) && (
                              <p className="truncate text-[11px] text-slate-400">{formatPaymentMethod(order.order.paymentmethod)}</p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="overflow-hidden">
                          <OrderStatusBadge status={order.status} />
                          {/* Below xl the Payment column is hidden — keep payment
                              status visible inside the Status cell. */}
                          <div className="mt-1 space-y-0.5 xl:hidden">
                            <PaymentStatusBadge status={order.order.paymentStatus} />
                            {formatPaymentMethod(order.order.paymentmethod) && (
                              <p className="truncate text-[10px] text-slate-400">{formatPaymentMethod(order.order.paymentmethod)}</p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="hidden xl:table-cell">
                          <FulfillmentStatusBadge status={order.fulfillmentStatus} />
                        </TableCell>
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <NextAction order={order} onOpen={() => onViewOrder(order)} />
                        </TableCell>
                      </TableRow>
                      {expanded && (
                        <TableRow className="hover:bg-transparent">
                          <TableCell colSpan={COLUMN_COUNT} className="whitespace-normal border-b border-slate-100 bg-slate-50/60 p-0">
                            <OrderItemsDetail order={order} />
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      {pagination && pagination.total > 0 ? (
        <nav aria-label="Pagination" className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <p className="text-xs text-slate-500">
            Showing{" "}
            <span className="font-semibold text-slate-700">
              {(currentPage - 1) * filters.limit + 1}–{Math.min(currentPage * filters.limit, pagination.total)}
            </span>{" "}
            of <span className="font-semibold text-slate-700">{pagination.total.toLocaleString()}</span> orders
          </p>
          <div className="flex items-center justify-between gap-1 sm:justify-end">
            <Button variant="outline" size="sm" className="hidden size-8 p-0 sm:inline-flex" aria-label="First page" disabled={currentPage <= 1} onClick={() => setFilter("page", 1)}>
              <ChevronsLeft className="size-3.5" aria-hidden />
            </Button>
            <Button variant="outline" size="sm" className="h-11 gap-1 px-3 sm:size-8 sm:p-0" aria-label="Previous page" disabled={currentPage <= 1} onClick={() => setFilter("page", currentPage - 1)}>
              <ChevronLeft className="size-3.5" aria-hidden />
              <span className="sm:sr-only">Previous</span>
            </Button>
            <span className="px-2 text-xs text-slate-600 sm:hidden">
              Page {currentPage} of {totalPages}
            </span>
            <div className="mx-1 hidden items-center gap-1 sm:flex">
              {Array.from({ length: Math.min(5, totalPages) }).map((_, i) => {
                let page: number;
                if (totalPages <= 5 || currentPage <= 3) page = i + 1;
                else if (currentPage >= totalPages - 2) page = totalPages - 4 + i;
                else page = currentPage - 2 + i;
                return (
                  <Button
                    key={page}
                    variant={page === currentPage ? "default" : "outline"}
                    size="sm"
                    aria-current={page === currentPage ? "page" : undefined}
                    className={`size-8 p-0 text-xs tabular-nums ${page === currentPage ? "border-primary bg-primary text-white hover:bg-primary" : ""}`}
                    onClick={() => setFilter("page", page)}
                  >
                    {page}
                  </Button>
                );
              })}
            </div>
            <Button variant="outline" size="sm" className="h-11 gap-1 px-3 sm:size-8 sm:p-0" aria-label="Next page" disabled={currentPage >= totalPages} onClick={() => setFilter("page", currentPage + 1)}>
              <span className="sm:sr-only">Next</span>
              <ChevronRight className="size-3.5" aria-hidden />
            </Button>
            <Button variant="outline" size="sm" className="hidden size-8 p-0 sm:inline-flex" aria-label="Last page" disabled={currentPage >= totalPages} onClick={() => setFilter("page", totalPages)}>
              <ChevronsRight className="size-3.5" aria-hidden />
            </Button>
          </div>
        </nav>
      ) : null}
    </div>
  );
}
