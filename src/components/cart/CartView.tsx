"use client";

// components/cart/CartView.tsx
//
// Presentational cart page (no data fetching or mutations — app/cart/page.tsx
// keeps the existing cartWishApi hooks and handlers and passes them in).
// Same visual language as the wishlist: warm stone neutrals, white panels with
// hairline borders, teal only for actions and accents.
import Link from "next/link";
import type { ReactNode } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Heart,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Store,
  Trash2,
} from "lucide-react";
import { PageBreadcrumb } from "./PageBreadcrumb";
import {
  cartCheckoutBlock,
  formatBDT,
  groupByVendor,
  isShortStock,
  isUnavailable,
  lineImage,
  CHECKOUT_PLATFORM_FEE,
  unavailableLabel,
  variantLabels,
  type CartLine,
} from "@/lib/cart/display";

export type CartStatus = "signedOut" | "loading" | "error" | "ready";

export interface CartViewProps {
  status: CartStatus;
  items: CartLine[];
  /** Server's selectedSubtotal (special prices × qty). */
  subtotal: number;
  /** Checkout quote for the default address — same cached query checkout uses.
      null/undefined → delivery not quotable here (show honest fallback). */
  delivery?: {
    state: "noAddress" | "loading" | "error" | "ready";
    shippingTotal?: number;
    complete?: boolean;
  } | null;
  errorMessage?: string | null;
  updatingIds: ReadonlySet<string>;
  removingIds: ReadonlySet<string>;
  wishlistingIds: ReadonlySet<string>;
  bulkDeleting: boolean;
  onQty: (itemId: string, qty: number) => void;
  onRemove: (itemId: string) => void;
  onSaveForLater: (item: CartLine) => void;
  onToggle: (itemId: string) => void;
  onToggleVendor: (items: CartLine[]) => void;
  onToggleAll: () => void;
  onRemoveSelected: () => void;
  onCheckout: () => void;
  onRetry: () => void;
  onSignIn: () => void;
  /** Optional slot rendered below the cart grid (e.g. recommendations). */
  children?: ReactNode;
}

const PAGE = "mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8";
const primaryBtn =
  "inline-flex items-center justify-center gap-2 rounded-full bg-primary font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-hover disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground";

export function CartView(props: CartViewProps) {
  const { status, items } = props;
  const selected = items.filter((i) => i.isSelected);
  const groups = groupByVendor(items);
  const block = cartCheckoutBlock(selected);
  const allSelected = items.length > 0 && items.every((i) => i.isSelected);
  const ready = status === "ready" && items.length > 0;

  // Pricing (spec): Subtotal = original/list price × qty; Discount =
  // (original − special) × qty — never double-counted. props.subtotal is the
  // server selectedSubtotal (special prices), so original = special + discount.
  let markdownDiscount = 0;
  for (const i of selected) {
    const orig = i.compareAtPrice != null && i.compareAtPrice > i.price ? i.compareAtPrice : i.price;
    markdownDiscount += (orig - i.price) * i.quantity;
  }
  const originalSubtotal = props.subtotal + markdownDiscount;
  // Delivery: the real checkout quote when available (default address). Only a
  // COMPLETE quote contributes to the grand total — never a partial/fabricated fee.
  const deliveryReady = props.delivery?.state === "ready" && !!props.delivery.complete;
  const shippingTotal = deliveryReady ? (props.delivery?.shippingTotal ?? 0) : 0;
  const grandTotal = props.subtotal + CHECKOUT_PLATFORM_FEE + shippingTotal;

  return (
    <div className={`min-h-[70vh] bg-[linear-gradient(180deg,var(--primary-tint)_0%,var(--background)_280px)] ${ready ? "pb-40 md:pb-16" : "pb-16"}`} data-fm-cart-page={status}>
      <div className={`${PAGE} pt-5 md:pt-6`} data-fm-page-x="">
        <PageBreadcrumb
          current="Cart"
          note={ready ? `· ${items.length} ${items.length === 1 ? "item" : "items"} from ${groups.length} ${groups.length === 1 ? "seller" : "sellers"}` : undefined}
        />

        <div className="mt-5">
          {status === "loading" && <CartSkeleton />}
          {status === "error" && <ErrorState message={props.errorMessage} onRetry={props.onRetry} />}
          {status === "signedOut" && <SignedOutState onSignIn={props.onSignIn} />}
          {status === "ready" && items.length === 0 && <EmptyState />}

          {ready && (
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
              <div className="min-w-0">
                {/* One cart container: the selection header sits at its root,
                    vendor groups flow below it — no separate toolbar card. */}
                <section className="overflow-hidden rounded-lg border border-border bg-card" aria-label="Items in your cart">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border bg-primary-tint/40 px-3 py-2">
                    <div className="flex items-center gap-2.5 text-sm text-foreground">
                      <Checkbox checked={allSelected} onChange={props.onToggleAll} label="Select all items" />
                      <span>
                        Select all <span className="text-muted-foreground">({items.length})</span>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={props.onRemoveSelected}
                      disabled={selected.length === 0 || props.bulkDeleting}
                      className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-muted-foreground"
                    >
                      {props.bulkDeleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
                      Remove selected
                    </button>
                  </div>

                  {groups.map((group) => (
                    <div key={group.vendorId} className="border-b border-border last:border-b-0" aria-label={`Items from ${group.name}`}>
                      <div className="flex items-center gap-3 border-b border-border/60 bg-primary-tint/40 px-3 py-2">
                        <Checkbox
                          checked={group.items.every((i) => i.isSelected)}
                          onChange={() => props.onToggleVendor(group.items)}
                          label={`Select all items from ${group.name}`}
                        />
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary-tint text-primary" aria-hidden="true">
                          <Store className="h-3.5 w-3.5" />
                        </span>
                        <span className="truncate text-xs font-semibold text-foreground">{group.name}</span>
                        <span className="ml-auto shrink-0 rounded-full bg-card/80 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-primary">
                          {group.items.length} {group.items.length === 1 ? "item" : "items"}
                        </span>
                      </div>
                      <ul className="divide-y divide-border">
                        {group.items.map((item) => (
                          <CartLineRow key={item.id} item={item} {...props} />
                        ))}
                      </ul>
                    </div>
                  ))}
                </section>
              </div>

              <aside className="lg:sticky lg:top-6" aria-label="Order summary">
                <Summary
                  selectedCount={selected.length}
                  originalSubtotal={originalSubtotal}
                  discount={markdownDiscount}
                  delivery={props.delivery ?? null}
                  grandTotal={grandTotal}
                  deliveryIncluded={deliveryReady}
                  block={block}
                  onCheckout={props.onCheckout}
                />
              </aside>
            </div>
          )}

          {status === "ready" && props.children}
        </div>
      </div>

      {/* Mobile action bar — sits above the site's 64px bottom navigation (both hidden from md). */}
      {ready && (
        <div className="fixed inset-x-0 bottom-16 z-40 border-t border-border bg-card/95 px-4 py-3 backdrop-blur md:hidden" data-fm-cart-mobilebar="">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted-foreground">
                Total{selected.length > 0 ? ` · ${selected.length} ${selected.length === 1 ? "item" : "items"}` : ""}
              </p>
              <p className="truncate text-lg font-semibold tabular-nums text-foreground">{formatBDT(grandTotal)}</p>
              {/* The amount is the server subtotal + platform fee (+ real delivery
                  when the quote is complete) — say which parts are included. */}
              <p className="text-[11px] leading-tight text-muted-foreground">
                {deliveryReady ? "Includes delivery · confirmed at checkout" : "Excluding delivery · calculated at checkout"}
              </p>
            </div>
            <button type="button" className={`${primaryBtn} h-11 shrink-0 px-6 text-sm`} disabled={block !== null} onClick={props.onCheckout}>
              Checkout
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          {block && <p className="mt-1.5 text-xs text-muted-foreground">{block}</p>}
        </div>
      )}
      {/* Extra clearance so the fixed mobile bar + bottom nav never cover the
          storefront footer rendered after this page (mobile only). */}
      {ready && <div className="h-[4.5rem] md:hidden" aria-hidden="true" />}
    </div>
  );
}

function CartLineRow({ item, ...p }: { item: CartLine } & CartViewProps) {
  const unavailable = isUnavailable(item);
  const short = isShortStock(item);
  const updating = p.updatingIds.has(item.id);
  const removing = p.removingIds.has(item.id);
  const saving = p.wishlistingIds.has(item.id);
  const labels = variantLabels(item);
  const img = lineImage(item);
  const discounted = item.compareAtPrice != null && item.compareAtPrice > item.price;
  const discountPct = discounted ? Math.round((1 - item.price / item.compareAtPrice!) * 100) : 0;
  const name = item.products?.name ?? "Product";
  const href = item.products?.slug ? `/products/${item.products.slug}` : null;

  return (
    <li className={`flex gap-3 px-3 py-2.5 transition-opacity sm:gap-4 ${removing ? "opacity-40" : ""}`} data-fm-cart-line={item.id} aria-busy={removing || updating || undefined}>
      <div className="pt-0.5">
        <Checkbox checked={item.isSelected} onChange={() => p.onToggle(item.id)} label={`Select ${name}`} />
      </div>

      <div className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-border bg-muted sm:h-16 sm:w-16 ${unavailable ? "opacity-60" : ""}`}>
        {img ? (
          <img
            src={img}
            alt={name}
            className="h-full w-full object-cover"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.visibility = "hidden";
            }}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted-foreground">
            <ShoppingBag className="h-6 w-6" aria-hidden="true" />
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
          <div className="min-w-0">
            {href ? (
              <Link href={href} prefetch={false} className="line-clamp-2 text-sm font-medium leading-snug text-foreground hover:text-primary sm:text-[15px]">
                {name}
              </Link>
            ) : (
              <p className="line-clamp-2 text-sm font-medium leading-snug text-foreground sm:text-[15px]">{name}</p>
            )}
            {labels.length > 0 && <p className="mt-1 truncate text-xs text-muted-foreground">{labels.join(" · ")}</p>}
          </div>
          <div className="flex shrink-0 items-baseline gap-2 sm:flex-col sm:items-end sm:gap-0.5">
            <span className="text-sm font-semibold tabular-nums text-foreground sm:text-base">{formatBDT(item.price)}</span>
            {discounted && (
              <span className="flex items-baseline gap-1.5">
                <span className="rounded-full bg-success/10 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-success">-{discountPct}%</span>
                <span className="text-xs tabular-nums text-muted-foreground line-through">{formatBDT(item.compareAtPrice!)}</span>
              </span>
            )}
          </div>
        </div>

        {(unavailable || short) && (
          <p className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${unavailable ? "bg-destructive/10 text-destructive" : "bg-warning/10 text-warning"}`}>
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            {unavailable ? unavailableLabel(item) : `Only ${item.availableStock} left — reduce the quantity`}
          </p>
        )}

        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="inline-flex h-9 items-center rounded-full border border-border bg-card transition-colors focus-within:border-primary" role="group" aria-label={`Quantity for ${name}`}>
            <button
              type="button"
              className="flex h-9 w-9 items-center justify-center rounded-l-full text-muted-foreground transition-colors hover:bg-primary-tint hover:text-primary disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-muted-foreground"
              disabled={item.quantity <= 1 || updating || unavailable}
              onClick={() => p.onQty(item.id, item.quantity - 1)}
              aria-label="Decrease quantity"
            >
              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <span className="flex w-8 items-center justify-center text-sm font-semibold tabular-nums text-foreground" aria-live="polite">
              {updating ? <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" aria-label="Updating" /> : item.quantity}
            </span>
            <button
              type="button"
              className="flex h-9 w-9 items-center justify-center rounded-r-full text-muted-foreground transition-colors hover:bg-primary-tint hover:text-primary disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-muted-foreground"
              disabled={item.quantity >= (item.availableStock ?? 0) || updating || unavailable}
              onClick={() => p.onQty(item.id, item.quantity + 1)}
              aria-label="Increase quantity"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <span className="text-sm text-muted-foreground">
            Subtotal <b className="font-semibold tabular-nums text-foreground">{formatBDT(item.itemTotal)}</b>
          </span>

          <div className="ml-auto flex items-center">
            <button
              type="button"
              onClick={() => p.onSaveForLater(item)}
              disabled={saving}
              aria-label={`Save ${name} to wishlist`}
              className="inline-flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-primary disabled:opacity-40"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Heart className="h-4 w-4" aria-hidden="true" />}
              <span className="hidden sm:inline">Save</span>
            </button>
            <button
              type="button"
              onClick={() => p.onRemove(item.id)}
              disabled={removing}
              aria-label={`Remove ${name} from cart`}
              className="inline-flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-40"
            >
              {removing ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
              <span className="hidden sm:inline">Remove</span>
            </button>
          </div>
        </div>
      </div>
    </li>
  );
}

type CartDelivery = NonNullable<CartViewProps["delivery"]>;

function Summary({
  selectedCount,
  originalSubtotal,
  discount,
  delivery,
  grandTotal,
  deliveryIncluded,
  block,
  onCheckout,
}: {
  selectedCount: number;
  /** Original/list price × qty (special + discount). */
  originalSubtotal: number;
  /** (original − special) × qty — markdown savings, never double-counted. */
  discount: number;
  delivery: CartDelivery | null;
  grandTotal: number;
  /** True only when the server quote completed — the fee is then in grandTotal. */
  deliveryIncluded: boolean;
  block: string | null;
  onCheckout: () => void;
}) {
  // Same design system as the checkout Order Summary (checkout/page.tsx):
  // primary-tint header strip, compact dl rows, tinted total box, same button.
  return (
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
        <dl className="mt-3 space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">
              Subtotal · {selectedCount} {selectedCount === 1 ? "item" : "items"}
            </dt>
            <dd className="font-medium tabular-nums text-foreground">{formatBDT(originalSubtotal)}</dd>
          </div>
          {discount > 0 && (
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Discount</dt>
              <dd className="font-medium tabular-nums text-success">-{formatBDT(discount)}</dd>
            </div>
          )}
          {/* Same fee the checkout quote adds (CHECKOUT_PLATFORM_FEE). */}
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Platform fee</dt>
            <dd className="font-medium tabular-nums text-foreground">{formatBDT(CHECKOUT_PLATFORM_FEE)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Delivery</dt>
            <dd className="text-right font-medium tabular-nums text-foreground">
              {!delivery ? (
                <span className="font-normal text-muted-foreground">Calculated at checkout</span>
              ) : delivery.state === "noAddress" ? (
                <span className="font-normal text-muted-foreground">Add address at checkout</span>
              ) : delivery.state === "loading" ? (
                <Loader2 className="ml-auto h-4 w-4 animate-spin text-primary" aria-label="Calculating delivery" />
              ) : delivery.state === "error" ? (
                <span className="font-normal text-muted-foreground">Couldn’t calculate</span>
              ) : !delivery.complete ? (
                <span className="font-normal text-muted-foreground">Unavailable</span>
              ) : (delivery.shippingTotal ?? 0) === 0 ? (
                <span className="font-semibold text-success">Free</span>
              ) : (
                formatBDT(delivery.shippingTotal ?? 0)
              )}
            </dd>
          </div>
        </dl>
        <div className="mt-3 flex items-baseline justify-between gap-4 rounded-lg bg-primary-tint/30 px-3 py-2.5">
          <span className="text-sm font-semibold text-foreground">Grand total</span>
          <span className="text-xl font-bold tabular-nums tracking-tight text-primary-dark">{formatBDT(grandTotal)}</span>
        </div>
        <p className="mt-1.5 text-right text-[11px] text-muted-foreground">
          {deliveryIncluded ? "Includes delivery · confirmed at checkout" : "Excluding delivery · confirmed at checkout"}
        </p>

        <button type="button" className={`${primaryBtn} mt-4 hidden h-11 w-full text-[15px] md:flex`} disabled={block !== null} onClick={onCheckout}>
          Checkout
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
        {block && <p className="mt-2 hidden text-center text-xs text-muted-foreground md:block">{block}</p>}
      </div>
      <p className="flex items-center justify-center gap-1.5 border-t border-border bg-muted/50 px-4 py-2.5 text-xs text-muted-foreground">
        <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        Secure checkout · prices confirmed at the next step
      </p>
    </div>
  );
}

function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <span
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      tabIndex={0}
      onClick={(e) => {
        e.preventDefault();
        onChange();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onChange();
        }
      }}
      className={`flex h-[18px] w-[18px] shrink-0 cursor-pointer items-center justify-center rounded-[4px] border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-hover ${
        checked ? "border-primary-hover bg-primary" : "border-border bg-card hover:border-primary-hover"
      }`}
    >
      {checked && (
        <svg width="10" height="8" viewBox="0 0 10 8" fill="none" aria-hidden="true">
          <path d="M1 4L3.5 6.5L9 1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}

// ── states ───────────────────────────────────────────────────────────────────

function StatePanel({ icon, title, children, actions }: { icon: React.ReactNode; title: string; children: React.ReactNode; actions: React.ReactNode }) {
  return (
    <section className="mx-auto flex max-w-md flex-col items-center px-2 py-12 text-center sm:py-16">
      {icon}
      <h2 className="mt-5 text-xl tracking-tight text-foreground">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{children}</p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">{actions}</div>
    </section>
  );
}

const ringIcon = (node: React.ReactNode, tone: "teal" | "amber" = "teal") => (
  <span
    className={`inline-flex h-16 w-16 items-center justify-center rounded-full ring-1 ${tone === "teal" ? "bg-primary-tint ring-primary-tint text-primary" : "bg-warning/10 ring-warning/20 text-warning"}`}
    aria-hidden="true"
  >
    {node}
  </span>
);

function EmptyState() {
  return (
    <StatePanel
      icon={ringIcon(<ShoppingBag className="h-7 w-7" strokeWidth={1.75} />)}
      title="Your cart is empty"
      actions={
        <>
          <Link href="/products" className={`${primaryBtn} h-11 px-6 text-sm`}>
            Explore products
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link href="/wishlist" className="inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
            <Heart className="h-4 w-4" aria-hidden="true" />
            View wishlist
          </Link>
        </>
      }
    >
      Nothing here yet. Browse the shop, or move something over from your wishlist.
    </StatePanel>
  );
}

function SignedOutState({ onSignIn }: { onSignIn: () => void }) {
  return (
    <StatePanel
      icon={ringIcon(<ShoppingBag className="h-7 w-7" strokeWidth={1.75} />)}
      title="Sign in to see your cart"
      actions={
        <>
          <button type="button" onClick={onSignIn} className={`${primaryBtn} h-11 px-6 text-sm`}>
            Sign in
          </button>
          <Link href="/products" className="inline-flex h-11 items-center rounded-full px-4 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
            Explore products
          </Link>
        </>
      }
    >
      Your cart is saved with your account, so it follows you on every device.
    </StatePanel>
  );
}

function ErrorState({ message, onRetry }: { message?: string | null; onRetry: () => void }) {
  return (
    <StatePanel
      icon={ringIcon(<AlertTriangle className="h-7 w-7" strokeWidth={1.75} />, "amber")}
      title="We couldn’t load your cart"
      actions={
        <button type="button" onClick={onRetry} className={`${primaryBtn} h-11 px-6 text-sm`}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Try again
        </button>
      }
    >
      {message || "Something went wrong on our side."} Your cart is safe — please try again.
    </StatePanel>
  );
}

function CartSkeleton() {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8" role="status" aria-label="Loading your cart">
      <div className="space-y-4" aria-hidden="true">
        {[0, 1].map((g) => (
          <div key={g} className="animate-pulse overflow-hidden rounded-xl border border-border bg-card">
            <div className="h-11 border-b border-border bg-muted" />
            {[0, 1].map((r) => (
              <div key={r} className="flex gap-4 border-b border-border p-4 last:border-0">
                <div className="h-20 w-20 rounded-lg bg-muted sm:h-24 sm:w-24" />
                <div className="flex-1 space-y-2.5 pt-1">
                  <div className="h-4 w-3/5 rounded bg-muted" />
                  <div className="h-3 w-1/4 rounded bg-muted" />
                  <div className="h-9 w-28 rounded-full bg-muted" />
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-xl border border-border bg-card" aria-hidden="true" />
      <span className="sr-only">Loading your cart…</span>
    </div>
  );
}
