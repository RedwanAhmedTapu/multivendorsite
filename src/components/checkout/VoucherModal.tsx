"use client";

// Checkout voucher picker — lists the customer's available VOUCHER offers
// (GET /offers?type=VOUCHER), copies codes to the clipboard with a toast, and
// applies one via POST /offers/apply-voucher for instant eligibility feedback.
// The applied code is then priced by the checkout quote itself — this modal
// never computes a discount.
import React, { useEffect, useState } from "react";
import { Check, Copy, Loader2, TicketPercent, X } from "lucide-react";
import { toast } from "sonner";
import {
  useGetAvailableOffersQuery,
  useApplyVoucherMutation,
  type Offer,
  type OrderItem,
} from "@/features/offerApi";

function discountLabel(o: Offer): string {
  switch (o.discountType) {
    case "PERCENTAGE":
      return `${o.discountValue}% off`;
    case "FIXED_AMOUNT":
      return `৳${o.discountValue} off`;
    case "FREE_SHIPPING":
      return "Free shipping";
    default:
      return o.title;
  }
}

function expiryLabel(o: Offer): string | null {
  if (!o.validTo) return null;
  const d = new Date(o.validTo);
  if (Number.isNaN(d.getTime())) return null;
  return `Valid till ${d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;
}

export function VoucherModal({
  items,
  subtotal,
  appliedCode,
  onClose,
  onApplied,
}: {
  items: OrderItem[];
  subtotal: number;
  appliedCode: string | null;
  onClose: () => void;
  onApplied: (code: string) => void;
}) {
  const { data, isLoading, isError, refetch } = useGetAvailableOffersQuery({
    type: "VOUCHER",
    isActive: true,
    status: "APPROVED",
    page: 1,
    limit: 50,
  });
  const [applyVoucher, { isLoading: applying }] = useApplyVoucherMutation();
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const vouchers = (data?.data ?? []).filter((o) => o.voucherConfig?.code);

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      toast.success("Coupon code copied!");
      setTimeout(() => setCopiedCode((c) => (c === code ? null : c)), 1500);
    } catch {
      toast.error("Couldn’t copy the code — please copy it manually.");
    }
  };

  const apply = async (code: string) => {
    try {
      const res = await applyVoucher({ code, orderData: { items, subtotal } }).unwrap();
      if (res?.success === false) throw new Error(res.message || "Voucher could not be applied");
      toast.success(res?.data?.message || "Voucher applied!");
      onApplied(code);
      onClose();
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || "Voucher could not be applied to this order");
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Choose a voucher"
    >
      <div
        className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-border bg-card shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border bg-primary-tint/40 px-4 py-3">
          <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
            <TicketPercent className="h-4 w-4 text-primary" aria-hidden="true" />
            Vouchers
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {isLoading ? (
            <p className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" /> Loading vouchers…
            </p>
          ) : isError ? (
            <div className="py-10 text-center">
              <p className="text-sm text-muted-foreground">Couldn’t load vouchers.</p>
              <button type="button" onClick={() => void refetch()} className="mt-3 text-sm font-semibold text-primary hover:underline">
                Try again
              </button>
            </div>
          ) : vouchers.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No vouchers available right now.</p>
          ) : (
            <ul className="space-y-2.5">
              {vouchers.map((o) => {
                const code = o.voucherConfig!.code;
                const isApplied = appliedCode?.toUpperCase() === code.toUpperCase();
                const expiry = expiryLabel(o);
                return (
                  <li
                    key={o.id}
                    className={`rounded-lg border px-3 py-2.5 ${
                      isApplied ? "border-primary/50 bg-primary-tint/40" : "border-border bg-card"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="rounded-md border border-dashed border-primary/50 bg-primary-tint/60 px-2 py-0.5 font-mono text-sm font-bold tracking-wide text-primary-dark">
                            {code}
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyCode(code)}
                            aria-label={`Copy code ${code}`}
                            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          >
                            {copiedCode === code ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                          </button>
                        </div>
                        <p className="mt-1.5 text-sm font-semibold text-foreground">{discountLabel(o)}</p>
                        <div className="mt-0.5 space-y-0.5 text-xs text-muted-foreground">
                          {o.minOrderAmount != null && <p>Min. order ৳{o.minOrderAmount}</p>}
                          {o.maxDiscountAmount != null && <p>Max discount ৳{o.maxDiscountAmount}</p>}
                          {expiry && <p>{expiry}</p>}
                          {!o.applicableToAll && <p>Selected products only</p>}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void apply(code)}
                        disabled={applying || isApplied}
                        className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed ${
                          isApplied
                            ? "bg-primary-tint text-primary"
                            : "bg-primary text-primary-foreground hover:bg-primary-hover"
                        }`}
                      >
                        {isApplied ? "Applied" : applying ? "Applying…" : "Apply"}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
