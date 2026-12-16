// src/features/courierHubApi.ts
//
// Admin endpoints for the Courier Integration Hub (Phase 1).
//
// Injected into the existing `courierApi` slice — one reducerPath, one cache,
// same pattern as `courierPricingRulesApi.ts`. Backend surface lives at
// `/api/courier/hub` and is admin/employee only.
//
// Capabilities come from the provider *adapter*, not from the
// `courier_providers` boolean columns, so this file never reads those.

import { courierApi, type ApiResponse, type Environment } from "./courierApi";

export type { Environment };

// ==================== TYPES ====================

export type CourierSyncType = "LOCATIONS" | "STORES";
export type CourierSyncStatus =
  | "RUNNING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED"
  | "PARTIAL";

export interface ProviderCapabilities {
  supportsLocationSync: boolean;
  supportsStoreSync: boolean;
  supportsLiveQuote: boolean;
  supportsPricingRules: boolean;
  supportsBooking: boolean;
  supportsTracking: boolean;
  supportsWebhook: boolean;
  supportsCancellation: boolean;
  supportsReturnShipment: boolean;
  locationSyncStrategy: "FULL_ONLY" | "FULL_AND_INCREMENTAL" | "NONE";
  locationPagination: "PAGE" | "CURSOR" | "NESTED_PARENT" | "NONE";
  locationIdentity: "STABLE_PROVIDER_ID" | "COMPOSITE_NAME_HIERARCHY" | "NONE";
}

export interface CapabilityEntry {
  slug: string;
  displayName: string;
  capabilities: ProviderCapabilities;
}

export type ActiveEnvironmentReason = "FORCED_BY_SERVER" | "SETTING" | "DEFAULT";

/** Read-only server state. `activeEnvironment` is what the live system uses
 *  for checkout quotes, stored-rate lookups, warehouse pickup mapping, booking
 *  and tracking. The admin "Viewing" switch never changes it. */
export interface CourierServerInfo {
  activeEnvironment: Environment;
  activeEnvironmentReason: ActiveEnvironmentReason;
  forcedByServer: boolean;
  /** Back-compat alias for activeEnvironment. */
  bookingEnvironment: Environment;
}

export type ReadinessKey = "server_flag" | "credentials" | "connection" | "mapping" | "pickup";

export interface ReadinessItem {
  key: ReadinessKey;
  ok: boolean;
  label: string;
  detail: string;
}

export interface ProductionReadiness {
  allowed: boolean;
  items: ReadinessItem[];
}

export interface ActiveEnvironmentState {
  environment: Environment;
  reason: ActiveEnvironmentReason;
  forcedByServer: boolean;
  /** Raw stored setting, for diagnostics only. */
  storedValue: string | null;
}

export interface ActiveEnvironmentAudit {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  oldData: { environment: Environment | null } | null;
  newData: { environment: Environment; reason?: string } | null;
  userId: string | null;
  createdAt: string;
}

/** GET /courier/hub/active-environment */
export interface ActiveEnvironmentView extends ActiveEnvironmentState {
  readiness: ProductionReadiness;
  audits: ActiveEnvironmentAudit[];
}

/** PUT /courier/hub/active-environment response payload. */
export interface SwitchActiveEnvironmentResult {
  state: ActiveEnvironmentState;
  changed: boolean;
  previousEnvironment: Environment | null;
  auditId: string | null;
  readiness: ProductionReadiness | null;
}

export interface CourierSyncRun {
  id: string;
  courierProviderId: string;
  syncType: CourierSyncType;
  status: CourierSyncStatus;
  initiatedBy?: string | null;
  environment: string;
  startedAt: string;
  completedAt?: string | null;
  totalFetched: number;
  totalCreated: number;
  totalUpdated: number;
  totalUnchanged: number;
  totalMatched?: number;
  totalNeedsReview?: number;
  totalUnmatched?: number;
  totalFailed: number;
  totalDeactivated: number;
  currentCheckpoint?: unknown;
  lastError?: string | null;
  resumable: boolean;
}

export interface CourierSyncBatch {
  id: string;
  syncRunId: string;
  batchNumber: number;
  status: "RUNNING" | "COMPLETED" | "FAILED";
  checkpointBefore?: unknown;
  checkpointAfter?: unknown;
  fetchedCount: number;
  processedCount: number;
  errorCount: number;
  errors?: Array<{ externalId: string; message: string }> | null;
  startedAt: string;
  completedAt?: string | null;
}

export interface CourierSyncRunDetail extends CourierSyncRun {
  batches: CourierSyncBatch[];
}

export interface CourierHubProvider {
  id: string;
  slug: string;
  name: string;
  displayName: string;
  /** R2 storage key (or full URL) for the provider logo; null when unset. */
  logo?: string | null;
  isActive: boolean;
  hasAdapter: boolean;
  capabilities: ProviderCapabilities | null;
  lastRun: CourierSyncRun | null;
  /** Latest COMPLETED run — the "last successful sync" timestamp. */
  lastCompletedRun?: CourierSyncRun | null;
  inventory: {
    total: number;
    present: number;
    absent: number;
    levels?: Partial<Record<"CITY" | "ZONE" | "AREA" | "THANA", number>>;
  };
}

// ==================== CONNECTION TEST + HISTORY ====================

export type ConnectionTrigger = "MANUAL_TEST" | "SYNC" | "BOOKING" | "QUOTE";
export type ConnectionStep = "TOKEN" | "READ_ONLY_CALL" | "HOST_CHECK";
export type ConnectionCategory =
  | "AUTH_FAILED"
  | "RATE_LIMITED"
  | "TIMEOUT"
  | "NETWORK"
  | "BAD_URL"
  | "SERVER_ERROR"
  | "SHAPE_MISMATCH"
  | "NOT_CONFIGURED"
  | "OK";

export interface ConnectionStepResult {
  step: ConnectionStep;
  ok: boolean;
  /** Reported but not executed (non-applicable token step, or step 2 after a
   *  failed token step). */
  skipped: boolean;
  category: ConnectionCategory;
  httpStatus: number | null;
  latencyMs: number | null;
  hostCalled: string | null;
  message: string;
}

export interface ConnectionTokenStatus {
  state: "issued" | "not_issued" | "not_applicable";
  expiresAt: string | null;
  reason: string | null;
}

export interface CourierConnectionTestResult {
  ok: boolean;
  message: string;
  provider: { id: string; slug: string; name: string; displayName: string };
  environment: Environment;
  credentialId: string | null;
  checkedAt: string;
  /** False while the additive history migration is unapplied. */
  historyRecorded: boolean;
  steps: ConnectionStepResult[];
  tokenStatus: ConnectionTokenStatus;
}

export interface CourierConnectionCheckRow {
  id: string;
  courierProviderId: string;
  environment: string;
  credentialId: string | null;
  checkedAt: string;
  trigger: ConnectionTrigger;
  step: ConnectionStep | null;
  ok: boolean;
  category: ConnectionCategory;
  httpStatus: number | null;
  latencyMs: number | null;
  hostCalled: string | null;
  message: string;
  adminUserId: string | null;
}

export interface CourierConnectionHistoryPage {
  rows: CourierConnectionCheckRow[];
  total: number;
  take: number;
  skip: number;
  historyAvailable: boolean;
}

export interface TestCourierConnectionRequest {
  providerId: string;
  environment: Environment;
  credentialId?: string | null;
  /** Required by the backend for PRODUCTION; mirrors the confirm modal. */
  confirmProduction?: boolean;
}

export interface CourierConnectionHistoryRequest {
  providerId: string;
  environment: Environment;
  take?: number;
  skip?: number;
}

export interface ProviderLocation {
  id: string;
  courierProviderId: string;
  externalId: string;
  externalParentId?: string | null;
  level: string;
  name: string;
  nameLocal?: string | null;
  cityExternalId?: string | null;
  zoneExternalId?: string | null;
  areaExternalId?: string | null;
  cityName?: string | null;
  zoneName?: string | null;
  areaName?: string | null;
  providerCode?: string | null;
  homeDeliveryAvailable: boolean;
  pickupAvailable: boolean;
  isPresent: boolean;
  deactivatedAt?: string | null;
  lastSeenAt: string;
  lastSyncRunId?: string | null;
}

export interface ProviderLocationsPage {
  rows: ProviderLocation[];
  total: number;
  take: number;
  skip: number;
}

export interface LegacyMapping {
  id: string;
  courierProviderId: string;
  locationId: string;
  courierAreaName: string;
  courierCityName?: string | null;
  courierZoneName?: string | null;
  homeDeliveryAvailable: boolean;
  pickupAvailable: boolean;
  lastSyncedAt: string;
  legacyUnverified: boolean;
}

export interface HubDataQuality {
  legacyMappings: LegacyMapping[];
  duplicateRuleGroups: number;
  totalRules: number;
}

export interface ListProviderLocationsRequest {
  providerId: string;
  environment: Environment;
  isPresent?: boolean;
  level?: string;
  q?: string;
  /** "yes" = only units covered by a saved mapping; "no" = unmapped units. */
  mapped?: "yes" | "no";
  take?: number;
  skip?: number;
}

/** Stored-state catalogue overview (no provider calls). */
export interface CatalogueSummary {
  providerId: string;
  environment: Environment;
  total: number;
  present: number;
  absent: number;
  byLevel: Partial<Record<"CITY" | "ZONE" | "AREA" | "THANA", number>>;
  mappings: number;
  mappedUnits: number;
  lastCompletedRun: CourierSyncRun | null;
  completenessNote: string;
}

export interface ListSyncRunsRequest {
  providerId?: string;
  status?: CourierSyncStatus;
  take?: number;
}

/** Cities available as a sync filter. SYNCED means the catalogue already
 *  holds city rows; PROVIDER means one read-only city request was spent. */
export interface SyncCityOption {
  id: number;
  name: string;
}

export interface ProviderCityOptions {
  source: "SYNCED" | "PROVIDER" | "UNSUPPORTED";
  cities: SyncCityOption[];
}

// ==================== MAPPING TYPES ====================

export type MappingMatchStatus = "AUTO" | "NEEDS_REVIEW" | "UNMATCHED" | "ALREADY_MAPPED";
export type MappingMatchMethod = "EXACT" | "ALIAS" | "NONE";

/** One mapping unit: a Pathao zone (grouped areas) or a RedX thana row. */
export interface MappingUnit {
  key: string;
  name: string;
  cityExternalId: string | null;
  cityName: string | null;
  zoneExternalId: string | null;
  zoneName: string | null;
  areaId: string;
  areaName: string;
  /** True when areaId is a deterministic stand-in for a whole zone. */
  representative: boolean;
  memberCount: number;
  homeDeliveryAvailable: boolean;
  pickupAvailable: boolean;
}

export interface MappingCandidate {
  id: string;
  name: string;
  parentDistrictId: string;
  parentDistrictName: string;
}

export interface MappingDecision {
  status: MappingMatchStatus;
  method: MappingMatchMethod;
  reason: string;
  masterLocationId: string | null;
  candidates: MappingCandidate[];
}

export interface MappingPreviewRow {
  unit: MappingUnit;
  decision: MappingDecision;
  existingMappingId: string | null;
}

export interface MappingStats {
  total: number;
  auto: number;
  needsReview: number;
  unmatched: number;
  alreadyMapped: number;
  masterThanas: number;
}

export interface MappingPreview {
  providerId: string;
  environment: Environment;
  stats: MappingStats;
  rows: MappingPreviewRow[];
}

export interface ApplyMappingsResult {
  providerId: string;
  environment: Environment;
  preview: MappingStats;
  created: number;
  skipped: number;
  createdRows: Array<{ id: string; locationId: string; unitKey: string }>;
}

export interface CourierMappingRow {
  id: string;
  courierProviderId: string;
  environment: Environment;
  locationId: string;
  locationName: string | null;
  districtName: string | null;
  courierCityId?: string | null;
  courierZoneId?: string | null;
  courierAreaId: string;
  courierCityName?: string | null;
  courierZoneName?: string | null;
  courierAreaName?: string | null;
  homeDeliveryAvailable: boolean;
  pickupAvailable: boolean;
  legacyUnverified: boolean;
  isActive: boolean;
  lastSyncedAt: string;
}

export interface MappingsPage {
  rows: CourierMappingRow[];
  total: number;
  take: number;
  skip: number;
}

export interface MasterLocationOption {
  id: string;
  name: string;
  districtId: string;
  districtName: string | null;
}

// ==================== RATE LIMITS ====================

/** The three limits an admin can set per (provider, environment). */
export interface CourierRateLimitSettings {
  maxRequestsPerMinute: number;
  minGapMs: number;
  maxConcurrent: number;
}

/** Settings + live limiter state (read-only counters, live cooldown). */
export interface CourierRateLimitView extends CourierRateLimitSettings {
  providerId: string;
  slug: string;
  displayName: string;
  logo?: string | null;
  environment: Environment;
  /** True when no admin-set row exists yet (placeholder defaults apply). */
  usingDefaults: boolean;
  requestsLastMinute: number;
  inFlight: number;
  queued: number;
  effectiveMinGapMs: number;
  gapMultiplier: number;
  cooldownUntil: string | null;
  cooldownMsRemaining: number;
}

export interface UpdateCourierRateLimitsRequest extends CourierRateLimitSettings {
  providerId: string;
  environment: Environment;
}

export interface ListMappingsRequest {
  providerId: string;
  environment: Environment;
  q?: string;
  isActive?: boolean;
  legacyUnverified?: boolean;
  take?: number;
  skip?: number;
}

export interface MappingHistoryEntry {
  id: string;
  action: string;
  entity: string;
  entityId: string;
  oldData?: unknown;
  newData?: unknown;
  userId?: string | null;
  ipAddress?: string | null;
  createdAt: string;
}

export interface BulkDeleteResult {
  bulkOperationId: string;
  environment: Environment;
  requested: number;
  deleted: number;
  skipped: number;
  errors: number;
  results: Array<{ id: string; status: "deleted" | "skipped" | "error"; message?: string }>;
}

// ==================== MASTER LOCATION DIRECTORY ====================

export type MappingCellStatus =
  | "NOT_MAPPED"
  | "AUTO_CANDIDATE"
  | "NEEDS_REVIEW"
  | "MANUALLY_MAPPED"
  | "VERIFIED"
  | "DISABLED"
  | "CONFLICT";

export interface DirectoryProvider {
  id: string;
  slug: string;
  name: string;
}

export interface DirectoryRow {
  id: string;
  name: string;
  externalCode: string | null;
  districtId: string;
  districtName: string;
  overall: MappingCellStatus;
  mappedProviders: number;
  cells: Record<string, MappingCellStatus>;
  lastMappingAt: string | null;
  updatedAt: string | null;
}

export interface MappingDirectory {
  environment: Environment;
  providers: DirectoryProvider[];
  providerIds: string[];
  districts: Array<{ id: string; name: string }>;
  rows: DirectoryRow[];
  total: number;
  page: number;
  take: number;
  stats: {
    total: number;
    notMapped: number;
    autoCandidate: number;
    needsReview: number;
    conflict: number;
    inProgress: number;
  };
}

export interface DirectoryMappingEntry {
  id: string;
  environment: Environment;
  courierAreaId: string;
  courierZoneId?: string | null;
  courierCityId?: string | null;
  courierAreaName?: string | null;
  courierZoneName?: string | null;
  courierCityName?: string | null;
  homeDeliveryAvailable: boolean;
  pickupAvailable: boolean;
  isActive: boolean;
  legacyUnverified: boolean;
  lastSyncedAt: string;
  rawData?: unknown;
}

export interface DirectoryCandidateUnit {
  unit: MappingUnit;
  decision: MappingDecision;
  existingMappingId: string | null;
  pointsHere: boolean;
}

export interface DirectoryDetailProvider extends DirectoryProvider {
  status: MappingCellStatus;
  mappings: DirectoryMappingEntry[];
  candidates: DirectoryCandidateUnit[];
  mappingCount: number;
}

export interface MappingDirectoryDetail {
  location: {
    id: string;
    name: string;
    externalCode: string | null;
    districtId: string | null;
    districtName: string | null;
    updatedAt: string | null;
  };
  environment: Environment;
  providers: DirectoryDetailProvider[];
  history: MappingHistoryEntry[];
}

export interface BulkApplyItemResult {
  unitKey: string;
  locationId: string;
  status: "created" | "skipped" | "error";
  message?: string;
  mappingId?: string;
}

export interface BulkApplyResult {
  providerId: string;
  environment: Environment;
  bulkOperationId: string;
  requested: number;
  created: number;
  skipped: number;
  errors: number;
  results: BulkApplyItemResult[];
}

export interface DirectoryQuery {
  environment: Environment;
  q?: string;
  districtId?: string;
  providerId?: string;
  status?: string;
  page?: number;
  take?: number;
}

export interface ExportCatalogueRequest {
  providerId: string; // provider id or "all"
  environment: Environment;
  scope?: "locations" | "mappings" | "all";
  q?: string;
  level?: string;
  isPresent?: boolean;
  mapped?: "yes" | "no";
  ids?: string[];
}

// ==================== ENDPOINTS ====================

export const courierHubApi = courierApi
  .enhanceEndpoints({
    addTagTypes: [
      "CourierHubProviders",
      "CourierSyncRuns",
      "CourierSyncRun",
      "CourierProviderLocations",
      "CourierDataQuality",
      "CourierMappings",
      "CourierDirectory",
      "CourierConnectionChecks",
      "CourierRateLimits",
      "CourierServerInfo",
      "CourierActiveEnvironment",
    ],
  })
  .injectEndpoints({
    endpoints: (builder) => ({
      /** Declared adapter capabilities — the UI's source of truth. */
      getCourierCapabilities: builder.query<ApiResponse<CapabilityEntry[]>, void>({
        query: () => ({ url: "/courier/hub/capabilities", method: "GET" }),
      }),

      /** Resolved live environment + why (server-owned, read-only). */
      getCourierServerInfo: builder.query<ApiResponse<CourierServerInfo>, void>({
        query: () => ({ url: "/courier/hub/server-info", method: "GET" }),
        providesTags: ["CourierServerInfo"],
      }),

      /** Active environment state, PRODUCTION readiness and the audit trail. */
      getCourierActiveEnvironment: builder.query<ApiResponse<ActiveEnvironmentView>, void>({
        query: () => ({ url: "/courier/hub/active-environment", method: "GET" }),
        providesTags: ["CourierActiveEnvironment", "CourierServerInfo"],
      }),

      /** ADMIN only. PRODUCTION needs confirmPhrase === "PRODUCTION" and a
       *  passing readiness checklist; switching to SANDBOX needs neither. */
      switchCourierActiveEnvironment: builder.mutation<
        ApiResponse<SwitchActiveEnvironmentResult>,
        { environment: Environment; confirmPhrase?: string }
      >({
        query: (body) => ({ url: "/courier/hub/active-environment", method: "PUT", body }),
        invalidatesTags: ["CourierActiveEnvironment", "CourierServerInfo"],
      }),

      /** Providers with adapter capabilities, last run and inventory counts. */
      getCourierHubProviders: builder.query<ApiResponse<CourierHubProvider[]>, Environment>({
        query: (environment) => ({
          url: "/courier/hub/providers",
          method: "GET",
          params: { environment },
        }),
        providesTags: [{ type: "CourierHubProviders", id: "LIST" }],
      }),

      /**
       * Read-only connection probe: Pathao token + city list, RedX area list,
       * Steadfast balance. It never creates an order, booking or pickup.
       * PRODUCTION needs confirmProduction (the confirm modal's acknowledgement).
       */
      testCourierConnection: builder.mutation<
        ApiResponse<CourierConnectionTestResult>,
        TestCourierConnectionRequest
      >({
        query: (body) => ({
          url: "/courier/hub/connection-checks/test",
          method: "POST",
          body,
        }),
        invalidatesTags: (result, error, arg) => [
          { type: "CourierConnectionChecks", id: arg.providerId },
        ],
      }),

      /** Append-only history for one provider + environment, newest first. */
      getCourierConnectionChecks: builder.query<
        ApiResponse<CourierConnectionHistoryPage>,
        CourierConnectionHistoryRequest
      >({
        query: (params) => ({
          url: "/courier/hub/connection-checks",
          method: "GET",
          params: { take: 50, ...params },
        }),
        providesTags: (result, error, arg) => [
          { type: "CourierConnectionChecks", id: arg.providerId },
        ],
      }),

      /** Start a location sync. 202 — the run continues in the background.
       *  cityIds is optional: omit it for the full catalogue. */
      startCourierSync: builder.mutation<
        ApiResponse<CourierSyncRun>,
        { provider: string; environment: Environment; cityIds?: number[] }
      >({
        query: ({ provider, environment, cityIds }) => ({
          url: `/courier/hub/providers/${encodeURIComponent(provider)}/sync`,
          method: "POST",
          body: {
            syncType: "LOCATIONS",
            environment,
            ...(cityIds?.length ? { cityIds } : {}),
          },
        }),
        invalidatesTags: [
          { type: "CourierHubProviders", id: "LIST" },
          { type: "CourierSyncRuns", id: "LIST" },
        ],
      }),

      /** Read-only city list for the sync filter (synced catalogue first). */
      getCourierProviderCities: builder.query<
        ApiResponse<ProviderCityOptions>,
        { providerId: string; environment: Environment }
      >({
        query: ({ providerId, environment }) => ({
          url: `/courier/hub/providers/${encodeURIComponent(providerId)}/cities`,
          method: "GET",
          params: { environment },
        }),
        providesTags: [{ type: "CourierProviderLocations", id: "LIST" }],
      }),

      getCourierSyncRuns: builder.query<
        ApiResponse<CourierSyncRun[]>,
        ListSyncRunsRequest | void
      >({
        query: (params) => ({
          url: "/courier/hub/sync-runs",
          method: "GET",
          params: params || undefined,
        }),
        providesTags: [{ type: "CourierSyncRuns", id: "LIST" }],
      }),

      getCourierSyncRun: builder.query<ApiResponse<CourierSyncRunDetail>, string>({
        query: (runId) => ({
          url: `/courier/hub/sync-runs/${encodeURIComponent(runId)}`,
          method: "GET",
        }),
        providesTags: (result, error, runId) => [{ type: "CourierSyncRun", id: runId }],
      }),

      /** Resume from the last committed checkpoint (same as retry-failed). */
      resumeCourierSyncRun: builder.mutation<
        ApiResponse<CourierSyncRun>,
        { runId: string; environment: Environment }
      >({
        query: ({ runId, environment }) => ({
          url: `/courier/hub/sync-runs/${encodeURIComponent(runId)}/resume`,
          method: "POST",
          body: { environment },
        }),
        invalidatesTags: (result, error, { runId }) => [
          { type: "CourierSyncRun", id: runId },
          { type: "CourierSyncRuns", id: "LIST" },
          { type: "CourierHubProviders", id: "LIST" },
        ],
      }),

      retryFailedCourierSyncRun: builder.mutation<
        ApiResponse<CourierSyncRun>,
        { runId: string; environment: Environment }
      >({
        query: ({ runId, environment }) => ({
          url: `/courier/hub/sync-runs/${encodeURIComponent(runId)}/retry-failed`,
          method: "POST",
          body: { environment },
        }),
        invalidatesTags: (result, error, { runId }) => [
          { type: "CourierSyncRun", id: runId },
          { type: "CourierSyncRuns", id: "LIST" },
          { type: "CourierHubProviders", id: "LIST" },
        ],
      }),

      cancelCourierSyncRun: builder.mutation<
        ApiResponse<CourierSyncRun>,
        { runId: string; environment: Environment }
      >({
        query: ({ runId, environment }) => ({
          url: `/courier/hub/sync-runs/${encodeURIComponent(runId)}/cancel`,
          method: "POST",
          body: { environment },
        }),
        invalidatesTags: (result, error, { runId }) => [
          { type: "CourierSyncRun", id: runId },
          { type: "CourierSyncRuns", id: "LIST" },
          { type: "CourierHubProviders", id: "LIST" },
        ],
      }),

      /** Raw provider locations as fetched from the provider — mapped or not. */
      getCourierProviderLocations: builder.query<
        ApiResponse<ProviderLocationsPage>,
        ListProviderLocationsRequest
      >({
        query: (params) => ({
          url: "/courier/hub/provider-locations",
          method: "GET",
          params,
        }),
        providesTags: [{ type: "CourierProviderLocations", id: "LIST" }],
      }),

      /** Legacy mappings + duplicate pricing-rule groups (D2/D4 reporting). */
      getCourierHubDataQuality: builder.query<ApiResponse<HubDataQuality>, Environment>({
        query: (environment) => ({
          url: "/courier/hub/data-quality",
          method: "GET",
          params: { environment },
        }),
        providesTags: [{ type: "CourierDataQuality", id: "LIST" }],
      }),

      // ── location mapping: dry-run first, AUTO-only writes ──────────────────

      /** Dry-run: decisions for every provider unit. Writes nothing. */
      getMappingPreview: builder.query<
        ApiResponse<MappingPreview>,
        { providerId: string; environment: Environment }
      >({
        query: (params) => ({
          url: "/courier/hub/mappings/preview",
          method: "GET",
          params,
        }),
        providesTags: [{ type: "CourierMappings", id: "PREVIEW" }],
      }),

      /** Inserts AUTO decisions only; never updates or deletes. Idempotent. */
      applyMappings: builder.mutation<
        ApiResponse<ApplyMappingsResult>,
        { providerId: string; environment: Environment }
      >({
        query: (body) => ({ url: "/courier/hub/mappings/apply", method: "POST", body }),
        invalidatesTags: [
          { type: "CourierMappings", id: "PREVIEW" },
          { type: "CourierMappings", id: "LIST" },
          { type: "CourierDataQuality", id: "LIST" },
        ],
      }),

      /** Saves a reviewed NEEDS_REVIEW / UNMATCHED unit to a chosen master thana. */
      createReviewedMapping: builder.mutation<
        ApiResponse<unknown>,
        { providerId: string; environment: Environment; unitKey: string; locationId: string }
      >({
        query: (body) => ({ url: "/courier/hub/mappings/review", method: "POST", body }),
        invalidatesTags: [
          { type: "CourierMappings", id: "PREVIEW" },
          { type: "CourierMappings", id: "LIST" },
        ],
      }),

      getMappings: builder.query<ApiResponse<MappingsPage>, ListMappingsRequest>({
        query: (params) => ({
          url: "/courier/hub/mappings",
          method: "GET",
          params,
        }),
        providesTags: [{ type: "CourierMappings", id: "LIST" }],
      }),

      /** Re-point an existing mapping at another THANA (no delete). */
      updateMappingLocation: builder.mutation<
        ApiResponse<unknown>,
        { mappingId: string; locationId: string; environment: Environment }
      >({
        query: ({ mappingId, locationId, environment }) => ({
          url: `/courier/hub/mappings/${encodeURIComponent(mappingId)}`,
          method: "PATCH",
          body: { locationId, environment },
        }),
        invalidatesTags: [
          { type: "CourierMappings", id: "PREVIEW" },
          { type: "CourierMappings", id: "LIST" },
        ],
      }),

      /** Master THANA search for the mapping picker. */
      getMasterLocations: builder.query<
        ApiResponse<MasterLocationOption[]>,
        { q?: string; take?: number } | void
      >({
        query: (params) => ({
          url: "/courier/hub/mappings/locations",
          method: "GET",
          params: params || undefined,
        }),
        providesTags: [{ type: "CourierMappings", id: "MASTER" }],
      }),

      /** Stored-state catalogue overview for one provider + environment. */
      getCourierCatalogueSummary: builder.query<
        ApiResponse<CatalogueSummary>,
        { providerId: string; environment: Environment }
      >({
        query: (params) => ({
          url: "/courier/hub/catalogue-summary",
          method: "GET",
          params,
        }),
        providesTags: [{ type: "CourierProviderLocations", id: "SUMMARY" }],
      }),

      /** Server-side .xlsx export (catalogue + mappings). Returns a Blob. */
      exportCourierCatalogue: builder.mutation<Blob, ExportCatalogueRequest>({
        query: (params) => ({
          url: "/courier/hub/export",
          method: "GET",
          params: {
            ...params,
            isPresent: params.isPresent === undefined ? undefined : params.isPresent ? "true" : "false",
            ids: params.ids?.length ? params.ids.join(",") : undefined,
          },
          responseHandler: (response: Response) => response.blob(),
        }),
      }),

      /** Dry-run mapping decisions as .xlsx. Returns a Blob. */
      exportMappingPreview: builder.mutation<
        Blob,
        { providerId: string; environment: Environment }
      >({
        query: (params) => ({
          url: "/courier/hub/mappings/preview-export",
          method: "GET",
          params,
          responseHandler: (response: Response) => response.blob(),
        }),
      }),

      /** Edit a mapping: re-point thana and/or set isActive / legacyUnverified. */
      updateCourierMapping: builder.mutation<
        ApiResponse<unknown>,
        {
          mappingId: string;
          environment: Environment;
          locationId?: string;
          isActive?: boolean;
          legacyUnverified?: boolean;
          reason?: string;
        }
      >({
        query: ({ mappingId, ...body }) => ({
          url: `/courier/hub/mappings/${encodeURIComponent(mappingId)}`,
          method: "PATCH",
          body,
        }),
        invalidatesTags: [
          { type: "CourierMappings", id: "PREVIEW" },
          { type: "CourierMappings", id: "LIST" },
        ],
      }),

      /** Hard delete with mandatory server-side audit snapshot. */
      deleteCourierMapping: builder.mutation<
        ApiResponse<{ id: string; deleted: boolean }>,
        { mappingId: string; environment: Environment; confirm?: boolean; confirmPhrase?: string; reason?: string }
      >({
        query: ({ mappingId, ...body }) => ({
          url: `/courier/hub/mappings/${encodeURIComponent(mappingId)}`,
          method: "DELETE",
          body,
        }),
        invalidatesTags: [
          { type: "CourierMappings", id: "PREVIEW" },
          { type: "CourierMappings", id: "LIST" },
          { type: "CourierDataQuality", id: "LIST" },
        ],
      }),

      /** Bulk delete; per-record audit rows share one bulkOperationId. */
      bulkDeleteCourierMappings: builder.mutation<
        ApiResponse<BulkDeleteResult>,
        { ids: string[]; environment: Environment; confirm?: boolean; confirmPhrase?: string; reason?: string }
      >({
        query: (body) => ({ url: "/courier/hub/mappings/bulk-delete", method: "POST", body }),
        invalidatesTags: [
          { type: "CourierMappings", id: "PREVIEW" },
          { type: "CourierMappings", id: "LIST" },
          { type: "CourierDataQuality", id: "LIST" },
        ],
      }),

      /** Audit-log history for one mapping. */
      getCourierMappingHistory: builder.query<
        ApiResponse<{ rows: MappingHistoryEntry[] }>,
        { mappingId: string }
      >({
        query: ({ mappingId }) => ({
          url: `/courier/hub/mappings/${encodeURIComponent(mappingId)}/history`,
          method: "GET",
        }),
      }),

      // ── master location directory ─────────────────────────────────────────

      /** Master-location-first directory: one row per eligible THANA with a
       *  per-provider mapping status cell. Server-side search/filters/page. */
      getMappingDirectory: builder.query<ApiResponse<MappingDirectory>, DirectoryQuery>({
        query: (params) => ({
          url: "/courier/hub/mappings/directory",
          method: "GET",
          params: {
            environment: params.environment,
            q: params.q || undefined,
            districtId: params.districtId || undefined,
            providerId: params.providerId || undefined,
            status: params.status || undefined,
            page: params.page,
            take: params.take,
          },
        }),
        providesTags: [{ type: "CourierDirectory", id: "LIST" }],
      }),

      /** One master location: per-provider mappings, candidate provider units
       *  and the audit history of its mapping rows. */
      getMappingDirectoryDetail: builder.query<
        ApiResponse<MappingDirectoryDetail>,
        { locationId: string; environment: Environment }
      >({
        query: ({ locationId, environment }) => ({
          url: `/courier/hub/mappings/directory/${encodeURIComponent(locationId)}`,
          method: "GET",
          params: { environment },
        }),
      }),

      /** Explicit (unitKey → locationId) pairs for one provider+environment.
       *  Per-row results; partial success is expected and reported. */
      bulkApplyMappings: builder.mutation<
        ApiResponse<BulkApplyResult>,
        {
          providerId: string;
          environment: Environment;
          items: Array<{ unitKey: string; locationId: string }>;
          reason?: string;
        }
      >({
        query: (body) => ({ url: "/courier/hub/mappings/bulk-apply", method: "POST", body }),
        invalidatesTags: [
          { type: "CourierDirectory", id: "LIST" },
          { type: "CourierMappings", id: "PREVIEW" },
          { type: "CourierMappings", id: "LIST" },
          { type: "CourierDataQuality", id: "LIST" },
        ],
      }),

      // ── per-provider rate limits ───────────────────────────────────────────

      /** Settings + live limiter state for every provider in one environment. */
      getCourierRateLimits: builder.query<ApiResponse<CourierRateLimitView[]>, Environment>({
        query: (environment) => ({
          url: "/courier/hub/rate-limits",
          method: "GET",
          params: { environment },
        }),
        providesTags: [{ type: "CourierRateLimits", id: "LIST" }],
      }),

      /** ADMIN only on the server; takes effect immediately, no restart. */
      updateCourierRateLimits: builder.mutation<
        ApiResponse<CourierRateLimitView>,
        UpdateCourierRateLimitsRequest
      >({
        query: ({ providerId, environment, ...body }) => ({
          url: `/courier/hub/rate-limits/${encodeURIComponent(providerId)}`,
          method: "PUT",
          body: { ...body, environment },
        }),
        invalidatesTags: [{ type: "CourierRateLimits", id: "LIST" }],
      }),
    }),
  });

export const {
  useGetCourierCapabilitiesQuery,
  useGetCourierServerInfoQuery,
  useGetCourierActiveEnvironmentQuery,
  useSwitchCourierActiveEnvironmentMutation,
  useGetCourierHubProvidersQuery,
  useTestCourierConnectionMutation,
  useGetCourierConnectionChecksQuery,
  useStartCourierSyncMutation,
  useGetCourierProviderCitiesQuery,
  useGetCourierSyncRunsQuery,
  useGetCourierSyncRunQuery,
  useResumeCourierSyncRunMutation,
  useRetryFailedCourierSyncRunMutation,
  useCancelCourierSyncRunMutation,
  useGetCourierProviderLocationsQuery,
  useGetCourierHubDataQualityQuery,
  useGetMappingPreviewQuery,
  useApplyMappingsMutation,
  useCreateReviewedMappingMutation,
  useGetMappingsQuery,
  useUpdateMappingLocationMutation,
  useGetMasterLocationsQuery,
  useGetCourierCatalogueSummaryQuery,
  useExportCourierCatalogueMutation,
  useExportMappingPreviewMutation,
  useUpdateCourierMappingMutation,
  useDeleteCourierMappingMutation,
  useBulkDeleteCourierMappingsMutation,
  useGetCourierMappingHistoryQuery,
  useGetMappingDirectoryQuery,
  useLazyGetMappingDirectoryQuery,
  useGetMappingDirectoryDetailQuery,
  useBulkApplyMappingsMutation,
  useGetCourierRateLimitsQuery,
  useUpdateCourierRateLimitsMutation,
} = courierHubApi;

export default courierHubApi;
