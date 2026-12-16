// src/redux/shippingProviderApi.ts
//
// RETAINED SCOPE (Phase 2): the Shipping API admin module was retired, but the
// courier-data endpoints below are still consumed by app/area
// (LocationManager) and the legacy checkout DeliveryLocation component. Those
// flows are pending the Phase 3 Area Delivery redesign — do not remove these
// endpoints or their types until Phase 3 replaces them.
import { createApi } from "@reduxjs/toolkit/query/react";
import baseQueryWithReauth from "./baseQueryWithReauth";

// ------- Types -------
export interface ShippingProvider {
  id: string;
  name: string;
  baseUrl: string;
  config?: any;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// For location data
export interface City {
  city_id: number;
  city_name: string;
}
export interface Zone {
  zone_id: number;
  zone_name: string;
}
export interface Area {
  area_id: number;
  area_name: string;
  home_delivery_available: boolean;
  pickup_available: boolean;
}

// ------- API -------
export const shippingProviderApi = createApi({
  reducerPath: "shippingProviderApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["CourierData"],

  endpoints: (builder) => ({
    // ------- Legacy provider lookup (consumed by DeliveryLocation) -------
    getActiveProvider: builder.query<ShippingProvider, void>({
      query: () => "/shippingapi/active",
    }),

    // ------- Courier API (3rd Party Providers like Pathao, REDX, etc.) -------

    // Get cities
    getCities: builder.query<City[], string>({
      query: (provider) => `/courier/${provider}/cities`,
      transformResponse: (response: { success: boolean; cities: City[] }) =>
        response.cities,
      providesTags: ["CourierData"],
    }),

    // Get zones by cityId
    getZones: builder.query<Zone[], { provider: string; cityId: number }>({
      query: ({ provider, cityId }) =>
        `/courier/${provider}/zones?cityId=${cityId}`,
      transformResponse: (response: { success: boolean; zones: Zone[] }) =>
        response.zones,
      providesTags: ["CourierData"],
    }),

    // Get areas by zoneId
    getAreas: builder.query<Area[], { provider: string; zoneId: number }>({
      query: ({ provider, zoneId }) =>
        `/courier/${provider}/areas?zoneId=${zoneId}`,
      transformResponse: (response: { success: boolean; areas: Area[] }) =>
        response.areas,
      providesTags: ["CourierData"],
    }),

    calculateCost: builder.mutation<any, any>({
      query: (body) => ({
        url: `/courier/calculate-cost`,
        method: "POST",
        body,
      }),
    }),
  }),
});

// ------- Export hooks -------
export const {
  useGetActiveProviderQuery,
  useGetCitiesQuery,
  useGetZonesQuery,
  useGetAreasQuery,
  useCalculateCostMutation,
} = shippingProviderApi;
