// components/storefront-home/trust-icons.ts
//
// Curated trust-card icon allowlist (registry.TRUST_ICON_KEYS) → components.
// The six keys used by today's benefit strip keep the bespoke SVGs from
// public/svg/BenefitsSection.tsx so the "strip" variant looks unchanged; the
// remaining allow-listed keys use lucide glyphs. No other icons are reachable
// from a config.

import type { ComponentType } from "react";
import { Clock, CreditCard, Gift, Lock, Package, Star } from "lucide-react";
import {
  AuthenticProductsIcon,
  CompetitivePriceIcon,
  ExpertCustomerServiceIcon,
  FreeShippingIcon,
  ReturnIcon,
  SecurePaymentIcon,
} from "../../../public/svg/BenefitsSection";
import type { TrustIcon } from "@/lib/storefront-theme/model";

export type TrustGlyph = ComponentType<{ className?: string }>;

export const TRUST_ICON_COMPONENTS: Record<TrustIcon, TrustGlyph> = {
  tag: CompetitivePriceIcon,
  award: AuthenticProductsIcon,
  truck: FreeShippingIcon,
  shield: SecurePaymentIcon,
  returns: ReturnIcon,
  headset: ExpertCustomerServiceIcon,
  lock: Lock,
  gift: Gift,
  star: Star,
  clock: Clock,
  card: CreditCard,
  package: Package,
};

export const TRUST_ICON_LABELS: Record<TrustIcon, string> = {
  tag: "Price tag",
  award: "Award / authentic",
  truck: "Truck / shipping",
  shield: "Shield / secure",
  returns: "Returns",
  headset: "Support headset",
  lock: "Lock",
  gift: "Gift",
  star: "Star",
  clock: "Clock",
  card: "Payment card",
  package: "Package",
};
