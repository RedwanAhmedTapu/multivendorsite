// src/features/vendorCampaignApi.ts
//
// Vendor campaign (marketing programme) registration API — RTK Query client
// for /api/marketing/vendor (multivendorbackend src/modules/marketing/
// vendor-campaign.*). Vendors browse published campaign programmes, see
// per-variant eligibility and max campaign price, register variants with a
// campaign price + committed stock, then manage their registrations.
//
//   GET    /campaigns                                  ?page&limit → { data: VendorCampaign[], earliestEndAt, pagination }
//   GET    /campaigns/:id                              ?search&eligibleOnly&page&limit → { data: { campaign, variants }, pagination }
//   POST   /campaigns/:id/registrations                { items: [{variantId, campaignPrice, committedStock}] } → { data: { created, skipped } }
//   GET    /registrations                              ?status&campaignId&page&limit → { data: VendorRegistration[], pagination }
//   PATCH  /registrations/:id                          { campaignPrice?, committedStock? }
//   POST   /registrations/:id/withdraw                 { reason? }

import { createApi } from "@reduxjs/toolkit/query/react";
import baseQueryWithReauth from "./baseQueryWithReauth";

export type DecimalString = string;
export type RegistrationStatus = "PENDING" | "APPROVED" | "REJECTED" | "WITHDRAWN";
export type ProgrammePhase =
  | "DRAFT" | "CANCELLED" | "ENDED" | "UPCOMING"
  | "REGISTRATION_OPEN" | "REGISTRATION_CLOSED" | "LIVE";

export interface VendorCampaign {
  id: string;
  campaignPageId: string;
  priority: number;
  title: string;
  slug: string;
  heroImage: string | null;
  startAt: string;
  endAt: string;
  registrationStartAt: string;
  registrationEndAt: string;
  phase: ProgrammePhase;
  registrationOpen: boolean;
  rules: {
    minDiscountPercent: DecimalString;
    minStock: number;
    maxProductsPerVendor: number | null;
    categories: { id: string; name: string | null }[];
  };
  registered: { count: number; limit: number | null };
  myCounts: { pending: number; approved: number; rejected: number; withdrawn: number };
}

export interface CampaignVariant {
  variantId: string;
  sku: string | null;
  variantName: string | null;
  product: { id: string; name: string; slug: string | null };
  listPrice: DecimalString;
  currentPrice: DecimalString;
  maxCampaignPrice: DecimalString | null;
  stock: number;
  eligible: boolean;
  violations: string[];
  registration: {
    id: string;
    status: RegistrationStatus;
    campaignPrice: DecimalString;
    committedStock: number;
    rejectionReason: string | null;
  } | null;
}

export interface VendorRegistration {
  id: string;
  status: RegistrationStatus;
  campaignPrice: DecimalString;
  originalPrice?: DecimalString;
  committedStock: number;
  rejectionReason: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  campaign?: {
    id: string;
    status: string;
    title?: string | null;
    slug?: string | null;
    heroImage?: string | null;
    startAt?: string | null;
    endAt?: string | null;
  } | null;
  product?: { id: string; name: string; slug?: string | null } | null;
  variant?: { id: string; sku?: string | null; currentPrice?: DecimalString; stock?: number } | null;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface Envelope<T> {
  success: boolean;
  data: T;
  pagination?: Pagination;
  earliestEndAt?: string | null;
  error?: string;
}

export const vendorCampaignApi = createApi({
  reducerPath: "vendorCampaignApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["VendorCampaigns", "VendorRegistrations"],
  endpoints: (b) => ({
    getVendorCampaigns: b.query<
      { items: VendorCampaign[]; earliestEndAt: string | null; stats?: { total: number; registrationOpen: number; live: number }; pagination?: Pagination },
      { search?: string; page?: number; limit?: number }
    >({
      query: (q) => ({ url: "/marketing/vendor/campaigns", params: q }),
      transformResponse: (r: Envelope<VendorCampaign[]> & { earliestEndAt?: string | null; stats?: { total: number; registrationOpen: number; live: number } }) => ({
        items: r.data ?? [],
        earliestEndAt: r.earliestEndAt ?? null,
        stats: r.stats,
        pagination: r.pagination,
      }),
      providesTags: ["VendorCampaigns"],
    }),
    getVendorCampaign: b.query<
      { campaign: VendorCampaign; variants: CampaignVariant[]; pagination?: Pagination },
      { id: string; search?: string; eligibleOnly?: boolean; page?: number; limit?: number }
    >({
      query: ({ id, ...q }) => ({ url: `/marketing/vendor/campaigns/${id}`, params: q }),
      transformResponse: (r: Envelope<{ campaign: VendorCampaign; variants: CampaignVariant[] }>) => ({
        campaign: r.data.campaign,
        variants: r.data.variants ?? [],
        pagination: r.pagination,
      }),
      providesTags: (_r, _e, { id }) => [{ type: "VendorCampaigns", id }],
    }),
    registerForCampaign: b.mutation<
      { created: unknown[]; skipped: unknown[] },
      { id: string; items: { variantId: string; campaignPrice: string; committedStock: number }[] }
    >({
      query: ({ id, items }) => ({ url: `/marketing/vendor/campaigns/${id}/registrations`, method: "POST", body: { items } }),
      transformResponse: (r: Envelope<{ created: unknown[]; skipped: unknown[] }>) => r.data,
      invalidatesTags: ["VendorCampaigns", "VendorRegistrations"],
    }),
    getVendorRegistrations: b.query<
      { items: VendorRegistration[]; stats?: Record<string, number>; pagination?: Pagination },
      { status?: RegistrationStatus; campaignId?: string; search?: string; sort?: string; page?: number; limit?: number }
    >({
      query: (q) => ({ url: "/marketing/vendor/registrations", params: q }),
      transformResponse: (r: Envelope<VendorRegistration[]> & { stats?: Record<string, number> }) => ({ items: r.data ?? [], stats: r.stats, pagination: r.pagination }),
      providesTags: ["VendorRegistrations"],
    }),
    editVendorRegistration: b.mutation<VendorRegistration, { id: string; campaignPrice?: string; committedStock?: number }>({
      query: ({ id, ...body }) => ({ url: `/marketing/vendor/registrations/${id}`, method: "PATCH", body }),
      transformResponse: (r: Envelope<VendorRegistration>) => r.data,
      invalidatesTags: ["VendorRegistrations", "VendorCampaigns"],
    }),
    withdrawVendorRegistration: b.mutation<VendorRegistration, { id: string; reason?: string }>({
      query: ({ id, reason }) => ({ url: `/marketing/vendor/registrations/${id}/withdraw`, method: "POST", body: { reason } }),
      transformResponse: (r: Envelope<VendorRegistration>) => r.data,
      invalidatesTags: ["VendorRegistrations", "VendorCampaigns"],
    }),
  }),
});

export const {
  useGetVendorCampaignsQuery,
  useGetVendorCampaignQuery,
  useRegisterForCampaignMutation,
  useGetVendorRegistrationsQuery,
  useEditVendorRegistrationMutation,
  useWithdrawVendorRegistrationMutation,
} = vendorCampaignApi;
