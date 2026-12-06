"use client";

// src/components/orders/customer/OrderListPayNow.tsx
//
// Compact Pay Now control for the orders LIST (dashboard table). The order
// detail page uses OrderCustomerActions instead — same endpoint, same rules.
//   - countdown derives from the server-stamped paymentDeadlineAt, so it
//     survives refresh and never triggers an order refetch;
//   - Pay Now calls POST /user-orders/:id/pay-now and follows ONLY the https
//     gatewayPageURL it returns — nothing is marked paid client-side;
//   - an expired deadline hides the button (the backend rejects it anyway).

import { useEffect, useState } from "react";
import { CreditCard, Loader2 } from "lucide-react";

import { usePayNowMutation } from "@/features/userorderApi";
import { payNowErrorMessage, safeGatewayUrl } from "@/lib/orders/customer-order-actions";

function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export function paymentRemainingMs(deadlineAt: string | null | undefined, now: number) {
  if (!deadlineAt) return null;
  const ms = new Date(deadlineAt).getTime() - now;
  return Number.isNaN(ms) ? null : ms;
}

export function formatRemaining(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** "Pay within 29:45" while open, "Payment Expired" after — null when no deadline applies. */
export function PaymentDeadlineLabel({ deadlineAt }: { deadlineAt?: string | null }) {
  const now = useNow();
  const remaining = paymentRemainingMs(deadlineAt, now);
  if (remaining === null) return null;
  if (remaining <= 0) {
    return <span className="text-xs font-semibold text-red-500">Payment Expired</span>;
  }
  return (
    <span className="text-xs font-semibold tabular-nums text-amber-600">
      Pay within {formatRemaining(remaining)}
    </span>
  );
}

/**
 * Payment-cell content for a payable unpaid online order: "Payment Pending"
 * plus the live countdown, or "Payment Expired" once the window closes.
 * Orders without a deadline (COD-excluded legacy rows) show "Payment Pending".
 */
export function OrderPaymentWindowStatus({ deadlineAt }: { deadlineAt?: string | null }) {
  const now = useNow();
  const remaining = paymentRemainingMs(deadlineAt, now);
  if (remaining !== null && remaining <= 0) {
    return <span className="text-xs font-semibold text-red-500">Payment Expired</span>;
  }
  return (
    <span className="inline-flex flex-col items-center gap-0.5">
      <span className="text-xs font-semibold text-amber-600">Payment Pending</span>
      {remaining !== null && (
        <span className="text-[11px] font-medium tabular-nums text-slate-400">
          Pay within {formatRemaining(remaining)}
        </span>
      )}
    </span>
  );
}

export function OrderPayNowButton({ orderId, deadlineAt }: { orderId: string; deadlineAt?: string | null }) {
  const now = useNow();
  const [payNow, payState] = usePayNowMutation();
  const [error, setError] = useState<string | null>(null);
  const [redirecting, setRedirecting] = useState(false);

  const remaining = paymentRemainingMs(deadlineAt, now);
  const expired = remaining !== null && remaining <= 0;
  const busy = payState.isLoading || redirecting;

  if (expired) return null; // the Payment cell already shows "Payment Expired"

  const start = async () => {
    if (busy) return;
    setError(null);
    try {
      const res = await payNow({ orderId }).unwrap();
      const url = safeGatewayUrl(res?.data?.gatewayPageURL);
      if (!url) {
        setError("We couldn't open the payment page. Please try again.");
        return;
      }
      setRedirecting(true);
      window.location.assign(url);
    } catch (e) {
      setError(payNowErrorMessage(e));
    }
  };

  return (
    <div className="flex flex-col items-center gap-1">
      <button
        type="button"
        onClick={start}
        disabled={busy}
        aria-busy={busy}
        className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden /> : <CreditCard className="h-3 w-3" aria-hidden />}
        {redirecting ? "Opening…" : payState.isLoading ? "Preparing…" : "Pay Now"}
      </button>
      {error ? <span className="max-w-[140px] text-center text-[11px] leading-tight text-red-500">{error}</span> : null}
    </div>
  );
}
