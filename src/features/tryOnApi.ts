// src/features/tryOnApi.ts
// Virtual Try-On admin + vendor endpoints (backend /api/try-on[/admin]).

import { apiSlice } from "./apiSlice";

export interface Ok<T> { success: boolean; data: T; message?: string }

export interface TryOnProvider {
  id: string; key: string; name: string; kind: "MOCK" | "HTTP_API" | "SELF_HOSTED";
  baseUrl: string | null; authType: string; supportedTypes: string[];
  priority: number; isActive: boolean; fallbackProviderId: string | null;
  timeoutMs: number; mockConfig: Record<string, unknown> | null;
  credential?: { id: string; environment: string; isActive: boolean; apiKey: string | null; apiSecret: string | null; headerName: string | null } | null;
}

export interface TryOnDefaults {
  enabledTypes: string[];
  costs: Record<string, number>;
  userFreeEnabled: boolean;
  userFreePerMonth: number;
  platformMonthlyBudgetCredits: number;
  photoRetentionHours: number;
  resultRetentionHours: number;
  reservationTtlMinutes: number;
  renderTimeoutMs: number;
  rateLimits: {
    configPerMinPerIp: number; photosPerHourPerUser: number; photosPerHourPerIp: number;
    reservationsPerHourPerUser: number; reservationsPerHourPerIp: number;
  };
  planCreditRollover: boolean;
  consentVersion: string;
}

export interface TryOnCategory {
  id: string; name: string; parentId: string | null; isActive: boolean;
  tryOn: {
    id: string; enabled: boolean; tryOnType: string; providerId: string | null;
    fallbackProviderId: string | null; freeTriesPerMonth: number | null;
    assetPolicy: { required?: string[] };
  } | null;
}

export interface TryOnAuditRow {
  id: string; action: string; entity: string; entityId: string;
  oldData: unknown; newData: unknown; createdAt: string;
  user?: { id: string; name: string | null; email: string | null } | null;
}

export interface TryOnWalletPool { ledger: number; held: number; available: number }
export interface TryOnWallet { vendor?: { id: string; storeName: string }; plan?: TryOnWalletPool; wallet?: TryOnWalletPool; test?: TryOnWalletPool; recentEntries?: any[] }
export interface TryOnUsage { totals: { reservations: number; credits: number }; byStatus: Record<string, number>; grouped: Record<string, { count: number; credits: number }>; ledgerEntries: number }
export interface TryOnReservation {
  id: string; idempotencyKey: string; userId: string; vendorId: string; productId: string;
  tryOnType: string; pool: string; credits: number; status: string; providerId: string | null;
  providerJobId: string | null; failureReason: string | null; heldAt: string;
  confirmedAt: string | null; refundedAt: string | null; expiresAt: string;
}
export interface TryOnVendorUsage { month: string | null; total: number; byPool: Record<string, { count: number; credits: number }>; recent: TryOnReservation[] }
export interface TryOnConfig { enabled: boolean; type: string | null; costCredits: number | null; requiresLogin: boolean; reason: string | null }
export interface TryOnAsset { id: string; productId: string; assetType: string; mimeType: string; bytes: number; width: number | null; height: number | null; meta: unknown; status: string; createdAt: string; url: string | null }
export interface TryOnAssetList { assets: TryOnAsset[]; categoryEnabled: boolean; product: { id: string; name: string } }
export interface TryOnPhoto { id: string; expiresAt: string; width: number; height: number }
export interface TryOnReservationDetail extends TryOnReservation { resultUrl: string | null; thumbUrl: string | null; renderStatus?: string }

const api = apiSlice.enhanceEndpoints({ addTagTypes: ["TryOn", "TryOnVendor", "TryOnAssets"] }).injectEndpoints({
  endpoints: (b) => ({
    tryOnProviders: b.query<Ok<TryOnProvider[]>, void>({ query: () => "/try-on/admin/providers", providesTags: ["TryOn"] }),
    tryOnSaveProvider: b.mutation<Ok<TryOnProvider>, { id?: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => (id ? { url: `/try-on/admin/providers/${id}`, method: "PATCH", body } : { url: "/try-on/admin/providers", method: "POST", body }),
      invalidatesTags: ["TryOn"],
    }),
    tryOnDeleteProvider: b.mutation<Ok<unknown>, string>({ query: (id) => ({ url: `/try-on/admin/providers/${id}`, method: "DELETE" }), invalidatesTags: ["TryOn"] }),
    tryOnSaveCredentials: b.mutation<Ok<unknown>, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/try-on/admin/providers/${id}/credentials`, method: "PUT", body }), invalidatesTags: ["TryOn"],
    }),
    tryOnTestProvider: b.mutation<Ok<{ ok: boolean; kind: string; latencyMs: number; detail?: string }>, string>({
      query: (id) => ({ url: `/try-on/admin/providers/${id}/test`, method: "POST" }),
    }),
    tryOnCategories: b.query<Ok<TryOnCategory[]>, void>({ query: () => "/try-on/admin/categories", providesTags: ["TryOn"] }),
    tryOnSaveCategory: b.mutation<Ok<unknown>, { categoryId: string; body: Record<string, unknown> }>({
      query: ({ categoryId, body }) => ({ url: `/try-on/admin/categories/${categoryId}/try-on`, method: "PUT", body }), invalidatesTags: ["TryOn"],
    }),
    tryOnSettings: b.query<Ok<{ defaults: TryOnDefaults; vendorOverrides: Record<string, { userFreeTriesPerMonth?: number }> }>, void>({ query: () => "/try-on/admin/settings", providesTags: ["TryOn"] }),
    tryOnSaveSettings: b.mutation<Ok<unknown>, { defaults?: Partial<TryOnDefaults>; vendorOverrides?: Record<string, { userFreeTriesPerMonth?: number }> }>({
      query: (body) => ({ url: "/try-on/admin/settings", method: "PUT", body }), invalidatesTags: ["TryOn"] },
    ),
    tryOnAuditHistory: b.query<Ok<TryOnAuditRow[]>, void>({ query: () => "/try-on/admin/settings/history" }),
    tryOnGrant: b.mutation<Ok<unknown>, { vendorId: string; credits: number; note: string; pool?: "WALLET" | "TEST"; idempotencyKey: string }>({
      query: (body) => ({ url: "/try-on/admin/wallets/grant", method: "POST", body }), invalidatesTags: ["TryOn"],
    }),
    tryOnAdminWallet: b.query<Ok<TryOnWallet>, string>({ query: (vendorId) => `/try-on/admin/vendors/${vendorId}/wallet`, providesTags: ["TryOn"] }),
    tryOnUsage: b.query<Ok<TryOnUsage>, { from?: string; to?: string; groupBy?: string } | void>({ query: (p) => ({ url: "/try-on/admin/usage", params: (p as any) ?? {} }) }),
    tryOnAdminReservations: b.query<Ok<TryOnReservation[]>, { status?: string; vendorId?: string } | void>({ query: (p) => ({ url: "/try-on/admin/reservations", params: (p as any) ?? {} }) }),
    tryOnTestRender: b.mutation<Ok<{ id: string; status: string; pool: string; credits: number }>, { productId: string; photoId: string; idempotencyKey?: string }>({
      query: (body) => ({ url: "/try-on/admin/test-render", method: "POST", body }),
    }),
    tryOnVendorWallet: b.query<Ok<Record<"plan" | "wallet" | "test", TryOnWalletPool>>, void>({ query: () => "/try-on/vendor/wallet", providesTags: ["TryOnVendor"] }),
    tryOnVendorUsage: b.query<Ok<TryOnVendorUsage>, string | void>({ query: (month) => ({ url: "/try-on/vendor/usage", params: month ? { month } : {} }), providesTags: ["TryOnVendor"] }),
    // ── shopper surface (step d) ──
    tryOnConfig: b.query<Ok<TryOnConfig>, string>({ query: (productId) => ({ url: "/try-on/config", params: { productId } }), keepUnusedDataFor: 60 }),
    tryOnUploadPhoto: b.mutation<Ok<TryOnPhoto>, { file: File; consent: boolean; consentVersion?: string }>({
      query: ({ file, consent, consentVersion }) => {
        const fd = new FormData();
        fd.append("photo", file);
        fd.append("consent", consent ? "true" : "false");
        if (consentVersion) fd.append("consentVersion", consentVersion);
        return { url: "/try-on/photos", method: "POST", body: fd };
      },
    }),
    tryOnDeletePhoto: b.mutation<Ok<unknown>, string>({ query: (id) => ({ url: `/try-on/photos/${id}`, method: "DELETE" }) }),
    tryOnCreateReservation: b.mutation<Ok<TryOnReservationDetail>, { productId: string; photoId: string; idempotencyKey: string }>({
      query: (body) => ({ url: "/try-on/reservations", method: "POST", body }),
    }),
    tryOnReservation: b.query<Ok<TryOnReservationDetail>, string>({ query: (id) => `/try-on/reservations/${id}`, keepUnusedDataFor: 0 }),
    // ── vendor product assets (step d) ──
    tryOnProductAssets: b.query<Ok<TryOnAssetList>, string>({ query: (productId) => `/try-on/vendor/products/${productId}/assets`, providesTags: ["TryOnAssets"] }),
    tryOnUploadAsset: b.mutation<Ok<{ asset: TryOnAsset }>, { productId: string; file: File; assetType?: string }>({
      query: ({ productId, file, assetType }) => {
        const fd = new FormData();
        fd.append("file", file);
        if (assetType) fd.append("assetType", assetType);
        return { url: `/try-on/vendor/products/${productId}/assets`, method: "POST", body: fd };
      },
      invalidatesTags: ["TryOnAssets"],
    }),
    tryOnDeleteAsset: b.mutation<Ok<unknown>, { productId: string; assetId: string }>({
      query: ({ productId, assetId }) => ({ url: `/try-on/vendor/products/${productId}/assets/${assetId}`, method: "DELETE" }),
      invalidatesTags: ["TryOnAssets"],
    }),
  }),
  overrideExisting: false,
});
export const tryOnApi = api;

export const {
  useTryOnProvidersQuery, useTryOnSaveProviderMutation, useTryOnDeleteProviderMutation,
  useTryOnSaveCredentialsMutation, useTryOnTestProviderMutation,
  useTryOnCategoriesQuery, useTryOnSaveCategoryMutation,
  useTryOnSettingsQuery, useTryOnSaveSettingsMutation, useTryOnAuditHistoryQuery,
  useTryOnGrantMutation, useTryOnAdminWalletQuery, useTryOnUsageQuery, useTryOnAdminReservationsQuery, useTryOnTestRenderMutation,
  useTryOnVendorWalletQuery, useTryOnVendorUsageQuery,
  useTryOnConfigQuery, useTryOnUploadPhotoMutation, useTryOnDeletePhotoMutation,
  useTryOnCreateReservationMutation, useTryOnReservationQuery,
  useTryOnProductAssetsQuery, useTryOnUploadAssetMutation, useTryOnDeleteAssetMutation,
} = tryOnApi;
