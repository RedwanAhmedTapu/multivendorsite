// features/accountingApi.ts
import { createApi } from "@reduxjs/toolkit/query/react";
import baseQueryWithReauth from "./baseQueryWithReauth";

// ============================================
// REQUEST TYPES
// ============================================

export interface CreateChartOfAccountRequest {
  name: string;
  accountClass: string;
  accountType: string;
  group?: string;
  nature: string;
  entityType: string;
  entityId?: string;
  isSystem?: boolean;
}

export interface UpdateChartOfAccountRequest {
  name?: string;
  group?: string;
  description?: string | null;
  isActive?: boolean;
}

export interface VoucherEntryRequest {
  accountId: string;
  debitAmount?: string | number;
  creditAmount?: string | number;
  description?: string;
  referenceType?: string;
  referenceId?: string;
  costCenter?: string;
  department?: string;
}

export interface CreateVoucherRequest {
  voucherType: string;
  entityType: string;
  entityId?: string;
  voucherDate?: string;
  narration: string;
  entries: VoucherEntryRequest[];
  referenceType?: string;
  referenceId?: string;
  internalNotes?: string;
  attachments?: any[];
}

export interface ReverseVoucherRequest {
  reason: string;
}

export interface RejectVoucherRequest {
  reason: string;
}

export interface AutoVoucherOrderConfirmedRequest {
  orderId: number;
  vendorId: string;
  customerId: string;
  amount: string | number;
  commissionRate: string | number;
  commissionAmount: string | number;
  netAmount: string | number;
}

export interface AutoVoucherPaymentReceivedRequest {
  sslTransaction: any;
  orderId: number;
  vendorId: string;
  amount: string | number;
  gatewayFee: string | number;
  vatAmount: string | number;
  netAmount: string | number;
}

export interface AutoVoucherSettlementRequest {
  settlementBatch: any;
  transactions: any[];
}

export interface AutoVoucherVendorPayoutRequest {
  vendorId: string;
  amount: string | number;
  bankDetails: any;
  reference: string;
}

export interface AutoVoucherRefundRequest {
  refundRecord: any;
  orderId: number;
  vendorId: string;
  refundAmount: string | number;
  commissionReversed: string | number;
}

export interface CreateAccountingPeriodRequest {
  periodName: string;
  periodType: string;
  startDate: string;
  endDate: string;
  entityType: string;
  entityId?: string;
}

// ============================================
// PURCHASE-RELATED REQUEST TYPES
// ============================================

export interface PurchaseCreatedWebhookRequest {
  purchaseOrderId: string;
  purchaseNo: string;
  supplierId: string;
  supplierName: string;
  inventoryAmount: string | number;
  vatAmount: string | number;
  totalAmount: string | number;
  warehouseId: string;
  vendorId: string;
}

export interface PurchasePaymentWebhookRequest {
  purchaseOrderId: string;
  purchaseNo: string;
  supplierId: string;
  supplierName: string;
  amount: string | number;
  bankCoaId: string;
  paymentMethod: string;
  reference?: string;
  vendorId: string;
  purchasePaymentId: string;
}

export type StockMovementType =
  | "ADJUSTMENT"
  | "DAMAGE"
  | "TRANSFER"
  | "SELL_DAMAGE"
  | "PURCHASE_RECEIVE"
  | "SALE_DEDUCT"
  | "RETURN";

export interface StockMovementWebhookRequest {
  movementType: StockMovementType;
  variantId: string;
  variantName: string;
  vendorId: string;
  stockMovementId: string;
  warehouseId?: string;
  quantity: number;
  avgCost?: string | number;
  reason?: string;
  // Transfer-specific
  fromWarehouseId?: string;
  toWarehouseId?: string;
  logisticsCost?: string | number;
  bankCoaId?: string;
  // Sell damage-specific
  saleAmount?: string | number;
}

// ============================================
// RESPONSE TYPES
// ============================================

export interface ChartOfAccount {
  id: string;
  code: string;
  name: string;
  accountClass: string;
  accountType: string;
  group?: string;
  nature: string;
  entityType: string;
  entityId?: string;
  isSystem: boolean;
  isActive: boolean;
  canDelete: boolean;
  /** Signed closing balance from ledger postings (nature-aware); absent on older payloads. */
  balance?: string;
  /** True when the account is referenced by at least one locked voucher — content edits are blocked server-side. */
  hasLockedVoucher?: boolean;
  createdAt: string;
  updatedAt: string;
  ledgerEntries?: LedgerEntry[];
}

export interface LedgerEntry {
  id: string;
  voucherId: string;
  accountId: string;
  debitAmount: string;
  creditAmount: string;
  entityType: string;
  entityId?: string;
  description?: string;
  referenceType?: string;
  referenceId?: string;
  costCenter?: string;
  department?: string;
  entryDate: string;
  createdAt: string;
  account?: ChartOfAccount;
  voucher?: Voucher;
  runningBalance?: string;
}

export interface Voucher {
  id: string;
  voucherNumber: string;
  voucherType: string;
  entityType: string;
  entityId?: string;
  voucherDate: string;
  narration: string;
  internalNotes?: string;
  attachments?: any[];
  totalDebit: string;
  totalCredit: string;
  status: string;
  isAuto: boolean;
  isLocked: boolean;
  isReversed: boolean;
  eventType?: string;
  referenceType?: string;
  referenceId?: string;
  reversedById?: string;
  reversalOfId?: string;
  postingDate?: string;
  postedBy?: string;
  lockedBy?: string;
  lockedAt?: string;
  // Cancel fields (matches schema additions)
  cancelledBy?: string;
  cancelledAt?: string;
  cancelReason?: string;
  // Approval workflow fields (spec: FRAUD chargeback, ADJ-1)
  approvalId?: string;
  approvalStatus?: string; // NOT_REQUIRED | PENDING | APPROVED | REJECTED
  approvedBy?: string;
  approvedAt?: string;
  createdBy: string;
  updatedBy?: string;
  createdAt: string;
  updatedAt: string;
  ledgerEntries?: LedgerEntry[];
}

export interface TrialBalanceItem {
  accountCode: string;
  accountName: string;
  accountType: string;
  groupName?: string;
  totalDebit: string;
  totalCredit: string;
  balance: string;
  nature: string;
}

export interface TrialBalance {
  trialBalance: TrialBalanceItem[];
  totals: {
    totalDebit: string;
    totalCredit: string;
    difference: string;
  };
  asOf: string;
}

export interface ProfitAndLossItem {
  accountCode: string;
  accountName: string;
  amount: string;
}

export interface ProfitAndLoss {
  income: {
    accounts: ProfitAndLossItem[];
    total: string;
  };
  expenses: {
    accounts: ProfitAndLossItem[];
    total: string;
  };
  netProfit: string;
  period: {
    startDate: string;
    endDate: string;
  };
}

export interface BalanceSheetItem {
  accountCode: string;
  accountName: string;
  groupName?: string;
  balance: string;
}

export interface BalanceSheet {
  assets: {
    accounts: BalanceSheetItem[];
    total: string;
  };
  liabilities: {
    accounts: BalanceSheetItem[];
    total: string;
  };
  equity: {
    accounts: BalanceSheetItem[];
    total: string;
    retainedEarnings: string;
    totalWithRetainedEarnings: string;
  };
  totalAssets: string;
  totalLiabilitiesAndEquity: string;
  asOf: string;
}

// ── Admin overview dashboard (GET /accounting/admin/overview) ──────────
// All ledger-derived figures are ADMIN-book only; payout/payable figures
// come from operational tables. Strings preserve Decimal precision.

export interface AdminOverviewMonthlyPoint {
  /** "YYYY-MM" (UTC) */
  month: string;
  revenue: string;
  expenses: string;
  commission: string;
  ait: string;
  payoutPaid: string;
}

export interface AdminOverviewRecentEntry {
  id: string;
  entryDate: string;
  description?: string | null;
  debitAmount: string;
  creditAmount: string;
  account?: { code: string; name: string } | null;
  voucher?: { voucherNumber: string } | null;
}

export interface AdminOverviewRecentPayout {
  id: string;
  amount: string;
  status: string;
  paidAt?: string | null;
  createdAt: string;
  vendor?: { storeName: string } | null;
  batch?: { batchNumber: string } | null;
}

export interface AdminOverview {
  period: { startDate: string; endDate: string };
  kpis: {
    totalRevenue: string;
    totalExpenses: string;
    netProfit: string;
    totalVendorPayable: string;
    totalCommission: string;
    totalAITDeducted: string;
  };
  commission: {
    grossCommission: string;
    aitDeducted: string;
    netCommission: string;
  };
  payouts: {
    paidAmount: string;
    paidCount: number;
    pendingAmount: string;
    pendingCount: number;
  };
  monthly: AdminOverviewMonthlyPoint[];
  position: {
    totalAssets: string;
    totalLiabilities: string;
    totalEquity: string;
    totalLiabilitiesAndEquity: string;
    isBalanced: boolean;
  };
  vendorPayables: { totalBalance: string; vendorCount: number };
  recent: {
    vouchers: Voucher[];
    ledgerEntries: AdminOverviewRecentEntry[];
    payouts: AdminOverviewRecentPayout[];
  };
}

export interface VendorPayable {
  id: string;
  vendorId: string;
  totalSales: string;
  totalCommission: string;
  totalPayable: string;
  totalPaid: string;
  balance: string;
  totalOrders: number;
  lastSaleAt?: string;
  lastPaymentAt?: string;
  lastSyncedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface AccountingPeriod {
  id: string;
  periodName: string;
  periodType: string;
  startDate: string;
  endDate: string;
  entityType: string;
  entityId?: string;
  isActive: boolean;
  isClosed: boolean;
  closedAt?: string;
  closedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  action: string;
  entityName: string;
  entityId: string;
  oldData?: any;
  newData?: any;
  userId?: string;
  userName?: string;
  userRole?: string;
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
}

export interface CommissionRecord {
  id: string;
  orderId: number;
  vendorId: string;
  productId: string;
  productName: string;
  quantity: number;
  productPrice: string;
  totalAmount: string;
  commissionRate: string;
  commissionAmount: string;
  status: string;
  recognizedAt?: string;
  voucherId?: string;
  createdAt: string;
  updatedAt: string;
}

// Purchase voucher response — two vouchers created together
export interface PurchaseVoucherResponse {
  purchaseVoucher: Voucher;
  paymentVoucher?: Voucher; // only present when paidAmount > 0
}

// Stock movement voucher response
export interface StockMovementVoucherResponse {
  voucher: Voucher;
  movementType: StockMovementType;
  stockMovementId: string;
}

// ============================================
// NEW: RECONCILIATION RESPONSE TYPES (Phase 10, §10.1-10.4)
// ============================================

export interface DriftReport {
  platformTotal: string;
  vendorTotal: string;
  drift: string;
  hardStop: boolean;
}

export interface OrphanedVoucher {
  id: string;
  voucherType: string;
  orderId: string | null;
  postingDate: string | null;
}

export interface UnreversedRefund extends Voucher {}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
}

// Branding for printed accounting documents (GET /accounting/print-profile)
export interface PrintParty {
  name?: string | null;
  legalName?: string | null;
  logoUrl?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  taxId?: string | null;
  registrationNo?: string | null;
}

export interface PrintPlatform {
  name?: string | null;
  logoUrl?: string | null;
  address?: string | null;
  email?: string | null;
  phone?: string | null;
  dbidNumber?: string | null;
  tradeLicense?: string | null;
}

export interface PrintProfile {
  entityType: "VENDOR" | "ADMIN";
  entity: PrintParty | null;
  platform: PrintPlatform | null;
}

// ============================================
// ACCOUNTING API
// ============================================

export const accountingApi = createApi({
  reducerPath: "accountingApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: [
    "ChartOfAccounts",
    "Vouchers",
    "Ledger",
    "Reports",
    "VendorPayables",
    "AccountingPeriods",
    "AuditLogs",
    "Statistics",
    "Reconciliation",
  ],
  endpoints: (builder) => ({
    // ============================================
    // CHART OF ACCOUNTS SEEDING
    // ============================================

    seedPlatformCOA: builder.mutation<ApiResponse<ChartOfAccount[]>, void>({
      query: () => ({
        url: "/accounting/chart-of-accounts/seed/platform",
        method: "POST",
      }),
      invalidatesTags: ["ChartOfAccounts", "Statistics"],
    }),

    seedVendorCOA: builder.mutation<ApiResponse<ChartOfAccount[]>, string>({
      query: (vendorId) => ({
        url: `/accounting/chart-of-accounts/seed/vendor/${vendorId}`,
        method: "POST",
      }),
      invalidatesTags: ["ChartOfAccounts", "Statistics"],
    }),

    // ============================================
    // CHART OF ACCOUNTS
    // ============================================

    createChartOfAccount: builder.mutation<
      ApiResponse<ChartOfAccount>,
      CreateChartOfAccountRequest
    >({
      query: (body) => ({
        url: "/accounting/chart-of-accounts",
        method: "POST",
        body,
      }),
      invalidatesTags: ["ChartOfAccounts", "Statistics"],
    }),

    updateChartOfAccount: builder.mutation<
      ApiResponse<ChartOfAccount>,
      { id: string; data: UpdateChartOfAccountRequest }
    >({
      query: ({ id, data }) => ({
        url: `/accounting/chart-of-accounts/${id}`,
        method: "PUT",
        body: data,
      }),
      invalidatesTags: ["ChartOfAccounts"],
    }),

    deleteChartOfAccount: builder.mutation<ApiResponse<void>, string>({
      query: (id) => ({
        url: `/accounting/chart-of-accounts/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["ChartOfAccounts", "Statistics"],
    }),

    getChartOfAccounts: builder.query<
      ApiResponse<ChartOfAccount[]>,
      { entityType: string; entityId?: string; includeInactive?: boolean }
    >({
      query: ({ entityType, entityId, includeInactive }) => ({
        url: "/accounting/chart-of-accounts",
        params: { entityType, entityId, ...(includeInactive ? { includeInactive: "true" } : {}) },
      }),
      providesTags: ["ChartOfAccounts"],
    }),

    getChartOfAccountById: builder.query<ApiResponse<ChartOfAccount>, string>({
      query: (id) => `/accounting/chart-of-accounts/${id}`,
      providesTags: ["ChartOfAccounts"],
    }),

    // ============================================
    // VOUCHERS
    // ============================================

    createManualVoucher: builder.mutation<
      ApiResponse<Voucher>,
      CreateVoucherRequest
    >({
      query: (body) => ({
        url: "/accounting/vouchers/manual",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Vouchers", "Ledger", "Reports", "Statistics"],
    }),

    createVendorVoucher: builder.mutation<
      ApiResponse<Voucher>,
      CreateVoucherRequest
    >({
      query: (body) => ({
        url: "/accounting/vouchers/manual/vendor",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Vouchers", "Ledger", "Reports", "Statistics"],
    }),

    getVoucher: builder.query<ApiResponse<Voucher>, string>({
      query: (id) => `/accounting/vouchers/${id}`,
      providesTags: ["Vouchers"],
    }),

    getVouchers: builder.query<
      PaginatedResponse<Voucher>,
      {
        entityType: string;
        entityId?: string;
        voucherType?: string;
        status?: string;
        startDate?: string;
        endDate?: string;
        referenceType?: string;
        referenceId?: string;
        page?: number;
        limit?: number;
      }
    >({
      query: (params) => ({
        url: "/accounting/vouchers",
        params,
      }),
      providesTags: ["Vouchers"],
    }),

    postVoucher: builder.mutation<ApiResponse<Voucher>, string>({
      query: (id) => ({
        url: `/accounting/vouchers/${id}/post`,
        method: "POST",
      }),
      invalidatesTags: ["Vouchers", "Ledger", "Reports", "VendorPayables"],
    }),

    lockVoucher: builder.mutation<ApiResponse<Voucher>, string>({
      query: (id) => ({
        url: `/accounting/vouchers/${id}/lock`,
        method: "POST",
      }),
      invalidatesTags: ["Vouchers"],
    }),

    reverseVoucher: builder.mutation<
      ApiResponse<{ originalVoucher: Voucher; reversalVoucher: Voucher }>,
      { id: string; data: ReverseVoucherRequest }
    >({
      query: ({ id, data }) => ({
        url: `/accounting/vouchers/${id}/reverse`,
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["Vouchers", "Ledger", "Reports"],
    }),

    cancelVoucher: builder.mutation<
      ApiResponse<Voucher>,
      { id: string; data: { reason: string } }
    >({
      query: ({ id, data }) => ({
        url: `/accounting/vouchers/${id}/cancel`,
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["Vouchers"],
    }),

    // ============================================
    // NEW: VOUCHER APPROVAL WORKFLOW
    // (spec: fraud-variant chargeback, ADJ-1 — vouchers held
    // as approvalStatus=PENDING must go through these)
    // ============================================

    approveAndPostVoucher: builder.mutation<ApiResponse<Voucher>, string>({
      query: (id) => ({
        url: `/accounting/vouchers/${id}/approve`,
        method: "POST",
      }),
      invalidatesTags: [
        "Vouchers",
        "Ledger",
        "Reports",
        "VendorPayables",
        "Reconciliation",
      ],
    }),

    rejectVoucher: builder.mutation<
      ApiResponse<Voucher>,
      { id: string; data: RejectVoucherRequest }
    >({
      query: ({ id, data }) => ({
        url: `/accounting/vouchers/${id}/reject`,
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["Vouchers"],
    }),

    // ============================================
    // AUTO VOUCHERS
    // ============================================

    triggerAutoVoucher: builder.mutation<
      ApiResponse<any>,
      { eventType: string; data: any }
    >({
      query: ({ eventType, data }) => ({
        url: `/accounting/auto-voucher/${eventType}`,
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["Vouchers", "Ledger", "Reports", "VendorPayables"],
    }),

    orderConfirmedWebhook: builder.mutation<
      ApiResponse<any>,
      AutoVoucherOrderConfirmedRequest
    >({
      query: (body) => ({
        url: "/accounting/webhooks/order-confirmed",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Vouchers", "Ledger", "Reports", "VendorPayables"],
    }),

    paymentReceivedWebhook: builder.mutation<
      ApiResponse<any>,
      AutoVoucherPaymentReceivedRequest
    >({
      query: (body) => ({
        url: "/accounting/webhooks/payment-received",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Vouchers", "Ledger", "Reports"],
    }),

    // ============================================
    // PURCHASE WEBHOOKS
    // NOTE: these routes currently return 410 Gone server-side —
    // purchaseService creates these vouchers atomically already.
    // Kept here for API-surface parity; calling them will fail
    // until re-enabled server-side per the router's own comments.
    // ============================================

    purchaseCreatedWebhook: builder.mutation<
      ApiResponse<PurchaseVoucherResponse>,
      PurchaseCreatedWebhookRequest
    >({
      query: (body) => ({
        url: "/accounting/webhooks/purchase-created",
        method: "POST",
        body,
      }),
      invalidatesTags: [
        "Vouchers",
        "Ledger",
        "Reports",
        "ChartOfAccounts",
        "Statistics",
      ],
    }),

    purchasePaymentWebhook: builder.mutation<
      ApiResponse<Voucher>,
      PurchasePaymentWebhookRequest
    >({
      query: (body) => ({
        url: "/accounting/webhooks/purchase-payment",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Vouchers", "Ledger", "Reports", "VendorPayables"],
    }),

    // ============================================
    // STOCK MOVEMENT WEBHOOK
    // ============================================

    stockMovementWebhook: builder.mutation<
      ApiResponse<StockMovementVoucherResponse>,
      StockMovementWebhookRequest
    >({
      query: (body) => ({
        url: "/accounting/webhooks/stock-movement",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Vouchers", "Ledger", "Reports", "Statistics"],
    }),

    // ============================================
    // REPORTS
    // ============================================

    getTrialBalance: builder.query<
      ApiResponse<TrialBalance>,
      { entityType: string; entityId?: string; asOf?: string }
    >({
      query: (params) => ({
        url: "/accounting/reports/trial-balance",
        params,
      }),
      providesTags: ["Reports"],
    }),

    getProfitAndLoss: builder.query<
      ApiResponse<ProfitAndLoss>,
      {
        entityType: string;
        entityId?: string;
        startDate?: string;
        endDate?: string;
      }
    >({
      query: (params) => ({
        url: "/accounting/reports/profit-loss",
        params,
      }),
      providesTags: ["Reports"],
    }),

    getBalanceSheet: builder.query<
      ApiResponse<BalanceSheet>,
      { entityType: string; entityId?: string; asOf?: string }
    >({
      query: (params) => ({
        url: "/accounting/reports/balance-sheet",
        params,
      }),
      providesTags: ["Reports"],
    }),

    getLedger: builder.query<
      PaginatedResponse<LedgerEntry>,
      {
        accountId?: string;
        entityType: string;
        entityId?: string;
        startDate?: string;
        endDate?: string;
        page?: number;
        limit?: number;
      }
    >({
      query: (params) => ({
        url: "/accounting/reports/ledger",
        params,
      }),
      providesTags: ["Ledger"],
    }),

    getAccountLedger: builder.query<
      PaginatedResponse<LedgerEntry>,
      {
        accountId: string;
        startDate?: string;
        endDate?: string;
        page?: number;
        limit?: number;
      }
    >({
      query: ({ accountId, ...params }) => ({
        url: `/accounting/reports/account-ledger/${accountId}`,
        params,
      }),
      providesTags: ["Ledger"],
    }),

    getPrintProfile: builder.query<ApiResponse<PrintProfile>, void>({
      query: () => "/accounting/print-profile",
      providesTags: ["Statistics"],
    }),

    getVendorPayableReport: builder.query<
      ApiResponse<VendorPayable[]>,
      { vendorId?: string }
    >({
      query: (params) => ({
        url: "/accounting/reports/vendor-payables",
        params,
      }),
      providesTags: ["VendorPayables"],
    }),

    // ============================================
    // ACCOUNTING PERIODS
    // ============================================

    createAccountingPeriod: builder.mutation<
      ApiResponse<AccountingPeriod>,
      CreateAccountingPeriodRequest
    >({
      query: (body) => ({
        url: "/accounting/accounting-periods",
        method: "POST",
        body,
      }),
      invalidatesTags: ["AccountingPeriods"],
    }),

    closeAccountingPeriod: builder.mutation<
      ApiResponse<AccountingPeriod>,
      string
    >({
      query: (id) => ({
        url: `/accounting/accounting-periods/${id}/close`,
        method: "POST",
      }),
      invalidatesTags: ["AccountingPeriods", "Reports"],
    }),

    getAccountingPeriods: builder.query<
      ApiResponse<AccountingPeriod[]>,
      { entityType: string; entityId?: string }
    >({
      query: (params) => ({
        url: "/accounting/accounting-periods",
        params,
      }),
      providesTags: ["AccountingPeriods"],
    }),

    // ============================================
    // AUDIT LOGS
    // ============================================

    getAuditLogs: builder.query<
      PaginatedResponse<AuditLog>,
      {
        entityName?: string;
        entityId?: string;
        action?: string;
        userId?: string;
        startDate?: string;
        endDate?: string;
        page?: number;
        limit?: number;
      }
    >({
      query: (params) => ({
        url: "/accounting/audit-logs",
        params,
      }),
      providesTags: ["AuditLogs"],
    }),

    // ============================================
    // NEW: RECONCILIATION (Phase 10, §10.1-10.4)
    // ============================================

    getDriftReport: builder.query<ApiResponse<DriftReport>, void>({
      query: () => "/accounting/reconciliation/drift",
      providesTags: ["Reconciliation"],
    }),

    getOrphanedVouchers: builder.query<ApiResponse<OrphanedVoucher[]>, void>({
      query: () => "/accounting/reconciliation/orphaned-vouchers",
      providesTags: ["Reconciliation"],
    }),

    getUnreversedRefunds: builder.query<
      ApiResponse<UnreversedRefund[]>,
      void
    >({
      query: () => "/accounting/reconciliation/unreversed-refunds",
      providesTags: ["Reconciliation"],
    }),

    // ============================================
    // VENDOR-SPECIFIC ENDPOINTS
    // ============================================

    getVendorDashboard: builder.query<
      ApiResponse<{
        trialBalance: TrialBalance;
        profitLoss: ProfitAndLoss;
        balanceSheet: BalanceSheet;
      }>,
      void
    >({
      query: () => "/accounting/vendor/dashboard",
      providesTags: ["Reports"],
    }),

    getVendorSalesSummary: builder.query<
      ApiResponse<{
        totalSales: string;
        voucherCount: number;
        vouchers: Voucher[];
      }>,
      { startDate?: string; endDate?: string }
    >({
      query: (params) => ({
        url: "/accounting/vendor/sales-summary",
        params,
      }),
      providesTags: ["Reports", "Vouchers"],
    }),

    getVendorPayables: builder.query<
      ApiResponse<{
        summary: VendorPayable;
        recentPayouts: Voucher[];
      }>,
      void
    >({
      query: () => "/accounting/vendor/payables",
      providesTags: ["VendorPayables", "Vouchers"],
    }),

    getVendorCommissions: builder.query<
      ApiResponse<{
        totalCommission: string;
        commissionCount: number;
        commissions: CommissionRecord[];
      }>,
      { status?: string; startDate?: string; endDate?: string }
    >({
      query: (params) => ({
        url: "/accounting/vendor/commissions",
        params,
      }),
      providesTags: ["Reports"],
    }),

    // ============================================
    // ADMIN DASHBOARD
    // ============================================

    getAdminDashboard: builder.query<
      ApiResponse<{
        platformSummary: BalanceSheet;
        vendorPayables: {
          totalBalance: string;
          vendorCount: number;
          topVendors: VendorPayable[];
        };
        recentTransactions: Voucher[];
        pendingSettlements: any[];
        commissionSummary: {
          totalCommissions: string;
        };
      }>,
      void
    >({
      query: () => "/accounting/admin/dashboard",
      providesTags: ["Reports", "VendorPayables"],
    }),

    getAdminOverview: builder.query<
      ApiResponse<AdminOverview>,
      { startDate?: string; endDate?: string }
    >({
      query: (params) => ({
        url: "/accounting/admin/overview",
        params,
      }),
      providesTags: ["Reports", "VendorPayables", "Ledger", "Vouchers"],
    }),

    getVendorPayablesDetailed: builder.query<
      ApiResponse<(VendorPayable & { recentVouchers: Voucher[] })[]>,
      void
    >({
      query: () => "/accounting/admin/vendor-payables/detailed",
      providesTags: ["VendorPayables", "Vouchers"],
    }),

    getSettlements: builder.query<ApiResponse<any[]>, { status?: string }>({
      query: (params) => ({
        url: "/accounting/admin/settlements",
        params,
      }),
      providesTags: ["Reports"],
    }),

    // ============================================
    // UTILITIES
    // ============================================

    getAccountingStatistics: builder.query<
      ApiResponse<{
        voucherCount: number;
        accountCount: number;
        ledgerEntryCount: number;
      }>,
      { entityType: string; entityId?: string }
    >({
      query: (params) => ({
        url: "/accounting/statistics",
        params,
      }),
      providesTags: ["Statistics"],
    }),

    healthCheck: builder.query<
      { success: boolean; message: string; timestamp: string },
      void
    >({
      query: () => "/accounting/health",
    }),
  }),
});

// ============================================
// EXPORT HOOKS
// ============================================

export const {
  // Chart of Accounts Seeding (NEW)
  useSeedPlatformCOAMutation,
  useSeedVendorCOAMutation,

  // Chart of Accounts
  useCreateChartOfAccountMutation,
  useUpdateChartOfAccountMutation,
  useDeleteChartOfAccountMutation,
  useGetChartOfAccountsQuery,
  useLazyGetChartOfAccountsQuery,
  useGetChartOfAccountByIdQuery,
  useLazyGetChartOfAccountByIdQuery,

  // Vouchers
  useCreateManualVoucherMutation,
  useCreateVendorVoucherMutation,
  useGetVoucherQuery,
  useLazyGetVoucherQuery,
  useGetVouchersQuery,
  useLazyGetVouchersQuery,
  usePostVoucherMutation,
  useLockVoucherMutation,
  useReverseVoucherMutation,
  useCancelVoucherMutation,

  // Voucher Approval Workflow (NEW)
  useApproveAndPostVoucherMutation,
  useRejectVoucherMutation,

  // Auto Vouchers
  useTriggerAutoVoucherMutation,
  useOrderConfirmedWebhookMutation,
  usePaymentReceivedWebhookMutation,

  // Purchase Webhooks
  usePurchaseCreatedWebhookMutation,
  usePurchasePaymentWebhookMutation,

  // Stock Movement Webhook
  useStockMovementWebhookMutation,

  // Reports
  useGetTrialBalanceQuery,
  useLazyGetTrialBalanceQuery,
  useGetProfitAndLossQuery,
  useLazyGetProfitAndLossQuery,
  useGetBalanceSheetQuery,
  useLazyGetBalanceSheetQuery,
  useGetLedgerQuery,
  useLazyGetLedgerQuery,
  useGetAccountLedgerQuery,
  useLazyGetAccountLedgerQuery,
  useGetVendorPayableReportQuery,
  useLazyGetVendorPayableReportQuery,
  useGetPrintProfileQuery,

  // Accounting Periods
  useCreateAccountingPeriodMutation,
  useCloseAccountingPeriodMutation,
  useGetAccountingPeriodsQuery,
  useLazyGetAccountingPeriodsQuery,

  // Audit Logs
  useGetAuditLogsQuery,
  useLazyGetAuditLogsQuery,

  // Reconciliation (NEW)
  useGetDriftReportQuery,
  useLazyGetDriftReportQuery,
  useGetOrphanedVouchersQuery,
  useLazyGetOrphanedVouchersQuery,
  useGetUnreversedRefundsQuery,
  useLazyGetUnreversedRefundsQuery,

  // Vendor Endpoints
  useGetVendorDashboardQuery,
  useLazyGetVendorDashboardQuery,
  useGetVendorSalesSummaryQuery,
  useLazyGetVendorSalesSummaryQuery,
  useGetVendorPayablesQuery,
  useLazyGetVendorPayablesQuery,
  useGetVendorCommissionsQuery,
  useLazyGetVendorCommissionsQuery,

  // Admin Endpoints
  useGetAdminDashboardQuery,
  useLazyGetAdminDashboardQuery,
  useGetAdminOverviewQuery,
  useLazyGetAdminOverviewQuery,
  useGetVendorPayablesDetailedQuery,
  useLazyGetVendorPayablesDetailedQuery,
  useGetSettlementsQuery,
  useLazyGetSettlementsQuery,

  // Utilities
  useGetAccountingStatisticsQuery,
  useLazyGetAccountingStatisticsQuery,
  useHealthCheckQuery,
} = accountingApi;