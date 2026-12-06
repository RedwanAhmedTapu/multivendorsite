"use client";

// Status mapping for the Settings Hub. Every card keeps its own existing
// endpoint — there is no summary endpoint. Hooks are always called (rules of
// hooks) but are skipped when the card is hidden, so a staff member without
// access never fires a request their backend gate would reject.
//
// `usePermissions().can` fails closed while /auth/me loads, so hidden cards
// stay hidden until the permission set is known.

import { usePermissions } from "@/hooks/usePermissions";
import { useGetCommissionSettingsQuery } from "@/features/commissionApi";
import { usePayoutPolicyQuery } from "@/features/billingApi";
import { useGetBanksQuery } from "@/features/bankApi";
import { useGetPaymentProvidersQuery } from "@/features/adminPaymentProviderApi";
import { useGetMfaStatusQuery } from "@/features/mfaApi";
import { useGetFraudProvidersQuery } from "@/features/adminFraudProviderApi";
import { useGetTermsQuery } from "@/features/termsApi";
import { useGetFooterSettingsQuery } from "@/features/footerSettingsApi";
import { useGetActiveThemeQuery } from "@/features/themeApi";
import { useGetProductCardDraftQuery } from "@/features/productCardConfigApi";
import { useGetAssignmentsQuery, useGetPalettesQuery } from "@/features/themePaletteApi";
import { useListPermissionScopesQuery } from "@/features/productrequiredfieldsettingsAdmin";
import { useGetProvidersQuery } from "@/features/shippingProviderApi";
import { useListOrderChargesQuery } from "@/features/orderChargeapi";

export type SettingsCardId =
  | "commission"
  | "payouts"
  | "banks"
  | "payments"
  | "security"
  | "fraud"
  | "terms"
  | "footer"
  | "themes"
  | "productCard"
  | "palettes"
  | "productFields"
  | "shippingApis"
  | "orderCharges";

export interface SettingsCardStatus {
  value: string;
  caption: string;
  loading: boolean;
  error: boolean;
  retry: () => void;
}

const fmtCycle = (cycle: string) => `${cycle.charAt(0)}${cycle.slice(1).toLowerCase()}`;

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

const ratio = (active: number, total: number) => `${active}/${total}`;

export function useSettingsHubStatus(): Record<SettingsCardId, SettingsCardStatus> {
  const { can, role } = usePermissions();

  // Mirrors each target page's own gate (see the audit in the plan).
  const finance = can("OWNER_ONLY");
  const commissionAccess = can("orderManagement");
  const payoutsAccess = role === "ADMIN";
  const productCardAccess = role === "ADMIN";
  const paletteAccess = can("themeManagement");

  const commission = useGetCommissionSettingsQuery(undefined, { skip: !commissionAccess });
  const payout = usePayoutPolicyQuery(undefined, { skip: !payoutsAccess });
  const banks = useGetBanksQuery(undefined, { skip: !finance });
  const payments = useGetPaymentProvidersQuery(undefined, { skip: !finance });
  const security = useGetMfaStatusQuery(undefined);
  const fraud = useGetFraudProvidersQuery(undefined, { skip: !finance });
  const terms = useGetTermsQuery(undefined, { skip: !finance });
  const footer = useGetFooterSettingsQuery(undefined, { skip: !finance });
  const themes = useGetActiveThemeQuery(undefined, { skip: !finance });
  const productCard = useGetProductCardDraftQuery(undefined, { skip: !productCardAccess });
  const palettes = useGetPalettesQuery(undefined, { skip: !paletteAccess });
  const assignments = useGetAssignmentsQuery(undefined, { skip: !paletteAccess });
  const scopes = useListPermissionScopesQuery({ limit: 1 }, { skip: !finance });
  const shipping = useGetProvidersQuery(undefined, { skip: !finance });
  const orderCharges = useListOrderChargesQuery(undefined, { skip: !finance });

  const bankList = banks.data?.data ?? [];
  const paymentList = payments.data?.data ?? [];
  const fraudList = fraud.data?.data ?? [];
  const termList = terms.data ?? [];
  const shippingList = shipping.data ?? [];
  const chargeList = orderCharges.data?.data ?? [];
  const assignmentList = assignments.data?.data ?? [];
  // One global palette governs every surface; PLATFORM_WEBSITE is its anchor.
  // No assignment = the built-in FinixMart default palette.
  const globalPalette = assignmentList.find(
    (a) => a.scope === "PLATFORM_WEBSITE" && a.scopeId === "",
  );
  const activePaletteName = globalPalette?.palette.name ?? "FinixMart Default Blue";
  const policy = payout.data?.data;
  const draft = productCard.data?.data;
  const footerRow = footer.data?.data;
  const theme = themes.data?.data;
  const mfa = security.data;

  return {
    commission: {
      value: commission.data ? `${commission.data.defaultRate}%` : "—",
      caption: commission.data?.vatRate
        ? `Default rate · VAT ${commission.data.vatRate}`
        : "Default commission rate",
      loading: commission.isLoading,
      error: commission.isError,
      retry: () => void commission.refetch(),
    },
    payouts: {
      value: policy ? fmtCycle(policy.cycle) : "—",
      caption: policy?.autoPropose ? "Cycle · auto-propose on" : "Payout cycle",
      loading: payout.isLoading,
      error: payout.isError,
      retry: () => void payout.refetch(),
    },
    banks: {
      value: String(bankList.filter((b) => b.isActive).length),
      caption: `Active banks · ${bankList.length} total`,
      loading: banks.isLoading,
      error: banks.isError,
      retry: () => void banks.refetch(),
    },
    payments: {
      value: ratio(paymentList.filter((p) => p.isActive).length, paymentList.length),
      caption: "Payment providers active",
      loading: payments.isLoading,
      error: payments.isError,
      retry: () => void payments.refetch(),
    },
    security: {
      value: mfa?.enrolled ? "On" : "Off",
      caption: mfa?.enrolled
        ? `${mfa.remainingRecoveryCodes} recovery codes left`
        : "Two-factor not enrolled",
      loading: security.isLoading,
      error: security.isError,
      retry: () => void security.refetch(),
    },
    fraud: {
      value: ratio(fraudList.filter((p) => p.isActive).length, fraudList.length),
      caption: "Fraud providers active",
      loading: fraud.isLoading,
      error: fraud.isError,
      retry: () => void fraud.refetch(),
    },
    terms: {
      value: String(termList.filter((t) => t.isActive && t.isPublished).length),
      caption: "Published documents",
      loading: terms.isLoading,
      error: terms.isError,
      retry: () => void terms.refetch(),
    },
    footer: {
      value: footerRow ? "Configured" : "Not set",
      caption: footerRow?.companyName || "Footer content",
      loading: footer.isLoading,
      error: footer.isError,
      retry: () => void footer.refetch(),
    },
    themes: {
      value: theme?.name ?? "None",
      caption: theme ? `Layout · ${theme.layoutType}` : "No active theme",
      loading: themes.isLoading,
      error: themes.isError,
      retry: () => void themes.refetch(),
    },
    productCard: {
      value: !draft ? "—" : draft.meta.hasUnpublishedChanges ? "Draft changes" : "Published",
      caption: draft?.meta.publishedUpdatedAt
        ? `Live since ${fmtDate(draft.meta.publishedUpdatedAt)}`
        : "Default design live",
      loading: productCard.isLoading,
      error: productCard.isError,
      retry: () => void productCard.refetch(),
    },
    palettes: {
      value: activePaletteName,
      caption: "Applied across the whole app",
      loading: palettes.isLoading || assignments.isLoading,
      error: palettes.isError || assignments.isError,
      retry: () => {
        void palettes.refetch();
        void assignments.refetch();
      },
    },
    productFields: {
      value: String(scopes.data?.pagination.total ?? 0),
      caption: "Vendor rule scopes",
      loading: scopes.isLoading,
      error: scopes.isError,
      retry: () => void scopes.refetch(),
    },
    shippingApis: {
      value: ratio(shippingList.filter((p) => p.isActive).length, shippingList.length),
      caption: "Shipping APIs active",
      loading: shipping.isLoading,
      error: shipping.isError,
      retry: () => void shipping.refetch(),
    },
    orderCharges: {
      value: ratio(chargeList.filter((c) => c.isActive).length, chargeList.length),
      caption: "Charge rules active",
      loading: orderCharges.isLoading,
      error: orderCharges.isError,
      retry: () => void orderCharges.refetch(),
    },
  };
}
