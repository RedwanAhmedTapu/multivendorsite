// features/vendorOrderApi.ts
import { createApi } from "@reduxjs/toolkit/query/react";
import baseQueryWithReauth from "./baseQueryWithReauth";

// =============================
// ENUM TYPES
// =============================

export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PROCESSING"
  | "PACKAGING"
  | "SHIPPED"
  | "DELIVERED"
  | "RETURNED"
  | "FAILED_TO_DELIVER"
  | "CANCELLED"
  | "REFUNDED";

export type VendorAllowedStatus = "PROCESSING" | "PACKAGING";

export type FulfillmentStatus =
  | "UNFULFILLED"
  | "PARTIALLY_FULFILLED"
  | "FULFILLED"
  | "SHIPPED"
  | "DELIVERED"
  | "RETURNED"
  | "CANCELLED";

export type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "REFUNDED";

export type RevenuePeriod = "daily" | "weekly" | "monthly";

export type CourierOrderStatus =
  | "PENDING_PICKUP"
  | "READY_FOR_PICKUP"
  | "PICKUP_PENDING"
  | "PICKED_UP"
  | "IN_TRANSIT"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "FAILED_DELIVERY"
  | "RETURNING"
  | "RETURNED"
  | "CANCELLED"
  | "ON_HOLD";

// =============================
// REQUEST TYPES
// =============================

export interface VendorOrderFilters {
  status?: OrderStatus;
  fulfillmentStatus?: FulfillmentStatus;
  /** P1-1 acceptance state: PENDING | ACCEPTED | REJECTED | EXPIRED | NOT_APPLICABLE */
  acceptanceStatus?: string;
  search?: string;
  fromDate?: string;
  toDate?: string;
  /** Server-side sort — whitelisted columns (createdAt | subtotal). */
  sortBy?: "createdAt" | "subtotal";
  sortOrder?: "asc" | "desc";
  page?: number;
  limit?: number;
}

export interface UpdateVendorOrderStatusRequest {
  status: VendorAllowedStatus;
}

export interface MarkForDeliveryRequest {
  specialInstruction?: string;
}

export interface ConfirmCodOrderRequest {
  confirmedByName: string;
  note?: string;
}

/**
 * Vendor confirms physical receipt of a returned parcel.
 * Requires courierOrder.returnedAt to already be set (courier must have
 * reported "Returned To Merchant" first) — otherwise the endpoint 400s.
 */
export interface ConfirmReturnReceiptRequest {
  sellable: boolean;
  note?: string;
}

// =============================
// RESPONSE TYPES
// =============================

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  pagination: Pagination;
  count: number;
}

// ---- Nested shapes ----

export interface VendorOrderUser {
  id: string;
  name: string;
  /** Backend no longer sends customer email to vendors — kept optional for compat. */
  email?: string;
  phone: string;
}

export interface VendorOrderAddress {
  receiverFullName: string;
  phone: string;
  city: string;
  address: string;
  zone?: string;
}

export interface OrderAddressDetail extends VendorOrderAddress {
  location: LocationInfo;
  state?: string;
  landmark?: string | null;
}

export interface LocationInfo {
  id: string;
  name: string;
  name_local?: string;
  level: string;
  parent_id?: string;
}

export interface VariantAttribute {
  id: string;
  attributeValue: {
    id: string;
    value: string;
    attribute: {
      id: string;
      name: string;
      slug: string;
    };
  };
}

export interface ProductImage {
  url: string;
  altText?: string;
}

export interface OrderVariant {
  id: string;
  sku: string;
  price: number;
  specialPrice?: number;
  stock: number;
  product: {
    id: string;
    name: string;
    slug: string;
    images?: ProductImage[];
  };
  images: ProductImage[];
  attributes: VariantAttribute[];
}

export interface OrderItem {
  id: string;
  vendorOrderId: string;
  variantId: string;
  quantity: number;
  price: number;
  /** Sale-time tax snapshot (null on legacy lines). Decimal — may be string. */
  taxRate?: number | string | null;
  taxAmount?: number | string | null;
  taxTreatment?: string | null;
  unitCost?: number | string | null;
  deliveredQuantity?: number;
  returnedQuantity?: number;
  /** Price before promotions, and where the unit price came from (null = legacy). */
  listPrice?: number | string | null;
  priceSource?: string | null;
  variant: OrderVariant;
}

export interface CourierProvider {
  name: string;
  displayName?: string;
  logo?: string;
}

export interface TrackingHistoryEntry {
  id: string;
  status: CourierOrderStatus;
  courierStatus: string;
  messageEn: string;
  messageBn?: string;
  location?: string;
  timestamp: string;
}

export interface CourierOrderSummary {
  id: string;
  courierTrackingId?: string;
  courierOrderId?: string;
  status: CourierOrderStatus;
  shipmentKind?: string;
  warehouseId?: string; 
  lastStatusUpdate: string;
  returnedAt?: string;
  vendorConfirmedReturnAt?: string;
  /** Phase 4 (M-b): server-derived booking state (the raw intent text is never sent). */
  bookingState?: "BOOKED" | "PENDING" | "IN_FLIGHT" | "NEEDS_RECONCILIATION" | "CANCELLED";
  courier_providers: CourierProvider;
}

export interface CourierOrderDetail extends CourierOrderSummary {
  courier_tracking_history: TrackingHistoryEntry[];
}

export interface VendorInfo {
  storeName: string;
  pickupAddress?: {
    detailsAddress?: string;
    city?: string;
    zone?: string;
    area?: string;
  } | null;
}

export interface MasterOrderSummary {
  id: string;
  orderNumber: string;
  totalAmount: number; 
  paymentStatus: PaymentStatus;
  paymentmethod?: string;
  createdAt: string;
 confirmedAt?: string | null; 
  address: VendorOrderAddress;
  
  user: VendorOrderUser;
}

export interface MasterOrderDetail {
  id: string;
  orderNumber: string;
  /** Decimal — may arrive as a string. */
  totalAmount?: number | string;
  /** Order-level amounts across ALL vendors — not the vendor's slice. */
  subtotal?: number | string | null;
  tax?: number | string | null;
  discountAmount?: number | string | null;
  paymentStatus: PaymentStatus;
  paymentmethod?: string;
  createdAt: string;
  confirmedAt?: string;
  paidAt?: string | null;
  address: OrderAddressDetail;
  user: VendorOrderUser;
  payments: Array<{
    method: string;
    status: PaymentStatus;
    amount: number;
    paidAt?: string;
  }>;
}

// ---- Main VendorOrder shapes ----

export interface VendorOrder {
  id: string;
  orderId: string;
  vendorId: string;
  subtotal: number;
  shippingCost: number;
  status: OrderStatus;
  fulfillmentStatus: FulfillmentStatus;
  createdAt: string;
  shippedAt?: string;
  deliveredAt?: string;
  cancelledAt?: string;
  /** Set once, the first time the vendor order moves CONFIRMED -> PROCESSING. */
  acceptedAt?: string | null;
  /** Order.createdAt + Vendor.handlingDays, stamped at order creation. */
  promisedDispatchAt?: string | null;
  /** Who cancelled: VENDOR | ADMIN | CUSTOMER | SYSTEM. */
  cancelledByType?: string | null;
  cancelReason?: string | null;
  /** Vendor-initiated cancellation request (admin reviews it). */
  cancelRequestReason?: string | null;
  cancelRequestStatus?: "PENDING" | "APPROVED" | "REJECTED" | null;
  cancelRequestAt?: string | null;
  cancelRequestDecidedAt?: string | null;
  // P1-1 acceptance workflow (current-state cache; history is server-side).
  /** PENDING | ACCEPTED | REJECTED | EXPIRED | NOT_APPLICABLE */
  acceptanceStatus?: string;
  /** Stamped once per acceptance attempt; NULL = legacy leg (no deadline). */
  acceptanceDeadlineAt?: string | null;
  rejectedAt?: string | null;
  rejectionReason?: string | null;
  expiredAt?: string | null;
  courierOrderId?: string;
  order: MasterOrderSummary;
  items: OrderItem[];
  courierOrder?: CourierOrderSummary;
  /** Newest first — one per warehouse shipment. */
  courierOrders?: CourierOrderSummary[];
  /** Per-leg status history (Activity tab). Vendor-safe: no actor ids. */
  statusEvents?: VendorOrderStatusEventEntry[];
  /** P1-1 acceptance audit trail, oldest first. Vendor-safe: no actor ids. */
  acceptanceEvents?: VendorOrderAcceptanceEventEntry[];
}

/** Vendor-safe status event — actorId intentionally absent. */
export interface VendorOrderStatusEventEntry {
  id: string;
  fromStatus?: string | null;
  toStatus: string;
  /** VENDOR | ADMIN | SYSTEM | CUSTOMER | COURIER */
  actorType: string;
  createdAt: string;
}

/** Vendor-safe acceptance event — actorId intentionally absent. */
export interface VendorOrderAcceptanceEventEntry {
  id: string;
  /** PENDING | ACCEPTED | REJECTED | EXPIRED | REINSTATED | CANCELLED */
  event: string;
  /** VENDOR | ADMIN | SYSTEM | CUSTOMER */
  actorType: string;
  reason?: string | null;
  deadlineAt?: string | null;
  createdAt: string;
}

// ── 1C-7B G2 contract: physical returns on the vendor order detail ─────────
// GET /api/vendor-orders/:vendorOrderId now returns the vendor order's
// VendorReturn rows (creation stays exclusively server-side via
// confirmReturnReceipt). A return that has been consumed by a refund carries
// its refundId and a { id, status } refund summary; unconsumed returns have
// refundId: null and refund: null.

export interface VendorReturnItem {
  id: string;
  orderItemId: string;
  variantId: string;
  quantity: number;
}

export interface VendorReturnRefundSummary {
  id: string;
  status: string;
}

export interface VendorReturn {
  id: string;
  vendorOrderId: string;
  vendorId: string;
  refundId: string | null;
  condition: "SELLABLE" | "DAMAGED";
  status: string;
  confirmedAt: string;
  confirmedBy?: string | null;
  note?: string | null;
  items: VendorReturnItem[];
  refund: VendorReturnRefundSummary | null;
}

export interface VendorOrderDetail extends Omit<VendorOrder, "order" | "courierOrder"> {
  order: MasterOrderDetail;
  courierOrder?: CourierOrderDetail;
  vendor: VendorInfo;
  /** Physical returns (1C-7B G2) — always present in the current contract. */
  returns: VendorReturn[];
  /** Server-derived: a high-risk PENDING COD order awaiting FinixMart's fraud review (the store may not confirm it). */
  codReviewRequired?: boolean;
  /** Newest first — one per warehouse shipment. */
  courierOrders: CourierOrderDetail[];
  /** Server-derived from the rules the action endpoints enforce (they re-check). */
  vendorActions?: VendorOrderActions;
}

export type VendorActionNote =
  | "COD_REVIEW_REQUIRED"
  | "STOCK_RELEASED"
  | "AWAITING_PAYMENT"
  | "PAID_AWAITING_CONFIRMATION"
  | "BOOKING_NEEDS_ATTENTION"
  | "ACCEPTANCE_REJECTED"
  | "ACCEPTANCE_EXPIRED";

export interface VendorOrderActions {
  nextStatus: VendorAllowedStatus | null;
  canConfirmCod: boolean;
  canMarkForDelivery: boolean;
  canConfirmReturn: boolean;
  /** Request-and-review cancellation — admin decides, only this vendor leg. */
  canRequestCancel?: boolean;
  notes: VendorActionNote[];
}

// ---- Shipping label ----

export interface ShippingLabelData {
  id: string;
  orderId: string;
  vendorId: string;
  subtotal: number;
  shippingCost: number;
  status: OrderStatus;
  items: OrderItem[];
  vendor: VendorInfo;
  order: MasterOrderDetail;
  courierOrders: (CourierOrderDetail & {
    recipientName: string;
    recipientPhone: string;
    recipientAddress: string;
    itemWeight: number;
    itemQuantity: number;
    itemDescription?: string;
    codAmount: number;
    deliveryCharge: number;
    totalCharge: number;
    warehouseId?: string;
  })[];
}

// ---- Tracking ----

export interface TrackingData {
  vendorId: string;
  status: OrderStatus;
  fulfillmentStatus: FulfillmentStatus;
  shippedAt?: string;
  deliveredAt?: string;
  courierOrders: CourierOrderDetail[];
}

// ---- Statistics ----

export interface VendorOrderStatistics {
  total: number;
  byStatus: {
    pending: number;
    confirmed: number;
    processing: number;
    packaging: number;
    shipped: number;
    delivered: number;
    cancelled: number;
    returned: number;
  };
  pendingCodConfirmations: number;
  totalRevenue: number;
  today: {
    orders: number;
    revenue: number;
  };
}

// ---- Revenue ----

export interface RevenueDataPoint {
  date: string;
  revenue: number;
  orders: number;
}

// ---- Mark for delivery response ----

export interface MarkForDeliveryResponse {
  vendorOrder: VendorOrderDetail;
  courierOrders: { warehouseId: string; courierOrderId: string }[];
  newlyBooked: {
    id: string;
    courierProviderId: string;
    vendorId: string;
    recipientName: string;
    recipientPhone: string;
    recipientAddress: string;
    status: CourierOrderStatus;
    codAmount: number;
    deliveryCharge: number;
    totalCharge: number;
    courierTrackingId?: string | null;
    consignmentNo?: number | null;
  }[];
  shippingLabelUrl: string;
}

// ---- Confirm return receipt response ----

export interface ConfirmReturnReceiptResponse {
  success: boolean;
  sellable: boolean;
}

// ---- Commission summary types ----

export interface CommissionLineItem {
  orderItemId: string;
  variantId: string;
  productName: string;
  sku: string;
  categoryId: string | null;
  quantity: number;
  unitPrice: number;
  lineBase: number;
  commissionRate: number;
  commissionRateSource: string;
  commissionAmount: number;
  aitAmount: number;
  netEarning: number;
}

export interface CommissionSummary {
  grossItemBase: number;
  totalCommission: number;
  totalAit: number;
  totalVendorDeductions: number;
  vendorGrossEarning: number;
  vendorNetPayable: number;
  shippingCost: number;
}

export interface VendorOrderCommission {
  vendorOrderId: string;
  vendorId: string;
  vendorName: string;
  status: string;
  deliveredAt: string | null;
  aitEnabled: boolean;
  aitRate: number;
  items: CommissionLineItem[];
  summary: CommissionSummary;
  note: string;
}

// =============================
// VENDOR ORDER API
// =============================

export const vendorOrderApi = createApi({
  reducerPath: "vendorOrderApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: [
    "VendorOrder",
    "VendorOrderDetail",
    "VendorOrderStatistics",
    "VendorOrderRevenue",
    "VendorOrderItems",
    "ShippingLabel",
    "Tracking",
  ],
  endpoints: (builder) => ({
    // =====================================================
    // DASHBOARD & OVERVIEW
    // =====================================================

    /**
     * GET /api/vendor-orders/statistics
     */
    getVendorOrderStatistics: builder.query<
      ApiResponse<VendorOrderStatistics>,
      void
    >({
      query: () => ({
        url: "/vendor-orders/statistics",
        method: "GET",
      }),
      providesTags: ["VendorOrderStatistics"],
    }),

    /**
     * GET /api/vendor-orders/revenue?period=monthly
     */
    getVendorOrderRevenue: builder.query<
      ApiResponse<RevenueDataPoint[]>,
      { period: RevenuePeriod }
    >({
      query: ({ period }) => ({
        url: "/vendor-orders/revenue",
        method: "GET",
        params: { period },
      }),
      providesTags: ["VendorOrderRevenue"],
    }),

    // =====================================================
    // ORDER LISTING & DETAILS
    // =====================================================

    /**
     * GET /api/vendor-orders
     * Supports: status, fulfillmentStatus, search, fromDate, toDate, page, limit
     */
    getVendorOrders: builder.query<
      PaginatedResponse<VendorOrder>,
      VendorOrderFilters
    >({
      query: (params) => ({
        url: "/vendor-orders",
        method: "GET",
        params,
      }),
      providesTags: (result) =>
        result
          ? [
              ...result.data.map(({ id }) => ({
                type: "VendorOrder" as const,
                id,
              })),
              { type: "VendorOrder", id: "LIST" },
            ]
          : [{ type: "VendorOrder", id: "LIST" }],
    }),

    /**
     * GET /api/vendor-orders/:vendorOrderId
     */
    getVendorOrderById: builder.query<
      ApiResponse<VendorOrderDetail>,
      string
    >({
      query: (vendorOrderId) => ({
        url: `/vendor-orders/${vendorOrderId}`,
        method: "GET",
      }),
      providesTags: (result, error, id) => [
        { type: "VendorOrderDetail", id },
      ],
    }),

    /**
     * GET /api/vendor-orders/:vendorOrderId/items
     */
    getVendorOrderItems: builder.query<
      ApiResponse<OrderItem[]> & { count: number },
      string
    >({
      query: (vendorOrderId) => ({
        url: `/vendor-orders/${vendorOrderId}/items`,
        method: "GET",
      }),
      providesTags: (result, error, id) => [
        { type: "VendorOrderItems", id },
      ],
    }),

    // =====================================================
    // ORDER STATUS MANAGEMENT
    // =====================================================

    /**
     * PATCH /api/vendor-orders/:vendorOrderId/status
     * Body: { status: "PROCESSING" | "PACKAGING" }
     * Allowed transitions: CONFIRMED → PROCESSING → PACKAGING
     */
    updateVendorOrderStatus: builder.mutation<
      ApiResponse<VendorOrder>,
      { vendorOrderId: string; status: VendorAllowedStatus }
    >({
      query: ({ vendorOrderId, status }) => ({
        url: `/vendor-orders/${vendorOrderId}/status`,
        method: "PATCH",
        body: { status },
      }),
      invalidatesTags: (result, error, { vendorOrderId }) => [
        { type: "VendorOrder", id: vendorOrderId },
        { type: "VendorOrderDetail", id: vendorOrderId },
        { type: "VendorOrder", id: "LIST" },
        "VendorOrderStatistics",
      ],
    }),

    /**
     * PATCH /api/vendor-orders/:vendorOrderId/mark-for-delivery
     * Body: { warehouseId: string, specialInstruction?: string }
     * Requires PACKAGING status. Creates CourierOrder + generates shipping label.
     */
    markVendorOrderForDelivery: builder.mutation<
      ApiResponse<MarkForDeliveryResponse>,
      { vendorOrderId: string } & MarkForDeliveryRequest
    >({
      query: ({ vendorOrderId, ...body }) => ({
        url: `/vendor-orders/${vendorOrderId}/mark-for-delivery`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (result, error, { vendorOrderId }) => [
        { type: "VendorOrder", id: vendorOrderId },
        { type: "VendorOrderDetail", id: vendorOrderId },
        { type: "ShippingLabel", id: vendorOrderId },
        { type: "Tracking", id: vendorOrderId },
        { type: "VendorOrder", id: "LIST" },
        "VendorOrderStatistics",
      ],
    }),

    /**
     * PATCH /api/vendor-orders/:vendorOrderId/confirm-cod
     * Body: { confirmedByName: string, note?: string }
     * COD only — vendor confirms after calling customer
     */
    confirmVendorCodOrder: builder.mutation<
      ApiResponse<{ success: boolean }>,
      { vendorOrderId: string } & ConfirmCodOrderRequest
    >({
      query: ({ vendorOrderId, ...body }) => ({
        url: `/vendor-orders/${vendorOrderId}/confirm-cod`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (result, error, { vendorOrderId }) => [
        { type: "VendorOrder", id: vendorOrderId },
        { type: "VendorOrderDetail", id: vendorOrderId },
        { type: "VendorOrder", id: "LIST" },
        "VendorOrderStatistics",
      ],
    }),

    /**
     * PATCH /api/vendor-orders/:vendorOrderId/confirm-return-receipt
     * Body: { sellable: boolean, note?: string }
     * Requires courierOrder.returnedAt to already be set. Restores physical
     * warehouse stock when sellable=true, and unblocks admin refund approval.
     */
    confirmVendorReturnReceipt: builder.mutation<
      ApiResponse<ConfirmReturnReceiptResponse>,
      { vendorOrderId: string } & ConfirmReturnReceiptRequest
    >({
      query: ({ vendorOrderId, ...body }) => ({
        url: `/vendor-orders/${vendorOrderId}/confirm-return-receipt`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (result, error, { vendorOrderId }) => [
        { type: "VendorOrder", id: vendorOrderId },
        { type: "VendorOrderDetail", id: vendorOrderId },
        { type: "Tracking", id: vendorOrderId },
        { type: "VendorOrder", id: "LIST" },
        "VendorOrderStatistics",
      ],
    }),

    /**
     * POST /api/vendor-orders/:vendorOrderId/cancel-request
     * Body: { reason: string } — request-and-review; an admin approves or
     * rejects it. Only this vendor's leg is ever cancelled.
     */
    requestVendorOrderCancel: builder.mutation<
      ApiResponse<{ success: boolean; alreadyPending?: boolean }>,
      { vendorOrderId: string; reason: string }
    >({
      query: ({ vendorOrderId, reason }) => ({
        url: `/vendor-orders/${vendorOrderId}/cancel-request`,
        method: "POST",
        body: { reason },
      }),
      invalidatesTags: (result, error, { vendorOrderId }) => [
        { type: "VendorOrder", id: vendorOrderId },
        { type: "VendorOrderDetail", id: vendorOrderId },
        { type: "VendorOrder", id: "LIST" },
        "VendorOrderStatistics",
      ],
    }),

    /**
     * POST /api/vendor-orders/:vendorOrderId/accept (P1-1)
     * Accepts a CONFIRMED leg awaiting acceptance → PROCESSING.
     * Only valid while acceptanceStatus='PENDING'.
     */
    acceptVendorOrder: builder.mutation<
      ApiResponse<VendorOrder>,
      { vendorOrderId: string }
    >({
      query: ({ vendorOrderId }) => ({
        url: `/vendor-orders/${vendorOrderId}/accept`,
        method: "POST",
      }),
      invalidatesTags: (result, error, { vendorOrderId }) => [
        { type: "VendorOrder", id: vendorOrderId },
        { type: "VendorOrderDetail", id: vendorOrderId },
        { type: "VendorOrder", id: "LIST" },
        "VendorOrderStatistics",
      ],
    }),

    /**
     * POST /api/vendor-orders/:vendorOrderId/reject (P1-1)
     * Body: { reason: string } — mandatory reason; flags the leg for admin
     * review. No cancellation or stock effects.
     */
    rejectVendorOrder: builder.mutation<
      ApiResponse<{ success: boolean }>,
      { vendorOrderId: string; reason: string }
    >({
      query: ({ vendorOrderId, reason }) => ({
        url: `/vendor-orders/${vendorOrderId}/reject`,
        method: "POST",
        body: { reason },
      }),
      invalidatesTags: (result, error, { vendorOrderId }) => [
        { type: "VendorOrder", id: vendorOrderId },
        { type: "VendorOrderDetail", id: vendorOrderId },
        { type: "VendorOrder", id: "LIST" },
        "VendorOrderStatistics",
      ],
    }),

    // =====================================================
    // SHIPPING & COURIER
    // =====================================================

    /**
     * GET /api/vendor-orders/:vendorOrderId/shipping-label
     * Only available after mark-for-delivery
     */
    getVendorOrderShippingLabel: builder.query<
      ApiResponse<ShippingLabelData>,
      string
    >({
      query: (vendorOrderId) => ({
        url: `/vendor-orders/${vendorOrderId}/shipping-label`,
        method: "GET",
      }),
      providesTags: (result, error, id) => [
        { type: "ShippingLabel", id },
      ],
    }),

    /**
     * GET /api/vendor-orders/:vendorOrderId/tracking
     */
    getVendorOrderTracking: builder.query<
      ApiResponse<TrackingData>,
      string
    >({
      query: (vendorOrderId) => ({
        url: `/vendor-orders/${vendorOrderId}/tracking`,
        method: "GET",
      }),
      providesTags: (result, error, id) => [
        { type: "Tracking", id },
      ],
    }),

    getVendorOrderCommission: builder.query<ApiResponse<VendorOrderCommission>, string>({
      query: (vendorOrderId) => `/vendor-orders/${vendorOrderId}/commission-summary`,
      providesTags: (_res, _err, id) => [{ type: "VendorOrder", id }],
    }),
  }),
});

// =============================
// EXPORT HOOKS
// =============================

export const {
  // Dashboard & Overview
  useGetVendorOrderStatisticsQuery,
  useGetVendorOrderRevenueQuery,

  // Order Listing & Details
  useGetVendorOrdersQuery,
  useGetVendorOrderByIdQuery,
  useGetVendorOrderItemsQuery,

  // Status Management
  useUpdateVendorOrderStatusMutation,
  useMarkVendorOrderForDeliveryMutation,
  useConfirmVendorCodOrderMutation,
  useConfirmVendorReturnReceiptMutation,
  useRequestVendorOrderCancelMutation,
  useAcceptVendorOrderMutation,
  useRejectVendorOrderMutation,

  // Shipping & Courier
  useGetVendorOrderShippingLabelQuery,
  useGetVendorOrderTrackingQuery,
  // Commission
  useGetVendorOrderCommissionQuery,
} = vendorOrderApi;