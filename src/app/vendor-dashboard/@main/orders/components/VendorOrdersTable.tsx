"use client";

// Vendor order list — one row per VendorOrder (the vendor's slice of a master
// order). `md`+ renders a table with expandable item subsections; phones get
// cards with the same expand interaction. Rows come from GET /api/vendor-orders
// (scoped to the signed-in store by the backend). Expansion uses only the
// items already present in the list payload — no extra requests.

import { Fragment, useState } from "react";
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
import { useNow } from "@/lib/orders/use-now";
import { SortableTh, useColumnVisibility, ColumnChooser } from "@/components/orders/table-kit";
import { Select } from "@/components/orders/ui";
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

/** Compact remaining-time label for the acceptance deadline (P1-1). */
function acceptanceRemaining(iso: string, now: number): string {
  const ms = new Date(iso).getTime() - now;
  if (Number.isNaN(ms)) return "";
  if (ms <= 0) return "expired";
  const h = Math.floor(ms / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  return h > 0 ? `${h}h ${m}m left` : `${m}m left`;
}
const customerName = (o: VendorOrder) => o.order.user?.name || o.order.address?.receiverFullName || "Guest";
const latestCourier = (o: VendorOrder) => o.courierOrders?.[0] ?? o.courierOrder;

/** Subtle zebra striping for desktop rows (expanded rows keep their tint). */
const altRowBg = (i: number) =>
  i % 2 === 1 ? "bg-slate-50/60 hover:bg-slate-100/70" : "bg-white hover:bg-slate-50/80";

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

// ── Button primitives ─────────────────────────────────────────────────────────

const btnOutline = "inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-2.5 text-[12px] font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 transition-colors";
const btnPrimary = "inline-flex items-center justify-center rounded-md bg-primary px-2.5 text-[12px] font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50 transition-colors";

// ── Next action ──────────────────────────────────────────────────────────────

function NextAction({ order, onOpen, block = false }: { order: VendorOrder; onOpen: () => void; block?: boolean }) {
  const [update, { isLoading }] = useUpdateVendorOrderStatusMutation();
  const action = rowNextAction(order);
  if (!action) return <span className="text-[12px] text-slate-400">—</span>;
  if (action.kind === "info") return <span className="text-[12px] font-medium text-slate-500">{action.text}</span>;

  const size = block ? "h-11 w-full" : "h-8";
  if (action.kind === "open") {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpen();
        }}
        className={`${btnOutline} ${size} gap-1.5 border-sky-200 text-sky-700 hover:bg-sky-50`}
      >
        <Truck className="h-3.5 w-3.5" aria-hidden />
        {action.label}
      </button>
    );
  }
  return (
    <button
      type="button"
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
      className={`${btnOutline} ${size} gap-1.5 border-border-strong text-primary hover:bg-primary-tint`}
    >
      {isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <ArrowRight className="h-3.5 w-3.5" aria-hidden />}
      {action.label}
    </button>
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
                <tr className="border-b border-slate-100">
                  <th className="h-10 px-4 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">Product</th>
                  <th className="h-10 px-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">Variant</th>
                  <th className="h-10 px-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">SKU</th>
                  <th className="h-10 px-3 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">Qty</th>
                  <th className="h-10 px-3 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">Unit price</th>
                  <th className="h-10 px-4 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">Line total</th>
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
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                            {src ? (
                              <img src={src} alt="" className="h-full w-full object-cover" />
                            ) : (
                              <Package className="h-4 w-4 text-slate-300" aria-hidden />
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

        {/* Vendor financial summary — VendorOrder-scoped amounts only. */}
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
            <div key={item.id} className="flex h-6 w-6 items-center justify-center overflow-hidden rounded-md border-2 border-white bg-slate-100">
              {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : <Package className="h-3 w-3 text-slate-300" aria-hidden />}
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

function ExpandButton({ expanded, onToggle, label }: { expanded: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      aria-expanded={expanded}
      aria-label={expanded ? `Collapse ${label}` : `Expand ${label}`}
      className="grid h-11 w-11 place-items-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 sm:h-8 sm:w-8"
    >
      <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`} aria-hidden />
    </button>
  );
}

// ── Pagination button ─────────────────────────────────────────────────────────

function PgBtn({
  children,
  disabled,
  active,
  onClick,
  label,
}: {
  children: React.ReactNode;
  disabled?: boolean;
  active?: boolean;
  onClick: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-md border text-[12px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50
        ${active
          ? "border-primary bg-primary text-white hover:bg-primary-hover"
          : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
        }`}
    >
      {children}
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

// Column visibility — chooser covers data columns only; the expand chevron
// and Next-action column are always rendered.
const TABLE_COLUMNS = [
  { id: "order", label: "Order", sortField: "createdAt" as const, headClass: "w-[10%]" },
  { id: "customer", label: "Customer", headClass: "w-[12%]" },
  { id: "items", label: "Items", headClass: "w-[8%] lg:w-[12%]" },
  { id: "amount", label: "Order value", sortField: "subtotal" as const, headClass: "w-[10%] lg:w-[11%]" },
  { id: "payment", label: "Payment", headClass: "hidden w-[11%] xl:table-cell" },
  { id: "status", label: "Status", headClass: "w-[22%] xl:w-[10%]" },
  { id: "fulfillment", label: "Fulfillment", headClass: "hidden w-[9%] xl:table-cell" },
];
const COLUMN_PREFS = TABLE_COLUMNS.map(({ id, label }) => ({ id, label }));

export function VendorOrdersTable({ orders, pagination, isLoading, isError, filters, setFilter, onViewOrder, onRetry, hasActiveFilters, onClearFilters }: Props) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const colvis = useColumnVisibility("vendor-orders", COLUMN_PREFS);
  // Re-render countdown chips on a 30s tick (cleaned up on unmount).
  const now = useNow(30_000);

  const handleSort = (field: string) => {
    if (filters.sortBy === field) {
      setFilter("sortOrder", filters.sortOrder === "asc" ? "desc" : "asc");
    } else {
      setFilter("sortBy", field as VendorOrderUiFilters["sortBy"]);
      setFilter("sortOrder", "desc");
    }
  };

  const visibleColumns = TABLE_COLUMNS.filter((c) => colvis.isVisible(c.id));
  // expand chevron + visible data columns + next action
  const colSpan = visibleColumns.length + 2;
  const toggleExpanded = (id: string) =>
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const totalPages = Math.max(1, pagination?.totalPages ?? 1);
  const currentPage = pagination?.page ?? 1;

  if (isLoading) {
    return (
      <div className="relative overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="space-y-3 p-4" role="status" aria-busy="true" aria-label="Loading orders">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="relative overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div role="alert" className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
          <AlertCircle className="h-8 w-8 text-red-400" aria-hidden />
          <p className="text-sm font-medium text-slate-700">Couldn&apos;t load your orders.</p>
          {onRetry ? (
            <button type="button" onClick={onRetry} className={`${btnOutline} h-9 gap-2`}>
              <RefreshCw className="h-4 w-4" aria-hidden />
              Try again
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="relative overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center text-slate-400">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-50 ring-1 ring-slate-100">
            {hasActiveFilters ? <SearchX className="h-5 w-5 text-slate-400" aria-hidden /> : <ShoppingBag className="h-5 w-5 text-slate-400" aria-hidden />}
          </span>
          <p className="mt-1 text-sm font-semibold text-slate-700">
            {hasActiveFilters ? "No orders match your filters" : "No orders yet"}
          </p>
          <p className="text-xs">
            {hasActiveFilters
              ? filters.acceptanceStatus && !filters.search && !filters.status && !filters.fulfillmentStatus && !filters.dateFrom && !filters.dateTo
                ? `No orders with acceptance status “${filters.acceptanceStatus.toLowerCase()}”.`
                : "Try a different search or clear the filters."
              : "Orders from customers will appear here."}
          </p>
          {hasActiveFilters && onClearFilters ? (
            <button type="button" onClick={onClearFilters} className={`${btnOutline} mt-2 h-9 gap-2`}>
              <RefreshCw className="h-4 w-4" aria-hidden />
              Clear filters
            </button>
          ) : onRetry ? (
            <button type="button" onClick={onRetry} className={`${btnOutline} mt-2 h-9 gap-2`}>
              <RefreshCw className="h-4 w-4" aria-hidden />
              Refresh
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-white">
      {/* Table toolbar — column visibility (desktop table; mobile cards unaffected) */}
      <div className="hidden items-center justify-between gap-2 border-b border-slate-100 px-3 py-1.5 md:flex">
        <p className="text-[11px] text-slate-500">
          {colvis.visibleCount} of {TABLE_COLUMNS.length} columns
        </p>
        <ColumnChooser
          columns={COLUMN_PREFS}
          isVisible={colvis.isVisible}
          onToggle={colvis.toggle}
          onShowAll={colvis.showAll}
          onReset={colvis.reset}
          visibleCount={colvis.visibleCount}
        />
      </div>

      {/* Phones / small tablets: cards */}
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
                    {order.acceptanceStatus === "PENDING" && order.status === "CONFIRMED" && (
                      <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                        Awaiting response{order.acceptanceDeadlineAt ? ` · ${acceptanceRemaining(order.acceptanceDeadlineAt, now)}` : ""}
                      </span>
                    )}
                    {order.acceptanceStatus === "REJECTED" && (
                      <span className="rounded border border-red-300 bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">Rejected</span>
                    )}
                    {order.acceptanceStatus === "EXPIRED" && (
                      <span className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">Expired</span>
                    )}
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

      {/* md and up: table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full min-w-[600px] table-fixed text-[13px]">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/80">
              <th className="h-10 w-11 pl-4" aria-label="Expand" />
              {visibleColumns.map((c) => (
                <SortableTh
                  key={c.id}
                  label={c.label}
                  field={c.sortField ?? c.id}
                  sortBy={filters.sortBy}
                  sortOrder={filters.sortOrder}
                  onSort={c.sortField ? handleSort : undefined}
                  className={`${c.headClass} px-3`}
                />
              ))}
              <th className="h-10 px-3 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">Next action</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order, rowIdx) => {
              const expanded = expandedIds.has(order.id);
              const rowBg = expanded
                ? "bg-primary-tint/40 hover:bg-primary-tint/50"
                : altRowBg(rowIdx);
              return (
                <Fragment key={order.id}>
                  <tr
                    className={`cursor-pointer border-b border-slate-100 transition-colors ${rowBg}`}
                    onClick={() => onViewOrder(order)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onViewOrder(order);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    aria-label={`Open order ${orderRef(order)}`}
                  >
                    <td className="w-11 pl-4" onClick={(e) => e.stopPropagation()}>
                      <ExpandButton expanded={expanded} onToggle={() => toggleExpanded(order.id)} label={orderRef(order)} />
                    </td>
                    {colvis.isVisible("order") && (
                    <td className="px-3 py-2">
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
                    </td>
                    )}
                    {colvis.isVisible("customer") && (
                    <td className="overflow-hidden px-3 py-2">
                      <p className="truncate text-sm font-medium text-slate-700">{customerName(order)}</p>
                      <p className="truncate text-[11px] text-slate-400">{order.order.address?.phone || order.order.user?.phone || "—"}</p>
                    </td>
                    )}
                    {colvis.isVisible("items") && (
                    <td className="px-3 py-2">
                      <ItemThumbs order={order} hideThumbsBelowLg />
                    </td>
                    )}
                    {colvis.isVisible("amount") && (
                    <td className="overflow-hidden px-3 py-2">
                      <p className="font-mono text-sm font-bold tabular-nums text-slate-900">{formatTaka(order.subtotal)}</p>
                      {Number(order.shippingCost) > 0 ? <p className="hidden truncate text-[11px] text-slate-400 lg:block">+{formatTaka(order.shippingCost)} shipping</p> : null}
                    </td>
                    )}
                    {colvis.isVisible("payment") && (
                    <td className="hidden px-3 py-2 xl:table-cell">
                      <div className="space-y-1">
                        <PaymentStatusBadge status={order.order.paymentStatus} />
                        {formatPaymentMethod(order.order.paymentmethod) && (
                          <p className="truncate text-[11px] text-slate-400">{formatPaymentMethod(order.order.paymentmethod)}</p>
                        )}
                      </div>
                    </td>
                    )}
                    {colvis.isVisible("status") && (
                    <td className="overflow-hidden px-3 py-2">
                      <OrderStatusBadge status={order.status} />
                      {order.acceptanceStatus === "PENDING" && order.status === "CONFIRMED" && (
                        <p className="mt-0.5 text-[10px] font-semibold text-amber-600">
                          Awaiting response{order.acceptanceDeadlineAt ? ` · ${acceptanceRemaining(order.acceptanceDeadlineAt, now)}` : ""}
                        </p>
                      )}
                      {order.acceptanceStatus === "REJECTED" && (
                        <p className="mt-0.5 text-[10px] font-semibold text-red-600">Rejected — under review</p>
                      )}
                      {order.acceptanceStatus === "EXPIRED" && (
                        <p className="mt-0.5 text-[10px] font-semibold text-slate-500">Expired — under review</p>
                      )}
                      <div className="mt-1 space-y-0.5 xl:hidden">
                        <PaymentStatusBadge status={order.order.paymentStatus} />
                        {formatPaymentMethod(order.order.paymentmethod) && (
                          <p className="truncate text-[10px] text-slate-400">{formatPaymentMethod(order.order.paymentmethod)}</p>
                        )}
                      </div>
                    </td>
                    )}
                    {colvis.isVisible("fulfillment") && (
                    <td className="hidden px-3 py-2 xl:table-cell">
                      <FulfillmentStatusBadge status={order.fulfillmentStatus} />
                    </td>
                    )}
                    <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                      <NextAction order={order} onOpen={() => onViewOrder(order)} />
                    </td>
                  </tr>
                  {expanded && (
                    <tr className="border-b border-slate-100">
                      <td colSpan={colSpan} className="whitespace-normal bg-slate-50/60 p-0">
                        <OrderItemsDetail order={order} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {pagination && pagination.total > 0 ? (
        <nav aria-label="Pagination" className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-center gap-3">
            <p className="text-xs text-slate-500">
              Showing{" "}
              <span className="font-semibold text-slate-700">
                {(currentPage - 1) * filters.limit + 1}–{Math.min(currentPage * filters.limit, pagination.total)}
              </span>{" "}
              of <span className="font-semibold text-slate-700">{pagination.total.toLocaleString()}</span> orders
            </p>
            <label className="flex items-center gap-1 text-[11px] text-slate-500">
              Rows
              <Select
                value={filters.limit}
                onChange={(e) => setFilter("limit", Number(e.target.value))}
                className="!h-7 !w-auto !py-0 !pl-2 !pr-6 text-[11px]"
                aria-label="Rows per page"
              >
                {[10, 20, 50].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </Select>
            </label>
          </div>
          <div className="flex items-center justify-between gap-1 sm:justify-end">
            <PgBtn label="First page" disabled={currentPage <= 1} onClick={() => setFilter("page", 1)}>
              <ChevronsLeft className="h-3.5 w-3.5" aria-hidden />
            </PgBtn>
            <PgBtn label="Previous page" disabled={currentPage <= 1} onClick={() => setFilter("page", currentPage - 1)}>
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden />
            </PgBtn>
            {Array.from({ length: Math.min(5, totalPages) }).map((_, i) => {
              let page: number;
              if (totalPages <= 5 || currentPage <= 3) page = i + 1;
              else if (currentPage >= totalPages - 2) page = totalPages - 4 + i;
              else page = currentPage - 2 + i;
              return (
                <PgBtn key={page} active={page === currentPage} onClick={() => setFilter("page", page)}>
                  {page}
                </PgBtn>
              );
            })}
            <PgBtn label="Next page" disabled={currentPage >= totalPages} onClick={() => setFilter("page", currentPage + 1)}>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden />
            </PgBtn>
            <PgBtn label="Last page" disabled={currentPage >= totalPages} onClick={() => setFilter("page", totalPages)}>
              <ChevronsRight className="h-3.5 w-3.5" aria-hidden />
            </PgBtn>
          </div>
        </nav>
      ) : null}
    </div>
  );
}
