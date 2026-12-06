// features/recommendationApi.ts
//
// Admin read/write for the product recommendation configuration
// (backend: GET/PUT /products/admin/recommendations-config, persisted in
// platform_settings). The public resolved list lives in commonProductApi
// (getRecommendations) since it is a storefront endpoint, not admin.

import { createApi } from "@reduxjs/toolkit/query/react";
import baseQueryWithReauth from "./baseQueryWithReauth";

export type RecommendationPage = "product" | "cart" | "checkout";
export type RecommendationSource =
  | "related"
  | "similar"
  | "featured"
  | "newArrivals"
  | "trending"
  | "bestSelling"
  | "flashSale"
  | "discounted"
  | "recentlyViewed";

export interface RecommendationSourceConfig {
  key: RecommendationSource;
  enabled: boolean;
}

export interface RecommendationPageConfig {
  enabled: boolean;
  heading: string | null;
  maxItems: number;
  /** Array order is the priority order. */
  sources: RecommendationSourceConfig[];
}

export interface RecommendationSettings {
  product: RecommendationPageConfig;
  cart: RecommendationPageConfig;
  checkout: RecommendationPageConfig;
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export const recommendationApi = createApi({
  reducerPath: "recommendationApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["RecommendationConfig"],
  endpoints: (builder) => ({
    getRecommendationConfig: builder.query<RecommendationSettings, void>({
      query: () => ({ url: "/products/admin/recommendations-config" }),
      transformResponse: (response: ApiResponse<{ pages: RecommendationSettings }>) => response.data.pages,
      providesTags: ["RecommendationConfig"],
    }),
    updateRecommendationConfig: builder.mutation<RecommendationSettings, RecommendationSettings>({
      query: (pages) => ({
        url: "/products/admin/recommendations-config",
        method: "PUT",
        body: { pages },
      }),
      transformResponse: (response: ApiResponse<{ pages: RecommendationSettings }>) => response.data.pages,
      invalidatesTags: ["RecommendationConfig"],
    }),
  }),
});

export const { useGetRecommendationConfigQuery, useUpdateRecommendationConfigMutation } = recommendationApi;
