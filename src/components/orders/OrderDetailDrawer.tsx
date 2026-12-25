"use client";

import { useEffect, useMemo, useState } from "react";
import {
  MapPin,
  Store,
  Package,
  Truck,
  CreditCard,
  Calendar,
  Loader2,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ShieldAlert,
  History,
  Ban,
  X,
  AlertTriangle,
  TrendingDown,
  BookOpen,
  Percent,
  Info,
  RefreshCw,
  Clock,
  BellRing,
} from "lucide-react";
import { toast } from "sonner";

import {
  useGetAdminOrderByIdQuery,
  useConfirmAdminOrderMutation,
  useRejectAdminOrderMutation,
  useCancelAdminOrderMutation,
  useUpdateAdminVendorOrderStatusMutation,
  useAddAdminOrderNoteMutation,
  useDecideVendorCancelRequestMutation,
  useGetAdminOrderCommissionSummaryQuery,
  useGetAdminOrderVouchersQuery,
  useSendAdminAcceptanceReminderMutation,
  type AdminOrder,
  type AdminOrderDetail,
  type AdminVendorOrderDetail,
  type OrderStatus,
  type AdminOrderCommissionData,
  type OrderVoucher,
} from "@/features/adminOrderApi";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
  FulfillmentStatusBadge,
  CourierStatusBadge,
  RiskBandBadge,
  resolveRiskBand,
  ORDER_STATUS_CONFIG,
} from "./OrderStatusBadge";
import { CourierProviderBrand } from "@/components/courier/CourierProviderLogo";
import { AcceptanceTimeline } from "./AcceptanceTimeline";
import { Drawer, Btn, Select, Textarea, Modal, Skeleton, Separator } from "./ui";

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatDate(iso?: string | null) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}

function formatCurrency(n?: number | string | null) {
  if (n === undefined || n === null) return "—";
  const v = typeof n === "string" ? Number(n) : n;
  return `৳${v.toLocaleString("en-BD", { minimumFractionDigits: 0 })}`;
}

function SectionTitle({ icon, title, right }: { icon?: React.ReactNode; title: string; right?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 pb-2">
      <div className="flex items-center gap-1.5">
        {icon && <span className="text-slate-400">{icon}</span>}
        <h4 className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">{title}</h4>
      </div>
      {right}
    </div>
  );
}

function CopyBtn({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
      title="Copy order ID"
    >
      {copied ? <Check className="h-3 w-3 text-[#12805A]" /> : <Copy className="h-3 w-3" />}
    </button>
  );
}

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "items", label: "Items & Vendors" },
  { key: "commission", label: "Commission & AIT" },
  { key: "vouchers", label: "Vouchers" },
  { key: "payment", label: "Payment" },
  { key: "risk", label: "Risk & Review" },
  { key: "activity", label: "Activity" },
  { key: "notes", label: "Notes" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

// ── Tab: Overview ─────────────────────────────────────────────────────────────

function OverviewTab({ order }: { order: AdminOrderDetail }) {
  const paid = (order.payments ?? []).filter((p) => p.status === "PAID").reduce((s, p) => s + Number(p.amount || 0), 0);
  const due = Math.max(0, Number(order.totalAmount || 0) - paid);
  return (
    <div className="space-y-4 px-4 py-4 sm:px-5">
      {/* Customer */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <SectionTitle icon={<MapPin className="h-3.5 w-3.5" />} title="Customer & Delivery" />
        {order.user && (
          <div className="mb-2.5 flex items-center gap-2.5 rounded-lg bg-slate-50 px-3 py-2">
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-800 text-[11px] font-bold text-white">
              {order.user.name?.[0]?.toUpperCase() || "G"}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-semibold text-slate-800">{order.user.name || "Guest"}</p>
              <p className="truncate text-[10px] text-slate-400">{order.user.email}</p>
            </div>
            {order.user.phone && <span className="shrink-0 text-[11px] text-slate-500">{order.user.phone}</span>}
          </div>
        )}
        {order.address && (
          <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-2.5 text-[11px] leading-relaxed text-slate-600">
            <p className="font-semibold text-slate-700">{order.address.receiverFullName}</p>
            <p>{order.address.phone}</p>
            <p>{order.address.address}</p>
            <p className="text-slate-400">{[order.address.city, order.address.zone].filter(Boolean).join(", ")}</p>
          </div>
        )}
      </section>

      {/* Vendor fulfillment summary */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <SectionTitle icon={<Store className="h-3.5 w-3.5" />} title={`Vendors (${order.vendorOrders.length})`} />
        <div className="space-y-1.5">
          {order.vendorOrders.map((vo) => (
            <div key={vo.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-2.5 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-primary-tint text-[10px] font-bold text-primary">
                  {vo.vendor.storeName[0]?.toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[12px] font-medium text-slate-700">{vo.vendor.storeName}</p>
                  <p className="text-[10px] text-slate-400">
                    {vo.items.length} item{vo.items.length === 1 ? "" : "s"} · {formatCurrency(vo.subtotal)}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <FulfillmentStatusBadge status={vo.fulfillmentStatus} />
                <OrderStatusBadge status={vo.status} />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Totals */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <SectionTitle icon={<CreditCard className="h-3.5 w-3.5" />} title="Order Summary" />
        <div className="space-y-1.5 text-[12px]">
          <div className="flex justify-between text-slate-600"><span>Subtotal</span><span className="font-mono">{formatCurrency(order.subtotal)}</span></div>
          {(Number(order.shippingCost ?? 0) > 0) && (
            <div className="flex justify-between text-slate-600"><span>Shipping</span><span className="font-mono">{formatCurrency(order.shippingCost)}</span></div>
          )}
          {(Number(order.discountAmount ?? 0) > 0) && (
            <div className="flex justify-between text-[#12805A]"><span>Discount</span><span className="font-mono">-{formatCurrency(order.discountAmount)}</span></div>
          )}
          {Number(order.tax ?? 0) > 0 && (
            <div className="flex justify-between text-slate-600"><span>Tax</span><span className="font-mono">{formatCurrency(order.tax)}</span></div>
          )}
          <Separator className="my-1" />
          <div className="flex justify-between font-bold text-slate-900">
            <span>Total</span>
            <span className="font-mono text-[14px]">{formatCurrency(order.totalAmount)}</span>
          </div>
          <div className="flex justify-between text-slate-500">
            <span>Paid</span>
            <span className="font-mono text-[#12805A]">{formatCurrency(paid)}</span>
          </div>
          {due > 0 && (
            <div className="flex justify-between text-amber-600">
              <span>Due</span>
              <span className="font-mono">{formatCurrency(due)}</span>
            </div>
          )}
        </div>
      </section>

      {/* Meta */}
      {(order.conversionSource || order.deviceType || order.offerUsages?.length) && (
        <section className="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <SectionTitle title="Details" />
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500">
            {order.conversionSource && <span>Source: <strong className="text-slate-700">{order.conversionSource}</strong></span>}
            {order.deviceType && <span>Device: <strong className="text-slate-700">{order.deviceType}</strong></span>}
            {(order.offerUsages?.length ?? 0) > 0 && <span>Offers: <strong className="text-slate-700">{order.offerUsages!.length}</strong></span>}
          </div>
        </section>
      )}
    </div>
  );
}

// ── Tab: Items & Vendors ──────────────────────────────────────────────────────

function VendorOrderCard({
  vo,
  orderId,
  updatingVendor,
  decidingCancel,
  onVendorStatus,
  onDecideCancel,
  highlighted,
}: {
  vo: AdminVendorOrderDetail;
  orderId: string;
  updatingVendor: boolean;
  decidingCancel: boolean;
  onVendorStatus: (vendorOrderId: string, status: OrderStatus) => void;
  onDecideCancel: (vendorOrderId: string, approve: boolean) => void;
  highlighted?: boolean;
}) {
  const [open, setOpen] = useState(true);
  const [confirmRemind, setConfirmRemind] = useState(false);
  const [sendReminder, { isLoading: reminding }] = useSendAdminAcceptanceReminderMutation();
  const doRemind = async () => {
    try {
      await sendReminder({ orderId, vendorOrderId: vo.id }).unwrap();
      toast.success("Reminder sent to the vendor");
      setConfirmRemind(false);
    } catch (e: any) {
      toast.error(e?.data?.message || "Couldn't send the reminder");
    }
  };
  // P1-1: mirror the backend guard — CONFIRMED→PROCESSING is only allowed
  // while acceptanceStatus='PENDING' (it records the acceptance decision).
  const acceptancePending = vo.status === "CONFIRMED" && vo.acceptanceStatus === "PENDING";
  const acceptanceBlocked =
    vo.status === "CONFIRMED" && (vo.acceptanceStatus === "REJECTED" || vo.acceptanceStatus === "EXPIRED");
  const nextOptions = (
    [
      vo.status,
      ...(vo.status === "CONFIRMED" ? ["PROCESSING"] : vo.status === "PROCESSING" ? ["PACKAGING"] : []),
    ] as OrderStatus[]
  );

  return (
    <div className={`overflow-hidden rounded-xl border bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${highlighted ? "border-primary/50 ring-2 ring-primary/20" : "border-slate-200/90"}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2.5 px-3.5 py-3 text-left transition-colors hover:bg-slate-50/70"
        aria-expanded={open}
      >
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-primary-tint text-[11px] font-bold text-primary">
          {vo.vendor.storeName[0]?.toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold text-slate-800">{vo.vendor.storeName}</span>
          <span className="block text-[10px] text-slate-400">
            {vo.items.length} item{vo.items.length === 1 ? "" : "s"} · {formatCurrency(vo.subtotal)} + ship {formatCurrency(vo.shippingCost)}
          </span>
        </span>
        <FulfillmentStatusBadge status={vo.fulfillmentStatus} />
        <OrderStatusBadge status={vo.status} />
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="border-t border-slate-100">
          {/* Items */}
          <div className="divide-y divide-slate-50">
            {vo.items.map((item) => {
              const itemImg = item.variant?.images?.[0]?.url;
              const attrs = (item.variant?.attributes ?? [])
                .map((a) => `${a.attributeValue.attribute.name}: ${a.attributeValue.value}`)
                .join(" · ");
              return (
                <div key={item.id} className="flex items-center gap-3 px-3.5 py-2.5">
                  <div className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-slate-100">
                    {itemImg ? (
                      <img src={itemImg} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <Package className="h-4 w-4 text-slate-300" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-medium text-slate-800">
                      {item.variant?.product?.name || "Item"}
                      {item.variant?.name ? ` — ${item.variant.name}` : ""}
                    </p>
                    <p className="truncate text-[10px] text-slate-400">
                      {item.variant?.sku}
                      {attrs ? ` · ${attrs}` : ""}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-[12px] font-semibold text-slate-800">{formatCurrency(item.price * item.quantity)}</p>
                    <p className="text-[10px] text-slate-400">{item.quantity} × {formatCurrency(item.price)}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Acceptance state (P1-1) */}
          {vo.status === "CONFIRMED" && vo.acceptanceStatus === "PENDING" && (
            <div className="flex items-center justify-between gap-2 border-t border-amber-100 bg-amber-50/60 px-3.5 py-2">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-800">
                <Clock className="h-3 w-3" />
                Awaiting vendor acceptance{vo.acceptanceDeadlineAt ? ` · due ${formatDate(vo.acceptanceDeadlineAt)}` : ""}
              </p>
              <button
                type="button"
                onClick={() => setConfirmRemind(true)}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-amber-300 bg-white px-2 py-1 text-[10px] font-semibold text-amber-800 transition-colors hover:bg-amber-100"
              >
                <BellRing className="h-3 w-3" />
                Remind vendor
              </button>
            </div>
          )}
          {vo.status === "CONFIRMED" && vo.acceptanceStatus === "REJECTED" && (
            <div className="border-t border-red-100 bg-red-50/60 px-3.5 py-2">
              <p className="text-[11px] font-semibold text-red-800">
                Vendor rejected{vo.rejectedAt ? ` · ${formatDate(vo.rejectedAt)}` : ""} — under review
              </p>
              {vo.rejectionReason && <p className="mt-0.5 text-[11px] text-red-700">“{vo.rejectionReason}”</p>}
            </div>
          )}
          {vo.status === "CONFIRMED" && vo.acceptanceStatus === "EXPIRED" && (
            <div className="border-t border-slate-200 bg-slate-50 px-3.5 py-2">
              <p className="text-[11px] font-semibold text-slate-600">
                Acceptance window expired{vo.expiredAt ? ` · ${formatDate(vo.expiredAt)}` : ""} — under review
              </p>
            </div>
          )}

          {/* Cancellation record — who cancelled this leg and why */}
          {vo.status === "CANCELLED" && (vo.cancelReason || vo.cancelledByType) && (
            <div className="border-t border-rose-100 bg-rose-50/60 px-3.5 py-2">
              <p className="text-[11px] font-semibold text-rose-800">
                Cancelled{vo.cancelledByType ? ` by ${vo.cancelledByType.toLowerCase()}` : ""}
                {vo.cancelledAt ? ` · ${formatDate(vo.cancelledAt)}` : ""}
              </p>
              {vo.cancelReason && <p className="mt-0.5 text-[11px] leading-relaxed text-rose-700">{vo.cancelReason}</p>}
            </div>
          )}

          {/* Vendor status control */}
          <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/50 px-3.5 py-2">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Vendor status</span>
            {acceptanceBlocked ? (
              <span className="text-[10px] font-medium text-slate-400">
                Reinstate from Order acceptance first
              </span>
            ) : (
              <Select
                className="h-7 w-36 text-[11px]"
                value={vo.status}
                disabled={updatingVendor}
                onChange={(e) => onVendorStatus(vo.id, e.target.value as OrderStatus)}
                aria-label={`Status for ${vo.vendor.storeName}`}
              >
                {nextOptions.map((s) => (
                  <option key={s} value={s}>{ORDER_STATUS_CONFIG[s]?.label || s}</option>
                ))}
              </Select>
            )}
          </div>
          {acceptancePending && (
            <p className="border-t border-slate-100 bg-slate-50/40 px-3.5 py-1.5 text-[10px] text-slate-400">
              PROCESSING records the acceptance decision on the vendor's behalf.
            </p>
          )}

          {/* Cancel request */}
          {vo.cancelRequestStatus === "PENDING" && (
            <div className="border-t border-amber-100 bg-amber-50/60 px-3.5 py-2.5">
              <div className="flex items-start gap-2">
                <Ban className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold text-amber-800">
                    Cancellation requested{vo.cancelRequestAt ? ` · ${formatDate(vo.cancelRequestAt)}` : ""}
                  </p>
                  {vo.cancelRequestReason && (
                    <p className="mt-0.5 text-[11px] text-amber-700">“{vo.cancelRequestReason}”</p>
                  )}
                  <div className="mt-2 flex gap-1.5">
                    <Btn size="sm" variant="primary" disabled={decidingCancel} onClick={() => onDecideCancel(vo.id, true)}>
                      Approve cancel
                    </Btn>
                    <Btn size="sm" variant="secondary" disabled={decidingCancel} onClick={() => onDecideCancel(vo.id, false)}>
                      Deny
                    </Btn>
                  </div>
                </div>
              </div>
            </div>
          )}
          {vo.cancelRequestStatus === "REJECTED" && (
            <div className="border-t border-slate-100 bg-slate-50/60 px-3.5 py-2">
              <p className="text-[11px] text-slate-500">Cancel request denied{vo.cancelRequestReason ? ` — ${vo.cancelRequestReason}` : ""}</p>
            </div>
          )}

          {/* All consignments */}
          {(vo.courierOrders ?? []).length > 0 && (
            <div className="space-y-2 border-t border-blue-100 bg-blue-50/50 px-3.5 py-2.5">
              {(vo.courierOrders ?? []).map((co) => (
                <div key={co.id} className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <CourierProviderBrand
                      name={co.courier_providers?.name}
                      displayName={co.courier_providers?.displayName}
                      logo={(co.courier_providers as { logo?: string })?.logo}
                      size={20}
                    />
                    <span className="truncate text-[11px] font-semibold text-blue-800">
                      {co.courier_providers?.displayName || "Courier"}
                    </span>
                    {co.courierTrackingId && (
                      <span className="font-mono text-[10px] text-blue-600">#{co.courierTrackingId}</span>
                    )}
                  </div>
                  <CourierStatusBadge status={co.status} />
                </div>
              ))}
              {(vo.courierOrders ?? []).length > 1 && (
                <p className="text-[10px] text-blue-500">{vo.courierOrders!.length} consignments — newest first</p>
              )}
            </div>
          )}

          {/* Acceptance audit trail (P1-1) */}
          {(vo.acceptanceEvents?.length ?? 0) > 0 && (
            <div className="border-t border-slate-100 px-3.5 py-2.5">
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">Acceptance history</p>
              <AcceptanceTimeline events={vo.acceptanceEvents!} showActorId />
            </div>
          )}
        </div>
      )}

      {/* Manual pre-expiry reminder confirmation */}
      <Modal
        open={confirmRemind}
        onClose={() => setConfirmRemind(false)}
        title="Send acceptance reminder?"
        description={`Notify ${vo.vendor.storeName} that this order still needs an accept/reject decision${vo.acceptanceDeadlineAt ? ` before ${formatDate(vo.acceptanceDeadlineAt)}` : ""}.`}
      >
        <div className="space-y-3 p-4">
          <p className="rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
            Rate-limited — one manual reminder per cooldown window (default 60 minutes). Automatic 1-hour and 15-minute reminders may also fire.
          </p>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-100 p-4">
          <Btn type="button" variant="outline" size="auto" onClick={() => setConfirmRemind(false)}>Back</Btn>
          <Btn type="button" size="auto" onClick={doRemind} disabled={reminding}>
            {reminding ? <Loader2 className="size-4 animate-spin" /> : <BellRing className="size-4" aria-hidden />}
            Send reminder
          </Btn>
        </div>
      </Modal>
    </div>
  );
}

// ── Main Drawer ───────────────────────────────────────────────────────────────

interface Props {
  orderId: string | null;
  orders: AdminOrder[];
  onNavigate: (id: string) => void;
  onClose: () => void;
  /** Deep-link target: highlight + reveal this vendor leg (Items & Vendors tab). */
  focusVendorOrderId?: string | null;
}

export function OrderDetailDrawer({ orderId, orders, onNavigate, onClose, focusVendorOrderId }: Props) {
  const { data, isLoading } = useGetAdminOrderByIdQuery(orderId!, { skip: !orderId });
  const order = data?.data;

  const [tab, setTab] = useState<TabKey>("overview");

  // Deep link (?vendorOrder=<legId>): jump to the leg's tab so the highlighted
  // VendorOrderCard is visible without manual tab hunting.
  useEffect(() => {
    if (focusVendorOrderId) setTab("items");
  }, [orderId, focusVendorOrderId]);

  const [noteBody, setNoteBody] = useState("");
  const [cancelDialog, setCancelDialog] = useState<null | "order" | "reject" | "vendorCancelApprove" | "vendorCancelDeny" | { vendorOrderId: string; approve: boolean }>(null);
  const [actionReason, setActionReason] = useState("");

  const [confirmOrder, { isLoading: confirming }] = useConfirmAdminOrderMutation();
  const [rejectOrder, { isLoading: rejecting }] = useRejectAdminOrderMutation();
  const [cancelOrder, { isLoading: cancelling }] = useCancelAdminOrderMutation();
  const [updateVendorStatus, { isLoading: updatingVendor }] = useUpdateAdminVendorOrderStatusMutation();
  const [addNote, { isLoading: addingNote }] = useAddAdminOrderNoteMutation();
  const [decideCancel, { isLoading: decidingCancel }] = useDecideVendorCancelRequestMutation();

  const riskBand = order ? resolveRiskBand(order.riskAssessment, order.riskScore) : null;

  // Prev/next within the currently loaded page
  const navIndex = useMemo(() => orders.findIndex((o) => o.id === orderId), [orders, orderId]);
  const prevOrder = navIndex > 0 ? orders[navIndex - 1] : null;
  const nextOrder = navIndex >= 0 && navIndex < orders.length - 1 ? orders[navIndex + 1] : null;

  const resetActionDialog = () => {
    setCancelDialog(null);
    setActionReason("");
  };

  const runAction = async () => {
    if (!order || !cancelDialog) return;
    const kind = typeof cancelDialog === "string" ? cancelDialog : cancelDialog.approve ? "vendorCancelApprove" : "vendorCancelDeny";
    try {
      if (kind === "order") {
        await cancelOrder({ id: order.id, reason: actionReason.trim() }).unwrap();
        toast.success("Order cancelled");
      } else if (kind === "reject") {
        await rejectOrder({ id: order.id, reason: actionReason.trim() }).unwrap();
        toast.success("Order rejected");
      } else if (kind === "vendorCancelApprove" || kind === "vendorCancelDeny") {
        const v = typeof cancelDialog === "object" ? cancelDialog : null;
        if (v) {
          await decideCancel({
            orderId: order.id,
            vendorOrderId: v.vendorOrderId,
            decision: v.approve ? "approve" : "reject",
            note: actionReason.trim() || undefined,
          }).unwrap();
          toast.success(v.approve ? "Cancellation approved" : "Cancellation denied");
        }
      }
      resetActionDialog();
    } catch (err: any) {
      toast.error(err?.data?.message || "Action failed");
    }
  };

  const handleConfirm = async () => {
    if (!order) return;
    try {
      await confirmOrder({ id: order.id }).unwrap();
      toast.success("Order confirmed");
    } catch (err: any) {
      toast.error(err?.data?.message || "Failed to confirm order");
    }
  };

  const handleVendorStatus = async (vendorOrderId: string, status: OrderStatus) => {
    if (!order) return;
    try {
      await updateVendorStatus({ id: order.id, vendorOrderId, status }).unwrap();
      toast.success("Vendor order updated");
    } catch (err: any) {
      toast.error(err?.data?.message || "Failed to update vendor order");
    }
  };

  const handleDecideCancel = (vendorOrderId: string, approve: boolean) => {
    setActionReason("");
    setCancelDialog({ vendorOrderId, approve });
  };

  const handleAddNote = async () => {
    if (!order || !noteBody.trim()) return;
    try {
      await addNote({ id: order.id, body: noteBody.trim() }).unwrap();
      setNoteBody("");
      toast.success("Note added");
    } catch (err: any) {
      toast.error(err?.data?.message || "Failed to add note");
    }
  };

  const isCancellable = !!order && !["CANCELLED", "DELIVERED", "REFUNDED"].includes(order.status);
  const isPending = order?.status === "PENDING";

  return (
    <>
      <Drawer
        open={!!orderId}
        onClose={onClose}
        widthClass="sm:w-[72%] lg:w-[min(72%,900px)]"
        header={
          order ? (
            <div className="border-b border-slate-200 bg-white">
              {/* Title row */}
              <div className="flex items-start justify-between gap-3 px-4 pt-3.5 sm:px-5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="truncate font-mono text-[15px] font-bold text-slate-900">
                      #{order.orderNumber || order.id.slice(-8).toUpperCase()}
                    </h2>
                    <CopyBtn value={order.orderNumber || order.id} />
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400">{formatDate(order.createdAt)}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Btn
                    variant="secondary"
                    size="sm"
                    className="!px-1.5"
                    disabled={!prevOrder}
                    onClick={() => prevOrder && onNavigate(prevOrder.id)}
                    aria-label="Previous order"
                    title="Previous order"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Btn>
                  <Btn
                    variant="secondary"
                    size="sm"
                    className="!px-1.5"
                    disabled={!nextOrder}
                    onClick={() => nextOrder && onNavigate(nextOrder.id)}
                    aria-label="Next order"
                    title="Next order"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Btn>
                  <button
                    onClick={onClose}
                    aria-label="Close"
                    className="ml-1 grid h-8 w-8 place-items-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              {/* Badges */}
              <div className="flex flex-wrap items-center gap-1.5 px-4 pb-3 sm:px-5">
                <OrderStatusBadge status={order.status} />
                <PaymentStatusBadge status={order.paymentStatus} />
                <FulfillmentStatusBadge status={order.fulfillmentStatus} />
                <RiskBandBadge band={riskBand} />
              </div>
              {/* Tabs */}
              <nav className="flex gap-1 overflow-x-auto border-t border-slate-100 px-3 sm:px-4" role="tablist">
                {TABS.map((t) => (
                  <button
                    key={t.key}
                    role="tab"
                    aria-selected={tab === t.key}
                    onClick={() => setTab(t.key)}
                    className={`whitespace-nowrap border-b-2 px-3 py-2 text-[12px] font-semibold transition-colors ${
                      tab === t.key
                        ? "border-primary text-primary"
                        : "border-transparent text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {t.label}
                    {t.key === "notes" && (order.notes?.length ?? 0) > 0 && (
                      <span className="ml-1 rounded-full bg-slate-100 px-1.5 text-[10px] text-slate-500">
                        {order.notes!.length}
                      </span>
                    )}
                  </button>
                ))}
              </nav>
            </div>
          ) : (
            <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sm:px-5">
              <span className="font-mono text-[13px] font-bold text-slate-500">
                #{orderId?.slice(-8).toUpperCase() ?? "—"}
              </span>
              <button onClick={onClose} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600">
                <X className="h-4 w-4" />
              </button>
            </div>
          )
        }
        footer={
          order ? (
            <div className="flex flex-wrap items-center gap-2">
              {isPending && (
                <Btn variant="primary" onClick={handleConfirm} disabled={confirming}>
                  {confirming && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Confirm order
                </Btn>
              )}
              {isPending && (
                <Btn variant="danger" className="!border-rose-200 !text-rose-600 hover:!bg-rose-50" onClick={() => { setActionReason(""); setCancelDialog("reject"); }}>
                  Reject
                </Btn>
              )}
              {isCancellable && (
                <Btn variant="danger" className="!border-rose-600 !bg-rose-600 !text-white hover:!bg-rose-700" onClick={() => { setActionReason(""); setCancelDialog("order"); }}>
                  <Ban className="h-3.5 w-3.5" />
                  Cancel order
                </Btn>
              )}
              {!isPending && !isCancellable && (
                <span className="text-[11px] text-slate-400">No order-level actions for this state.</span>
              )}
            </div>
          ) : undefined
        }
      >
        {isLoading ? (
          <div className="space-y-3 p-5">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : !order ? (
          <div className="flex flex-col items-center justify-center gap-2 py-20 text-slate-400">
            <AlertTriangle className="h-8 w-8 opacity-40" />
            <p className="text-[13px]">Order not found</p>
          </div>
        ) : (
          <>
            {tab === "overview" && <OverviewTab order={order} />}

            {tab === "items" && (
              <div className="space-y-3 px-4 py-4 sm:px-5">
                {order.vendorOrders.map((vo) => (
                  <VendorOrderCard
                    key={vo.id}
                    vo={vo}
                    orderId={order.id}
                    updatingVendor={updatingVendor}
                    decidingCancel={decidingCancel}
                    onVendorStatus={handleVendorStatus}
                    onDecideCancel={handleDecideCancel}
                    highlighted={vo.id === focusVendorOrderId}
                  />
                ))}
              </div>
            )}

            {tab === "payment" && <PaymentTab order={order} />}
            {tab === "risk" && <RiskTab order={order} />}
            {tab === "activity" && <ActivityTab order={order} />}

            {tab === "notes" && (
              <div className="space-y-3 px-4 py-4 sm:px-5">
                {(order.notes ?? []).length === 0 && (
                  <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-[11px] text-slate-400">
                    No internal notes yet — visible to admins only.
                  </p>
                )}
                {(order.notes ?? []).map((n) => (
                  <div key={n.id} className="rounded-lg border border-slate-100 bg-white p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-semibold text-slate-700">{n.authorName || "Admin"}</span>
                      <span className="text-[10px] text-slate-400">{formatDate(n.createdAt)}</span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-[12px] leading-relaxed text-slate-600">{n.body}</p>
                  </div>
                ))}
                <div className="flex gap-2">
                  <Textarea
                    value={noteBody}
                    onChange={(e) => setNoteBody(e.target.value)}
                    placeholder="Add an internal note…"
                    className="min-h-[56px] flex-1 text-[12px]"
                  />
                  <Btn size="sm" variant="primary" className="self-end" disabled={addingNote || !noteBody.trim()} onClick={handleAddNote}>
                    {addingNote ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Add"}
                  </Btn>
                </div>
              </div>
            )}
          </>
        )}
      </Drawer>

      {/* ── Action dialogs ─────────────────────────────────────────────── */}
      <Modal
        open={cancelDialog === "order"}
        onClose={resetActionDialog}
        title="Cancel this order?"
        description="Stock is released and eligible refunds/courier cancellations run through the standard flow. A reason is required."
        footer={
          <>
            <Btn variant="ghost" onClick={resetActionDialog} disabled={cancelling}>Back</Btn>
            <Btn
              variant="danger"
              className="!border-rose-600 !bg-rose-600 !text-white hover:!bg-rose-700"
              disabled={cancelling || !actionReason.trim()}
              onClick={runAction}
            >
              {cancelling ? "Cancelling…" : "Cancel order"}
            </Btn>
          </>
        }
      >
        <label className="block space-y-1.5">
          <span className="text-[11px] font-semibold text-slate-600">Reason (required)</span>
          <Textarea value={actionReason} onChange={(e) => setActionReason(e.target.value)} placeholder="e.g. Customer request, fraud review, out of stock…" className="min-h-[72px] text-[12px]" />
        </label>
      </Modal>

      <Modal
        open={cancelDialog === "reject"}
        onClose={resetActionDialog}
        title="Reject this order?"
        description="Rejection cancels the order. A reason is required and is shown to the customer."
        footer={
          <>
            <Btn variant="ghost" onClick={resetActionDialog} disabled={rejecting}>Back</Btn>
            <Btn variant="danger" className="!border-rose-600 !bg-rose-600 !text-white hover:!bg-rose-700" disabled={rejecting || !actionReason.trim()} onClick={runAction}>
              {rejecting ? "Rejecting…" : "Reject order"}
            </Btn>
          </>
        }
      >
        <label className="block space-y-1.5">
          <span className="text-[11px] font-semibold text-slate-600">Reason (required)</span>
          <Textarea value={actionReason} onChange={(e) => setActionReason(e.target.value)} placeholder="e.g. Suspicious order, cannot fulfil…" className="min-h-[72px] text-[12px]" />
        </label>
      </Modal>

      <Modal
        open={typeof cancelDialog === "object" && cancelDialog !== null}
        onClose={resetActionDialog}
        title={typeof cancelDialog === "object" && cancelDialog?.approve ? "Approve vendor cancellation?" : "Deny vendor cancellation?"}
        description={
          typeof cancelDialog === "object" && cancelDialog?.approve
            ? "Only this vendor's items are cancelled — sibling vendors are untouched. Stock release and refunds follow the standard flow."
            : "The vendor's cancellation request will be denied and the order continues normally."
        }
        footer={
          <>
            <Btn variant="ghost" onClick={resetActionDialog} disabled={decidingCancel}>Back</Btn>
            <Btn
              variant={typeof cancelDialog === "object" && cancelDialog?.approve ? "primary" : "secondary"}
              disabled={decidingCancel}
              onClick={runAction}
            >
              {decidingCancel ? "Saving…" : typeof cancelDialog === "object" && cancelDialog?.approve ? "Approve cancel" : "Deny request"}
            </Btn>
          </>
        }
      >
        <label className="block space-y-1.5">
          <span className="text-[11px] font-semibold text-slate-600">Note (optional)</span>
          <Textarea value={actionReason} onChange={(e) => setActionReason(e.target.value)} placeholder="Internal note for the decision…" className="min-h-[64px] text-[12px]" />
        </label>
      </Modal>
    </>
  );
}

// ── Tab: Payment ──────────────────────────────────────────────────────────────

// ── Tab: Commission & AIT ─────────────────────────────────────────────────────

function CommissionAitTab({ orderId }: { orderId: string }) {
  const { data, isLoading, isError, refetch } = useGetAdminOrderCommissionSummaryQuery(orderId);
  const commission = data?.data as AdminOrderCommissionData | undefined;

  const fmt = (n: number) =>
    `৳${n.toLocaleString("en-BD", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
  const pct = (n: number) => `${n.toFixed(2)}%`;

  if (isLoading) {
    return (
      <div className="space-y-3 px-4 py-4 sm:px-5">
        <div className="h-5 w-48 animate-pulse rounded bg-slate-100" />
        <div className="h-32 animate-pulse rounded-xl bg-slate-100" />
        <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
      </div>
    );
  }

  if (isError || !commission) {
    return (
      <div className="flex flex-col items-center gap-3 px-4 py-16 text-center sm:px-5">
        <AlertTriangle className="h-8 w-8 text-slate-300" aria-hidden />
        <p className="text-[13px] font-medium text-slate-600">Couldn&apos;t load commission data.</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-[12px] font-semibold text-slate-600 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden />
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 px-4 py-4 sm:px-5">
      {/* AIT status banner */}
      <div className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-[11px] ${
        commission.aitEnabled
          ? "border-amber-200 bg-amber-50 text-amber-700"
          : "border-slate-200 bg-slate-50 text-slate-500"
      }`}>
        <Percent className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>
          {commission.aitEnabled
            ? `AIT is enabled at ${pct(commission.aitRate)} on platform commission — calculated for display, not yet posted to ledger.`
            : "AIT is currently disabled. Configure it in Payouts → Cycle Settings."}
        </span>
      </div>

      {/* Per-vendor commission sections */}
      {commission.vendorSummaries.map((vs) => (
        <section key={vs.vendorOrderId} className="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <SectionTitle
            icon={<Store className="h-3.5 w-3.5" />}
            title={vs.vendorName}
            right={
              <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                vs.status === "DELIVERED" ? "border-[#A7E3C7] bg-[#E9F8F0] text-[#12805A]" : "border-slate-200 bg-slate-50 text-slate-500"
              }`}>
                {vs.status}
              </span>
            }
          />

          {/* Item-wise commission table */}
          <div className="overflow-x-auto rounded-lg border border-slate-100">
            <table className="w-full min-w-[520px] text-left text-[12px]">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80">
                  <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">Product / SKU</th>
                  <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">Base</th>
                  <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">Rate</th>
                  <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">Commission</th>
                  {commission.aitEnabled && (
                    <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">AIT</th>
                  )}
                  <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">Net Earning</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vs.items.map((item) => (
                  <tr key={item.orderItemId} className="hover:bg-slate-50/50">
                    <td className="px-3 py-2.5">
                      <p className="font-medium text-slate-800">{item.productName}</p>
                      <p className="text-[10px] text-slate-400">
                        {item.sku && <span className="font-mono">{item.sku}</span>}
                        {item.sku && " · "}
                        qty {item.quantity}
                        <span className="ml-1.5 rounded border border-slate-200 bg-slate-50 px-1 py-px text-[9px] font-medium text-slate-500">
                          {item.commissionRateSource}
                        </span>
                      </p>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">{fmt(item.lineBase)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">{pct(item.commissionRate)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-red-600">-{fmt(item.commissionAmount)}</td>
                    {commission.aitEnabled && (
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-amber-600">-{fmt(item.aitAmount)}</td>
                    )}
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-slate-900">{fmt(item.netEarning)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Vendor summary */}
          <div className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-[12px]">
            <div className="flex justify-between text-slate-500"><span>Gross items base</span><span className="font-mono tabular-nums">{fmt(vs.summary.grossItemBase)}</span></div>
            <div className="flex justify-between text-red-600"><span>Platform commission</span><span className="font-mono tabular-nums">-{fmt(vs.summary.totalCommission)}</span></div>
            {commission.aitEnabled && (
              <div className="flex justify-between text-amber-600">
                <span>AIT ({pct(commission.aitRate)} of commission)</span>
                <span className="font-mono tabular-nums">-{fmt(vs.summary.totalAit)}</span>
              </div>
            )}
            <Separator className="my-1" />
            <div className="flex justify-between font-bold text-slate-900">
              <span>Vendor net payable</span>
              <span className="font-mono text-[13px] tabular-nums">{fmt(vs.summary.vendorNetPayable)}</span>
            </div>
            {vs.deliveredAt && (
              <p className="text-[10px] text-slate-400">Delivered {formatDate(vs.deliveredAt)}</p>
            )}
          </div>
        </section>
      ))}

      {/* Order-level totals */}
      {commission.vendorSummaries.length > 1 && (
        <section className="rounded-xl border border-primary/30 bg-primary-tint/30 p-3.5">
          <SectionTitle icon={<TrendingDown className="h-3.5 w-3.5" />} title="Order-level commission totals" />
          <div className="space-y-1 text-[12px]">
            <div className="flex justify-between text-slate-600"><span>All vendors gross base</span><span className="font-mono tabular-nums">{fmt(commission.orderTotals.grossItemBase)}</span></div>
            <div className="flex justify-between text-red-600"><span>Total platform commission</span><span className="font-mono tabular-nums">-{fmt(commission.orderTotals.totalCommission)}</span></div>
            {commission.aitEnabled && (
              <div className="flex justify-between text-amber-600"><span>Total AIT</span><span className="font-mono tabular-nums">-{fmt(commission.orderTotals.totalAit)}</span></div>
            )}
            <Separator className="my-1" />
            <div className="flex justify-between font-bold text-slate-900"><span>Total vendor net payable</span><span className="font-mono tabular-nums">{fmt(commission.orderTotals.vendorNetPayable)}</span></div>
          </div>
        </section>
      )}

      {/* Disclaimer */}
      <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-[11px] text-slate-500">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
        <span>{commission.note}</span>
      </div>
    </div>
  );
}

// ── Tab: Accounting Vouchers ──────────────────────────────────────────────────

function VouchersTab({ orderId }: { orderId: string }) {
  const { data, isLoading, isError, refetch } = useGetAdminOrderVouchersQuery(orderId);
  const vouchers = (data?.data ?? []) as OrderVoucher[];
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const voucherTypeLabel = (type: string) =>
    type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  const statusColor = (status: string) => {
    if (status === "POSTED") return "border-[#A7E3C7] bg-[#E9F8F0] text-[#12805A]";
    if (status === "REVERSED") return "border-rose-200 bg-rose-50 text-rose-600";
    if (status === "CANCELLED") return "border-slate-200 bg-slate-50 text-slate-400";
    return "border-amber-200 bg-amber-50 text-amber-600";
  };

  const fmt = (n: number) =>
    `৳${n.toLocaleString("en-BD", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  if (isLoading) {
    return (
      <div className="space-y-3 px-4 py-4 sm:px-5">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-100" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-3 px-4 py-16 text-center sm:px-5">
        <AlertTriangle className="h-8 w-8 text-slate-300" aria-hidden />
        <p className="text-[13px] font-medium text-slate-600">Couldn&apos;t load vouchers.</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-[12px] font-semibold text-slate-600 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden />
          Retry
        </button>
      </div>
    );
  }

  if (vouchers.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 px-4 py-16 text-center sm:px-5">
        <span className="grid h-12 w-12 place-items-center rounded-xl bg-slate-100 text-slate-400">
          <BookOpen className="h-5 w-5" aria-hidden />
        </span>
        <p className="text-[14px] font-semibold text-slate-700">No accounting vouchers yet</p>
        <p className="text-[12px] text-slate-400">Vouchers are posted when this order is delivered or refunded.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3 px-4 py-4 sm:px-5">
      {vouchers.map((v) => {
        const isExpanded = expanded.has(v.id);
        return (
          <section key={v.id} className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            {/* Voucher header — click to expand */}
            <button
              type="button"
              onClick={() => toggle(v.id)}
              aria-expanded={isExpanded}
              className="flex w-full items-start gap-3 p-3.5 text-left transition-colors hover:bg-slate-50/60"
            >
              <div className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-primary-tint text-primary">
                <BookOpen className="h-3.5 w-3.5" aria-hidden />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[12px] font-bold text-slate-800">{v.voucherNumber}</span>
                  <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${statusColor(v.status)}`}>
                    {v.status}
                  </span>
                  {v.isReversed && (
                    <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-medium text-rose-600">
                      Reversed
                    </span>
                  )}
                  {v.reversalOfId && (
                    <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-600">
                      Reversal
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {voucherTypeLabel(v.voucherType)}
                  {v.eventTrigger && ` · ${v.eventTrigger.replace(/_/g, " ")}`}
                  {v.vendorId && " · Vendor book"}
                </p>
                <p className="text-[10px] text-slate-400">{formatDate(v.voucherDate)}{v.narration ? ` · ${v.narration}` : ""}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-mono text-[11px] text-slate-700">Dr {fmt(v.totalDebit)}</p>
                <p className="font-mono text-[11px] text-slate-700">Cr {fmt(v.totalCredit)}</p>
              </div>
              <ChevronDown
                className={`mt-1 h-4 w-4 shrink-0 text-slate-400 transition-transform ${isExpanded ? "rotate-180" : ""}`}
                aria-hidden
              />
            </button>

            {/* Ledger entries */}
            {isExpanded && (
              <div className="border-t border-slate-100">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[420px] text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/80">
                        <th className="px-3 py-1.5 font-semibold text-slate-500">Account</th>
                        <th className="px-3 py-1.5 text-right font-semibold text-slate-500">Debit</th>
                        <th className="px-3 py-1.5 text-right font-semibold text-slate-500">Credit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {v.ledgerEntries.map((e) => (
                        <tr key={e.id} className="hover:bg-slate-50/40">
                          <td className="px-3 py-1.5">
                            <p className="font-medium text-slate-700">{e.accountName}</p>
                            {e.accountCode && <p className="font-mono text-[9px] text-slate-400">{e.accountCode}</p>}
                            {e.description && <p className="text-[10px] text-slate-400">{e.description}</p>}
                          </td>
                          <td className="px-3 py-1.5 text-right font-mono tabular-nums text-slate-700">
                            {e.debitAmount > 0 ? fmt(e.debitAmount) : "—"}
                          </td>
                          <td className="px-3 py-1.5 text-right font-mono tabular-nums text-slate-700">
                            {e.creditAmount > 0 ? fmt(e.creditAmount) : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-slate-200 bg-slate-50/80 font-semibold">
                        <td className="px-3 py-1.5 text-slate-600">Total</td>
                        <td className="px-3 py-1.5 text-right font-mono tabular-nums text-slate-800">{fmt(v.totalDebit)}</td>
                        <td className="px-3 py-1.5 text-right font-mono tabular-nums text-slate-800">{fmt(v.totalCredit)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

function PaymentTab({ order }: { order: AdminOrderDetail }) {
  const payments = order.payments ?? [];
  const paid = payments.filter((p) => p.status === "PAID").reduce((s, p) => s + Number(p.amount || 0), 0);
  const due = Math.max(0, Number(order.totalAmount || 0) - paid);
  const refunds = order.refunds ?? [];

  return (
    <div className="space-y-4 px-4 py-4 sm:px-5">
      <section className="rounded-xl border border-slate-200/90 bg-white p-3.5">
        <SectionTitle icon={<CreditCard className="h-3.5 w-3.5" />} title="Payments" />
        {payments.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-[11px] text-slate-400">
            No payment records.
          </p>
        ) : (
          <div className="space-y-2">
            {payments.map((p, i) => (
              <div key={i} className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold capitalize text-slate-800">{p.method.toLowerCase()}</p>
                  <p className="text-[10px] text-slate-400">{p.paidAt ? `Paid ${formatDate(p.paidAt)}` : "Not paid"}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-mono text-[12px] font-bold text-slate-800">{formatCurrency(p.amount)}</span>
                  <PaymentStatusBadge status={p.status} />
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-[12px]">
          <div className="flex justify-between text-slate-600"><span>Order total</span><span className="font-mono">{formatCurrency(order.totalAmount)}</span></div>
          <div className="flex justify-between text-slate-600"><span>Paid</span><span className="font-mono text-[#12805A]">{formatCurrency(paid)}</span></div>
          {due > 0 && <div className="flex justify-between font-medium text-amber-600"><span>Outstanding</span><span className="font-mono">{formatCurrency(due)}</span></div>}
        </div>
      </section>

      {refunds.length > 0 && (
        <section className="rounded-xl border border-rose-100 bg-white p-3.5">
          <SectionTitle title="Refunds" />
          <div className="space-y-2">
            {refunds.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-3 rounded-lg border border-rose-100 bg-rose-50/50 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="font-mono text-[12px] font-bold text-rose-700">{formatCurrency(r.amount)}</p>
                  <p className="truncate text-[10px] text-rose-500">{r.reason || "No reason provided"}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-mono text-[10px] font-semibold uppercase text-rose-600">{r.status}</p>
                  <p className="text-[10px] text-rose-400">{formatDate(r.createdAt)}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

// ── Tab: Risk & Review ────────────────────────────────────────────────────────

function RiskTab({ order }: { order: AdminOrderDetail }) {
  const assessment = order.riskAssessment;
  const band = resolveRiskBand(assessment, order.riskScore);
  const hasBreakdown = !!assessment?.signals?.length;
  return (
    <div className="space-y-4 px-4 py-4 sm:px-5">
      <section className="rounded-xl border border-slate-200/90 bg-white p-3.5">
        <SectionTitle icon={<ShieldAlert className="h-3.5 w-3.5" />} title="Risk Assessment" />
        <div className="flex flex-wrap items-center gap-2">
          <RiskBandBadge band={band} size="md" />
          {order.riskScore !== null && order.riskScore !== undefined && (
            <span className="font-mono text-[12px] font-semibold text-slate-600">
              {Number(order.riskScore).toFixed(0)} / 100
            </span>
          )}
        </div>
        {assessment ? (
          <p className="mt-1.5 text-[10px] text-slate-400">
            Assessment v{assessment.version} · {formatDate(assessment.assessedAt)}
          </p>
        ) : (
          <p className="mt-1.5 text-[10px] text-slate-400">No stored assessment timestamp.</p>
        )}
      </section>

      <section className="rounded-xl border border-slate-200/90 bg-white p-3.5">
        <SectionTitle title="Signals" />
        {hasBreakdown ? (
          <ul className="space-y-1.5">
            {assessment!.signals.map((s) => (
              <li key={s.code} className="flex items-start gap-2 text-[12px]">
                <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${s.points >= 20 ? "bg-red-500" : s.points >= 10 ? "bg-amber-500" : "bg-slate-300"}`} />
                <span className="flex-1 text-slate-600">{s.detail}</span>
                <span className="font-mono text-[11px] text-slate-400">+{s.points}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-[11px] leading-relaxed text-slate-400">
            No signal breakdown stored — this order predates explainable risk scoring.
            {order.riskScore !== null && order.riskScore !== undefined && " Band shown is derived from the score."}
          </p>
        )}
      </section>

      {order.status === "PENDING" && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] leading-relaxed text-amber-700">
          This order is awaiting a decision. High-risk orders cannot enter fulfillment until reviewed —
          use Confirm / Reject / Cancel in the footer or the review queue.
        </p>
      )}
    </div>
  );
}

// ── Tab: Activity ─────────────────────────────────────────────────────────────

function ActivityTab({ order }: { order: AdminOrderDetail }) {
  const lifecycle = [
    { label: "Order placed", date: order.createdAt },
    { label: "Confirmed", date: order.confirmedAt },
    { label: "Paid", date: order.paidAt },
    { label: "Cancelled", date: order.cancelledAt },
  ].filter((e) => e.date);

  const voEvents = order.vendorOrders.flatMap((vo) =>
    (vo.statusEvents ?? []).map((ev) => ({
      key: ev.id,
      label: `${vo.vendor.storeName}: ${ev.fromStatus ?? "—"} → ${ev.toStatus}`,
      sub: ev.actorType.toLowerCase(),
      date: ev.createdAt,
    }))
  );

  const audit = (order.activity ?? []).map((a) => ({
    key: a.id,
    label: a.action,
    sub: a.entity,
    date: a.createdAt,
  }));

  return (
    <div className="space-y-4 px-4 py-4 sm:px-5">
      <section className="rounded-xl border border-slate-200/90 bg-white p-3.5">
        <SectionTitle icon={<Calendar className="h-3.5 w-3.5" />} title="Lifecycle" />
        <div className="space-y-1.5">
          {lifecycle.map((e) => (
            <div key={e.label} className="flex items-center justify-between text-[12px]">
              <span className="flex items-center gap-2 text-slate-600">
                <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                {e.label}
              </span>
              <span className="font-mono text-[10px] text-slate-400">{formatDate(e.date)}</span>
            </div>
          ))}
        </div>
      </section>

      {voEvents.length > 0 && (
        <section className="rounded-xl border border-slate-200/90 bg-white p-3.5">
          <SectionTitle icon={<Truck className="h-3.5 w-3.5" />} title="Vendor order transitions" />
          <div className="space-y-1.5">
            {voEvents.map((e) => (
              <div key={e.key} className="flex items-center justify-between gap-2 text-[12px]">
                <span className="min-w-0 truncate text-slate-600">{e.label} <span className="text-slate-400">({e.sub})</span></span>
                <span className="shrink-0 font-mono text-[10px] text-slate-400">{formatDate(e.date)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="rounded-xl border border-slate-200/90 bg-white p-3.5">
        <SectionTitle icon={<History className="h-3.5 w-3.5" />} title="Audit log" />
        {audit.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-[11px] text-slate-400">
            No audit entries recorded for this order.
          </p>
        ) : (
          <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
            {audit.map((e) => (
              <div key={e.key} className="flex items-center justify-between gap-2 text-[12px]">
                <span className="min-w-0 truncate text-slate-600">
                  {e.label} <span className="text-slate-400">· {e.sub}</span>
                </span>
                <span className="shrink-0 font-mono text-[10px] text-slate-400">{formatDate(e.date)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
