// features/storefrontThemeApi.ts
//
// ADMIN editor endpoints for the storefront header/theme config
// (backend: routes/theme.routes.ts → /api/themes/storefront…). Every endpoint
// here is ADMIN-only on the backend; the published, public read used by the
// storefront happens server-side in lib/storefront-theme/active.ts.
import { createApi } from "@reduxjs/toolkit/query/react";
import baseQueryWithReauth from "./baseQueryWithReauth";
import type { StorefrontThemeConfig } from "@/lib/storefront-theme/model";
import type { ProductSource } from "@/lib/homepage-config/core";
import type { Product as ProductType } from "@/types/product";

export interface StorefrontThemeDraftMeta {
  draftUpdatedAt: string | null;
  publishedUpdatedAt: string | null;
  previousAvailable: boolean;
  hasUnpublishedChanges: boolean;
  storedDraftInvalid: boolean;
  storedPublishedInvalid: boolean;
}

export interface StorefrontThemeDraftData {
  config: StorefrontThemeConfig;
  source: "draft" | "published" | "default";
  meta: StorefrontThemeDraftMeta;
}

/** GET /themes/active (public) — used only to know which live layout to seed from. */
export interface ActiveHomeLayoutData {
  layoutType: string;
}

/** GET /themes/homepage-config (public) — today's live homepage layout. */
export interface LegacyHomepageConfigData {
  source: "published" | "default" | "fallback";
  config?: { layout?: string; layouts?: Record<string, { sections?: unknown[] }> };
}

interface Envelope<T> {
  success: true;
  data: T;
  message?: string;
}

export interface SaveStorefrontDraftResult { config: StorefrontThemeConfig; updatedAt: string }
export interface DiscardStorefrontDraftResult { config: StorefrontThemeConfig; source: "published" | "default"; updatedAt: string }
export interface ResetStorefrontDraftResult { config: StorefrontThemeConfig; updatedAt: string }
export interface PublishStorefrontResult { config: StorefrontThemeConfig; publishedAt: string; previousSaved: boolean; unchanged: boolean }
export interface RestoreStorefrontResult { config: StorefrontThemeConfig; publishedAt: string; reversible: boolean }

const BASE = "/themes/storefront";

const PREVIEW_PRODUCT_ENDPOINTS: Record<ProductSource, string> = {
  flashSale: "flash-sale",
  featured: "featured",
  newArrivals: "new-arrivals",
  trending: "trending",
  bestSelling: "best-selling",
  discounted: "discounted",
};

export const storefrontThemeApi = createApi({
  reducerPath: "storefrontThemeApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["StorefrontThemeDraft"],
  // The editor must never act on a stale draft / version stamp.
  refetchOnMountOrArgChange: true,
  endpoints: (builder) => ({
    // Read-only reference for the home section manager: seeding merges today's
    // live layout into the theme draft, so the admin never starts from an empty
    // page. Neither endpoint writes anything.
    getActiveHomeLayout: builder.query<Envelope<ActiveHomeLayoutData | null>, void>({
      query: () => ({ url: "/themes/active", method: "GET" }),
    }),

    getLegacyHomepageConfig: builder.query<Envelope<LegacyHomepageConfigData>, void>({
      query: () => ({ url: "/themes/homepage-config", method: "GET" }),
    }),

    // Live product data for the admin draft preview only. Results are dropped
    // as soon as nothing renders them, so no draft-backed data lingers.
    getPreviewProducts: builder.query<{ data?: ProductType[] }, { source: ProductSource; limit: number }>({
      query: ({ source, limit }) => ({ url: `/products/${PREVIEW_PRODUCT_ENDPOINTS[source]}`, params: { limit } }),
      keepUnusedDataFor: 0,
    }),

    getStorefrontThemeDraft: builder.query<Envelope<StorefrontThemeDraftData>, void>({
      query: () => ({ url: `${BASE}/draft`, method: "GET" }),
      providesTags: ["StorefrontThemeDraft"],
    }),

    saveStorefrontThemeDraft: builder.mutation<Envelope<SaveStorefrontDraftResult>, { config: StorefrontThemeConfig; expectedUpdatedAt: string | null }>({
      query: (body) => ({ url: `${BASE}/draft`, method: "PUT", body }),
      invalidatesTags: ["StorefrontThemeDraft"],
    }),

    discardStorefrontThemeDraft: builder.mutation<Envelope<DiscardStorefrontDraftResult>, void>({
      query: () => ({ url: `${BASE}/draft/discard`, method: "POST" }),
      invalidatesTags: ["StorefrontThemeDraft"],
    }),

    resetStorefrontThemeDraft: builder.mutation<Envelope<ResetStorefrontDraftResult>, void>({
      query: () => ({ url: `${BASE}/draft/reset-defaults`, method: "POST" }),
      invalidatesTags: ["StorefrontThemeDraft"],
    }),

    publishStorefrontTheme: builder.mutation<Envelope<PublishStorefrontResult>, { expectedDraftUpdatedAt: string | null }>({
      query: (body) => ({ url: `${BASE}/publish`, method: "POST", body }),
      invalidatesTags: ["StorefrontThemeDraft"],
    }),

    restorePreviousStorefrontTheme: builder.mutation<Envelope<RestoreStorefrontResult>, void>({
      query: () => ({ url: `${BASE}/restore-previous`, method: "POST" }),
      invalidatesTags: ["StorefrontThemeDraft"],
    }),
  }),
});

export const {
  useGetActiveHomeLayoutQuery,
  useGetLegacyHomepageConfigQuery,
  useGetPreviewProductsQuery,
  useGetStorefrontThemeDraftQuery,
  useSaveStorefrontThemeDraftMutation,
  useDiscardStorefrontThemeDraftMutation,
  useResetStorefrontThemeDraftMutation,
  usePublishStorefrontThemeMutation,
  useRestorePreviousStorefrontThemeMutation,
} = storefrontThemeApi;
