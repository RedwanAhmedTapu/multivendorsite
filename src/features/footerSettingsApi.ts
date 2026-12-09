// src/state/api/footerSettingsApi.ts
import { createApi } from "@reduxjs/toolkit/query/react";
import baseQueryWithReauth from "./baseQueryWithReauth";
import type { FooterScope } from "@/components/footer/footer-designs";

export type { FooterScope };

/* ==================== REQUEST TYPES ==================== */

export interface CreateFooterElementRequest {
  label: string;
  url: string;
  displayOrder?: number;
  isVisible?: boolean;
  openInNewTab?: boolean;
}

export interface CreateFooterColumnRequest {
  title: string;
  isVisible?: boolean;
  elements?: CreateFooterElementRequest[];
}

export interface CreateFooterSettingsRequest {
  companyName: string;
  tagline?: string | null;
  address: string;
  email: string;
  phone1: string;
  phone2?: string | null;
  dbidNumber: string;
  tradeLicense: string;
  newsletterTitle: string;
  newsletterDescription: string;
  socialMediaTitle: string;
  twitterUrl?: string | null;
  facebookUrl?: string | null;
  youtubeUrl?: string | null;
  instagramUrl?: string | null;
  whatsappUrl?: string | null;
  copyrightText: string;
  paymentBannerImage: string;
  /** Optional scope/design encoding — "layout_N[:design]" creates an override row. */
  variant?: string | null;
  logoUrl?: string | null;
  sectionVisibility?: Record<string, boolean> | null;
  columns?: CreateFooterColumnRequest[];
}

export interface UpdateFooterSettingsRequest {
  companyName?: string;
  tagline?: string | null;
  address?: string;
  email?: string;
  phone1?: string;
  phone2?: string | null;
  dbidNumber?: string;
  tradeLicense?: string;
  newsletterTitle?: string;
  newsletterDescription?: string;
  socialMediaTitle?: string;
  twitterUrl?: string | null;
  facebookUrl?: string | null;
  youtubeUrl?: string | null;
  instagramUrl?: string | null;
  whatsappUrl?: string | null;
  copyrightText?: string;
  paymentBannerImage?: string;
  variant?: string | null;
  logoUrl?: string | null;
  sectionVisibility?: Record<string, boolean> | null;
}

export interface UpdateFooterColumnRequest {
  title?: string;
  isVisible?: boolean;
}

export interface UpdateFooterElementRequest {
  label?: string;
  url?: string;
  displayOrder?: number;
  isVisible?: boolean;
  openInNewTab?: boolean;
}

/* ==================== RESPONSE TYPES ==================== */

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface SuccessResponse {
  success: boolean;
  message: string;
}

export interface FooterElement {
  id: string;
  createdAt: string;
  updatedAt: string;
  label: string;
  url: string;
  displayOrder: number;
  isVisible: boolean;
  openInNewTab: boolean;
  footerColumnId: string;
}

export interface FooterColumn {
  id: string;
  createdAt: string;
  updatedAt: string;
  title: string;
  isVisible: boolean;
  footerSettingsId: string;
  elements: FooterElement[];
}

export interface FooterSettings {
  id: string;
  createdAt: string;
  updatedAt: string;
  companyName: string;
  tagline: string | null;
  address: string;
  email: string;
  phone1: string;
  phone2: string | null;
  dbidNumber: string;
  tradeLicense: string;
  newsletterTitle: string;
  newsletterDescription: string;
  socialMediaTitle: string;
  twitterUrl: string | null;
  facebookUrl: string | null;
  youtubeUrl: string | null;
  instagramUrl: string | null;
  whatsappUrl: string | null;
  copyrightText: string;
  paymentBannerImage: string;
  isActive: boolean;
  /**
   * Scope + design encoding on the stored row: a bare design id
   * ("standard" | "editorial" | "signature") or null marks the GLOBAL default
   * row; "layout_N" / "layout_N:<designId>" marks a per-layout override row.
   */
  variant: string | null;
  logoUrl: string | null;
  /** Section key -> visible. Absent keys are visible. */
  sectionVisibility: Record<string, boolean> | null;
  columns: FooterColumn[];
  /** Scope this row governs, resolved server-side (GET responses only). */
  scope?: FooterScope;
  /**
   * True when `?layout=` was requested but no dedicated override row exists, so
   * the GLOBAL default row was returned. Saving a scoped PUT then clones the
   * global row into a layout override first.
   */
  isGlobalFallback?: boolean;
}

/* ==================== API ==================== */

export const footerSettingsApi = createApi({
  reducerPath: "footerSettingsApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["FooterSettings", "FooterColumn", "FooterElement"],

  endpoints: (builder) => ({
    /* ==================== FOOTER SETTINGS ==================== */

    // Get footer settings (public). Pass a home layout id ("layout_1" …
    // "layout_3") to get that layout's override row, falling back to the global
    // default row when no override exists; omit for the global default.
    getFooterSettings: builder.query<ApiResponse<FooterSettings>, string | void>({
      query: (layout) =>
        layout ? `/footer-settings?layout=${encodeURIComponent(layout)}` : "/footer-settings",
      providesTags: ["FooterSettings"],
    }),

    // Get footer settings by ID (admin)
    getFooterSettingsById: builder.query<ApiResponse<FooterSettings>, string>({
      query: (id) => `/footer-settings/${id}`,
      providesTags: ["FooterSettings"],
    }),

    // Create footer settings (admin)
    createFooterSettings: builder.mutation<
      ApiResponse<FooterSettings>,
      CreateFooterSettingsRequest
    >({
      query: (body) => ({
        url: "/footer-settings",
        method: "POST",
        body,
      }),
      invalidatesTags: ["FooterSettings"],
    }),

    // Update footer settings (admin). `scope` selects which configuration is
    // written: "global"/omitted → the default row, "layout_N" → that layout's
    // override row (created on first save by cloning the global row).
    updateFooterSettings: builder.mutation<
      ApiResponse<FooterSettings>,
      { scope?: FooterScope | null; data: UpdateFooterSettingsRequest }
    >({
      query: ({ scope, data }) => ({
        url:
          scope && scope !== "global"
            ? `/footer-settings?layout=${encodeURIComponent(scope)}`
            : "/footer-settings",
        method: "PUT",
        body: data,
      }),
      invalidatesTags: ["FooterSettings"],
    }),

    // Update footer settings by ID (admin)
    updateFooterSettingsById: builder.mutation<
      ApiResponse<FooterSettings>,
      { id: string; data: UpdateFooterSettingsRequest }
    >({
      query: ({ id, data }) => ({
        url: `/footer-settings/${id}`,
        method: "PUT",
        body: data,
      }),
      invalidatesTags: ["FooterSettings"],
    }),

    // Delete footer settings (admin). `scope` selects the row: omit/"global" →
    // the default row, "layout_N" → that layout's override (falls back to the
    // global default afterwards).
    deleteFooterSettings: builder.mutation<SuccessResponse, string | void>({
      query: (scope) => ({
        url:
          scope && scope !== "global"
            ? `/footer-settings?layout=${encodeURIComponent(scope)}`
            : "/footer-settings",
        method: "DELETE",
      }),
      invalidatesTags: ["FooterSettings"],
    }),

    // Hard delete footer settings by ID (admin)
    deleteFooterSettingsById: builder.mutation<SuccessResponse, string>({
      query: (id) => ({
        url: `/footer-settings/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["FooterSettings"],
    }),

    /* ==================== FOOTER COLUMNS ==================== */

    // Add a new column to footer settings
    addFooterColumn: builder.mutation<
      ApiResponse<FooterColumn>,
      { footerSettingsId: string; data: CreateFooterColumnRequest }
    >({
      query: ({ footerSettingsId, data }) => ({
        url: `/footer-settings/${footerSettingsId}/columns`,
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["FooterSettings", "FooterColumn"],
    }),

    // Update a footer column
    updateFooterColumn: builder.mutation<
      ApiResponse<FooterColumn>,
      { columnId: string; data: UpdateFooterColumnRequest }
    >({
      query: ({ columnId, data }) => ({
        url: `/footer-settings/columns/${columnId}`,
        method: "PUT",
        body: data,
      }),
      invalidatesTags: ["FooterSettings", "FooterColumn"],
    }),

    // Delete a footer column
    deleteFooterColumn: builder.mutation<SuccessResponse, string>({
      query: (columnId) => ({
        url: `/footer-settings/columns/${columnId}`,
        method: "DELETE",
      }),
      invalidatesTags: ["FooterSettings", "FooterColumn"],
    }),

    /* ==================== FOOTER ELEMENTS ==================== */

    // Add a new element to a column
    addFooterElement: builder.mutation<
      ApiResponse<FooterElement>,
      { columnId: string; data: CreateFooterElementRequest }
    >({
      query: ({ columnId, data }) => ({
        url: `/footer-settings/columns/${columnId}/elements`,
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["FooterSettings", "FooterColumn", "FooterElement"],
    }),

    // Update a footer element
    updateFooterElement: builder.mutation<
      ApiResponse<FooterElement>,
      { elementId: string; data: UpdateFooterElementRequest }
    >({
      query: ({ elementId, data }) => ({
        url: `/footer-settings/elements/${elementId}`,
        method: "PUT",
        body: data,
      }),
      invalidatesTags: ["FooterSettings", "FooterColumn", "FooterElement"],
    }),

    // Delete a footer element
    deleteFooterElement: builder.mutation<SuccessResponse, string>({
      query: (elementId) => ({
        url: `/footer-settings/elements/${elementId}`,
        method: "DELETE",
      }),
      invalidatesTags: ["FooterSettings", "FooterColumn", "FooterElement"],
    }),
  }),
});

/* ==================== EXPORT HOOKS ==================== */

export const {
  // Footer Settings Hooks
  useGetFooterSettingsQuery,
  useLazyGetFooterSettingsQuery,
  useGetFooterSettingsByIdQuery,
  useLazyGetFooterSettingsByIdQuery,
  useCreateFooterSettingsMutation,
  useUpdateFooterSettingsMutation,
  useUpdateFooterSettingsByIdMutation,
  useDeleteFooterSettingsMutation,
  useDeleteFooterSettingsByIdMutation,

  // Footer Column Hooks
  useAddFooterColumnMutation,
  useUpdateFooterColumnMutation,
  useDeleteFooterColumnMutation,

  // Footer Element Hooks
  useAddFooterElementMutation,
  useUpdateFooterElementMutation,
  useDeleteFooterElementMutation,
} = footerSettingsApi;