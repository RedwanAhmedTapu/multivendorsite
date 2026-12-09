"use client";

// app/checkout/page.tsx
//
// Checkout — redesigned presentation, same flow and data:
//   1. delivery address (saved addresses + the existing AddressModal),
//   2. payment method (COD, or Online via the admin's active gateway),
//   3. review items per seller with the server's checkout quote from
//      calculateDeliveryFees (re-quoted when the address / payment changes),
//   then placeOrder → createPayment (COD: confirmation; Online: redirect to the
//   gateway's hosted page). Phase 2 (H-3): every amount (prices, per-warehouse
//   delivery, total) comes from that quote — the same computation placement
//   repeats — and the order is placed with its quoteHash. If placement answers
//   409 CHECKOUT_CHANGED, nothing was placed: the fresh quote is shown in
//   CheckoutChangedPanel and the customer must confirm it explicitly. Prices
//   changed since the items were added need an explicit acceptance.
// Safety (lib/checkout/submit.ts): a synchronous lock blocks double
// submission, and if the payment step fails after the order was created the
// retry only re-runs the payment for that same order.
import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Lock,
  MapPin,
  RotateCcw,
  ShoppingBag,
  TicketPercent,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { RootState } from "@/store/store";
import { cartWishApi, useGetCheckoutQuoteQuery, useGetCartQuery, type CheckoutQuote } from "@/features/cartWishApi";
import { useGetAddressesQuery, useGetDefaultAddressQuery, type UserAddress } from "@/features/userAddressApi";
import { usePlaceOrderMutation } from "@/features/userorderApi";
import { useTrackCheckoutStarted } from "@/lib/analytics/useAnalytics";
import { useCreatePaymentMutation, useGetActiveGatewayQuery, type GatewayCode, type PaymentMethod } from "@/features/paymentApi";
import AddressModal from "@/components/addressmodalcart/AddressModal";
import { LoginModal } from "@/components/loginmodal/loginModal";
import { PageBreadcrumb } from "@/components/cart/PageBreadcrumb";
import { ReviewItemsTable } from "@/components/checkout/ReviewItemsTable";
import { RecommendationSection } from "@/components/recommendations/RecommendationSection";
import { CheckoutChangedPanel } from "@/components/checkout/CheckoutChangedPanel";
import { PaymentMethodPicker } from "@/components/checkout/PaymentMethodPicker";
import { VoucherModal } from "@/components/checkout/VoucherModal";
import { deliveryQuote, formatBDT, groupByVendor, type CartLine } from "@/lib/cart/display";
import { checkoutBlock, createSubmitLock, submitCheckout, type PlacedOrder } from "@/lib/checkout/submit";

const PAGE = "mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8";
const primaryBtn =
  "inline-flex items-center justify-center gap-2 rounded-full bg-primary font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-hover disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground";

export default function CheckoutPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { user, accessToken } = useSelector((s: RootState) => s.auth);
  const isAuthenticated = !!user && !!accessToken;
  const userId = (user as { id?: string } | null)?.id;

  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [selectedPayment, setSelectedPayment] = useState<GatewayCode>("COD");
  const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(true);
  const [orderSuccess, setOrderSuccess] = useState<string | null>(null);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<PlacedOrder | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const submitLock = useRef(createSubmitLock());
  // Phase 2 (H-3): the server quote under review, a pending 409 change that
  // must be confirmed, and the customer's acceptance of changed prices.
  const [activeQuote, setActiveQuote] = useState<CheckoutQuote | null>(null);
  const [pendingChange, setPendingChange] = useState<{ previous: CheckoutQuote | null; message: string } | null>(null);
  const [acceptedPrices, setAcceptedPrices] = useState(false);
  // Voucher: only the code is kept client-side — the quote prices the discount.
  const [voucherCode, setVoucherCode] = useState<string | null>(null);
  const [voucherModalOpen, setVoucherModalOpen] = useState(false);

  /* ── Queries ─────────────────────────────────────────────────────────── */
  const { data: cartData, isLoading: loadingCart, isError: cartError, error: cartErr, refetch: refetchCart } = useGetCartQuery(undefined, { skip: !isAuthenticated });
  const { data: addressesData, isLoading: loadingAddresses } = useGetAddressesQuery(undefined, { skip: !isAuthenticated });
  const { data: defaultAddressData } = useGetDefaultAddressQuery(undefined, { skip: !isAuthenticated });
  // Which gateway the admin has switched on; no data = Online Payment disabled.
  const { data: activeGatewayRes, isLoading: loadingGateway } = useGetActiveGatewayQuery();
  const activeGateway = activeGatewayRes?.data ?? null;
  const onlineAvailable = !loadingGateway && !!activeGateway;
  const gatewayName = activeGateway?.displayName || activeGateway?.name || "";

  const [placeOrder, { isLoading: placingOrder }] = usePlaceOrderMutation();
  const [createPayment, { isLoading: startingPayment }] = useCreatePaymentMutation();
  const isSubmitting = placingOrder || startingPayment;

  /* ── Derived ─────────────────────────────────────────────────────────── */
  const allItems = (cartData?.data.items || []) as CartLine[];
  const selectedItems = allItems.filter((i) => i.isSelected);
  // Business Advisor: "checkout opened" (the server reads which products from the cart itself).
  useTrackCheckoutStarted(isAuthenticated && selectedItems.length > 0);
  const addresses: UserAddress[] = addressesData?.data || [];
  const groups = groupByVendor(selectedItems);
  // Phase 2 (H-3): every amount comes from the server's checkout quote (the
  // same computation placement repeats); the cart's own subtotal is shown only
  // until the quote arrives, with delivery pending.
  const quote = deliveryQuote(activeQuote, groups.map((g) => g.vendorId));
  const subtotal = activeQuote?.subtotal ?? cartData?.data.selectedSubtotal ?? 0;
  const totalDelivery = quote.total;
  const grandTotal = activeQuote?.grandTotal ?? subtotal;
  const needsPriceAck = (activeQuote?.priceChanges.length ?? 0) > 0;
  const itemNames = Object.fromEntries(selectedItems.map((i) => [i.id, i.products?.name ?? "Item"]));
  const selectedAddress = addresses.find((a) => a.id === selectedAddressId) ?? null;
  // Markdown savings valued at the quote's current prices (cart snapshot until
  // the quote arrives). Shown as "Discount"; the charged product total stays
  // quote.subtotal, so Subtotal − Discount + Platform fee + Delivery = Total.
  const quoteLineByCartId = new Map((activeQuote?.lines ?? []).map((l) => [l.cartItemId, l]));
  let markdownDiscount = 0;
  for (const item of selectedItems) {
    const current = quoteLineByCartId.get(item.id)?.price ?? item.price;
    const original = item.compareAtPrice != null && item.compareAtPrice > current ? item.compareAtPrice : current;
    markdownDiscount += Math.max(0, original - current) * item.quantity;
  }
  const itemsSubtotal = subtotal + markdownDiscount;
  const platformFee = activeQuote?.platformFee ?? 0;
  const voucherDiscount = activeQuote?.voucherDiscount ?? 0;
  const voucherError = activeQuote?.voucherError ?? null;

  /* ── Checkout quote (cached query — shared across Cart/Checkout mounts) ──
     Keyed by the delivery-relevant inputs only: address + voucher code. The
     selected cart lines are server-side state; every cart mutation invalidates
     the "DeliveryFees" tag, so selection/quantity/vendor changes re-quote while
     payment switching and remounts reuse the cached quote. */
  const {
    data: feesData,
    isLoading: calcFees,
    isFetching: quoteFetching,
    isError: feesError,
    refetch: refetchQuote,
  } = useGetCheckoutQuoteQuery(
    { userAddressId: selectedAddressId, ...(voucherCode ? { voucherCode } : {}) },
    { skip: !isAuthenticated || !selectedAddressId || selectedItems.length === 0 || !!placedOrder },
  );

  /* ── Effects (existing behaviour) ────────────────────────────────────── */
  useEffect(() => {
    if (defaultAddressData?.data && !selectedAddressId) setSelectedAddressId(defaultAddressData.data.id);
  }, [defaultAddressData, selectedAddressId]);

  // Online unavailable (no gateway) → fall back to COD rather than a dead option.
  useEffect(() => {
    if (!loadingGateway && !activeGateway && selectedPayment === "ONLINE") setSelectedPayment("COD");
  }, [loadingGateway, activeGateway, selectedPayment]);

  // The quote is a cached query keyed by address + voucher — it refetches
  // automatically when either changes or when a cart mutation invalidates
  // "DeliveryFees". The payment method is deliberately NOT an input: COD vs
  // Online changes no amount, so switching never re-quotes.

  // A freshly calculated quote replaces the one under review (and any pending
  // change); a price acceptance never carries over to a different quote.
  useEffect(() => {
    if (!feesData?.data) return;
    setActiveQuote(feesData.data);
    setPendingChange(null);
    setAcceptedPrices(false);
  }, [feesData]);

  useEffect(() => {
    if (!loadingCart && !placedOrder && !orderSuccess && selectedItems.length === 0 && allItems.length > 0) router.replace("/cart");
  }, [loadingCart, placedOrder, orderSuccess, selectedItems.length, allItems.length, router]);

  /* ── Place order, then start payment ─────────────────────────────────── */
  const baseBlock = checkoutBlock({
    hasAddress: !!selectedAddressId,
    payment: selectedPayment,
    onlineAvailable,
    agreedToTerms,
    signedIn: !!userId,
  });
  // Phase 2 (H-3): an order is only placed for a reviewed, complete quote.
  const quoteBlock = (confirmingChange: boolean) =>
    placedOrder
      ? null
      : pendingChange && !confirmingChange
        ? "Review the updated order above."
        : !activeQuote || calcFees || quoteFetching
          ? "Calculating your order total…"
          : voucherError
            ? voucherError
            : !activeQuote.complete
            ? "Delivery isn’t available for every item — please review your cart."
            : needsPriceAck && !acceptedPrices
              ? "Accept the updated prices to continue."
              : null;
  const block = baseBlock ?? quoteBlock(false);

  /** Place-order button: never confirms a pending change by itself. */
  const handlePlaceOrder = () => submitOrder(false);

  const submitOrder = async (confirmingChange: boolean) => {
    setOrderError(null);
    const reason = baseBlock ?? quoteBlock(confirmingChange);
    if (reason) {
      setOrderError(reason);
      return;
    }
    if (!submitLock.current.tryAcquire()) return; // already submitting
    try {
      // The Order only needs the broad payment category; ONLINE maps to the active gateway.
      const orderPaymentMethod: PaymentMethod = selectedPayment === "COD" ? "COD" : activeGateway?.name === "EPS" ? "EPS" : "SSLCOMMERZ";
      const reviewed = activeQuote;
      const result = await submitCheckout(placedOrder, {
        // Only the reviewed quote's hash and the customer's acceptance are
        // sent — the server recomputes every amount.
        placeOrder: () =>
          placeOrder({
            userAddressId: selectedAddressId,
            paymentMethod: orderPaymentMethod,
            quoteHash: reviewed?.quoteHash ?? "",
            acknowledgePriceChanges: acceptedPrices,
            ...(voucherCode ? { voucherCode } : {}),
          } as never).unwrap(),
        createPayment: (orderId) => createPayment({ orderId, userId: userId!, gatewayCode: selectedPayment }).unwrap(),
      });

      if (result.kind === "changed") {
        // Nothing was placed: show the fresh quote and require an explicit confirmation.
        setActiveQuote(result.quote);
        setPendingChange({ previous: reviewed, message: result.message });
        setAcceptedPrices(false);
        return;
      }
      if (result.order) setPlacedOrder(result.order);
      if (result.kind === "error") {
        setOrderError(result.message);
        return;
      }
      // The backend removed the ordered lines from the cart: refresh the cart + header count.
      dispatch(cartWishApi.util.invalidateTags([{ type: "Cart", id: "LIST" }, { type: "Cart", id: "COUNT" }, "DeliveryFees"]));
      if (result.kind === "redirect") {
        window.location.href = result.url; // the gateway's own hosted page
        return;
      }
      setOrderSuccess(result.order.orderNumber);
    } finally {
      submitLock.current.release();
    }
  };

  /** The customer explicitly confirms the fresh quote from a 409 → place it (once). */
  const handleConfirmChange = () => {
    setPendingChange(null);
    void submitOrder(true);
  };

  /* ── Screens ─────────────────────────────────────────────────────────── */
  if (orderSuccess) {
    return (
      <Shell>
        <section className="mx-auto flex max-w-lg flex-col items-center py-16 text-center">
          <span className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-primary-tint text-primary ring-1 ring-primary-tint" aria-hidden="true">
            <CheckCircle2 className="h-8 w-8" strokeWidth={1.75} />
          </span>
          <h1 className="mt-5 text-[28px] tracking-tight text-foreground">Order confirmed</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {selectedPayment === "COD" ? "Your order has been placed. You’ll pay when it arrives." : "Payment received — your order has been placed."}
          </p>
          <p className="mt-5 rounded-full border border-border bg-card px-4 py-2 text-sm text-muted-foreground">
            Order <b className="font-semibold tabular-nums text-foreground">#{orderSuccess}</b>
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/user-dashboard/orders" className={`${primaryBtn} h-11 px-6 text-sm`}>
              View my orders <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/" className="inline-flex h-11 items-center rounded-full px-4 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
              Continue shopping
            </Link>
          </div>
        </section>
      </Shell>
    );
  }

  const header = (
    <PageBreadcrumb
      current="Checkout"
      action={
        <Link href="/cart" className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to cart
        </Link>
      }
    />
  );

  if (!isAuthenticated) {
    return (
      <Shell>
        {header}
        <StatePanel
          icon={<MapPin className="h-7 w-7" strokeWidth={1.75} />}
          title="Sign in to check out"
          actions={
            <button type="button" onClick={() => setLoginOpen(true)} className={`${primaryBtn} h-11 px-6 text-sm`}>
              Sign in
            </button>
          }
        >
          Your cart and saved addresses are kept with your account.
        </StatePanel>
        {loginOpen && (
          <LoginModal
            isOpen
            onClose={() => setLoginOpen(false)}
            onLoginSuccess={() => {
              toast.success("Login successful!");
              setLoginOpen(false);
            }}
            message="Sign in to continue to checkout"
          />
        )}
      </Shell>
    );
  }

  if (loadingCart) {
    return (
      <Shell>
        {header}
        <CheckoutSkeleton />
      </Shell>
    );
  }

  if (cartError && !cartData) {
    const status = (cartErr as { status?: unknown } | undefined)?.status;
    return (
      <Shell>
        {header}
        <StatePanel
          tone="amber"
          icon={<AlertTriangle className="h-7 w-7" strokeWidth={1.75} />}
          title={status === 401 || status === 403 ? "Your session has expired" : "We couldn’t load your order"}
          actions={
            status === 401 || status === 403 ? (
              <button type="button" onClick={() => setLoginOpen(true)} className={`${primaryBtn} h-11 px-6 text-sm`}>
                Sign in again
              </button>
            ) : (
              <button type="button" onClick={() => void refetchCart()} className={`${primaryBtn} h-11 px-6 text-sm`}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" /> Try again
              </button>
            )
          }
        >
          Nothing has been charged. {status === 401 || status === 403 ? "Please sign in to continue." : "Please try again."}
        </StatePanel>
      </Shell>
    );
  }

  if (selectedItems.length === 0 && !placedOrder) {
    return (
      <Shell>
        {header}
        <StatePanel
          icon={<ShoppingBag className="h-7 w-7" strokeWidth={1.75} />}
          title="Nothing to check out yet"
          actions={
            <Link href={allItems.length > 0 ? "/cart" : "/products"} className={`${primaryBtn} h-11 px-6 text-sm`}>
              {allItems.length > 0 ? "Back to cart" : "Explore products"} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          }
        >
          {allItems.length > 0 ? "Select the items you want to buy in your cart." : "Your cart is empty."}
        </StatePanel>
      </Shell>
    );
  }

  const paymentLocked = !!placedOrder; // the order exists with its payment method — only retry payment
  const deliveryText = calcFees
    ? null
    : !selectedAddressId
      ? "Select an address"
      : feesError
        ? "Couldn’t calculate"
        : quote.failed.length > 0
          ? `Unavailable for ${quote.failed.length} ${quote.failed.length === 1 ? "seller" : "sellers"}`
          : quote.complete
            ? totalDelivery === 0
              ? "Free"
              : formatBDT(totalDelivery)
            : "—";

  return (
    <Shell padBottom>
      {header}

      {placedOrder && orderError && (
        <div className="mt-6 flex items-start gap-3 rounded-lg border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning" role="alert">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            Order <b className="font-semibold">#{placedOrder.orderNumber}</b> has been created, but the payment didn’t start: {orderError} Use “Retry payment” to try again —
            no new order will be created.
          </p>
        </div>
      )}

      {pendingChange && activeQuote && !placedOrder && (
        <div className="mt-6">
          <CheckoutChangedPanel
            previous={pendingChange.previous}
            next={activeQuote}
            message={pendingChange.message}
            itemNames={itemNames}
            acknowledged={acceptedPrices}
            onAcknowledge={setAcceptedPrices}
            onConfirm={handleConfirmChange}
            onCancel={() => router.push("/cart")}
            busy={isSubmitting}
          />
        </div>
      )}

      <div className="mt-5 grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-3 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-3">
          {/* Review items — delivery address and payment live inside the
              Order Summary panel. */}
          {groups.length > 0 && (
            <Section step={1} title="Review items" subtitle={`${selectedItems.length} ${selectedItems.length === 1 ? "item" : "items"} from ${groups.length} ${groups.length === 1 ? "seller" : "sellers"}`}>
              <ReviewItemsTable groups={groups} quote={activeQuote} calculating={calcFees} />
            </Section>
          )}
        </div>

        {/* Summary */}
        <aside className="lg:sticky lg:top-6" aria-label="Order summary">
          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <div className="border-b border-border bg-primary-tint/40 px-3 py-2">
              <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground" aria-hidden="true">
                  <ShoppingBag className="h-4 w-4" />
                </span>
                Order summary
              </h2>
            </div>
            <div className="p-3">
              {/* Delivery address — compact summary; Change opens the modal. */}
              <div className="mb-3 rounded-lg border border-border bg-primary-tint/30 px-3 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-primary">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> Delivery address
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsAddressModalOpen(true)}
                    disabled={paymentLocked}
                    className="text-xs font-semibold text-primary hover:underline disabled:opacity-40"
                  >
                    {selectedAddress ? "Change" : "Add address"}
                  </button>
                </div>
                {selectedAddress ? (
                  <div className="mt-1.5 text-sm">
                    <p className="font-semibold text-foreground">
                      {selectedAddress.fullName}
                      {selectedAddress.isDefault && (
                        <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 align-middle text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Default</span>
                      )}
                    </p>
                    <p className="mt-0.5 truncate text-muted-foreground">
                      {[selectedAddress.addressLine1, selectedAddress.addressLine2, selectedAddress.locations?.name, selectedAddress.locations?.city].filter(Boolean).join(", ")}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{selectedAddress.phone}</p>
                  </div>
                ) : loadingAddresses ? (
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" aria-hidden="true" /> Loading addresses…
                  </p>
                ) : (
                  <p className="mt-1.5 text-xs text-muted-foreground">No saved address — add one to check out.</p>
                )}
              </div>

              <dl className="mt-3 space-y-2 text-sm">
                <Row label={`Subtotal · ${selectedItems.length} ${selectedItems.length === 1 ? "item" : "items"}`} value={formatBDT(itemsSubtotal)} />
                {markdownDiscount > 0 && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Discount</dt>
                    <dd className="font-medium tabular-nums text-success">-{formatBDT(markdownDiscount)}</dd>
                  </div>
                )}
                {/* Voucher — the code is priced by the server quote; the modal
                    only picks it. Removing it re-quotes without the discount. */}
                {voucherCode ? (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="flex items-center gap-1.5 text-muted-foreground">
                      <TicketPercent className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      Voucher · <span className="font-mono font-semibold text-foreground">{voucherCode}</span>
                    </dt>
                    <dd className="flex items-center gap-2">
                      {voucherDiscount > 0 && (
                        <span className="font-medium tabular-nums text-success">-{formatBDT(voucherDiscount)}</span>
                      )}
                      <button
                        type="button"
                        onClick={() => setVoucherCode(null)}
                        disabled={paymentLocked}
                        aria-label="Remove voucher"
                        className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </dd>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setVoucherModalOpen(true)}
                    disabled={paymentLocked}
                    className="flex w-full items-center justify-between gap-3 rounded-lg border border-dashed border-border px-3 py-2 text-left text-sm text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary-tint/30 hover:text-foreground disabled:opacity-50"
                  >
                    <span className="flex items-center gap-1.5">
                      <TicketPercent className="h-4 w-4 text-primary" aria-hidden="true" /> Apply voucher
                    </span>
                    <span className="text-xs font-semibold text-primary">Choose voucher →</span>
                  </button>
                )}
                {voucherError && (
                  <p className="text-xs text-destructive" role="alert">{voucherError}</p>
                )}
                <Row label="Platform fee" value={formatBDT(platformFee)} />
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Delivery</dt>
                  <dd className="text-right font-medium tabular-nums text-foreground">
                    {deliveryText ? (
                      deliveryText === "Free" ? <span className="font-semibold text-success">Free</span> : deliveryText
                    ) : (
                      <Loader2 className="ml-auto h-4 w-4 animate-spin text-primary" aria-label="Calculating delivery" />
                    )}
                  </dd>
                </div>
                {feesError && !calcFees && (
                  <button type="button" onClick={() => void refetchQuote()} className="-mt-1 flex w-full justify-end text-xs font-semibold text-primary hover:underline">
                    Recalculate delivery
                  </button>
                )}
              </dl>
              <div className="mt-3 flex items-baseline justify-between gap-3 rounded-lg bg-primary-tint/30 px-3 py-2.5">
                <span className="text-sm font-semibold text-foreground">Total</span>
                <span className="text-xl font-bold tabular-nums tracking-tight text-primary-dark">{formatBDT(grandTotal)}</span>
              </div>
              {!quote.complete && !calcFees && <p className="mt-1 text-right text-xs text-muted-foreground">Delivery not yet included</p>}

              <PaymentMethodPicker
                selected={selectedPayment}
                onSelect={setSelectedPayment}
                locked={paymentLocked}
                loadingGateway={loadingGateway}
                onlineAvailable={onlineAvailable}
                activeGateway={activeGateway}
              />

              {needsPriceAck && !pendingChange && !placedOrder && (
                <div className="mt-4 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-xs leading-relaxed text-warning" data-fm-price-ack="">
                  <p className="font-semibold">Some prices changed since you added these items.</p>
                  <label className="mt-1.5 flex cursor-pointer items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={acceptedPrices}
                      onChange={(e) => setAcceptedPrices(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-warning accent-primary-hover"
                    />
                    <span>I accept the updated prices shown above.</span>
                  </label>
                </div>
              )}

              <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-muted-foreground">
                <input
                  type="checkbox"
                  checked={agreedToTerms}
                  onChange={(e) => setAgreedToTerms(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-border accent-primary-hover"
                />
                <span>
                  I agree to the{" "}
                  <Link href="/terms-condition" className="font-semibold text-primary hover:underline">
                    Terms &amp; Conditions
                  </Link>
                  , Privacy Policy and Return Policy.
                </span>
              </label>

              {orderError && !placedOrder && (
                <p className="mt-4 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive" role="alert">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  {orderError}
                </p>
              )}

              <PlaceOrderButton className="mt-4 hidden h-11 w-full text-[15px] md:flex" {...{ isSubmitting, placingOrder, block, placedOrder, selectedPayment, grandTotal, onClick: handlePlaceOrder }} />
              {block && !isSubmitting && <p className="mt-2 hidden text-center text-xs text-muted-foreground md:block">{block}</p>}
            </div>
            <p className="flex items-center justify-center gap-1.5 border-t border-border bg-muted/50 px-4 py-2.5 text-xs text-muted-foreground">
              <Lock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Your order is confirmed only after you place it
            </p>
          </div>
        </aside>
      </div>

      {/* Recommendations — below the checkout grid, never part of the order.
          SharedProductCard's own Add to Cart is the only way items join the
          cart; totals and submission are untouched. */}
      {!placedOrder && (
        <RecommendationSection
          page="checkout"
          excludeIds={[...new Set(allItems.map((i) => i.productId).filter(Boolean))]}
        />
      )}

      {/* Mobile action bar — above the site's 64px bottom navigation (both hidden from md). */}
      <div className="fixed inset-x-0 bottom-16 z-40 border-t border-border bg-card/95 px-4 py-3 backdrop-blur md:hidden" data-fm-checkout-mobilebar="">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground">Total{!quote.complete ? " · delivery pending" : ""}</p>
            <p className="truncate text-lg font-semibold tabular-nums text-foreground">{formatBDT(grandTotal)}</p>
          </div>
          <PlaceOrderButton className="h-11 shrink-0 px-5 text-sm" compact {...{ isSubmitting, placingOrder, block, placedOrder, selectedPayment, grandTotal, onClick: handlePlaceOrder }} />
        </div>
        {block && !isSubmitting && <p className="mt-1.5 text-xs text-muted-foreground">{block}</p>}
      </div>

      {voucherModalOpen && (
        <VoucherModal
          items={selectedItems.map((i) => ({ productId: i.productId, quantity: i.quantity, price: i.price }))}
          subtotal={subtotal}
          appliedCode={voucherCode}
          onClose={() => setVoucherModalOpen(false)}
          onApplied={(code) => setVoucherCode(code)}
        />
      )}
      {isAddressModalOpen && (
        <AddressModal
          onClose={() => setIsAddressModalOpen(false)}
          onSelectAddress={(id) => {
            setSelectedAddressId(id);
            setIsAddressModalOpen(false);
          }}
          selectedAddressId={selectedAddressId}
        />
      )}
      {loginOpen && (
        <LoginModal
          isOpen
          onClose={() => setLoginOpen(false)}
          onLoginSuccess={() => {
            toast.success("Login successful!");
            setLoginOpen(false);
          }}
          message="Sign in to continue to checkout"
        />
      )}
    </Shell>
  );
}

/* ── pieces ────────────────────────────────────────────────────────────── */

function Shell({ children, padBottom = false }: { children: React.ReactNode; padBottom?: boolean }) {
  return (
    <div className={`min-h-[70vh] bg-[linear-gradient(180deg,var(--primary-tint)_0%,var(--background)_280px)] ${padBottom ? "pb-44 md:pb-16" : "pb-16"}`} data-fm-checkout="">
      <div className={`${PAGE} pt-4 md:pt-5`} data-fm-page-x="">{children}</div>
      {/* Clearance for the fixed mobile action bar + bottom nav so they never
          cover the storefront footer rendered after this page. */}
      <div className="h-[4.5rem] md:hidden" aria-hidden="true" />
    </div>
  );
}

function Section({ step, title, subtitle, action, children }: { step: number; title: string; subtitle?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-lg border border-border bg-card" aria-labelledby={`checkout-step-${step}`}>
      <div className="flex items-center gap-3 border-b border-border bg-primary-tint/40 px-3 py-2">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground" aria-hidden="true">
          {step}
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={`checkout-step-${step}`} className="text-[15px] tracking-tight text-foreground">
            {title}
          </h2>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="p-3">{children}</div>
    </section>
  );
}

function PlaceOrderButton(p: {
  className: string;
  compact?: boolean;
  isSubmitting: boolean;
  placingOrder: boolean;
  block: string | null;
  placedOrder: PlacedOrder | null;
  selectedPayment: GatewayCode;
  grandTotal: number;
  onClick: () => void;
}) {
  const label = p.placedOrder ? "Retry payment" : p.selectedPayment === "COD" ? "Place order" : "Place order & pay";
  return (
    <button type="button" onClick={p.onClick} disabled={p.block !== null || p.isSubmitting} aria-busy={p.isSubmitting || undefined} className={`${primaryBtn} ${p.className}`} data-fm-place-order="">
      {p.isSubmitting ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          {p.placingOrder ? "Placing order…" : "Starting payment…"}
        </>
      ) : (
        <>
          {label}
          {!p.compact && <span className="font-normal opacity-80">· {formatBDT(p.grandTotal)}</span>}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </>
      )}
    </button>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium tabular-nums text-foreground">{value}</dd>
    </div>
  );
}

function StatePanel({ icon, title, children, actions, tone = "teal" }: { icon: React.ReactNode; title: string; children: React.ReactNode; actions: React.ReactNode; tone?: "teal" | "amber" }) {
  return (
    <section className="mx-auto flex max-w-md flex-col items-center px-2 py-12 text-center sm:py-16">
      <span className={`inline-flex h-16 w-16 items-center justify-center rounded-full ring-1 ${tone === "teal" ? "bg-primary-tint text-primary ring-primary-tint" : "bg-warning/10 text-warning ring-warning/20"}`} aria-hidden="true">
        {icon}
      </span>
      <h2 className="mt-5 text-xl tracking-tight text-foreground">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{children}</p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">{actions}</div>
    </section>
  );
}

function CheckoutSkeleton() {
  return (
    <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8" role="status" aria-label="Loading checkout">
      <div className="space-y-4" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className="animate-pulse rounded-lg border border-border bg-card p-4">
            <div className="h-4 w-1/3 rounded bg-muted" />
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="h-20 rounded-lg bg-muted" />
              <div className="h-20 rounded-lg bg-muted" />
            </div>
          </div>
        ))}
      </div>
      <div className="h-80 animate-pulse rounded-lg border border-border bg-card" aria-hidden="true" />
      <span className="sr-only">Loading checkout…</span>
    </div>
  );
}
