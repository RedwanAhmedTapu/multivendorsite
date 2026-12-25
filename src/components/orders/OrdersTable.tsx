"use client";

import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Eye,
  Store,
  Truck,
  Package,
  AlertCircle,
  ShoppingBag,
  Copy,
  Check,
} from "lucide-react";
import { toast } from "sonner";
import {
  useBulkAdminOrdersMutation,
  type AdminOrder,
  type Pagination,
  type BulkOrderActionResult,
  type BulkOrderActionResponse,
} from "@/features/adminOrderApi";
import type { OrderFilters } from "./useOrderFilters";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
  FulfillmentStatusBadge,
  CourierStatusBadge,
  RiskBandBadge,
  resolveRiskBand,
} from "./OrderStatusBadge";
import { Btn, Checkbox, Textarea, Modal, Select } from "./ui";
import { SortableTh, useColumnVisibility, ColumnChooser, type SortDir } from "./table-kit";

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-BD", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

function formatCurrency(amount: number | string) {
  const n = typeof amount === "string" ? Number(amount) : amount;
  return `৳${n.toLocaleString("en-BD", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function itemCount(vendorOrders: AdminOrder["vendorOrders"]) {
  return vendorOrders.reduce((acc, vo) => acc + (vo.items?.length ?? 0), 0);
}

// ── Sub-components ────────────────────────────────────────────────────────────

function VendorSummary({ vendorOrders }: { vendorOrders: AdminOrder["vendorOrders"] }) {
  return (
    <span className="text-[11px] text-slate-500 whitespace-nowrap">
      {vendorOrders.length} vendor{vendorOrders.length === 1 ? "" : "s"} · {itemCount(vendorOrders)} items
    </span>
  );
}

// P1-1: flag master orders that have vendor legs awaiting or flagged for
// acceptance review. Rendered under the status badge (desktop + mobile).
function AcceptanceFlag({ vendorOrders }: { vendorOrders: AdminOrder["vendorOrders"] }) {
  const pending = vendorOrders.filter(
    (vo) => vo.status === "CONFIRMED" && vo.acceptanceStatus === "PENDING"
  ).length;
  const flagged = vendorOrders.filter(
    (vo) => vo.status === "CONFIRMED" && (vo.acceptanceStatus === "REJECTED" || vo.acceptanceStatus === "EXPIRED")
  ).length;
  if (pending > 0) {
    return <p className="mt-0.5 text-[10px] font-semibold text-amber-600">{pending} awaiting vendor acceptance</p>;
  }
  if (flagged > 0) {
    return <p className="mt-0.5 text-[10px] font-semibold text-red-600">{flagged} acceptance {flagged === 1 ? "issue" : "issues"} — review</p>;
  }
  return null;
}

function CourierCell({ vendorOrders }: { vendorOrders: AdminOrder["vendorOrders"] }) {
  const withCourier = vendorOrders.map((vo) => vo.courierOrder).find(Boolean);
  if (!withCourier) return <span className="text-slate-300">—</span>;
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1 text-[10px] text-slate-500">
        <Truck className="h-3 w-3" />
        Courier
      </div>
      <CourierStatusBadge status={withCourier.status} />
    </div>
  );
}

function CopyOrderId({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="ml-1 inline-flex h-5 w-5 items-center justify-center rounded text-slate-300 transition-colors hover:text-primary"
      title="Copy order ID"
      onClick={(e) => {
        e.stopPropagation();
        navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
    >
      {copied ? <Check className="h-3 w-3 text-[#12805A]" /> : <Copy className="h-3 w-3" />}
    </button>
  );
}

// ── Column definitions ────────────────────────────────────────────────────────

const TABLE_COLUMNS = [
  { id: "order", label: "Order", sortField: "createdAt" as const },
  { id: "customer", label: "Customer" },
  { id: "vendors", label: "Vendors / Items" },
  { id: "amount", label: "Amount", sortField: "totalAmount" as const },
  { id: "payment", label: "Payment" },
  { id: "status", label: "Status" },
  { id: "fulfillment", label: "Fulfillment" },
  { id: "risk", label: "Risk" },
  { id: "courier", label: "Courier" },
];

const COLUMN_PREFS = TABLE_COLUMNS.map(({ id, label }) => ({ id, label }));

// ── Main Table ────────────────────────────────────────────────────────────────

interface Props {
  orders: AdminOrder[];
  pagination: Pagination | undefined;
  isLoading: boolean;
  isError: boolean;
  filters: OrderFilters;
  setFilter: <K extends keyof OrderFilters>(key: K, value: OrderFilters[K]) => void;
  onViewOrder: (order: AdminOrder) => void;
}

export function OrdersTable({
  orders,
  pagination,
  isLoading,
  isError,
  filters,
  setFilter,
  onViewOrder,
}: Props) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkAction, setBulkAction] = useState<"confirm" | "cancel" | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [bulkResult, setBulkResult] = useState<BulkOrderActionResponse | null>(null);
  const [bulkOrders, { isLoading: bulkLoading }] = useBulkAdminOrdersMutation();
  const colvis = useColumnVisibility("admin-orders", COLUMN_PREFS);

  const handleSort = (field: string) => {
    if (filters.sortBy === field) {
      setFilter("sortOrder", filters.sortOrder === "asc" ? "desc" : "asc");
    } else {
      setFilter("sortBy", field as OrderFilters["sortBy"]);
      setFilter("sortOrder", "desc");
    }
  };

  const toggleAll = () => {
    setSelectedIds(
      selectedIds.size === orders.length ? new Set() : new Set(orders.map((o) => o.id))
    );
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const runBulk = async () => {
    if (!bulkAction) return;
    try {
      const res = await bulkOrders({
        orderIds: [...selectedIds],
        action: bulkAction,
        reason: bulkAction === "cancel" ? cancelReason.trim() : undefined,
      }).unwrap();
      setBulkResult(res.data ?? null);
      setSelectedIds(new Set());
      setBulkAction(null);
      setCancelReason("");
      const s = res.data?.summary;
      if (s) toast.success(`Bulk ${bulkAction}: ${s.succeeded} succeeded, ${s.skipped} skipped, ${s.failed} failed`);
    } catch (err: any) {
      toast.error(err?.data?.message || "Bulk action failed");
    }
  };

  const totalPages = pagination?.totalPages ?? 1;
  const currentPage = pagination?.page ?? 1;
  const visibleCount = TABLE_COLUMNS.filter((c) => colvis.isVisible(c.id)).length;

  const riskCell = (order: AdminOrder) => {
    const band = resolveRiskBand(order.riskAssessment, order.riskScore);
    const pending = order.status === "PENDING" && (band === "HIGH" || band === "CRITICAL");
    return (
      <span className="inline-flex items-center gap-1.5">
        <RiskBandBadge band={band} />
        {pending && (
          <span className="rounded-full border border-amber-200 bg-amber-50 px-1.5 py-px text-[9px] font-bold uppercase tracking-wide text-amber-700">
            review
          </span>
        )}
      </span>
    );
  };

  const renderCell = (order: AdminOrder, colId: string) => {
    switch (colId) {
      case "order":
        return (
          <div>
            <p className="font-mono text-[12px] font-bold text-slate-800">
              #{order.orderNumber || order.id.slice(-8).toUpperCase()}
              <CopyOrderId value={order.orderNumber || order.id} />
            </p>
            <p className="mt-0.5 text-[10px] text-slate-400 whitespace-nowrap">
              {formatDate(order.createdAt)}
            </p>
          </div>
        );
      case "customer":
        return order.user ? (
          <div className="min-w-0">
            <p className="max-w-[160px] truncate text-[12px] font-medium text-slate-700">
              {order.user.name || "Guest"}
            </p>
            <p className="max-w-[160px] truncate text-[10px] text-slate-400">
              {order.user.phone || order.address?.phone || order.user.email || "—"}
            </p>
          </div>
        ) : (
          <div>
            <p className="text-[12px] text-slate-600">
              {order.address?.receiverFullName || "Guest"}
            </p>
            <p className="text-[10px] text-slate-400">{order.address?.phone}</p>
          </div>
        );
      case "vendors":
        return (
          <div>
            <div className="flex max-w-[180px] flex-wrap gap-1">
              {order.vendorOrders.slice(0, 2).map((vo) => (
                <span
                  key={vo.id}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600"
                >
                  <Store className="h-2.5 w-2.5" />
                  <span className="max-w-[90px] truncate">{vo.vendor.storeName}</span>
                </span>
              ))}
              {order.vendorOrders.length > 2 && (
                <span className="text-[10px] text-slate-400">+{order.vendorOrders.length - 2}</span>
              )}
            </div>
            <VendorSummary vendorOrders={order.vendorOrders} />
          </div>
        );
      case "amount":
        return (
          <div>
            <p className="font-mono text-[12px] font-bold text-slate-900">
              {formatCurrency(order.totalAmount)}
            </p>
            {(order.discountAmount ?? 0) > 0 && (
              <p className="text-[10px] text-[#12805A]">
                -{formatCurrency(order.discountAmount!)} off
              </p>
            )}
          </div>
        );
      case "payment":
        return (
          <div>
            <PaymentStatusBadge status={order.paymentStatus} />
            {order.payments?.[0]?.method && (
              <p className="mt-0.5 text-[10px] capitalize text-slate-400">
                {order.payments[0].method.toLowerCase()}
              </p>
            )}
          </div>
        );
      case "status":
        return (
          <div>
            <OrderStatusBadge status={order.status} />
            <AcceptanceFlag vendorOrders={order.vendorOrders} />
          </div>
        );
      case "fulfillment":
        return <FulfillmentStatusBadge status={order.fulfillmentStatus} />;
      case "risk":
        return riskCell(order);
      case "courier":
        return <CourierCell vendorOrders={order.vendorOrders} />;
      default:
        return null;
    }
  };

  const sortOrder: SortDir = filters.sortOrder;

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      {/* Table toolbar — column visibility */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-1.5">
        <p className="text-[11px] text-slate-500">
          {visibleCount} of {TABLE_COLUMNS.length} columns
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

      {/* Selection / bulk bar */}
      {selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-border-strong bg-primary-tint px-3 py-2 text-[12px] font-semibold text-primary">
          <span>{selectedIds.size} selected (max 50/request)</span>
          <div className="ml-auto flex items-center gap-1.5">
            <Btn size="sm" variant="outline" disabled={bulkLoading} onClick={() => setBulkAction("confirm")}>
              {bulkLoading ? "Working…" : "Confirm"}
            </Btn>
            <Btn size="sm" variant="outline" disabled={bulkLoading} onClick={() => setBulkAction("cancel")} className="!border-rose-200 !text-rose-600 hover:!bg-rose-50">
              Cancel Orders
            </Btn>
            <Btn size="sm" variant="ghost" onClick={() => setSelectedIds(new Set())}>
              Deselect
            </Btn>
          </div>
        </div>
      )}

      {/* ── Desktop table ─────────────────────────────────────────────── */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/70">
              <th className="w-10 px-3 py-2">
                <Checkbox
                  checked={orders.length > 0 && selectedIds.size === orders.length}
                  onChange={toggleAll}
                  aria-label="Select all orders on this page"
                />
              </th>
              {TABLE_COLUMNS.filter((c) => colvis.isVisible(c.id)).map((c) => (
                <SortableTh
                  key={c.id}
                  label={c.label}
                  field={c.sortField ?? c.id}
                  sortBy={filters.sortBy}
                  sortOrder={sortOrder}
                  onSort={c.sortField ? handleSort : undefined}
                />
              ))}
              <th className="w-12 px-3 py-2" aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 8 }).map((_, i) => (
                <tr key={i} className="border-b border-slate-50">
                  {Array.from({ length: visibleCount + 2 }).map((_, j) => (
                    <td key={j} className="px-3 py-3">
                      <div className="h-4 animate-pulse rounded bg-slate-100" />
                    </td>
                  ))}
                </tr>
              ))
            ) : isError ? (
              <tr>
                <td colSpan={visibleCount + 2}>
                  <div className="flex flex-col items-center justify-center gap-2 py-16 text-slate-400">
                    <AlertCircle className="h-8 w-8 opacity-40" />
                    <p className="text-[13px]">Failed to load orders. Please try again.</p>
                  </div>
                </td>
              </tr>
            ) : orders.length === 0 ? (
              <tr>
                <td colSpan={visibleCount + 2}>
                  <div className="flex flex-col items-center justify-center gap-2 py-16 text-slate-400">
                    <ShoppingBag className="h-10 w-10 opacity-20" />
                    <p className="text-[13px] font-medium">No orders found</p>
                    <p className="text-[11px]">Try adjusting your filters</p>
                  </div>
                </td>
              </tr>
            ) : (
              orders.map((order, rowIdx) => (
                <tr
                  key={order.id}
                  tabIndex={0}
                  role="button"
                  aria-label={`View order ${order.orderNumber || order.id}`}
                  onClick={() => onViewOrder(order)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onViewOrder(order);
                    }
                  }}
                  className={`cursor-pointer border-b border-slate-100 transition-colors last:border-0 focus-visible:bg-primary-tint/40 focus-visible:outline-none ${
                    selectedIds.has(order.id)
                      ? "bg-primary-tint/25 hover:bg-primary-tint/35"
                      : rowIdx % 2 === 1
                        ? "bg-slate-50/60 hover:bg-primary-tint/30"
                        : "bg-white hover:bg-primary-tint/30"
                  }`}
                >
                  <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={selectedIds.has(order.id)}
                      onChange={() => toggleOne(order.id)}
                      aria-label={`Select order ${order.orderNumber || order.id}`}
                    />
                  </td>

                  {TABLE_COLUMNS.filter((c) => colvis.isVisible(c.id)).map((c) => (
                    <td key={c.id} className="px-3 py-2.5">
                      {renderCell(order, c.id)}
                    </td>
                  ))}

                  {/* Actions */}
                  <td className="px-3 py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                    <Btn size="sm" variant="ghost" onClick={() => onViewOrder(order)} aria-label="View order">
                      <Eye className="h-3.5 w-3.5" />
                    </Btn>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ── Mobile cards ──────────────────────────────────────────────── */}
      <div className="divide-y divide-slate-100 md:hidden">
        {isLoading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="space-y-2 px-4 py-3">
              <div className="h-4 w-2/3 animate-pulse rounded bg-slate-100" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-slate-100" />
            </div>
          ))
        ) : orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-16 text-slate-400">
            <ShoppingBag className="h-10 w-10 opacity-20" />
            <p className="text-[13px] font-medium">No orders found</p>
          </div>
        ) : (
          orders.map((order) => (
            <button
              key={order.id}
              type="button"
              onClick={() => onViewOrder(order)}
              className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-primary-tint/30"
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-mono text-[12px] font-bold text-slate-800">
                    #{order.orderNumber || order.id.slice(-8).toUpperCase()}
                  </span>
                  {riskCell(order)}
                </div>
                <p className="text-[11px] text-slate-500">
                  {order.user?.name || order.address?.receiverFullName || "Guest"} · {formatDate(order.createdAt)}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <OrderStatusBadge status={order.status} />
                  <PaymentStatusBadge status={order.paymentStatus} />
                  <FulfillmentStatusBadge status={order.fulfillmentStatus} />
                </div>
                <AcceptanceFlag vendorOrders={order.vendorOrders} />
                <div className="flex items-center justify-between pt-0.5">
                  <VendorSummary vendorOrders={order.vendorOrders} />
                  <span className="font-mono text-[12px] font-bold text-slate-900">
                    {formatCurrency(order.totalAmount)}
                  </span>
                </div>
              </div>
              <Eye className="mt-1 h-4 w-4 shrink-0 text-slate-300" />
            </button>
          ))
        )}
      </div>

      {/* ── Pagination ────────────────────────────────────────────────── */}
      {pagination && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/50 px-3 py-2">
          <div className="flex items-center gap-3">
            <p className="text-[11px] text-slate-500">
              Showing{" "}
              <span className="font-semibold text-slate-700">
                {(currentPage - 1) * filters.limit + 1}–
                {Math.min(currentPage * filters.limit, pagination.total)}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-slate-700">{pagination.total.toLocaleString()}</span>{" "}
              orders
            </p>
            <label className="flex items-center gap-1 text-[11px] text-slate-500">
              Rows
              <Select
                value={filters.limit}
                onChange={(e) => setFilter("limit", Number(e.target.value))}
                className="!h-7 !w-auto !py-0 !pl-2 !pr-6 text-[11px]"
                aria-label="Rows per page"
              >
                {[10, 20, 50, 100].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </Select>
            </label>
          </div>
          <div className="flex items-center gap-1">
            <Btn variant="secondary" size="sm" className="!px-1.5" disabled={currentPage <= 1} onClick={() => setFilter("page", 1)} aria-label="First page">
              <ChevronsLeft className="h-3.5 w-3.5" />
            </Btn>
            <Btn variant="secondary" size="sm" className="!px-1.5" disabled={currentPage <= 1} onClick={() => setFilter("page", currentPage - 1)} aria-label="Previous page">
              <ChevronLeft className="h-3.5 w-3.5" />
            </Btn>
            {(() => {
              // Compact numbered window: first, last, current ±1 with ellipses.
              const pages: (number | "…")[] = [];
              const push = (p: number | "…") => pages.push(p);
              if (totalPages <= 7) {
                for (let p = 1; p <= totalPages; p++) push(p);
              } else {
                push(1);
                if (currentPage > 3) push("…");
                for (let p = Math.max(2, currentPage - 1); p <= Math.min(totalPages - 1, currentPage + 1); p++) push(p);
                if (currentPage < totalPages - 2) push("…");
                push(totalPages);
              }
              return pages.map((p, i) =>
                p === "…" ? (
                  <span key={`e${i}`} className="px-1 text-[11px] text-slate-400">…</span>
                ) : (
                  <Btn
                    key={p}
                    variant={p === currentPage ? "primary" : "secondary"}
                    size="sm"
                    className="!min-w-[28px] !px-1.5"
                    onClick={() => setFilter("page", p)}
                    aria-label={`Page ${p}`}
                    aria-current={p === currentPage ? "page" : undefined}
                  >
                    {p}
                  </Btn>
                )
              );
            })()}
            <Btn variant="secondary" size="sm" className="!px-1.5" disabled={currentPage >= totalPages} onClick={() => setFilter("page", currentPage + 1)} aria-label="Next page">
              <ChevronRight className="h-3.5 w-3.5" />
            </Btn>
            <Btn variant="secondary" size="sm" className="!px-1.5" disabled={currentPage >= totalPages} onClick={() => setFilter("page", totalPages)} aria-label="Last page">
              <ChevronsRight className="h-3.5 w-3.5" />
            </Btn>
          </div>
        </div>
      )}

      {/* ── Bulk confirm dialog ───────────────────────────────────────── */}
      <Modal
        open={bulkAction === "confirm"}
        onClose={() => setBulkAction(null)}
        title={`Confirm ${selectedIds.size} order(s)?`}
        description="Eligible PENDING orders will be confirmed; ineligible orders are skipped or reported as failed. High-risk orders still require individual review."
        footer={
          <>
            <Btn variant="ghost" onClick={() => setBulkAction(null)} disabled={bulkLoading}>Cancel</Btn>
            <Btn variant="primary" onClick={runBulk} disabled={bulkLoading}>
              {bulkLoading ? "Processing…" : "Confirm Orders"}
            </Btn>
          </>
        }
      />

      {/* ── Bulk cancel dialog (reason required) ───────────────────────── */}
      <Modal
        open={bulkAction === "cancel"}
        onClose={() => setBulkAction(null)}
        title={`Cancel ${selectedIds.size} order(s)?`}
        description="Only orders in a cancellable state are processed. Stock, refunds and courier state are handled per order by the existing cancellation flow."
        footer={
          <>
            <Btn variant="ghost" onClick={() => setBulkAction(null)} disabled={bulkLoading}>Back</Btn>
            <Btn
              variant="danger"
              className="!border-rose-600 !bg-rose-600 !text-white hover:!bg-rose-700"
              disabled={bulkLoading || !cancelReason.trim()}
              onClick={runBulk}
            >
              {bulkLoading ? "Processing…" : "Cancel Orders"}
            </Btn>
          </>
        }
      >
        <label className="block space-y-1.5">
          <span className="text-[11px] font-semibold text-slate-600">Reason (required)</span>
          <Textarea
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="e.g. Customer request, fraud review…"
            className="min-h-[72px] text-[12px]"
          />
        </label>
      </Modal>

      {/* ── Bulk result summary ───────────────────────────────────────── */}
      <Modal
        open={bulkResult !== null}
        onClose={() => setBulkResult(null)}
        title="Bulk action results"
        width="sm:max-w-lg"
        footer={<Btn variant="primary" onClick={() => setBulkResult(null)}>Done</Btn>}
      >
        {(() => {
          const summary = bulkResult?.summary;
          const results = bulkResult?.results ?? [];
          return (
            <div className="space-y-3">
              {summary && (
                <div className="flex flex-wrap gap-1.5 text-[12px]">
                  <span className="rounded-md bg-emerald-50 px-2 py-1 font-semibold text-emerald-700">
                    {summary.succeeded} succeeded
                  </span>
                  <span className="rounded-md bg-amber-50 px-2 py-1 font-semibold text-amber-700">
                    {summary.skipped} skipped
                  </span>
                  <span className="rounded-md bg-red-50 px-2 py-1 font-semibold text-red-700">
                    {summary.failed} failed
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-1 font-semibold text-slate-600">
                    {summary.total} total
                  </span>
                </div>
              )}
              <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-100">
                {results.map((r: BulkOrderActionResult) => (
                  <div key={r.orderId} className="flex items-center justify-between gap-3 px-3 py-2 text-[12px]">
                    <span className="font-mono font-medium text-slate-700">
                      {r.orderNumber ? `#${r.orderNumber}` : r.orderId.slice(-8)}
                    </span>
                    <span
                      className={`text-right text-[11px] ${
                        r.outcome === "succeeded"
                          ? "text-emerald-600"
                          : r.outcome === "skipped"
                            ? "text-amber-600"
                            : "text-red-600"
                      }`}
                    >
                      {r.outcome}
                      {r.reason ? ` — ${r.reason}` : ""}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
