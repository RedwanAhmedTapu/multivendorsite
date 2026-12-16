// src/features/adsApi.ts
//
// Advertisement system API — RTK Query client for /api/ads (vendor + admin)
// and the public storefront endpoints under /api/ads/public.
// Backend: multivendorbackend src/modules/ads/*.
//
//   Vendor:  GET/POST /vendor/campaigns, GET/PATCH /vendor/campaigns/:id,
//            POST .../withdraw|cancel|pay, GET /vendor/wallet,
//            POST /vendor/wallet/topups, GET /vendor/wallet/topups/:id,
//            GET /vendor/packages, GET /vendor/placements
//   Admin:   GET /admin/campaigns(+/:id), POST .../approve|reject|pause|resume|suspend,
//            PATCH .../priority, packages + placements + CPC config CRUD
//   Public:  GET /public/serve?placement&limit, POST /public/click, /public/impressions
//
// Payment: POST /vendor/wallet/topups and POST /vendor/campaigns/:id/pay return
// { tranId, redirectUrl } — the browser is sent to the gateway; settlement is
// verified server-side by /api/ads-payments callbacks. Never trust the
// redirect back as proof of payment.

import { createApi } from "@reduxjs/toolkit/query/react";
import baseQueryWithReauth from "./baseQueryWithReauth";

// ── types (mirror Prisma models; Decimals arrive as strings) ─────────────

export type AdType = "PRODUCT" | "STORE" | "BANNER";
export type AdBillingModel = "FIXED_DURATION" | "CPC";
export type AdCampaignStatus =
  | "DRAFT" | "PENDING_REVIEW" | "REJECTED" | "PAYMENT_PENDING"
  | "ACTIVE" | "PAUSED" | "SUSPENDED" | "OUT_OF_BUDGET" | "ENDED";
export type AdDestinationType = "PRODUCT" | "STORE" | "CAMPAIGN_PAGE" | "EXTERNAL";
export type DecimalString = string;

export interface AdProductRef {
  id: string;
  name: string;
  image?: string | null;
}

export interface AdVendorRef {
  id: string;
  storeName: string;
  logoUrl?: string | null;
  email?: string | null;
  phone?: string | null;
}

export interface AdPackage {
  id: string;
  name: string;
  durationDays: number;
  price: DecimalString;
  adTypes: string[];
  placements: string[];
  maxSlots: number | null;
  requiresApproval: boolean;
  isActive: boolean;
  sortOrder: number;
}

export interface AdPlacementConfig {
  placement: string;
  label: string;
  adTypes: string[];
  maxSlots: number | null;
  isActive: boolean;
  allowExternalUrl: boolean;
  sortOrder: number;
}

export interface AdCampaign {
  id: string;
  vendorId: string;
  name: string;
  status: AdCampaignStatus;
  type: AdType;
  billingModel: AdBillingModel;
  placement: string;
  packageId: string | null;
  dailyBudget: DecimalString;
  totalBudget: DecimalString | null;
  bidCpc: DecimalString;
  startAt: string;
  endAt: string | null;
  paidAt: string | null;
  manualPriority: number | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  pausedReason: string | null;
  bannerImage: string | null;
  bannerImageMobile: string | null;
  destinationType: AdDestinationType | null;
  destinationId: string | null;
  destinationUrl: string | null;
  spentToday: DecimalString;
  spentTodayDate: string | null;
  createdAt: string;
  updatedAt: string;
  vendor?: AdVendorRef;
  package?: Pick<AdPackage, "id" | "name" | "durationDays" | "price"> | null;
  products?: { product?: { id: string; name: string; approvalStatus?: string; isDeleted?: boolean; images?: { url: string }[] } | null }[];
  purchasePayments?: { id: string; status: string; amount: DecimalString; gateway: string; paidAt: string | null; createdAt?: string }[];
  clicks?: unknown[];
  dailyStats?: { date: string; impressions: number; clicks: number; spend: DecimalString }[];
  _count?: { clicks?: number };
}

export interface AdWallet {
  id: string;
  vendorId: string;
  balance: DecimalString;
}

export interface AdWalletTxn {
  id: string;
  type: string;
  amount: DecimalString;
  balanceAfter: DecimalString;
  note: string | null;
  createdAt: string;
}

export interface AdTopupPayment {
  id: string;
  amount: DecimalString;
  currency: string;
  gateway: string;
  status: string;
  tranId: string | null;
  paidAt: string | null;
  createdAt: string;
}

export interface CheckoutResult {
  tranId: string;
  redirectUrl: string;
  amount: number | string;
  currency: string;
  adId?: string;
}

export interface CpcConfig {
  minCpc: DecimalString;
  maxCpc: DecimalString;
  defaultDailyBudget: DecimalString;
}

export interface ServedAd {
  id: string;
  name: string;
  type: AdType;
  placement: string;
  vendorId: string;
  storeName: string | null;
  bannerImage: string | null;
  bannerImageMobile: string | null;
  destinationType: AdDestinationType | null;
  destinationId: string | null;
  destinationUrl: string | null;
  products: { id: string; name: string; image: string | null }[];
}

// ── request bodies ───────────────────────────────────────────────────────

export interface AdCampaignInput {
  name: string;
  type: AdType;
  billingModel: AdBillingModel;
  placement: string;
  packageId?: string | null;
  productIds?: string[];
  bidCpc?: number | string;
  dailyBudget?: number | string;
  totalBudget?: number | string | null;
  bannerImage?: string | null;
  bannerImageMobile?: string | null;
  destinationType?: AdDestinationType | null;
  destinationId?: string | null;
  destinationUrl?: string | null;
  startAt?: string;
  endAt?: string | null;
}

export interface AdPackageInput {
  name: string;
  durationDays: number;
  price: number | string;
  adTypes?: string[];
  placements?: string[];
  maxSlots?: number | null;
  requiresApproval?: boolean;
  isActive?: boolean;
  sortOrder?: number;
}

export interface AdPlacementInput {
  label: string;
  adTypes?: string[];
  maxSlots?: number | null;
  isActive?: boolean;
  allowExternalUrl?: boolean;
  sortOrder?: number;
}

export interface CpcConfigInput {
  minCpc: number | string;
  maxCpc: number | string;
  defaultDailyBudget: number | string;
}

const TAGS = ["Ads", "AdWallet", "AdConfig"] as const;

// Every /api/ads response is wrapped as { success, data }; unwrap to the payload
// (same convention as campaignPageApi). Errors bypass transformResponse.
const unwrapAdData = (res: any): any =>
  res?.success === true && "data" in res ? res.data : res;

export const adsApi = createApi({
  reducerPath: "adsApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: [...TAGS],
  endpoints: (b) => ({
    // ── vendor ──────────────────────────────────────────────────────────
    getVendorAds: b.query<{ items: AdCampaign[]; total: number; page: number; limit: number }, { status?: string; page?: number; limit?: number }>({
      transformResponse: unwrapAdData,
      query: (q) => ({ url: "/ads/vendor/campaigns", params: q }),
      providesTags: ["Ads"],
    }),
    getVendorAd: b.query<AdCampaign, string>({
      transformResponse: unwrapAdData,
      query: (id) => `/ads/vendor/campaigns/${id}`,
      providesTags: (_r, _e, id) => [{ type: "Ads", id }],
    }),
    createVendorAd: b.mutation<AdCampaign, AdCampaignInput>({
      transformResponse: unwrapAdData,
      query: (body) => ({ url: "/ads/vendor/campaigns", method: "POST", body }),
      invalidatesTags: ["Ads"],
    }),
    updateVendorAd: b.mutation<AdCampaign, { id: string; body: Partial<AdCampaignInput> }>({
      transformResponse: unwrapAdData,
      query: ({ id, body }) => ({ url: `/ads/vendor/campaigns/${id}`, method: "PATCH", body }),
      invalidatesTags: ["Ads"],
    }),
    withdrawVendorAd: b.mutation<AdCampaign, string>({
      transformResponse: unwrapAdData,
      query: (id) => ({ url: `/ads/vendor/campaigns/${id}/withdraw`, method: "POST" }),
      invalidatesTags: ["Ads"],
    }),
    cancelVendorAd: b.mutation<AdCampaign, string>({
      transformResponse: unwrapAdData,
      query: (id) => ({ url: `/ads/vendor/campaigns/${id}/cancel`, method: "POST" }),
      invalidatesTags: ["Ads"],
    }),
    payVendorAd: b.mutation<CheckoutResult, string>({
      transformResponse: unwrapAdData,
      query: (id) => ({ url: `/ads/vendor/campaigns/${id}/pay`, method: "POST" }),
    }),
    getVendorWallet: b.query<{ wallet: AdWallet; txns: AdWalletTxn[]; topups: AdTopupPayment[] }, void>({
      transformResponse: unwrapAdData,
      query: () => "/ads/vendor/wallet",
      providesTags: ["AdWallet"],
    }),
    topupWallet: b.mutation<CheckoutResult, { amount: number | string }>({
      transformResponse: unwrapAdData,
      query: (body) => ({ url: "/ads/vendor/wallet/topups", method: "POST", body }),
      invalidatesTags: ["AdWallet"],
    }),
    getTopup: b.query<AdTopupPayment, string>({
      transformResponse: unwrapAdData,
      query: (id) => `/ads/vendor/wallet/topups/${id}`,
    }),
    getVendorPackages: b.query<AdPackage[], void>({
      transformResponse: unwrapAdData,
      query: () => "/ads/vendor/packages",
      providesTags: ["AdConfig"],
    }),
    getVendorPlacements: b.query<AdPlacementConfig[], void>({
      transformResponse: unwrapAdData,
      query: () => "/ads/vendor/placements",
      providesTags: ["AdConfig"],
    }),

    // ── admin ────────────────────────────────────────────────────────────
    getAdminAds: b.query<
      { items: AdCampaign[]; total: number; page: number; limit: number; walletFloat: DecimalString; statusCounts: { status: string; _count: number }[] },
      { status?: string; type?: string; billingModel?: string; placement?: string; vendorId?: string; search?: string; page?: number; limit?: number }
    >({
      transformResponse: unwrapAdData,
      query: (q) => ({ url: "/ads/admin/campaigns", params: q }),
      providesTags: ["Ads"],
    }),
    getAdminAd: b.query<AdCampaign, string>({
      transformResponse: unwrapAdData,
      query: (id) => `/ads/admin/campaigns/${id}`,
      providesTags: (_r, _e, id) => [{ type: "Ads", id }],
    }),
    adminReviewAd: b.mutation<AdCampaign, { id: string; action: "approve" | "reject"; reason?: string }>({
      transformResponse: unwrapAdData,
      query: ({ id, action, reason }) => ({ url: `/ads/admin/campaigns/${id}/${action}`, method: "POST", body: { reason } }),
      invalidatesTags: ["Ads"],
    }),
    adminSetAdStatus: b.mutation<AdCampaign, { id: string; action: "pause" | "resume" | "suspend"; reason?: string }>({
      transformResponse: unwrapAdData,
      query: ({ id, action, reason }) => ({ url: `/ads/admin/campaigns/${id}/${action}`, method: "POST", body: { reason } }),
      invalidatesTags: ["Ads"],
    }),
    adminSetPriority: b.mutation<AdCampaign, { id: string; manualPriority: number | null }>({
      transformResponse: unwrapAdData,
      query: ({ id, manualPriority }) => ({ url: `/ads/admin/campaigns/${id}/priority`, method: "PATCH", body: { manualPriority } }),
      invalidatesTags: ["Ads"],
    }),
    getAdminPackages: b.query<AdPackage[], void>({
      transformResponse: unwrapAdData,
      query: () => "/ads/admin/packages",
      providesTags: ["AdConfig"],
    }),
    upsertAdminPackage: b.mutation<AdPackage, { id?: string; body: AdPackageInput }>({
      transformResponse: unwrapAdData,
      query: ({ id, body }) => ({ url: id ? `/ads/admin/packages/${id}` : "/ads/admin/packages", method: id ? "PUT" : "POST", body }),
      invalidatesTags: ["AdConfig"],
    }),
    deleteAdminPackage: b.mutation<void, string>({
      transformResponse: unwrapAdData,
      query: (id) => ({ url: `/ads/admin/packages/${id}`, method: "DELETE" }),
      invalidatesTags: ["AdConfig"],
    }),
    getAdminPlacements: b.query<AdPlacementConfig[], void>({
      transformResponse: unwrapAdData,
      query: () => "/ads/admin/placements",
      providesTags: ["AdConfig"],
    }),
    upsertAdminPlacement: b.mutation<AdPlacementConfig, { placement: string; body: AdPlacementInput }>({
      transformResponse: unwrapAdData,
      query: ({ placement, body }) => ({ url: `/ads/admin/placements/${encodeURIComponent(placement)}`, method: "PUT", body }),
      invalidatesTags: ["AdConfig"],
    }),
    getAdminCpcConfig: b.query<CpcConfig, void>({
      transformResponse: unwrapAdData,
      query: () => "/ads/admin/pricing/cpc",
      providesTags: ["AdConfig"],
    }),
    setAdminCpcConfig: b.mutation<CpcConfig, CpcConfigInput>({
      transformResponse: unwrapAdData,
      query: (body) => ({ url: "/ads/admin/pricing/cpc", method: "PUT", body }),
      invalidatesTags: ["AdConfig"],
    }),

    // ── public storefront (unauthenticated) ─────────────────────────────
    getServedAds: b.query<{ ads: ServedAd[] }, { placement: string; limit?: number }>({
      transformResponse: unwrapAdData,
      query: ({ placement, limit }) => ({ url: "/ads/public/serve", params: { placement, limit } }),
    }),
  }),
});

export const {
  useGetVendorAdsQuery,
  useGetVendorAdQuery,
  useCreateVendorAdMutation,
  useUpdateVendorAdMutation,
  useWithdrawVendorAdMutation,
  useCancelVendorAdMutation,
  usePayVendorAdMutation,
  useGetVendorWalletQuery,
  useTopupWalletMutation,
  useGetTopupQuery,
  useGetVendorPackagesQuery,
  useGetVendorPlacementsQuery,
  useGetAdminAdsQuery,
  useGetAdminAdQuery,
  useAdminReviewAdMutation,
  useAdminSetAdStatusMutation,
  useAdminSetPriorityMutation,
  useGetAdminPackagesQuery,
  useUpsertAdminPackageMutation,
  useDeleteAdminPackageMutation,
  useGetAdminPlacementsQuery,
  useUpsertAdminPlacementMutation,
  useGetAdminCpcConfigQuery,
  useSetAdminCpcConfigMutation,
  useGetServedAdsQuery,
} = adsApi;
