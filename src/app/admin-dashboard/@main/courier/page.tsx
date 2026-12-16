// app/admin-dashboard/@main/courier/page.tsx
"use client";

import { useState, useEffect } from "react";
import {
  AlertTriangle, ArrowRight, BarChart3, Building2, CheckCircle2, DollarSign, Info,
  PencilLine, Plus, Power, ShieldAlert, Trash2, Truck,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Badge, Button, Card, EmptyState, Field, Modal, Notice, PageTabs,
  Pager, Skeleton, Toggle, cx, inputCls,
  tableCls, tdCls, thCls,
} from "@/components/payouts/ui";
import { CourierShell } from "@/components/courier/CourierShell";
import { CourierProviderBrand } from "@/components/courier/CourierProviderLogo";
import { useCourierEnvironment } from "@/components/courier/CourierEnvironment";
import { RateLimitsPanel } from "@/components/courier/hub/RateLimitsPanel";
import { useGetCourierProvidersQuery } from "@/features/courierApi";
import {
  useGetPricingRulesQuery,
  useCreatePricingRuleMutation,
  useUpdatePricingRuleMutation,
  useTogglePricingRuleMutation,
  useDeletePricingRuleMutation,
  type CourierPricingRule,
  type CreatePricingRuleRequest,
  type UpdatePricingRuleRequest,
} from "@/features/courierPricingRulesApi";
import { useGetLeafLocationsQuery } from "@/features/locationApi";
import {
  useGetCourierActiveEnvironmentQuery,
  useSwitchCourierActiveEnvironmentMutation,
} from "@/features/courierHubApi";

const AUTH_LABELS: Record<string, string> = {
  API_KEY: "API key",
  OAUTH2: "OAuth 2.0",
  BEARER: "Bearer token",
  BASIC: "Basic auth",
};

export default function CourierAdminPage() {
  const [activeTab, setActiveTab] = useState("overview");

  return (
    <CourierShell
      activeTab="providers"
      title="Courier Providers"
      description="See which courier providers are switched on, their priority and base URLs, and the delivery pricing rules that apply."
    >
      <PageTabs
        active={activeTab}
        onChange={setActiveTab}
        items={[
          { key: "overview", label: "Overview", icon: <BarChart3 /> },
          { key: "pricing", label: "Pricing Rules", icon: <DollarSign /> },
        ]}
      />

      {activeTab === "overview" && <CourierOverview />}
      {activeTab === "pricing" && <PricingRulesManagement />}
    </CourierShell>
  );
}

// ==================== OVERVIEW TAB ====================
function CourierOverview() {
  const { environment } = useCourierEnvironment();
  const { data: providersData, isLoading } = useGetCourierProvidersQuery({
    includeCredentials: true,
  });
  const providers = providersData?.data || [];

  const activeProviders = providers.filter((p) => p.isActive).length;
  const totalProviders = providers.length;
  const totalOrders = providers.reduce(
    (sum, p) => sum + (p._count?.courier_orders || 0),
    0
  );
  const totalServiceableAreas = providers.reduce(
    (sum, p) => sum + (p._count?.courier_serviceable_areas || 0),
    0
  );

  if (isLoading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading courier providers">
        <ActiveEnvironmentCard />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="animate-pulse rounded-lg border border-slate-200 bg-white p-3.5">
              <div className="h-2.5 w-20 rounded bg-slate-200" />
              <div className="mt-2 h-6 w-12 rounded bg-slate-200" />
            </div>
          ))}
        </div>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="animate-pulse rounded-lg border border-slate-200 bg-white p-4">
              <div className="h-24 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ActiveEnvironmentCard />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-500">Active Providers</p>
          <p className="mt-1 text-[22px] font-semibold tracking-tight text-slate-900 tabular-nums">
            {activeProviders}/{totalProviders}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {totalProviders > 0 ? ((activeProviders / totalProviders) * 100).toFixed(0) : 0}% operational
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-500">Total Orders</p>
          <p className="mt-1 text-[22px] font-semibold tracking-tight text-slate-900 tabular-nums">
            {totalOrders.toLocaleString()}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">All-time deliveries</p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-500">Serviceable Areas</p>
          <p className="mt-1 text-[22px] font-semibold tracking-tight text-slate-900 tabular-nums">
            {totalServiceableAreas}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Mapped locations</p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-500">Coverage Rate</p>
          <p className="mt-1 text-[22px] font-semibold tracking-tight text-slate-900 tabular-nums">
            {totalProviders > 0
              ? ((totalServiceableAreas / (totalProviders * 100)) * 100).toFixed(0)
              : 0}
            %
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Platform coverage</p>
        </Card>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[14px] font-semibold text-slate-800">Courier Providers</h2>
          <Link href={`/admin-dashboard/courier/credentials?env=${environment}`}>
            <Button size="sm" variant="secondary">Manage All</Button>
          </Link>
        </div>

        {providers.length === 0 ? (
          <EmptyState
            icon={<Truck />}
            title="No courier providers"
            body="Get started by adding your first courier provider to enable deliveries."
            action={
              <Link href="/admin-dashboard/courier/credentials">
                <Button size="sm"><Plus className="h-3.5 w-3.5" /> Add Provider</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {providers.map((provider) => {
              const envCredentials =
                provider.courier_credentials?.filter((c) => c.environment === environment) ?? [];
              const envLabel = environment === "PRODUCTION" ? "Production" : "Sandbox";
              return (
              <Card key={provider.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <CourierProviderBrand
                      name={provider.name}
                      displayName={provider.displayName}
                      logo={provider.logo}
                      size={36}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-slate-800">
                        {provider.displayName || provider.name}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {provider.description || "No description"}
                      </p>
                    </div>
                  </div>
                  <Badge tone={provider.isActive ? "green" : "slate"} dot>
                    {provider.isActive ? "Active" : "Inactive"}
                  </Badge>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-slate-400">Orders</p>
                    <p className="text-[16px] font-semibold tabular-nums text-slate-800">
                      {provider._count?.courier_orders || 0}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-slate-400">Areas</p>
                    <p className="text-[16px] font-semibold tabular-nums text-slate-800">
                      {provider._count?.courier_serviceable_areas || 0}
                    </p>
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                  <Badge tone={envCredentials.length ? "green" : "amber"} dot>
                    {envCredentials.length
                      ? `${envLabel} credentials saved`
                      : `No ${envLabel.toLowerCase()} credentials`}
                  </Badge>
                  <Badge tone="blue">{AUTH_LABELS[provider.authType] ?? provider.authType}</Badge>
                  <Badge tone="slate">Priority {provider.priority ?? 0}</Badge>
                </div>

                <div className="mt-2 space-y-0.5 border-t border-slate-100 pt-2 text-[10px] text-slate-500">
                  <p className="truncate">
                    Production URL: <span className="font-mono">{provider.productionBaseUrl || "not set"}</span>
                  </p>
                  <p className="truncate">
                    Sandbox URL: <span className="font-mono">{provider.sandboxBaseUrl || "not set"}</span>
                  </p>
                </div>

                <div className="mt-3 border-t border-slate-100 pt-3">
                  <Link href={`/admin-dashboard/courier/credentials?env=${environment}`} className="block">
                    <Button size="sm" variant="secondary" className="w-full">Configure</Button>
                  </Link>
                </div>
              </Card>
              );
            })}
          </div>
        )}
      </div>

      <RateLimitsPanel />
    </div>
  );
}

// ==================== ACTIVE ENVIRONMENT ====================

const ACTIVE_REASON_TEXT: Record<string, string> = {
  FORCED_BY_SERVER: "Locked to Sandbox by the server flag COURIER_BOOKING_ENV=sandbox",
  SETTING: "Set by an admin and stored in the database",
  DEFAULT: "No stored setting — the safe default is Sandbox",
};

function ActiveEnvironmentCard() {
  const { data, isLoading } = useGetCourierActiveEnvironmentQuery();
  const [switchEnvironment, { isLoading: switching }] = useSwitchCourierActiveEnvironmentMutation();
  const [productionOpen, setProductionOpen] = useState(false);
  const [phrase, setPhrase] = useState("");

  const view = data?.data;
  const live = view?.environment;
  const liveProduction = live === "PRODUCTION";
  const readiness = view?.readiness;
  const audits = view?.audits ?? [];
  const forced = view?.forcedByServer === true;
  const label = (env: "SANDBOX" | "PRODUCTION") => (env === "PRODUCTION" ? "Production" : "Sandbox");

  const runSwitch = async (environment: "SANDBOX" | "PRODUCTION", confirmPhrase?: string) => {
    try {
      const result = await switchEnvironment({
        environment,
        ...(confirmPhrase ? { confirmPhrase } : {}),
      }).unwrap();
      if (result?.data?.changed) {
        toast.success(`The live system now uses ${label(environment)}`);
      } else {
        toast.message(`The live system already uses ${label(environment)}`);
      }
      setProductionOpen(false);
      setPhrase("");
    } catch (error: any) {
      toast.error("Could not change the live environment", {
        description: error?.data?.message || "Please try again",
      });
    }
  };

  const checklist = readiness?.items ?? [];

  return (
    <>
      <Card
        title="Active environment"
        subtitle="The one environment that drives checkout quotes, stored rates, warehouse pickup lookup, booking and tracking. The Viewing switch above never changes it."
        action={
          live && (
            <Badge tone={liveProduction ? "red" : "green"} dot>
              Live: {label(live)}
            </Badge>
          )
        }
      >
        {isLoading ? (
          <Skeleton rows={4} />
        ) : !view ? (
          <p className="text-[12px] text-slate-500">
            The server did not report an active environment. Nothing is assumed — treat the live
            environment as unknown until the server answers.
          </p>
        ) : (
          <div className="space-y-4">
            <Notice tone={liveProduction ? "red" : "amber"}>
              <span className="flex items-start gap-2">
                {liveProduction ? (
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>
                  {liveProduction ? (
                    <>
                      <b>Customers are served by PRODUCTION.</b> Checkout delivery quotes and
                      bookings reach the real courier accounts, and a live shipment is created.
                    </>
                  ) : (
                    <>
                      <b>Customers are served by SANDBOX.</b> Checkout delivery quotes use Sandbox
                      rates and bookings go to Sandbox courier accounts — no live shipment is
                      created.
                    </>
                  )}
                </span>
              </span>
            </Notice>

            <p className="text-[12px] leading-5 text-slate-600">
              <span className="font-medium text-slate-800">Why: </span>
              {ACTIVE_REASON_TEXT[view.reason] ?? view.reason}
              {view.storedValue ? (
                <>
                  {" · stored value "}
                  <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px] text-slate-700">
                    {view.storedValue}
                  </code>
                </>
              ) : null}
            </p>

            {forced && (
              <p className="text-[12px] leading-5 text-amber-700">
                The server flag <code>COURIER_BOOKING_ENV=sandbox</code> is set. Remove it and
                restart the backend before Production can be switched on.
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={switching || live === "SANDBOX"}
                onClick={() => runSwitch("SANDBOX")}
              >
                Use Sandbox
              </Button>
              <Button
                size="sm"
                variant="danger"
                disabled={switching || live === "PRODUCTION" || forced}
                title={
                  forced
                    ? "server flag COURIER_BOOKING_ENV=sandbox is set; remove it and restart first"
                    : "Requires the exact phrase and a passing readiness checklist"
                }
                onClick={() => {
                  setPhrase("");
                  setProductionOpen(true);
                }}
              >
                Use Production…
              </Button>
              <span className="text-[11px] text-slate-500">
                Switching to Production needs the exact phrase and a passing checklist. Every
                switch is written to the audit log.
              </span>
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Production readiness
              </p>
              <ul className="mt-1.5 space-y-1.5">
                {checklist.map((item) => (
                  <li key={item.key} className="flex items-start gap-2 text-[12px] leading-5">
                    {item.ok ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#12805A]" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    )}
                    <span>
                      <span className={cx("font-medium", item.ok ? "text-slate-700" : "text-amber-800")}>
                        {item.label}
                      </span>
                      <span className="text-slate-500"> — {item.detail}</span>
                    </span>
                  </li>
                ))}
              </ul>
              {readiness && !readiness.allowed && (
                <p className="mt-2 text-[11px] text-amber-700">
                  Production cannot be switched on until every check passes.
                </p>
              )}
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Recent changes
              </p>
              {audits.length === 0 ? (
                <p className="mt-1 text-[12px] text-slate-500">
                  No environment changes recorded yet.
                </p>
              ) : (
                <ul className="mt-1.5 divide-y divide-slate-100 overflow-hidden rounded border border-slate-200">
                  {audits.map((audit) => (
                    <li
                      key={audit.id}
                      className="flex flex-wrap items-center justify-between gap-1 px-2.5 py-1.5 text-[11px]"
                    >
                      <span className="flex items-center gap-1.5 text-slate-700">
                        <span className="font-medium">{audit.oldData?.environment ?? "—"}</span>
                        <ArrowRight className="h-3 w-3 text-slate-400" />
                        <span className="font-medium">{audit.newData?.environment ?? "—"}</span>
                      </span>
                      <span className="text-slate-500">
                        {audit.userId ? `${audit.userId} · ` : ""}
                        {new Date(audit.createdAt).toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Card>

      <Modal
        open={productionOpen}
        title="Switch the live system to PRODUCTION?"
        onClose={() => {
          setProductionOpen(false);
          setPhrase("");
        }}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setProductionOpen(false);
                setPhrase("");
              }}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={phrase !== "PRODUCTION" || !readiness?.allowed || switching}
              loading={switching}
              onClick={() => runSwitch("PRODUCTION", phrase)}
            >
              Switch to Production
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Notice tone="red">
            <span className="flex items-start gap-2">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                After the switch, customer checkout quotes, stored-rate lookups, warehouse pickup
                lookup, booking and tracking all use PRODUCTION. Orders placed while Sandbox was
                active are refused at booking until they are re-quoted.
              </span>
            </span>
          </Notice>

          {checklist.length > 0 && (
            <ul className="space-y-1.5">
              {checklist.map((item) => (
                <li key={item.key} className="flex items-start gap-2 text-[12px] leading-5">
                  {item.ok ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#12805A]" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  )}
                  <span className={item.ok ? "text-slate-600" : "text-amber-800"}>
                    <b>{item.label}</b> — {item.detail}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <Field label="Type PRODUCTION to confirm" hint="Exact value, upper case.">
            <input
              className={inputCls}
              value={phrase}
              onChange={(event) => setPhrase(event.target.value)}
              placeholder="PRODUCTION"
              autoComplete="off"
            />
          </Field>

          {readiness && !readiness.allowed && (
            <p className="text-[12px] leading-5 text-amber-700">
              Fix the failing checks above first. The server refuses the switch otherwise.
            </p>
          )}
        </div>
      </Modal>
    </>
  );
}

// ==================== PRICING RULES MANAGEMENT ====================

/**
 * Create/edit form state. Every numeric field is held as a string so a
 * half-typed or empty box is never silently coerced to 0: the empty string
 * means "not set" and is mapped to null / the backend default only on submit.
 */
type PricingRuleFormState = {
  courierProviderId: string;
  fromLocationId: string;
  toLocationId: string;
  minWeight: string;
  maxWeight: string;
  basePrice: string;
  perKgCharge: string;
  fuelSurcharge: string;
  validFrom: string;
  validTo: string;
  priority: string;
  isActive: boolean;
};

const EMPTY_PRICING_RULE_FORM: PricingRuleFormState = {
  courierProviderId: "",
  fromLocationId: "",
  toLocationId: "",
  minWeight: "0",
  maxWeight: "",
  basePrice: "",
  perKgCharge: "0",
  fuelSurcharge: "0",
  validFrom: "",
  validTo: "",
  priority: "100",
  isActive: true,
};

/** Empty string -> fallback (null keeps "no bound" / "provider default"). */
const optionalNumber = (raw: string, fallback: number | null): number | null =>
  raw.trim() === "" ? fallback : Number(raw);

const formatAmount = (value: number | null | undefined) =>
  value === null || value === undefined ? "-" : String(value);

/** "0-10 kg", or "5 kg+" when the rule has no upper bound. */
const weightBandLabel = (rule: CourierPricingRule) =>
  rule.maxWeight === null || rule.maxWeight === undefined
    ? `${rule.minWeight} kg+`
    : `${rule.minWeight}-${rule.maxWeight} kg`;

/** A null location means "any lane" on that side of the route. */
const laneLabel = (rule: CourierPricingRule) => {
  const from =
    rule.locations_courier_pricing_rules_fromLocationIdTolocations?.name ||
    "Any pickup location";
  const to =
    rule.locations_courier_pricing_rules_toLocationIdTolocations?.name ||
    "Nationwide";
  return `${from} -> ${to}`;
};

const validityLabel = (rule: CourierPricingRule) => {
  const from = rule.validFrom
    ? new Date(rule.validFrom).toLocaleDateString()
    : "-";
  const to = rule.validTo
    ? new Date(rule.validTo).toLocaleDateString()
    : "No end";
  return `${from} -> ${to}`;
};

/** An open-ended rule is valid forever; a lapsed or future one is not in play. */
const isRuleInWindow = (rule: CourierPricingRule) => {
  const now = Date.now();
  if (rule.validFrom && new Date(rule.validFrom).getTime() > now) return false;
  if (rule.validTo && new Date(rule.validTo).getTime() <= now) return false;
  return true;
};

/**
 * Mirror of the backend's createPricingRule / updatePricingRule validation so
 * an admin sees the problem before the request is sent. The backend stays the
 * authority - this only avoids an avoidable round trip.
 */
function validatePricingRuleForm(form: PricingRuleFormState): string | null {
  if (!form.courierProviderId) return "Select a courier provider";
  if (form.basePrice.trim() === "") return "Base price is required";

  const nonNegative: Array<[string, string]> = [
    ["Base price", form.basePrice],
    ["Per kg charge", form.perKgCharge],
    ["Fuel surcharge", form.fuelSurcharge],
    ["Minimum weight", form.minWeight],
  ];
  for (const [label, raw] of nonNegative) {
    if (raw.trim() === "") continue;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) {
      return `${label} must be a finite non-negative number`;
    }
  }

  const minWeight = optionalNumber(form.minWeight, 0) ?? 0;
  if (form.maxWeight.trim() !== "") {
    const maxWeight = Number(form.maxWeight);
    if (!Number.isFinite(maxWeight) || maxWeight <= 0) {
      return "Maximum weight must be a finite positive number";
    }
    if (maxWeight <= minWeight) {
      return `Maximum weight (${maxWeight}) must be greater than minimum weight (${minWeight})`;
    }
  }

  if (form.validFrom && form.validTo) {
    if (new Date(form.validTo) <= new Date(form.validFrom)) {
      return "Valid-to must be strictly after valid-from";
    }
  }

  if (form.priority.trim() !== "" && !Number.isInteger(Number(form.priority))) {
    return "Priority must be a whole number";
  }

  return null;
}

function PricingRulesManagement() {
  const { data: providersData } = useGetCourierProvidersQuery();
  const providers = providersData?.data || [];

  const { data: locationsResponse } = useGetLeafLocationsQuery(undefined);
  const locations = locationsResponse?.data || [];

  const [providerFilter, setProviderFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState<number>(1);

  const { data: rulesData, isLoading } = useGetPricingRulesQuery({
    ...(providerFilter !== "all" ? { courierProviderId: providerFilter } : {}),
    ...(statusFilter === "all" ? {} : { isActive: statusFilter === "active" }),
    page,
    limit: 20,
  });
  const rules = rulesData?.data || [];
  const pagination = rulesData?.pagination;

  const [createPricingRule, { isLoading: isCreating }] =
    useCreatePricingRuleMutation();
  const [updatePricingRule, { isLoading: isUpdating }] =
    useUpdatePricingRuleMutation();
  const [togglePricingRule] = useTogglePricingRuleMutation();
  const [deletePricingRule] = useDeletePricingRuleMutation();

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<PricingRuleFormState>(EMPTY_PRICING_RULE_FORM);
  // The date strings the dialog was opened with. A date the admin did not touch
  // is never re-sent: the stored value is a timestamp, so re-sending the day
  // truncated to midnight would silently shift the rule's validity window.
  const [loadedDates, setLoadedDates] = useState({ validFrom: "", validTo: "" });
  const [pendingDelete, setPendingDelete] = useState<CourierPricingRule | null>(null);

  const setField = <K extends keyof PricingRuleFormState>(
    key: K,
    value: PricingRuleFormState[K]
  ) => setForm((previous) => ({ ...previous, [key]: value }));

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_PRICING_RULE_FORM);
    setLoadedDates({ validFrom: "", validTo: "" });
    setFormOpen(true);
  };

  const openEdit = (rule: CourierPricingRule) => {
    // Date inputs are day-granular; remember exactly what was loaded so an
    // untouched date is left out of the update payload entirely.
    const loadedFrom = rule.validFrom ? rule.validFrom.slice(0, 10) : "";
    const loadedTo = rule.validTo ? rule.validTo.slice(0, 10) : "";

    setEditingId(rule.id);
    setLoadedDates({ validFrom: loadedFrom, validTo: loadedTo });
    setForm({
      courierProviderId: rule.courierProviderId,
      fromLocationId: rule.fromLocationId || "",
      toLocationId: rule.toLocationId || "",
      minWeight: String(rule.minWeight ?? 0),
      maxWeight:
        rule.maxWeight === null || rule.maxWeight === undefined
          ? ""
          : String(rule.maxWeight),
      basePrice: String(rule.basePrice ?? ""),
      perKgCharge: String(rule.perKgCharge ?? 0),
      fuelSurcharge:
        rule.fuelSurcharge === null || rule.fuelSurcharge === undefined
          ? "0"
          : String(rule.fuelSurcharge),
      validFrom: loadedFrom,
      validTo: loadedTo,
      priority: String(rule.priority ?? 100),
      isActive: rule.isActive,
    });
    setFormOpen(true);
  };

  const handleSubmit = async () => {
    const problem = validatePricingRuleForm(form);
    if (problem) {
      toast.error(problem);
      return;
    }

    // validFrom is a non-nullable column, so it can never be cleared - only
    // moved. Refuse rather than silently keeping the old value.
    if (editingId && form.validFrom === "" && loadedDates.validFrom !== "") {
      toast.error(
        "Valid-from is required and cannot be cleared; delete the rule instead"
      );
      return;
    }

    const base = {
      fromLocationId: form.fromLocationId || null,
      toLocationId: form.toLocationId || null,
      minWeight: optionalNumber(form.minWeight, 0) ?? 0,
      maxWeight: optionalNumber(form.maxWeight, null),
      basePrice: Number(form.basePrice),
      perKgCharge: optionalNumber(form.perKgCharge, 0) ?? 0,
      fuelSurcharge: optionalNumber(form.fuelSurcharge, 0) ?? 0,
      priority: form.priority.trim() === "" ? 100 : Number(form.priority),
      isActive: form.isActive,
    };

    const toIso = (day: string) => new Date(day).toISOString();

    try {
      if (editingId) {
        const body: UpdatePricingRuleRequest = { id: editingId, ...base };
        if (form.validFrom !== loadedDates.validFrom) {
          body.validFrom = toIso(form.validFrom);
        }
        if (form.validTo !== loadedDates.validTo) {
          // An emptied box means "no end date", which the API expresses as null;
          // omitting the key would instead keep whatever is stored.
          body.validTo = form.validTo === "" ? null : toIso(form.validTo);
        }
        await updatePricingRule(body).unwrap();
        toast.success("Pricing rule updated");
      } else {
        const body: CreatePricingRuleRequest = {
          courierProviderId: form.courierProviderId,
          ...base,
        };
        if (form.validFrom) body.validFrom = toIso(form.validFrom);
        if (form.validTo) body.validTo = toIso(form.validTo);
        await createPricingRule(body).unwrap();
        toast.success("Pricing rule created");
      }
      setFormOpen(false);
    } catch (error: any) {
      toast.error(
        editingId ? "Failed to update pricing rule" : "Failed to create pricing rule",
        { description: error?.data?.message || "Please try again" }
      );
    }
  };

  const handleToggle = async (rule: CourierPricingRule) => {
    try {
      const result = await togglePricingRule({ id: rule.id }).unwrap();
      toast.success(
        result?.data?.isActive
          ? "Pricing rule activated"
          : "Pricing rule deactivated"
      );
    } catch (error: any) {
      toast.error("Failed to change pricing rule status", {
        description: error?.data?.message || "Please try again",
      });
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    try {
      await deletePricingRule({ id: pendingDelete.id }).unwrap();
      toast.success("Pricing rule deleted");
      setPendingDelete(null);
    } catch (error: any) {
      toast.error("Failed to delete pricing rule", {
        description: error?.data?.message || "Please try again",
      });
    }
  };

  const activeCount = rules.filter((rule) => rule.isActive).length;
  const isSaving = isCreating || isUpdating;

  return (
    <div className="space-y-4">
      <Card
        title="Courier Pricing Rules"
        subtitle="Platform-wide delivery rates. A lane is priced at checkout only by an active rule for that provider that is inside its validity window and matches the parcel weight."
        action={<Button size="sm" onClick={openCreate}><Plus className="h-3.5 w-3.5" /> New rule</Button>}
      >
        <div className="space-y-4">
          <Notice tone="amber">
            <span className="flex items-start gap-2">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                <b>Enter business-approved rates only.</b> Nothing is prefilled and no rate is
                ever invented here. Use the courier contract rates your business has approved.
                Deactivate a rule to withdraw it from checkout pricing; deleting the only
                applicable rule for a lane makes checkout quotes for that lane fail.
              </span>
            </span>
          </Notice>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <select
              className={cx(inputCls, "sm:w-56")}
              value={providerFilter}
              onChange={(e) => {
                setProviderFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by provider"
            >
              <option value="all">All providers</option>
              {providers.map((provider) => (
                <option key={provider.id} value={provider.id}>
                  {provider.displayName || provider.name}
                </option>
              ))}
            </select>

            <select
              className={cx(inputCls, "sm:w-40")}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
            >
              <option value="all">All statuses</option>
              <option value="active">Active only</option>
              <option value="inactive">Inactive only</option>
            </select>

            <div className="flex items-center gap-2 sm:ml-auto">
              <Badge tone="slate">{rules.length} shown</Badge>
              <Badge tone="green">{activeCount} active</Badge>
            </div>
          </div>

          {isLoading ? (
            <Skeleton rows={6} />
          ) : rules.length === 0 ? (
            <EmptyState
              icon={<DollarSign />}
              title="No pricing rules"
              body="No rule matches the current filters. Until one exists, the checkout delivery engine cannot price this lane."
              action={<Button size="sm" variant="secondary" onClick={openCreate}>New rule</Button>}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className={tableCls}>
                <thead>
                  <tr>
                    <th className={thCls}>Provider</th>
                    <th className={thCls}>Lane</th>
                    <th className={thCls}>Weight band</th>
                    <th className={thCls}>Base price</th>
                    <th className={thCls}>Per kg</th>
                    <th className={thCls}>Validity</th>
                    <th className={`${thCls} text-center`}>Priority</th>
                    <th className={thCls}>Status</th>
                    <th className={`${thCls} text-right`}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rules.map((rule) => (
                    <tr key={rule.id} className="transition-colors hover:bg-primary-tint/40">
                      <td className={`${tdCls} font-medium`}>
                        <span className="flex items-center gap-2">
                          {rule.courier_providers && (
                            <CourierProviderBrand
                              name={rule.courier_providers.name}
                              displayName={rule.courier_providers.displayName ?? undefined}
                              logo={rule.courier_providers.logo}
                              size={24}
                            />
                          )}
                          <span>
                            {rule.courier_providers?.displayName ||
                              rule.courier_providers?.name ||
                              rule.courierProviderId}
                          </span>
                        </span>
                      </td>
                      <td className={`${tdCls} text-[12px]`}>{laneLabel(rule)}</td>
                      <td className={tdCls}>{weightBandLabel(rule)}</td>
                      <td className={`${tdCls} tabular-nums`}>{formatAmount(rule.basePrice)}</td>
                      <td className={`${tdCls} tabular-nums`}>{formatAmount(rule.perKgCharge)}</td>
                      <td className={`${tdCls} whitespace-nowrap text-[11px] text-slate-500`}>
                        {validityLabel(rule)}
                      </td>
                      <td className={`${tdCls} text-center tabular-nums`}>{rule.priority}</td>
                      <td className={tdCls}>
                        <Badge tone={rule.isActive ? "green" : "slate"} dot>
                          {rule.isActive ? "Active" : "Inactive"}
                        </Badge>
                        {rule.isActive && !isRuleInWindow(rule) && (
                          <span className="ml-1.5 text-[10px] text-amber-600">out of window</span>
                        )}
                      </td>
                      <td className={tdCls}>
                        <div className="flex items-center justify-end gap-1">
                          <Button size="sm" variant="ghost" title="Edit rule" onClick={() => openEdit(rule)}>
                            <PencilLine className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            title={rule.isActive ? "Deactivate rule" : "Activate rule"}
                            onClick={() => handleToggle(rule)}
                          >
                            <Power className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            title="Delete rule"
                            onClick={() => setPendingDelete(rule)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {pagination && pagination.totalPages > 1 && (
            <Pager
              page={pagination.page}
              pages={pagination.totalPages}
              onPage={setPage}
              total={pagination.total}
              pageSize={20}
            />
          )}
        </div>
      </Card>

      <Modal
        open={formOpen}
        title={editingId ? "Edit pricing rule" : "New pricing rule"}
        onClose={() => setFormOpen(false)}
        wide
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)} disabled={isSaving}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} loading={isSaving}>
              {editingId ? "Save changes" : "Create rule"}
            </Button>
          </>
        }
      >
        <p className="mb-4 text-[12px] leading-5 text-slate-500">
          Rules are platform-wide: vendor-scoped pricing is not supported and delivery type is
          fixed to standard (NORMAL) delivery.
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Courier provider">
            <select
              className={inputCls}
              value={form.courierProviderId}
              disabled={Boolean(editingId)}
              onChange={(e) => setField("courierProviderId", e.target.value)}
            >
              <option value="">Select provider</option>
              {providers.map((provider) => (
                <option key={provider.id} value={provider.id}>
                  {provider.displayName || provider.name}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Pickup location">
            <select
              className={inputCls}
              value={form.fromLocationId || "any"}
              onChange={(e) => setField("fromLocationId", e.target.value === "any" ? "" : e.target.value)}
            >
              <option value="any">Any pickup location</option>
              {locations.map((location) => (
                <option key={location.id} value={location.id}>{location.name}</option>
              ))}
            </select>
          </Field>

          <Field label="Delivery location">
            <select
              className={inputCls}
              value={form.toLocationId || "any"}
              onChange={(e) => setField("toLocationId", e.target.value === "any" ? "" : e.target.value)}
            >
              <option value="any">Nationwide</option>
              {locations.map((location) => (
                <option key={location.id} value={location.id}>{location.name}</option>
              ))}
            </select>
          </Field>

          <Field label="Base price" hint="Required.">
            <input
              className={inputCls}
              type="number"
              min="0"
              step="0.01"
              value={form.basePrice}
              onChange={(e) => setField("basePrice", e.target.value)}
              placeholder="Required"
            />
          </Field>

          <Field label="Per kg charge">
            <input
              className={inputCls}
              type="number"
              min="0"
              step="0.01"
              value={form.perKgCharge}
              onChange={(e) => setField("perKgCharge", e.target.value)}
            />
          </Field>

          <Field label="Fuel surcharge">
            <input
              className={inputCls}
              type="number"
              min="0"
              step="0.01"
              value={form.fuelSurcharge}
              onChange={(e) => setField("fuelSurcharge", e.target.value)}
            />
          </Field>

          <Field label="Minimum weight (kg)">
            <input
              className={inputCls}
              type="number"
              min="0"
              step="0.01"
              value={form.minWeight}
              onChange={(e) => setField("minWeight", e.target.value)}
            />
          </Field>

          <Field label="Maximum weight (kg)" hint="Empty = no upper bound.">
            <input
              className={inputCls}
              type="number"
              min="0"
              step="0.01"
              value={form.maxWeight}
              onChange={(e) => setField("maxWeight", e.target.value)}
              placeholder="Empty = no upper bound"
            />
          </Field>

          <Field label="Valid from">
            <input
              className={inputCls}
              type="date"
              value={form.validFrom}
              onChange={(e) => setField("validFrom", e.target.value)}
            />
          </Field>

          <Field label="Valid to" hint="Empty = no end date.">
            <input
              className={inputCls}
              type="date"
              value={form.validTo}
              onChange={(e) => setField("validTo", e.target.value)}
            />
          </Field>

          <Field label="Priority" hint="Lower numbers are evaluated first.">
            <input
              className={inputCls}
              type="number"
              step="1"
              value={form.priority}
              onChange={(e) => setField("priority", e.target.value)}
            />
          </Field>

          <div className="sm:col-span-2">
            <Toggle
              checked={form.isActive}
              onChange={(v) => setField("isActive", v)}
              label="Active — available to the checkout delivery engine"
            />
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(pendingDelete)}
        title="Delete this pricing rule?"
        onClose={() => setPendingDelete(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPendingDelete(null)}>Cancel</Button>
            <Button variant="danger" onClick={handleDelete}>Delete rule</Button>
          </>
        }
      >
        <p className="text-[13px] leading-5 text-slate-600">
          {pendingDelete
            ? `${laneLabel(pendingDelete)} for ${
                pendingDelete.courier_providers?.name || pendingDelete.courierProviderId
              } will be removed permanently. If it is the only applicable rule for this lane,
              checkout quotes for the lane will fail — deactivate it instead to keep the row.`
            : ""}
        </p>
      </Modal>
    </div>
  );
}
