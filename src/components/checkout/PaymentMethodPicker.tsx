"use client";

// components/checkout/PaymentMethodPicker.tsx
//
// Checkout payment choice presented as a segmented tab control
// (Cash on delivery / Pay online). The page owns selectedPayment /
// setSelectedPayment and the availability rules; this component only
// renders the picker and calls back on change. The active tab indicator
// animates in 180-220ms and honors prefers-reduced-motion.
import { motion, useReducedMotion } from "framer-motion";
import { CreditCard, Loader2, Wallet } from "lucide-react";
import type { ActiveGateway, GatewayCode } from "@/features/paymentApi";

const INDICATOR_MS = 0.2; // 200ms, inside the 180-220ms window

export interface PaymentMethodPickerProps {
  selected: GatewayCode;
  onSelect: (code: GatewayCode) => void;
  locked: boolean;
  loadingGateway: boolean;
  onlineAvailable: boolean;
  activeGateway: ActiveGateway | null;
}

const TABS: GatewayCode[] = ["COD", "ONLINE"];

export function PaymentMethodPicker({ selected, onSelect, locked, loadingGateway, onlineAvailable, activeGateway }: PaymentMethodPickerProps) {
  const reducedMotion = useReducedMotion();
  const gatewayName = activeGateway?.displayName || activeGateway?.name || "";
  const onlineDisabled = !onlineAvailable || locked;

  const tabMeta: Record<string, { title: string; icon: React.ReactNode }> = {
    COD: {
      title: "Cash on delivery",
      icon: <Wallet className="h-5 w-5" aria-hidden="true" />,
    },
    ONLINE: {
      title: loadingGateway ? "Checking payment options…" : onlineAvailable ? "Pay online" : "Online payment unavailable",
      icon: loadingGateway ? (
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
      ) : activeGateway?.logo ? (
        <img src={activeGateway.logo} alt="" className="h-full w-full rounded object-contain" />
      ) : (
        <CreditCard className="h-5 w-5" aria-hidden="true" />
      ),
    },
  };

  const activeIndex = TABS.indexOf(selected);

  return (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label="Payment method" className="relative inline-flex w-full items-center h-11 rounded-lg border border-border bg-card">
      <motion.div
        className="absolute inset-y-0 left-0 my-0.5 w-1/2 rounded-md bg-primary-tint border border-primary-hover/50 pointer-events-none z-0"
        animate={{ x: activeIndex === 1 ? "100%" : 0 }}
        transition={{ duration: reducedMotion ? 0.01 : INDICATOR_MS, ease: "easeInOut" }}
      />
      {TABS.map((tab) => (
        <SegmentedTab
          key={tab}
          id={tab}
          selected={selected === tab}
          disabled={tab === "COD" ? locked : onlineDisabled}
          meta={tabMeta[tab]}
          onSelect={() => onSelect(tab)}
        />
      ))}
    </div>
      {selected === "ONLINE" && onlineAvailable && (
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          You’ll be redirected to {gatewayName} to complete your payment — bKash, Nagad, cards and other options are chosen there.
        </p>
      )}
    </div>
  );
}

function SegmentedTab({
  id,
  selected,
  disabled,
  meta,
  onSelect,
}: {
  id: GatewayCode;
  selected: boolean;
  disabled: boolean;
  meta: { title: string; icon: React.ReactNode };
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-disabled={disabled || undefined}
      disabled={disabled}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`relative z-10 flex-1 flex h-full items-center justify-center gap-2 min-w-0 px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60 ${
        selected ? "text-primary" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      <span className="flex items-center">{meta.icon}</span>
      <span className="font-semibold leading-none">{meta.title}</span>
    </button>
  );
}
