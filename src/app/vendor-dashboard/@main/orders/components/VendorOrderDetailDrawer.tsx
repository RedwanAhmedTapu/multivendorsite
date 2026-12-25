"use client";

import { useState, useEffect } from "react";
import {
  MapPin,
  Phone,
  User,
  Package,
  Truck,
  CreditCard,
  Calendar,
  Loader2,
  Copy,
  Check,
  AlertTriangle,
  ArrowRight,
  Info,
  PackageCheck,
  ShieldCheck,
  Printer,
  RotateCcw,
  CheckCircle2,
  RefreshCw,
  Ban,
  X,
  TrendingDown,
  Clock,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
  FulfillmentStatusBadge,
  CourierStatusBadge,
} from "@/components/orders/OrderStatusBadge";
import {
  useGetVendorOrderByIdQuery,
  useUpdateVendorOrderStatusMutation,
  useMarkVendorOrderForDeliveryMutation,
  useConfirmVendorCodOrderMutation,
  useConfirmVendorReturnReceiptMutation,
  useRequestVendorOrderCancelMutation,
  useAcceptVendorOrderMutation,
  useRejectVendorOrderMutation,
  useGetVendorOrderShippingLabelQuery,
  useGetVendorOrderCommissionQuery,
  type VendorAllowedStatus,
} from "@/features/vendorOrderApi";
import { VENDOR_NOTE_COPY, formatPaymentMethod, vendorActionError } from "@/lib/orders/vendor-order-actions";
import { CourierProviderBrand } from "@/components/courier/CourierProviderLogo";
import { AcceptanceTimeline } from "@/components/orders/AcceptanceTimeline";
import { useNow } from "@/lib/orders/use-now";

// ── Design-system primitives ─────────────────────────────────────────────────

const btnBase = "inline-flex items-center justify-center gap-1.5 rounded-md text-[12px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50";
const btnPrimary = `${btnBase} h-9 px-3 bg-primary text-white hover:bg-primary-hover`;
const btnOutline = `${btnBase} h-8 px-2.5 border border-slate-300 bg-white text-slate-600 hover:bg-slate-50`;
const btnGhost = `${btnBase} h-8 px-2.5 text-slate-500 hover:bg-slate-100`;
const inputCls = "h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-[12px] outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";
const textareaCls = "w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-[12px] outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 resize-none";

// ── Tabs ──────────────────────────────────────────────────────────────────────

const TABS = ["Overview", "Items", "Commission", "Courier & Tracking", "Activity"] as const;
type Tab = (typeof TABS)[number];

// ── Helpers ──────────────────────────────────────────────────────────────────

function fmtDate(iso?: string | null) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}

function fmtCurrency(n?: number | string | null) {
  if (n === undefined || n === null) return "—";
  return `৳${Number(n).toLocaleString("en-BD", { minimumFractionDigits: 0 })}`;
}

function SectionTitle({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <div className="flex items-center gap-2 pb-2">
      <div className="text-slate-400">{icon}</div>
      <h4 className="text-xs font-bold uppercase tracking-widest text-slate-600">{title}</h4>
    </div>
  );
}

function itemVariantLabel(item: { variant: { attributes?: { attributeValue?: { value?: string; attribute?: { name?: string } } | null }[] } }): string {
  return (item.variant.attributes ?? [])
    .map((a) => {
      const name = a.attributeValue?.attribute?.name;
      const value = a.attributeValue?.value;
      return name && value ? `${name}: ${value}` : null;
    })
    .filter(Boolean)
    .join(" · ");
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
      className="-m-2 inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:text-primary"
    >
      {copied ? <Check className="h-3 w-3 text-primary" /> : <Copy className="h-3 w-3" />}
    </button>
  );
}

// ── Print helpers (unchanged) ─────────────────────────────────────────────────

function printShippingLabel(params: {
  orderNumber: string; vendorStoreName: string; pickupAddressLine?: string;
  recipientName: string; recipientPhone: string; recipientAddress: string;
  courierProviderName: string; trackingId?: string; codAmount: number;
  itemWeight: number; itemQuantity: number; itemDescription?: string; shipmentLabel?: string;
}) {
  const win = window.open("", "_blank", "width=420,height=650");
  if (!win) { toast.error("Popup blocked — please allow popups to print the label"); return; }
  win.document.write(`<!DOCTYPE html><html><head><title>Shipping Label — ${params.orderNumber}</title>
    <style>*{box-sizing:border-box;}body{font-family:'Courier New',monospace;padding:16px;width:340px;margin:0 auto;color:#000;}
    .label-box{border:2px solid #000;padding:12px;}.row{display:flex;justify-content:space-between;margin-bottom:4px;}
    .divider{border-top:1px dashed #000;margin:10px 0;}.big{font-size:18px;font-weight:bold;}.small{font-size:11px;color:#333;}
    .section-title{font-size:10px;text-transform:uppercase;color:#555;margin-bottom:2px;}.value{font-size:14px;font-weight:600;}
    .cod-box{border:1px solid #000;padding:6px;text-align:center;margin-top:8px;}@media print{body{padding:0;}}</style>
    </head><body><div class="label-box">
    ${params.shipmentLabel ? `<p class="small" style="text-align:center;margin:0 0 6px;">${params.shipmentLabel}</p>` : ""}
    <div class="row"><span class="big">${params.courierProviderName}</span><span class="small">${params.trackingId ? "#" + params.trackingId : ""}</span></div>
    <div class="divider"></div><p class="section-title">From</p><p class="value">${params.vendorStoreName}</p>
    ${params.pickupAddressLine ? `<p class="small">${params.pickupAddressLine}</p>` : ""}
    <div class="divider"></div><p class="section-title">To</p><p class="value">${params.recipientName}</p>
    <p class="small">${params.recipientPhone}</p><p class="small">${params.recipientAddress}</p>
    <div class="divider"></div><div class="row small"><span>Order: ${params.orderNumber}</span><span>Qty: ${params.itemQuantity}</span></div>
    <div class="row small"><span>Weight: ${params.itemWeight} kg</span></div>
    ${params.itemDescription ? `<p class="small">${params.itemDescription}</p>` : ""}
    ${params.codAmount > 0 ? `<div class="cod-box"><p class="section-title" style="margin:0;">Collect (COD)</p><p class="big">৳${params.codAmount.toLocaleString()}</p></div>`
      : `<p class="small" style="text-align:center;margin-top:8px;">Prepaid — No COD</p>`}
    </div><script>window.onload=function(){window.print();};</script></body></html>`);
  win.document.close();
}

function printPackingSlip(params: {
  orderNumber: string; vendorStoreName: string; recipientName: string;
  items: { name: string; variantLabel?: string; sku?: string; quantity: number; price: number }[];
  totalQuantity: number; subtotal: number;
}) {
  const win = window.open("", "_blank", "width=480,height=700");
  if (!win) { toast.error("Popup blocked — please allow popups to print the packing slip"); return; }
  const rows = params.items.map((it) =>
    `<tr><td>${it.name}${it.variantLabel ? `<br/><span class="small">${it.variantLabel}</span>` : ""}${it.sku ? `<br/><span class="small">SKU: ${it.sku}</span>` : ""}</td>
    <td style="text-align:center;">${it.quantity}</td><td style="text-align:right;">৳${it.price.toLocaleString()}</td>
    <td style="text-align:right;">৳${(it.price * it.quantity).toLocaleString()}</td></tr>`).join("");
  win.document.write(`<!DOCTYPE html><html><head><title>Packing Slip — ${params.orderNumber}</title>
    <style>*{box-sizing:border-box;}body{font-family:Arial,sans-serif;padding:24px;color:#111;}h1{font-size:18px;margin:0 0 4px;}
    .small{font-size:11px;color:#555;}table{width:100%;border-collapse:collapse;margin-top:16px;font-size:12px;}
    th,td{border:1px solid #ccc;padding:6px 8px;text-align:left;vertical-align:top;}th{background:#f3f4f6;font-size:11px;text-transform:uppercase;}
    .totals{margin-top:12px;font-size:13px;}.totals div{display:flex;justify-content:space-between;max-width:280px;margin-left:auto;padding:2px 0;}
    .divider{border-top:1px dashed #999;margin:14px 0;}@media print{body{padding:0;}}</style></head>
    <body><h1>Packing Slip</h1><p class="small">Order ${params.orderNumber} · ${params.vendorStoreName}</p>
    <p class="small">Ship to: ${params.recipientName}</p><div class="divider"></div>
    <table><thead><tr><th>Item</th><th style="text-align:center;">Qty</th><th style="text-align:right;">Unit</th><th style="text-align:right;">Total</th></tr></thead>
    <tbody>${rows}</tbody></table>
    <div class="totals"><div><span>Total items</span><strong>${params.totalQuantity}</strong></div>
    <div><span>Vendor subtotal</span><strong>৳${params.subtotal.toLocaleString()}</strong></div></div>
    <p class="small" style="margin-top:24px;">Check all items before sealing the parcel.</p>
    <script>window.onload=function(){window.print();};</script></body></html>`);
  win.document.close();
}

const SIMPLE_PIPELINE: Record<string, { to: VendorAllowedStatus; label: string; color: string }> = {
  CONFIRMED: { to: "PROCESSING", label: "Start Processing", color: "bg-primary hover:bg-primary-hover" },
  PROCESSING: { to: "PACKAGING", label: "Mark as Packaging", color: "bg-violet-600 hover:bg-violet-700" },
};

// ── Modal primitive ───────────────────────────────────────────────────────────

function Modal({ open, onClose, title, icon, children }: {
  open: boolean; onClose: () => void; title: string; icon?: React.ReactNode; children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <h2 className="flex items-center gap-2 text-[13px] font-semibold text-slate-800">
            {icon}{title}
          </h2>
          <button onClick={onClose} className={btnGhost}><X className="h-4 w-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ── Mark-for-delivery dialog ──────────────────────────────────────────────────

function MarkForDeliveryDialog({ vendorOrderId, open, onOpenChange }: { vendorOrderId: string; open: boolean; onOpenChange: (v: boolean) => void }) {
  const [instruction, setInstruction] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [markForDelivery, { isLoading }] = useMarkVendorOrderForDeliveryMutation();

  const classifyBookingError = (msg: string) => {
    if (/recipient_(phone|secondary_phone|address|name)/i.test(msg)) return { hint: "Customer delivery details are incomplete — ask the customer to correct the delivery phone/address, then retry." };
    if (/service\s?able|mapping|pickup|coverage|provider|courier|timeout|unresolved|reconcil/i.test(msg)) return { hint: "Courier configuration or provider issue — contact support. Do not retry repeatedly." };
    return { hint: "Check the order details and try again. If it keeps failing, contact support." };
  };

  const handleSubmit = async () => {
    setError(null);
    try {
      const res = await markForDelivery({ vendorOrderId, specialInstruction: instruction || undefined }).unwrap();
      const booked = res?.data?.newlyBooked ?? [];
      const tracking = booked.map((b) => b.courierTrackingId ?? (b.consignmentNo != null ? `consignment ${b.consignmentNo}` : null)).filter(Boolean).join(", ");
      toast.success(tracking ? `Courier booked — tracking ${tracking}. Print the shipping label and hand over the parcel.` : "Courier booked — shipping label ready");
      onOpenChange(false);
    } catch (err) {
      const msg = vendorActionError(err, "Courier booking failed. Please try again.");
      setError(msg);
      toast.error(msg);
    }
  };

  return (
    <Modal open={open} onClose={() => onOpenChange(false)} title="Ship this order" icon={<Truck className="h-4 w-4 text-sky-600" />}>
      <div className="space-y-3 px-5 py-4">
        <p className="text-xs text-slate-500">Courier pickup will be booked automatically for every warehouse this order's items are stocked in.</p>
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-slate-600">Special instruction (optional)</label>
          <textarea className={textareaCls} rows={3} placeholder="e.g. Fragile, handle with care" value={instruction} onChange={(e) => setInstruction(e.target.value)} />
        </div>
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2" role="alert">
            <p className="text-xs font-semibold text-red-700">Booking failed</p>
            <p className="mt-0.5 break-words text-xs text-red-600">{error}</p>
            <p className="mt-1 text-[11px] text-red-500">{classifyBookingError(error).hint}</p>
          </div>
        )}
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">
        <button onClick={() => onOpenChange(false)} className={btnOutline}>Cancel</button>
        <button onClick={handleSubmit} disabled={isLoading} className={`${btnBase} h-9 px-3 bg-sky-600 text-white hover:bg-sky-700`}>
          {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Book Courier & Ship
        </button>
      </div>
    </Modal>
  );
}

// ── COD manual-confirm dialog ─────────────────────────────────────────────────

function ConfirmCodDialog({ vendorOrderId, open, onOpenChange }: { vendorOrderId: string; open: boolean; onOpenChange: (v: boolean) => void }) {
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [confirmCod, { isLoading }] = useConfirmVendorCodOrderMutation();

  const handleSubmit = async () => {
    if (!name.trim()) { toast.error("Enter who verified the customer"); return; }
    try {
      await confirmCod({ vendorOrderId, confirmedByName: name.trim(), note: note || undefined }).unwrap();
      toast.success("Order confirmed");
      onOpenChange(false);
    } catch (err) { toast.error(vendorActionError(err, "Couldn't confirm the order.")); }
  };

  return (
    <Modal open={open} onClose={() => onOpenChange(false)} title="Manually confirm COD order" icon={<ShieldCheck className="h-4 w-4 text-amber-600" />}>
      <div className="space-y-3 px-5 py-4">
        <p className="text-xs text-slate-500">Automated verification didn't clear this order. Only use this after you've personally verified the customer by phone.</p>
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-slate-600">Verified by</label>
          <input className={inputCls} placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-slate-600">Note (optional)</label>
          <textarea className={textareaCls} rows={3} placeholder="Any relevant note" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">
        <button onClick={() => onOpenChange(false)} className={btnOutline}>Cancel</button>
        <button onClick={handleSubmit} disabled={isLoading} className={`${btnBase} h-9 px-3 bg-amber-600 text-white hover:bg-amber-700`}>
          {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Confirm Order
        </button>
      </div>
    </Modal>
  );
}

// ── Return-receipt confirm dialog ─────────────────────────────────────────────

function ConfirmReturnDialog({ vendorOrderId, open, onOpenChange }: { vendorOrderId: string; open: boolean; onOpenChange: (v: boolean) => void }) {
  const [sellable, setSellable] = useState<boolean | null>(null);
  const [note, setNote] = useState("");
  const [confirmReturn, { isLoading }] = useConfirmVendorReturnReceiptMutation();

  const handleSubmit = async () => {
    if (sellable === null) { toast.error("Select whether the item is sellable"); return; }
    try {
      await confirmReturn({ vendorOrderId, sellable, note: note || undefined }).unwrap();
      toast.success("Return receipt confirmed");
      onOpenChange(false);
    } catch (err) { toast.error(vendorActionError(err, "Couldn't confirm the return.")); }
  };

  return (
    <Modal open={open} onClose={() => onOpenChange(false)} title="Confirm returned parcel" icon={<PackageCheck className="h-4 w-4 text-orange-600" />}>
      <div className="space-y-3 px-5 py-4">
        <div className="flex gap-2">
          <button onClick={() => setSellable(true)} className={`flex-1 h-9 rounded-md border text-[12px] font-semibold transition-colors ${sellable === true ? "border-[#16A36A] bg-[#16A36A] text-white" : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"}`}>Sellable</button>
          <button onClick={() => setSellable(false)} className={`flex-1 h-9 rounded-md border text-[12px] font-semibold transition-colors ${sellable === false ? "border-rose-600 bg-rose-600 text-white" : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"}`}>Damaged</button>
        </div>
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-slate-600">Note (optional)</label>
          <textarea className={textareaCls} rows={3} placeholder="Condition details" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">
        <button onClick={() => onOpenChange(false)} className={btnOutline}>Cancel</button>
        <button onClick={handleSubmit} disabled={isLoading} className={`${btnBase} h-9 px-3 bg-orange-600 text-white hover:bg-orange-700`}>
          {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Confirm Receipt
        </button>
      </div>
    </Modal>
  );
}

// ── Shipping label dialog ─────────────────────────────────────────────────────

function ShippingLabelDialog({ vendorOrderId, orderNumber, open, onOpenChange }: { vendorOrderId: string; orderNumber?: string; open: boolean; onOpenChange: (v: boolean) => void }) {
  const { data, isLoading, isError } = useGetVendorOrderShippingLabelQuery(vendorOrderId, { skip: !open });
  const label = data?.data;
  const shipments = label?.courierOrders ?? [];

  return (
    <Modal open={open} onClose={() => onOpenChange(false)} title={`Shipping Label${shipments.length > 1 ? "s" : ""}`} icon={<Printer className="h-4 w-4 text-slate-700" />}>
      <div className="px-5 py-4">
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-slate-400"><Loader2 className="h-5 w-5 animate-spin" />Loading label…</div>
        ) : isError || !label ? (
          <div className="flex flex-col items-center justify-center gap-2 py-10 text-slate-400"><AlertTriangle className="h-6 w-6 opacity-40" /><p className="text-sm">Shipping label not available yet.</p></div>
        ) : (
          <div className="max-h-[60vh] space-y-3 overflow-y-auto">
            {shipments.length === 0 && <p className="py-6 text-center text-sm text-slate-400">No active shipment found.</p>}
            {shipments.map((co, idx) => (
              <div key={co.id} className="rounded-xl border border-slate-200 p-4">
                <div className="mb-2 flex items-center justify-between">
                  <div>
                    {shipments.length > 1 && <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Shipment {idx + 1} of {shipments.length}</p>}
                    <p className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                      <CourierProviderBrand name={co.courier_providers?.name} displayName={co.courier_providers?.displayName} logo={co.courier_providers?.logo} size={24} />
                      {co.courier_providers?.displayName || co.courier_providers?.name || "Courier"}
                    </p>
                  </div>
                  <CourierStatusBadge status={co.status} size="sm" />
                </div>
                <div className="mb-3 space-y-1 text-xs text-slate-500">
                  <p>To: <span className="font-medium text-slate-700">{co.recipientName}</span></p>
                  <p>{co.recipientPhone}</p>
                  <p>{co.recipientAddress}</p>
                  <p>Qty: {co.itemQuantity} · Weight: {co.itemWeight}kg{co.codAmount > 0 && <> · COD: {fmtCurrency(co.codAmount)}</>}</p>
                </div>
                <button
                  className={`${btnBase} h-9 w-full bg-slate-800 px-3 text-white hover:bg-slate-900`}
                  onClick={() => printShippingLabel({
                    orderNumber: orderNumber ?? label.orderId,
                    vendorStoreName: label.vendor?.storeName ?? "Store",
                    pickupAddressLine: label.vendor?.pickupAddress?.detailsAddress,
                    recipientName: co.recipientName,
                    recipientPhone: co.recipientPhone,
                    recipientAddress: co.recipientAddress,
                    courierProviderName: co.courier_providers?.displayName || co.courier_providers?.name || "Courier",
                    trackingId: co.courierTrackingId,
                    codAmount: co.codAmount,
                    itemWeight: co.itemWeight,
                    itemQuantity: co.itemQuantity,
                    itemDescription: co.itemDescription,
                    shipmentLabel: shipments.length > 1 ? `Shipment ${idx + 1} of ${shipments.length}` : undefined,
                  })}
                >
                  <Printer className="h-3.5 w-3.5" />Print This Label
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="flex justify-end border-t border-slate-100 px-5 py-3">
        <button onClick={() => onOpenChange(false)} className={btnOutline}>Close</button>
      </div>
    </Modal>
  );
}

// ── Acceptance countdown helper (P1-1) ────────────────────────────────────────

function acceptanceCountdown(deadlineIso: string | null | undefined, now: number): string | null {
  if (!deadlineIso) return null;
  const ms = new Date(deadlineIso).getTime() - now;
  if (Number.isNaN(ms)) return null;
  if (ms <= 0) return "Deadline passed";
  const h = Math.floor(ms / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  return h > 0 ? `Accept within ${h}h ${m}m` : `Accept within ${m}m`;
}

const ACCEPTANCE_LABEL: Record<string, { text: string; cls: string }> = {
  PENDING: { text: "Awaiting your response", cls: "border-amber-200 bg-amber-50 text-amber-700" },
  ACCEPTED: { text: "Accepted", cls: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  REJECTED: { text: "Rejected — under admin review", cls: "border-red-200 bg-red-50 text-red-700" },
  EXPIRED: { text: "Acceptance window expired — under admin review", cls: "border-slate-200 bg-slate-50 text-slate-600" },
  NOT_APPLICABLE: { text: "", cls: "" },
};

// ── Reject dialog (P1-1) ─────────────────────────────────────────────────────

function RejectOrderDialog({ open, onOpenChange, onSubmit, submitting }: { open: boolean; onOpenChange: (v: boolean) => void; onSubmit: (reason: string) => void; submitting: boolean }) {
  const [reason, setReason] = useState("");
  const trimmed = reason.trim();
  return (
    <Modal open={open} onClose={() => onOpenChange(false)} title="Reject this order" icon={<XCircle className="h-4 w-4 text-red-500" />}>
      <div className="space-y-3 px-5 py-4">
        <p className="text-xs text-slate-500">Your rejection is recorded and sent to FinixMart for review. Other vendors' items on this order are not affected. This does not cancel anything by itself.</p>
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-slate-600">Reason (required, min 5 characters)</label>
          <textarea className={textareaCls} rows={3} placeholder="e.g. Item out of stock, unable to fulfil this order…" value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">
        <button onClick={() => onOpenChange(false)} disabled={submitting} className={btnOutline}>Back</button>
        <button disabled={submitting || trimmed.length < 5 || trimmed.length > 500} onClick={() => onSubmit(trimmed)} className={`${btnBase} h-9 px-3 bg-red-600 text-white hover:bg-red-700`}>
          {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Reject order"}
        </button>
      </div>
    </Modal>
  );
}

// ── Cancel request dialog ─────────────────────────────────────────────────────

function CancelRequestDialog({ open, onOpenChange, onSubmit, submitting }: { vendorOrderId: string; open: boolean; onOpenChange: (v: boolean) => void; onSubmit: (reason: string) => void; submitting: boolean }) {
  const [reason, setReason] = useState("");
  const trimmed = reason.trim();
  return (
    <Modal open={open} onClose={() => onOpenChange(false)} title="Request order cancellation" icon={<Ban className="h-4 w-4 text-red-500" />}>
      <div className="space-y-3 px-5 py-4">
        <p className="text-xs text-slate-500">FinixMart will review your request. Only your items on this order are affected — other vendors' items are not.</p>
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-slate-600">Reason (required, min 5 characters)</label>
          <textarea className={textareaCls} rows={3} placeholder="e.g. Item out of stock, unable to fulfil this order…" value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">
        <button onClick={() => onOpenChange(false)} disabled={submitting} className={btnOutline}>Back</button>
        <button disabled={submitting || trimmed.length < 5} onClick={() => onSubmit(trimmed)} className={`${btnBase} h-9 px-3 bg-red-600 text-white hover:bg-red-700`}>
          {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Send request"}
        </button>
      </div>
    </Modal>
  );
}

// ── Commission tab ────────────────────────────────────────────────────────────

function CommissionTab({ vendorOrderId }: { vendorOrderId: string }) {
  const { data, isLoading, isError } = useGetVendorOrderCommissionQuery(vendorOrderId);
  const commission = data?.data;

  if (isLoading) {
    return (
      <div className="space-y-3 p-5">
        {[1, 2, 3].map((i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100" />)}
      </div>
    );
  }

  if (isError || !commission) {
    return (
      <div className="flex flex-col items-center gap-2 py-12 text-slate-400">
        <AlertTriangle className="h-6 w-6 opacity-40" />
        <p className="text-sm">Couldn't load commission data.</p>
      </div>
    );
  }

  const fmt = (n: number) => `৳${n.toLocaleString("en-BD", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="divide-y divide-slate-100">
      {/* Per-item table */}
      <div className="px-5 py-4">
        <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">Per-item breakdown</p>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[560px] text-[12px]">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50">
                <th className="h-9 px-3 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">Product</th>
                <th className="h-9 px-3 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">SKU</th>
                <th className="h-9 px-2 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">Qty</th>
                <th className="h-9 px-3 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">Item base</th>
                <th className="h-9 px-3 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">Comm %</th>
                <th className="h-9 px-3 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">Commission</th>
                {commission.aitEnabled && <th className="h-9 px-3 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">AIT</th>}
                <th className="h-9 px-3 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">Net earning</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {commission.items.map((item) => (
                <tr key={item.orderItemId} className="hover:bg-slate-50/60">
                  <td className="px-3 py-2 font-medium text-slate-800">{item.productName}</td>
                  <td className="px-3 py-2 font-mono text-slate-500">{item.sku}</td>
                  <td className="px-2 py-2 text-right tabular-nums text-slate-700">{item.quantity}</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">{fmt(item.lineBase)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                    {item.commissionRate.toFixed(1)}%
                    <span className="ml-1 text-[10px] text-slate-400">({item.commissionRateSource})</span>
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-red-600">{fmt(item.commissionAmount)}</td>
                  {commission.aitEnabled && <td className="px-3 py-2 text-right font-mono tabular-nums text-amber-600">{fmt(item.aitAmount)}</td>}
                  <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums text-slate-900">{fmt(item.netEarning)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Summary */}
      <div className="px-5 py-4">
        <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">Order summary</p>
        <dl className="ml-auto max-w-[280px] space-y-1.5 text-[13px]">
          <div className="flex justify-between">
            <dt className="text-slate-500">Gross items subtotal</dt>
            <dd className="font-mono tabular-nums text-slate-700">{fmt(commission.summary.grossItemBase)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-500">Platform commission</dt>
            <dd className="font-mono tabular-nums text-red-600">−{fmt(commission.summary.totalCommission)}</dd>
          </div>
          {commission.aitEnabled ? (
            <div className="flex justify-between">
              <dt className="text-slate-500">AIT ({commission.aitRate}% of commission)</dt>
              <dd className="font-mono tabular-nums text-amber-600">−{fmt(commission.summary.totalAit)}</dd>
            </div>
          ) : (
            <div className="flex justify-between">
              <dt className="text-slate-400 italic">AIT</dt>
              <dd className="text-slate-400 italic text-[12px]">Not enabled</dd>
            </div>
          )}
          <div className="flex justify-between border-t border-slate-200 pt-1.5">
            <dt className="font-semibold text-slate-700">Vendor net payable</dt>
            <dd className="font-mono text-sm font-bold tabular-nums text-slate-900">{fmt(commission.summary.vendorNetPayable)}</dd>
          </div>
        </dl>
      </div>

      {/* AIT note */}
      <div className="px-5 py-4">
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] text-amber-700">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          <span>{commission.note}</span>
        </div>
      </div>
    </div>
  );
}

// ── Main Drawer ───────────────────────────────────────────────────────────────

interface Props {
  vendorOrderId: string | null;
  onClose: () => void;
}

export function VendorOrderDetailDrawer({ vendorOrderId, onClose }: Props) {
  const { data, isLoading, isError, error, refetch } = useGetVendorOrderByIdQuery(vendorOrderId!, { skip: !vendorOrderId });
  const loadStatus = (error as { status?: number | string } | undefined)?.status;
  const order = data?.data;

  const [activeTab, setActiveTab] = useState<Tab>("Overview");
  // Re-render the acceptance countdown on a 30s tick (cleaned up on unmount).
  const now = useNow(30_000);

  const [updateStatus, { isLoading: updating }] = useUpdateVendorOrderStatusMutation();
  const [shipDialogOpen, setShipDialogOpen] = useState(false);
  const [codDialogOpen, setCodDialogOpen] = useState(false);
  const [returnDialogOpen, setReturnDialogOpen] = useState(false);
  const [labelDialogOpen, setLabelDialogOpen] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [requestCancel, { isLoading: requestingCancel }] = useRequestVendorOrderCancelMutation();
  const [acceptOrder, { isLoading: accepting }] = useAcceptVendorOrderMutation();
  const [rejectOrder, { isLoading: rejecting }] = useRejectVendorOrderMutation();

  const courierOrders = order?.courierOrders ?? [];
  const vendorActions = order?.vendorActions;
  const notes = vendorActions?.notes ?? [];
  const simpleStep = order && vendorActions?.nextStatus ? SIMPLE_PIPELINE[order.status] : undefined;
  const needsShipping = !!vendorActions?.canMarkForDelivery;
  const needsCodOverride = !!vendorActions?.canConfirmCod;
  const needsReturnConfirm = !!vendorActions?.canConfirmReturn;
  const canViewLabel = courierOrders.length > 0;
  const canRequestCancel = !!vendorActions?.canRequestCancel;
  const cancelRequestStatus = order?.cancelRequestStatus ?? null;

  // P1-1 acceptance state: only a CONFIRMED leg awaiting acceptance shows
  // Accept/Reject. ACCEPTED legs proceed through the normal pipeline.
  const acceptanceStatus = order?.acceptanceStatus ?? null;
  const acceptancePending = order?.status === "CONFIRMED" && acceptanceStatus === "PENDING";
  const acceptanceBanner = order && acceptanceStatus && acceptanceStatus !== "ACCEPTED" && acceptanceStatus !== "NOT_APPLICABLE"
    ? ACCEPTANCE_LABEL[acceptanceStatus]
    : undefined;
  const countdown = acceptancePending ? acceptanceCountdown(order?.acceptanceDeadlineAt, now) : null;

  // Reset tab when a new order is opened
  useEffect(() => { setActiveTab("Overview"); }, [vendorOrderId]);

  // Close drawer on Escape
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const handleRequestCancel = async (reason: string) => {
    if (!order) return;
    try {
      await requestCancel({ vendorOrderId: order.id, reason }).unwrap();
      toast.success("Cancellation request sent — FinixMart will review it.");
      setCancelDialogOpen(false);
    } catch (err) { toast.error(vendorActionError(err, "Couldn't send the cancellation request.")); }
  };

  const handleSimpleUpdate = async () => {
    if (!order || !simpleStep) return;
    try {
      await updateStatus({ vendorOrderId: order.id, status: simpleStep.to }).unwrap();
      toast.success(`Order moved to ${simpleStep.to.toLowerCase()}`);
    } catch (err) { toast.error(vendorActionError(err, "Couldn't update the order status.")); }
  };

  const handleAccept = async () => {
    if (!order) return;
    try {
      await acceptOrder({ vendorOrderId: order.id }).unwrap();
      toast.success("Order accepted — moved to processing.");
    } catch (err) { toast.error(vendorActionError(err, "Couldn't accept the order.")); }
  };

  const handleReject = async (reason: string) => {
    if (!order) return;
    try {
      await rejectOrder({ vendorOrderId: order.id, reason }).unwrap();
      toast.success("Rejection recorded — FinixMart will review it.");
      setRejectDialogOpen(false);
    } catch (err) { toast.error(vendorActionError(err, "Couldn't reject the order.")); }
  };

  if (!vendorOrderId) return null;

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" onClick={onClose} aria-hidden />

      {/* Drawer */}
      <div className="fixed inset-y-0 right-0 z-50 flex w-full flex-col bg-white shadow-xl sm:w-[480px] lg:w-[560px]" role="dialog" aria-modal="true">
        {/* Header — neutral surface, same language as the admin drawer */}
        <div className="flex-shrink-0 border-b border-slate-200 bg-white px-4 py-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono text-lg font-bold text-slate-900">
                #{order?.order.orderNumber || (vendorOrderId.slice(-8).toUpperCase())}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">{order ? fmtDate(order.createdAt) : "Loading…"}</p>
            </div>
            <div className="flex items-center gap-2">
              {order && (
                <div className="flex min-w-0 flex-col items-end gap-1.5">
                  <OrderStatusBadge status={order.status} size="md" />
                  <div className="flex flex-wrap justify-end gap-1">
                    <PaymentStatusBadge status={order.order.paymentStatus} />
                    <FulfillmentStatusBadge status={order.fulfillmentStatus} />
                  </div>
                </div>
              )}
              <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Action zone */}
          {order && (
            <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
              {acceptanceBanner && (
                <div role="note" className={`rounded-lg border px-3 py-2 ${acceptanceBanner.cls}`}>
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide">
                    <Clock className="h-3 w-3" />
                    {acceptanceBanner.text}
                    {acceptancePending && countdown && <span className="normal-case font-medium">· {countdown}</span>}
                  </p>
                  {order.rejectionReason && acceptanceStatus === "REJECTED" && (
                    <p className="mt-0.5 text-xs leading-relaxed text-red-600/90">Reason: {order.rejectionReason}</p>
                  )}
                </div>
              )}
              {order.cancelledAt && (
                <div role="note" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-700">
                    Cancelled{order.cancelledByType ? ` by ${order.cancelledByType.toLowerCase()}` : ""} · {fmtDate(order.cancelledAt)}
                  </p>
                  {order.cancelReason && (
                    <p className="mt-0.5 text-xs leading-relaxed text-rose-600/90">Reason: {order.cancelReason}</p>
                  )}
                </div>
              )}
              {notes.map((n) => (
                <div key={n} role="note" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-700">{VENDOR_NOTE_COPY[n].title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-amber-700/90">{VENDOR_NOTE_COPY[n].body}</p>
                </div>
              ))}

              {needsCodOverride && (
                <button className={`${btnBase} w-full h-10 bg-amber-600 text-white hover:bg-amber-700`} onClick={() => setCodDialogOpen(true)}>
                  <ShieldCheck className="h-4 w-4" />Manually Confirm COD
                </button>
              )}

              {acceptancePending && (
                <>
                  <button disabled={accepting || rejecting} className={`${btnBase} w-full h-10 text-white bg-emerald-600 hover:bg-emerald-700`} onClick={handleAccept}>
                    {accepting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    Accept Order{countdown ? ` — ${countdown}` : ""}
                  </button>
                  <button disabled={accepting || rejecting} className={`${btnBase} w-full h-9 border border-red-200 text-red-600 hover:bg-red-50`} onClick={() => setRejectDialogOpen(true)}>
                    <XCircle className="h-4 w-4" />Reject Order
                  </button>
                </>
              )}

              {simpleStep && !acceptancePending && (
                <button disabled={updating} className={`${btnBase} w-full h-10 text-white ${simpleStep.color}`} onClick={handleSimpleUpdate}>
                  {updating ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                  {simpleStep.label}
                </button>
              )}

              {needsShipping && (
                <button className={`${btnBase} w-full h-10 bg-sky-600 text-white hover:bg-sky-700`} onClick={() => setShipDialogOpen(true)}>
                  <Truck className="h-4 w-4" />Book Courier & Ship
                </button>
              )}

              {needsReturnConfirm && (
                <button className={`${btnBase} w-full h-10 bg-orange-600 text-white hover:bg-orange-700`} onClick={() => setReturnDialogOpen(true)}>
                  <PackageCheck className="h-4 w-4" />Confirm Return Receipt
                </button>
              )}

              {cancelRequestStatus === "PENDING" && (
                <div role="note" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-700">Cancellation requested</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-amber-700/90">Awaiting FinixMart review{order.cancelRequestReason ? ` — "${order.cancelRequestReason}"` : ""}.</p>
                </div>
              )}
              {cancelRequestStatus === "REJECTED" && (
                <div role="note" className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">Cancel request denied</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{order.cancelRequestReason ?? "FinixMart declined the cancellation request."}</p>
                </div>
              )}

              {canViewLabel && (
                <button className={`${btnBase} w-full h-9 border border-slate-300 bg-white text-slate-600 hover:bg-slate-50`} onClick={() => setLabelDialogOpen(true)}>
                  <Printer className="h-4 w-4" />View / Print Shipping Label{courierOrders.length > 1 ? "s" : ""}
                </button>
              )}

              {order.items.length > 0 && (
                <button
                  className={`${btnBase} w-full h-9 border border-slate-300 bg-white text-slate-600 hover:bg-slate-50`}
                  onClick={() => printPackingSlip({
                    orderNumber: order.order.orderNumber,
                    vendorStoreName: order.vendor?.storeName ?? "Vendor",
                    recipientName: order.order.address?.receiverFullName ?? "Customer",
                    items: order.items.map((it) => ({ name: it.variant?.product?.name ?? "Item", variantLabel: itemVariantLabel(it) || undefined, sku: it.variant?.sku, quantity: it.quantity, price: Number(it.price) || 0 })),
                    totalQuantity: order.items.reduce((n, it) => n + it.quantity, 0),
                    subtotal: Number(order.subtotal) || 0,
                  })}
                >
                  <Printer className="h-4 w-4" />Print Packing Slip
                </button>
              )}

              {canRequestCancel && (
                <button className={`${btnBase} w-full h-9 border border-red-200 text-red-600 hover:bg-red-50`} onClick={() => setCancelDialogOpen(true)}>
                  <Ban className="h-4 w-4" />Request Cancellation
                </button>
              )}
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="flex-shrink-0 border-b border-slate-200 bg-white px-4">
          <div className="flex gap-0 overflow-x-auto">
            {TABS.map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`relative flex items-center gap-1.5 whitespace-nowrap px-2.5 pb-2.5 pt-1.5 text-[13px] font-semibold transition-colors
                  ${activeTab === tab ? "text-primary" : "text-slate-500 hover:text-slate-700"}`}
              >
                {tab}
                {activeTab === tab && <span className="absolute inset-x-1 -bottom-px h-0.5 rounded-full bg-primary" />}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="flex items-center justify-center gap-2 py-20 text-slate-400">
              <Loader2 className="h-5 w-5 animate-spin" />Loading order…
            </div>
          ) : isError && loadStatus !== 404 ? (
            <div role="alert" className="flex flex-col items-center justify-center gap-3 px-6 py-20 text-center">
              <AlertTriangle className="h-8 w-8 text-red-400" aria-hidden />
              <p className="text-sm font-medium text-slate-700">
                {loadStatus === 403 ? "You don't have access to this order." : "Couldn't load this order."}
              </p>
              {loadStatus !== 403 && <button onClick={() => refetch()} className={`${btnOutline} h-9 gap-2`}><RefreshCw className="h-4 w-4" />Try again</button>}
            </div>
          ) : !order ? (
            <div className="flex flex-col items-center justify-center gap-2 py-20 text-slate-400">
              <AlertTriangle className="h-8 w-8 opacity-40" /><p className="text-sm">Order not found</p>
            </div>
          ) : (
            <>
              {/* ── OVERVIEW TAB ── */}
              {activeTab === "Overview" && (
                <div className="divide-y divide-slate-100">
                  {/* Customer */}
                  <section className="px-6 py-5">
                    <SectionTitle icon={<User className="h-4 w-4" />} title="Customer" />
                    <div className="mt-3 space-y-2">
                      {order.order.user && (
                        <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-tint text-sm font-bold text-primary">
                            {order.order.user.name?.[0]?.toUpperCase() || "G"}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-slate-800">{order.order.user.name || "Guest"}</p>
                          </div>
                          {order.order.user.phone && (
                            <div className="flex items-center gap-1 text-xs text-slate-500"><Phone className="h-3 w-3" />{order.order.user.phone}</div>
                          )}
                        </div>
                      )}
                      {order.order.address && (
                        <div className="rounded-xl bg-slate-50 p-3">
                          <div className="flex items-start gap-2">
                            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <div className="flex-1 space-y-0.5 text-xs">
                              <div className="flex items-center justify-between">
                                <p className="font-semibold text-slate-700">{order.order.address.receiverFullName}</p>
                                <div className="flex items-center gap-1.5">
                                  <span className="text-slate-500">{order.order.address.phone}</span>
                                  <CopyButton value={order.order.address.phone} />
                                </div>
                              </div>
                              <p className="text-slate-500">{order.order.address.address}{order.order.address.landmark && `, near ${order.order.address.landmark}`}</p>
                              <p className="text-slate-400">{[order.order.address.city, order.order.address.zone, (order.order.address as any).state].filter(Boolean).join(", ")}</p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </section>

                  {/* Payment */}
                  <section className="px-6 py-5">
                    <SectionTitle icon={<CreditCard className="h-4 w-4" />} title="Payment" />
                    <div className="mt-3 space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <div className="rounded-xl bg-slate-50 p-3">
                          <p className="mb-1 text-[11px] text-slate-500">Status</p>
                          <PaymentStatusBadge status={order.order.paymentStatus} size="md" />
                        </div>
                        <div className="rounded-xl bg-slate-50 p-3">
                          <p className="mb-1 text-[11px] text-slate-500">Order total</p>
                          <p className="font-mono text-sm font-bold text-slate-900">{fmtCurrency(order.order.totalAmount)}</p>
                        </div>
                      </div>
                      {formatPaymentMethod(order.order.paymentmethod) && (
                        <div className="flex items-center justify-between px-1">
                          <span className="text-xs text-slate-500">Method</span>
                          <span className="text-xs font-semibold text-slate-700">{formatPaymentMethod(order.order.paymentmethod)}</span>
                        </div>
                      )}
                      {(order.order.payments?.length ?? 0) > 0 && (
                        <div className="overflow-hidden rounded-xl border border-slate-200">
                          {order.order.payments!.map((p, i) => (
                            <div key={i} className="flex items-center justify-between border-b border-slate-100 px-3 py-2 text-xs last:border-0">
                              <div className="min-w-0">
                                <p className="font-medium capitalize text-slate-700">{formatPaymentMethod(p.method) || p.method}</p>
                                {p.paidAt && <p className="text-[10px] text-slate-400">{fmtDate(p.paidAt)}</p>}
                              </div>
                              <div className="ml-3 shrink-0 text-right">
                                <p className="font-mono font-semibold text-slate-800">{fmtCurrency(p.amount)}</p>
                                <PaymentStatusBadge status={p.status} />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="flex items-start gap-1.5 px-1">
                        <Info className="mt-0.5 h-3 w-3 shrink-0 text-slate-400" />
                        <p className="text-[11px] text-slate-400">Payment is managed by the platform. Contact support for payment issues.</p>
                      </div>
                    </div>
                  </section>

                  {/* Timeline */}
                  <section className="px-6 py-5">
                    <SectionTitle icon={<Calendar className="h-4 w-4" />} title="Timeline" />
                    <div className="relative mt-3">
                      <div className="absolute bottom-2 left-[7px] top-2 w-px bg-slate-200" />
                      <div className="space-y-3">
                        {[
                          { label: "Order placed", date: order.order.createdAt, done: true },
                          { label: "Confirmed", date: order.order.confirmedAt, done: order.status !== "PENDING" },
                          { label: "Accepted by store", date: order.acceptedAt, done: !!order.acceptedAt },
                          { label: "Processing", date: null, done: ["PROCESSING", "PACKAGING", "SHIPPED", "DELIVERED"].includes(order.status) },
                          { label: "Packaging", date: null, done: ["PACKAGING", "SHIPPED", "DELIVERED"].includes(order.status) },
                          { label: "Shipped", date: order.shippedAt, done: ["SHIPPED", "DELIVERED"].includes(order.status) },
                          { label: "Delivered", date: order.deliveredAt, done: order.status === "DELIVERED" },
                        ].map(({ label, date, done }) => (
                          <div key={label} className="relative flex items-center gap-3">
                            <div className={`z-10 h-3.5 w-3.5 shrink-0 rounded-full border-2 ${done ? "border-primary bg-primary" : "border-slate-300 bg-white"}`} />
                            <span className={`flex-1 text-xs ${done ? "font-medium text-slate-700" : "text-slate-400"}`}>{label}</span>
                            {date && <span className="font-mono text-[10px] text-slate-400">{fmtDate(date)}</span>}
                          </div>
                        ))}
                      </div>
                    </div>
                    {order.promisedDispatchAt && !["DELIVERED", "CANCELLED", "RETURNED"].includes(order.status) && (
                      <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
                        Promised dispatch by <span className="font-semibold text-slate-700">{fmtDate(order.promisedDispatchAt)}</span>
                      </p>
                    )}
                    {order.cancelledAt && (
                      <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2">
                        <p className="text-[11px] font-semibold text-rose-700">
                          Cancelled {fmtDate(order.cancelledAt)}{order.cancelledByType ? ` · by ${order.cancelledByType.toLowerCase()}` : ""}
                        </p>
                        {order.cancelReason && <p className="mt-0.5 text-[11px] text-rose-600/90">{order.cancelReason}</p>}
                      </div>
                    )}
                  </section>
                </div>
              )}

              {/* ── ITEMS TAB ── */}
              {activeTab === "Items" && (
                <div className="px-6 py-5">
                  <div className="space-y-2">
                    {order.items.map((item) => (
                      <div key={item.id} className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white">
                          {item.variant.product.images?.[0]?.url ? (
                            <img src={item.variant.product.images[0].url} alt={item.variant.product.name} className="h-full w-full object-cover" />
                          ) : <Package className="h-5 w-5 text-slate-300" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-800">{item.variant.product.name}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-slate-400">SKU: {item.variant.sku}</p>
                          {itemVariantLabel(item) && <p className="mt-0.5 text-[11px] text-slate-500">{itemVariantLabel(item)}</p>}
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            Qty: <span className="font-semibold">{item.quantity}</span>
                            {(item.deliveredQuantity ?? 0) > 0 && <span className="ml-2 text-[#12805A]">· delivered {item.deliveredQuantity}</span>}
                            {(item.returnedQuantity ?? 0) > 0 && <span className="ml-2 text-orange-600">· returned {item.returnedQuantity}</span>}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="font-mono text-sm font-bold text-slate-900">{fmtCurrency(item.price * item.quantity)}</p>
                          <p className="text-[10px] text-slate-400">{fmtCurrency(item.price)} each</p>
                        </div>
                      </div>
                    ))}
                    <div className="flex items-center justify-between px-1 pt-2">
                      <span className="text-xs text-slate-500">Subtotal</span>
                      <span className="font-mono text-sm font-bold text-slate-900">{fmtCurrency(order.subtotal)}</span>
                    </div>
                    {order.shippingCost > 0 && (
                      <div className="flex items-center justify-between px-1">
                        <span className="text-xs text-slate-500">Shipping</span>
                        <span className="font-mono text-xs text-slate-700">{fmtCurrency(order.shippingCost)}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ── COMMISSION TAB ── */}
              {activeTab === "Commission" && <CommissionTab vendorOrderId={order.id} />}

              {/* ── COURIER & TRACKING TAB ── */}
              {activeTab === "Courier & Tracking" && (
                <div className="px-6 py-5">
                  {courierOrders.length > 0 ? (
                    <div className="space-y-3">
                      {courierOrders.map((co, idx) => (
                        <div key={co.id} className="rounded-xl border border-blue-100 bg-blue-50 p-4">
                          {courierOrders.length > 1 && <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-blue-400">Shipment {idx + 1} of {courierOrders.length}</p>}
                          <div className="mb-2 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <CourierProviderBrand name={co.courier_providers?.name} displayName={co.courier_providers?.displayName} logo={co.courier_providers?.logo} size={24} />
                              <span className="text-sm font-semibold text-blue-800">{co.courier_providers?.displayName || co.courier_providers?.name || "Courier"}</span>
                            </div>
                            <CourierStatusBadge status={co.status} size="md" />
                          </div>
                          {(co.bookingState === "IN_FLIGHT" || co.bookingState === "NEEDS_RECONCILIATION") && (
                            <p className="mt-1 text-[11px] font-semibold text-amber-700">
                              {co.bookingState === "IN_FLIGHT" ? "Booking in progress — not yet confirmed by the courier" : "Needs reconciliation — contact support before booking again"}
                            </p>
                          )}
                          {co.courierTrackingId && (
                            <div className="mt-1 flex items-center gap-2">
                              <p className="font-mono text-xs text-blue-700">#{co.courierTrackingId}</p>
                              <CopyButton value={co.courierTrackingId} />
                            </div>
                          )}
                          <p className="mt-1 text-[10px] text-blue-500">Last update: {fmtDate(co.lastStatusUpdate)}</p>
                          {(co.courier_tracking_history?.length ?? 0) > 0 && (
                            <div className="mt-3 max-h-48 space-y-1.5 overflow-y-auto border-t border-blue-100/70 pt-2">
                              {co.courier_tracking_history!.slice(0, 20).map((t) => (
                                <div key={t.id} className="flex items-start gap-2">
                                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-300" aria-hidden />
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate text-[11px] font-medium text-blue-900">{t.messageEn || t.courierStatus}</p>
                                    <p className="text-[10px] text-blue-400">{fmtDate(t.timestamp)}{t.location ? ` · ${t.location}` : ""}</p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 rounded-xl bg-slate-50 p-4 text-xs text-slate-400">
                      <Truck className="h-4 w-4 opacity-40" />Courier not yet booked. Ship the order once it's packaged.
                    </div>
                  )}
                </div>
              )}

              {/* ── ACTIVITY TAB ── */}
              {activeTab === "Activity" && (
                <div className="space-y-5 px-6 py-5">
                  <div>
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Order status history</p>
                    {(order.statusEvents?.length ?? 0) > 0 ? (
                      <div className="space-y-2">
                        {order.statusEvents!.map((ev) => (
                          <div key={ev.id} className="flex items-start gap-3 rounded-xl bg-slate-50 p-3 text-xs">
                            <div className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
                            <div className="flex-1">
                              <p className="font-medium text-slate-700">
                                {ev.fromStatus ? `${ev.fromStatus} → ` : ""}{ev.toStatus}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-400">
                                {ev.actorType} · {fmtDate(ev.createdAt)}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="py-4 text-center text-[11px] text-slate-400">Status history not available.</p>
                    )}
                  </div>
                  <div>
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Acceptance history</p>
                    <AcceptanceTimeline events={order.acceptanceEvents ?? []} />
                  </div>
                </div>
              )}

              {/* Physical returns (always at the bottom) */}
              {order.returns.length > 0 && (
                <section className="border-t border-slate-100 px-6 py-5">
                  <SectionTitle icon={<RotateCcw className="h-3.5 w-3.5" />} title={`Physical Returns (${order.returns.length})`} />
                  {order.returns.map((vr) => (
                    <div key={vr.id} className="mt-2 rounded-xl border border-slate-200 bg-white p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs text-slate-700">…{vr.id.slice(-12)}</span>
                        <div className="flex items-center gap-1.5">
                          <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${vr.condition === "SELLABLE" ? "border-[#A7E3C7] bg-[#E9F8F0] text-[#12805A]" : "border-red-200 bg-red-50 text-red-700"}`}>
                            {vr.condition === "SELLABLE" ? "Sellable" : "Damaged"}
                          </span>
                          <span className="text-[11px] text-slate-500">{vr.status}</span>
                        </div>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-500">Confirmed</span>
                        <span className="text-slate-700">{vr.confirmedAt ? fmtDate(vr.confirmedAt) : "—"}</span>
                      </div>
                      {vr.refund ? (
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-500">Refund</span>
                          <span className="flex items-center gap-1 font-medium text-[#12805A]"><CheckCircle2 className="h-3 w-3" />linked — {vr.refund.status}</span>
                        </div>
                      ) : (
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-500">Refund</span>
                          <span className="text-slate-400">not linked yet</span>
                        </div>
                      )}
                    </div>
                  ))}
                </section>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-100 bg-white px-6 py-3">
          <p className="truncate font-mono text-[11px] text-slate-400">{vendorOrderId.slice(-16)}</p>
          <button onClick={onClose} className={btnOutline}>Close</button>
        </div>
      </div>

      {/* Dialogs */}
      {order && (
        <>
          <MarkForDeliveryDialog vendorOrderId={order.id} open={shipDialogOpen} onOpenChange={setShipDialogOpen} />
          <ConfirmCodDialog vendorOrderId={order.id} open={codDialogOpen} onOpenChange={setCodDialogOpen} />
          <ConfirmReturnDialog vendorOrderId={order.id} open={returnDialogOpen} onOpenChange={setReturnDialogOpen} />
          <ShippingLabelDialog vendorOrderId={order.id} orderNumber={order.order.orderNumber} open={labelDialogOpen} onOpenChange={setLabelDialogOpen} />
          <CancelRequestDialog vendorOrderId={order.id} open={cancelDialogOpen} onOpenChange={setCancelDialogOpen} onSubmit={handleRequestCancel} submitting={requestingCancel} />
          <RejectOrderDialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen} onSubmit={handleReject} submitting={rejecting} />
        </>
      )}
    </>
  );
}
