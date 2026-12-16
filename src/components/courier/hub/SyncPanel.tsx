// src/components/courier/hub/SyncPanel.tsx
//
// Phase 1 admin surface for the Courier Integration Hub: provider capability
// cards, durable sync history, provider location inventory and the data-quality
// warnings D2/D4 require.
//
// Rules this UI encodes:
//   · capabilities are read from the adapter, so a provider that cannot sync
//     locations (Steadfast) shows "Not supported by this provider" instead of
//     a button that would fail.
//   · saved mappings made before the review workflow are never shown as
//     verified; they are labelled "Needs review" and never count as matching
//     data.
//   · no courier API is called from the browser — every action hits the admin
//     API, which is environment-gated on the server.

"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle, CheckCircle2, Clock, Database, DownloadCloud,
  FileSpreadsheet, Layers, MapPin, PlayCircle, RefreshCw, RotateCcw, Search, ServerCog,
  ShieldAlert, Square, XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  Badge, Button, Card, EmptyState, Modal, Notice, Pager,
  SearchBox, Skeleton, cx, tableCls, tdCls, thCls,
} from "@/components/payouts/ui";
import { CourierShell } from "@/components/courier/CourierShell";
import { CourierProviderBrand } from "@/components/courier/CourierProviderLogo";
import { useCourierEnvironment, type CourierEnv } from "@/components/courier/CourierEnvironment";
import {
  useCancelCourierSyncRunMutation,
  useExportCourierCatalogueMutation,
  useGetCourierCatalogueSummaryQuery,
  useGetCourierHubDataQualityQuery,
  useGetCourierHubProvidersQuery,
  useGetCourierProviderCitiesQuery,
  useGetCourierProviderLocationsQuery,
  useGetCourierSyncRunsQuery,
  useResumeCourierSyncRunMutation,
  useStartCourierSyncMutation,
  type CourierHubProvider,
  type CourierSyncRun,
  type CourierSyncStatus,
  type LegacyMapping,
  type ProviderCapabilities,
} from "@/features/courierHubApi";
import { SyncRunDrawer } from "./SyncRunDrawer";

const STATUS_META: Record<CourierSyncStatus, { tone: "green" | "red" | "amber" | "blue" | "slate"; label: string; icon: React.ReactNode }> = {
  COMPLETED: { tone: "green", label: "Completed", icon: <CheckCircle2 /> },
  FAILED: { tone: "red", label: "Failed", icon: <XCircle /> },
  RUNNING: { tone: "blue", label: "Running", icon: <RefreshCw className="animate-spin" /> },
  CANCELLED: { tone: "amber", label: "Cancelled", icon: <Square /> },
  PARTIAL: { tone: "amber", label: "Partial", icon: <AlertTriangle /> },
};

const fg = (n: number | undefined | null) => (n ?? 0).toLocaleString("en-US");
const when = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "—");

function StatusBadge({ status }: { status: CourierSyncStatus }) {
  const meta = STATUS_META[status] ?? STATUS_META.FAILED;
  return (
    <Badge tone={meta.tone} dot>
      <span className="[&>svg]:h-3 [&>svg]:w-3 inline-flex items-center gap-1">
        {meta.icon}
        {meta.label}
      </span>
    </Badge>
  );
}

function KpiCard({
  label, value, sub, tone, icon,
}: {
  label: string; value: string; sub?: string;
  tone: "indigo" | "emerald" | "amber" | "rose" | "violet"; icon: React.ReactNode;
}) {
  const tones: Record<string, string> = {
    indigo: "from-primary to-primary",
    emerald: "from-[#16A36A] to-[#12805A]",
    amber: "from-[#E9A23B] to-primary",
    rose: "from-[#f43f5e] to-[#e11d48]",
    violet: "from-[#7c3aed] to-[#8b5cf6]",
  };
  return (
    <Card className="p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-500">{label}</p>
          <p className="mt-1 text-[22px] font-semibold tracking-tight text-slate-900 tabular-nums">{value}</p>
          {sub && <p className="mt-0.5 truncate text-[11px] text-slate-500">{sub}</p>}
        </div>
        <span className={cx("grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br text-white shadow-sm [&>svg]:h-4 [&>svg]:w-4", tones[tone])}>
          {icon}
        </span>
      </div>
    </Card>
  );
}

const CAPABILITY_LABELS: Array<[keyof ProviderCapabilities, string]> = [
  ["supportsLocationSync", "Location sync"],
  ["supportsStoreSync", "Store sync"],
  ["supportsLiveQuote", "Live quote"],
  ["supportsPricingRules", "Pricing rules"],
  ["supportsBooking", "Booking"],
  ["supportsTracking", "Tracking"],
  ["supportsWebhook", "Webhook"],
  ["supportsReturnShipment", "Return shipment"],
];

function CapabilityChips({ capabilities }: { capabilities: ProviderCapabilities | null }) {
  if (!capabilities) return <Badge tone="amber">No adapter registered</Badge>;
  return (
    <div className="flex flex-wrap gap-1">
      {CAPABILITY_LABELS.map(([key, label]) => (
        <Badge key={key} tone={capabilities[key] ? "green" : "slate"}>
          {capabilities[key] ? "✓" : "–"} {label}
        </Badge>
      ))}
    </div>
  );
}

function ProviderCard({
  provider,
  onStart,
  onResume,
  onCancel,
  busy,
}: {
  provider: CourierHubProvider;
  onStart: (p: CourierHubProvider) => void;
  onResume: (run: CourierSyncRun) => void;
  onCancel: (run: CourierSyncRun) => void;
  busy: boolean;
}) {
  const canSync = provider.hasAdapter && provider.isActive && provider.capabilities?.supportsLocationSync;
  const run = provider.lastRun;
  const coverage = provider.inventory.total
    ? Math.round((provider.inventory.present / provider.inventory.total) * 100)
    : 0;

  return (
    <Card className="flex h-full flex-col p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <CourierProviderBrand
            name={provider.name}
            displayName={provider.displayName}
            logo={provider.logo}
            size={36}
          />
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold text-slate-900">{provider.displayName}</p>
            <p className="text-[11px] text-slate-500">
              <span className="font-mono">{provider.slug}</span>
              {!provider.isActive && " · inactive"}
            </p>
          </div>
        </div>
        {run ? <StatusBadge status={run.status} /> : <Badge tone="slate">Never synced</Badge>}
      </div>

      <div className="mt-3">
        <CapabilityChips capabilities={provider.capabilities} />
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center">
        <div>
          <p className="text-[15px] font-semibold tabular-nums text-slate-900">{fg(provider.inventory.present)}</p>
          <p className="text-[10px] uppercase tracking-wide text-slate-500">Present</p>
        </div>
        <div>
          <p className="text-[15px] font-semibold tabular-nums text-slate-900">{fg(provider.inventory.absent)}</p>
          <p className="text-[10px] uppercase tracking-wide text-slate-500">Gone</p>
        </div>
        <div>
          <p className="text-[15px] font-semibold tabular-nums text-slate-900">{coverage}%</p>
          <p className="text-[10px] uppercase tracking-wide text-slate-500">In catalogue</p>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
        <span>
          Last successful sync:{" "}
          <span className="font-medium text-slate-700">
            {provider.lastCompletedRun?.completedAt
              ? when(provider.lastCompletedRun.completedAt)
              : "never"}
          </span>
        </span>
        {provider.inventory.levels && (
          <span className="tabular-nums">
            {(["CITY", "ZONE", "AREA", "THANA"] as const)
              .map((lvl) => `${lvl.toLowerCase()}s ${provider.inventory.levels?.[lvl] ?? 0}`)
              .join(" · ")}
          </span>
        )}
      </div>

      {!canSync && (
        <p className="mt-3 rounded border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] text-slate-600">
          Location sync is not supported by this provider.
        </p>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-2 pt-3">
        <Button size="sm" onClick={() => onStart(provider)} disabled={!canSync || busy}
          title={canSync ? "Fetch locations from the provider" : "Provider does not support location sync"}>
          <PlayCircle className="h-3.5 w-3.5" /> Sync now
        </Button>
        {run && run.status === "RUNNING" && (
          <Button size="sm" variant="danger" onClick={() => onCancel(run)} disabled={busy}>
            <Square className="h-3.5 w-3.5" /> Cancel
          </Button>
        )}
        {run && run.resumable && (run.status === "FAILED" || run.status === "CANCELLED" || run.status === "PARTIAL") && (
          <Button size="sm" variant="secondary" onClick={() => onResume(run)} disabled={busy}>
            <RotateCcw className="h-3.5 w-3.5" /> Resume
          </Button>
        )}
      </div>
    </Card>
  );
}

function LegacyMappingList({ mappings }: { mappings: LegacyMapping[] }) {
  if (!mappings.length) {
    return <p className="text-[12px] text-[#12805A]">No legacy mappings — every mapping has been reviewed.</p>;
  }
  return (
    <ul className="mt-2 space-y-1.5">
      {mappings.slice(0, 5).map((m) => (
        <li key={m.id} className="flex flex-wrap items-center gap-2 rounded border border-amber-200 bg-white px-2.5 py-1.5">
          <Badge tone="amber">Needs review</Badge>
          <span className="text-[12px] font-medium text-slate-800">
            {[m.courierCityName, m.courierZoneName, m.courierAreaName].filter(Boolean).join(" → ")}
          </span>
          <span className="text-[11px] text-slate-500">last synced {when(m.lastSyncedAt)}</span>
        </li>
      ))}
      {mappings.length > 5 && (
        <li className="text-[11px] text-amber-700">…and {mappings.length - 5} more. These rows are excluded from automatic matching until reviewed.</li>
      )}
    </ul>
  );
}

export function SyncPanel() {
  const [selectedProviderId, setSelectedProviderId] = useState<string>("");
  const [openRunId, setOpenRunId] = useState<string | null>(null);
  const [startTarget, setStartTarget] = useState<CourierHubProvider | null>(null);
  const [busy, setBusy] = useState(false);
  const { environment, requestConfirm } = useCourierEnvironment();

  const providersQuery = useGetCourierHubProvidersQuery(environment, {
    pollingInterval: 8000,
  });
  const runsQuery = useGetCourierSyncRunsQuery({ take: 20 }, { pollingInterval: 10000 });
  const qualityQuery = useGetCourierHubDataQualityQuery(environment);

  const [startSync] = useStartCourierSyncMutation();
  const [resumeRun] = useResumeCourierSyncRunMutation();
  const [cancelRun] = useCancelCourierSyncRunMutation();

  const providers = providersQuery.data?.data ?? [];
  const runs = runsQuery.data?.data ?? [];
  const quality = qualityQuery.data?.data;

  const totals = useMemo(() => {
    const present = providers.reduce((s, p) => s + p.inventory.present, 0);
    const absent = providers.reduce((s, p) => s + p.inventory.absent, 0);
    const syncable = providers.filter(
      (p) => p.hasAdapter && p.capabilities?.supportsLocationSync && p.isActive
    ).length;
    const running = runs.filter((r) => r.status === "RUNNING").length;
    return { present, absent, syncable, running };
  }, [providers, runs]);

  const providerName = (id: string) =>
    providers.find((p) => p.id === id)?.displayName ?? id.slice(0, 8);

  const handleStart = async (provider: CourierHubProvider, cityIds: number[]) => {
    setBusy(true);
    try {
      await startSync({
        provider: provider.id,
        environment,
        ...(cityIds.length ? { cityIds } : {}),
      }).unwrap();
      setStartTarget(null);
      toast.success(
        `${provider.displayName} ${environment === "SANDBOX" ? "sandbox" : "production"} location sync started`,
        {
          description: cityIds.length
            ? `Only ${cityIds.length} selected cit${cityIds.length === 1 ? "y" : "ies"} will be fetched.`
            : "Full catalogue. Progress is recorded per batch; you can close this page.",
        },
      );
    } catch (error: any) {
      toast.error(`Could not start ${provider.displayName} sync`, {
        description: error?.data?.message || "Please try again",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleResume = async (run: CourierSyncRun) => {
    const confirmed = await requestConfirm({
      provider: providerName(run.courierProviderId),
      action: "Resume this sync from its last committed batch",
      detail: "The provider is called again from the saved checkpoint for this environment.",
      confirmLabel: environment === "PRODUCTION" ? "Run in PRODUCTION" : "Resume sync",
    });
    if (!confirmed) return;
    setBusy(true);
    try {
      await resumeRun({ runId: run.id, environment }).unwrap();
      toast.success("Sync resumed from the last committed batch");
    } catch (error: any) {
      toast.error("Could not resume sync", { description: error?.data?.message || "Please try again" });
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async (run: CourierSyncRun) => {
    const confirmed = await requestConfirm({
      provider: providerName(run.courierProviderId),
      action: "Cancel this running sync",
      detail: "The run stops at its next checkpoint. Committed batches are kept and the run stays resumable.",
      confirmLabel: "Cancel run",
      destructive: true,
    });
    if (!confirmed) return;
    setBusy(true);
    try {
      await cancelRun({ runId: run.id, environment }).unwrap();
      toast.success("Cancellation requested — the run stops at the next checkpoint");
    } catch (error: any) {
      toast.error("Could not cancel sync", { description: error?.data?.message || "Please try again" });
    } finally {
      setBusy(false);
    }
  };

  const loading = providersQuery.isLoading && !providers.length;
  const providersError = providersQuery.isError;
  const runsError = runsQuery.isError;
  const qualityError = qualityQuery.isError;

  return (
    <CourierShell
      activeTab="sync"
      title="Location Sync"
      description="Fetch each courier's location catalogue into FinixMart, with durable history and safe resume."
      actions={
        <Button variant="secondary" onClick={() => { providersQuery.refetch(); runsQuery.refetch(); qualityQuery.refetch(); }}>
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </Button>
      }
    >

      {providersError && (
        <div className="mb-4">
          <Notice tone="red">
            <span className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  <b>Could not load courier providers.</b>{" "}
                  {providersQuery.error && "message" in (providersQuery.error as any)
                    ? String((providersQuery.error as any).data?.message || (providersQuery.error as any).message || "The server returned an error.")
                    : "The server returned an error."}
                </span>
              </span>
              <Button size="sm" variant="secondary" onClick={() => providersQuery.refetch()}>
                <RefreshCw className="h-3.5 w-3.5" /> Retry
              </Button>
            </span>
          </Notice>
        </div>
      )}

      {qualityError && (
        <div className="mb-4">
          <Notice tone="amber">
            <span className="flex flex-wrap items-center justify-between gap-2">
              <span>Data-quality checks could not be loaded — sync history above may be incomplete.</span>
              <Button size="sm" variant="secondary" onClick={() => qualityQuery.refetch()}>
                <RefreshCw className="h-3.5 w-3.5" /> Retry
              </Button>
            </span>
          </Notice>
        </div>
      )}

      {quality && (quality.legacyMappings.length > 0 || quality.duplicateRuleGroups > 0) && (
        <div className="mb-4 space-y-2">
          {quality.legacyMappings.length > 0 && (
            <Notice tone="amber">
              <span className="flex items-start gap-2">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  <b>{quality.legacyMappings.length} saved location mapping{quality.legacyMappings.length === 1 ? "" : "s"}</b>{" "}
                  were made before the review workflow existed and still need an admin to confirm them.
                  Until then they are excluded from automatic matching.{" "}
                  <Link href="/admin-dashboard/courier/mapping" className="font-semibold underline">
                    Review in Mapping
                  </Link>
                  <LegacyMappingList mappings={quality.legacyMappings} />
                </span>
              </span>
            </Notice>
          )}
          {quality.duplicateRuleGroups > 0 && (
            <Notice tone="red">
              <span className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  <b>{quality.duplicateRuleGroups} overlapping pricing-rule group{quality.duplicateRuleGroups === 1 ? "" : "s"}</b>{" "}
                  exist across {quality.totalRules} rules. They are reported only — nothing has been deleted or merged.
                  New rules cannot overlap; existing rows need a manual review.
                </span>
              </span>
            </Notice>
          )}
        </div>
      )}

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Synced providers" value={`${totals.syncable}/${providers.length || 0}`} sub="Adapters with location sync" tone="indigo" icon={<ServerCog />} />
        <KpiCard label="Locations in catalogue" value={fg(totals.present)} sub="Currently present at the provider" tone="emerald" icon={<MapPin />} />
        <KpiCard label="No longer listed" value={fg(totals.absent)} sub="Deactivated, never deleted" tone="amber" icon={<Layers />} />
        <KpiCard label="Running now" value={fg(totals.running)} sub="One run per provider and type" tone="violet" icon={<Clock />} />
      </div>

      <section className="mb-5" aria-label="Providers">
        {loading ? (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3"><Skeleton rows={3} /></div>
        ) : providersError ? null : providers.length ? (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {providers.map((p) => (
              <ProviderCard
                key={p.id}
                provider={p}
                onStart={(provider) => setStartTarget(provider)}
                onResume={handleResume}
                onCancel={handleCancel}
                busy={busy}
              />
            ))}
          </div>
        ) : (
          <EmptyState icon={<Database />} title="No courier providers" body="Add a provider and credentials before syncing locations." />
        )}
      </section>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
          <div>
            <p className="text-[13px] font-semibold text-slate-900">Sync history</p>
            <p className="text-[11px] text-slate-500">Committed batches only — a failed run resumes from its last good page.</p>
          </div>
          <Badge tone="slate">{runs.length} recent</Badge>
        </div>

        {runsQuery.isLoading ? (
          <div className="p-4"><Skeleton rows={4} /></div>
        ) : runsError ? (
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-6">
            <p className="text-[12.5px] text-slate-600">Could not load sync history.</p>
            <Button size="sm" variant="secondary" onClick={() => runsQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" /> Retry
            </Button>
          </div>
        ) : runs.length === 0 ? (
          <EmptyState icon={<DownloadCloud />} title="No sync runs yet" body="Start a sync from a provider card above." />
        ) : (
          <div className="overflow-x-auto">
            <table className={tableCls}>
              <thead>
                <tr>
                  <th className={thCls}>Provider</th>
                  <th className={thCls}>Status</th>
                  <th className={thCls}>Started</th>
                  <th className={thCls}>Fetched</th>
                  <th className={thCls}>Created</th>
                  <th className={thCls}>Updated</th>
                  <th className={thCls}>Failed</th>
                  <th className={thCls}></th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr key={run.id} className="hover:bg-slate-50/60">
                    <td className={tdCls}>
                      <p className="font-medium text-slate-800">{providerName(run.courierProviderId)}</p>
                      <p className="text-[11px] text-slate-500">
                        {(run.syncType === "STORES" ? "Pickup stores" : "Locations")} ·{" "}
                        {run.environment === "PRODUCTION" ? "Production" : "Sandbox"}
                      </p>
                    </td>
                    <td className={tdCls}>
                      <StatusBadge status={run.status} />
                      {run.status === "RUNNING" && run.lastError?.startsWith("Rate limited") && (
                        <p className="mt-1 text-[11px] text-amber-700">{run.lastError}</p>
                      )}
                    </td>
                    <td className={tdCls}>{when(run.startedAt)}</td>
                    <td className={cx(tdCls, "tabular-nums")}>{fg(run.totalFetched)}</td>
                    <td className={cx(tdCls, "tabular-nums")}>{fg(run.totalCreated)}</td>
                    <td className={cx(tdCls, "tabular-nums")}>{fg(run.totalUpdated)}</td>
                    <td className={cx(tdCls, "tabular-nums", run.totalFailed ? "text-rose-600" : "")}>{fg(run.totalFailed)}</td>
                    <td className={tdCls}>
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="ghost" onClick={() => setOpenRunId(run.id)}>Details</Button>
                        {run.status === "RUNNING" && (
                          <Button size="sm" variant="danger" onClick={() => handleCancel(run)} disabled={busy}>Cancel</Button>
                        )}
                        {run.resumable && run.status !== "RUNNING" && (
                          <Button size="sm" variant="secondary" onClick={() => handleResume(run)} disabled={busy}>Resume</Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ProviderLocationBrowser
        providers={providers}
        environment={environment}
        selectedProviderId={selectedProviderId}
        onSelect={setSelectedProviderId}
      />

      <SyncRunDrawer
        runId={openRunId}
        providerName={openRunId ? providerName(runs.find((r) => r.id === openRunId)?.courierProviderId ?? "") : undefined}
        onClose={() => setOpenRunId(null)}
        onResume={handleResume}
        onCancel={handleCancel}
        busy={busy}
      />

      <StartSyncModal
        provider={startTarget}
        environment={environment}
        busy={busy}
        onClose={() => setStartTarget(null)}
        onStart={handleStart}
      />
    </CourierShell>
  );
}

// ==================== START SYNC MODAL ====================

function StartSyncModal({
  provider,
  environment,
  busy,
  onClose,
  onStart,
}: {
  provider: CourierHubProvider | null;
  environment: CourierEnv;
  busy: boolean;
  onClose: () => void;
  onStart: (provider: CourierHubProvider, cityIds: number[]) => Promise<void>;
}) {
  const [selected, setSelected] = useState<number[]>([]);
  const open = Boolean(provider);
  const production = environment === "PRODUCTION";

  useEffect(() => {
    if (open) setSelected([]);
  }, [open, provider?.id]);

  const { data, isFetching, isError, refetch } = useGetCourierProviderCitiesQuery(
    { providerId: provider?.id ?? "", environment },
    { skip: !provider }
  );
  const options = data?.data;

  const toggle = (id: number) =>
    setSelected((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id]
    );

  return (
    <Modal
      open={open}
      title="Start location sync"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant={production ? "danger" : "primary"}
            loading={busy}
            disabled={!provider}
            onClick={() => provider && onStart(provider, selected)}
            className={
              production
                ? "border-rose-600 bg-rose-600 text-white hover:border-rose-700 hover:bg-rose-700 focus-visible:ring-rose-300"
                : undefined
            }
          >
            {production ? "Run in PRODUCTION" : "Start sync"}
          </Button>
        </>
      }
    >
      {production && (
        <div className="mb-3 flex items-start gap-2 rounded border border-rose-700 bg-rose-600 px-3 py-2 text-[12px] font-semibold leading-5 text-white">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            PRODUCTION — this calls the live courier API and/or writes production data.
          </span>
        </div>
      )}

      <div className="space-y-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-500">
            Environment
          </p>
          <p
            className={cx(
              "mt-0.5 text-2xl font-bold tracking-tight",
              production ? "text-rose-600" : "text-primary",
            )}
          >
            {environment}
          </p>
        </div>

        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-500">
            Provider
          </p>
          {provider ? (
            <p className="mt-0.5 flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900">
              <CourierProviderBrand
                name={provider.name}
                displayName={provider.displayName}
                logo={provider.logo}
                size={28}
              />
              {provider.displayName}
            </p>
          ) : (
            <p className="mt-0.5 text-xl font-semibold tracking-tight text-slate-900">—</p>
          )}
        </div>

        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-500">
            Action
          </p>
          <p className="mt-0.5 text-[15px] font-medium leading-6 text-slate-800">
            Fetch this provider's location catalogue into FinixMart for the selected
            environment only. No orders are placed.
          </p>
        </div>

        <div className="rounded border border-slate-200 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[12px] font-semibold text-slate-800">
              Only these cities (optional)
            </p>
            {selected.length > 0 && (
              <button
                type="button"
                className="text-[11px] font-medium text-primary hover:underline"
                onClick={() => setSelected([])}
              >
                Clear selection ({selected.length})
              </button>
            )}
          </div>
          <p className="mt-0.5 text-[11px] leading-5 text-slate-500">
            Leave every box unticked to sync the full catalogue. If you tick cities,
            only those cities are fetched — other cities get no zone or area requests.
          </p>

          {isFetching && !options ? (
            <p className="mt-2 text-[12px] text-slate-500">Loading cities…</p>
          ) : isError ? (
            <p className="mt-2 text-[12px] text-rose-600">
              Could not load the city list.{" "}
              <button
                type="button"
                className="font-semibold underline"
                onClick={() => refetch()}
              >
                Try again
              </button>
            </p>
          ) : options?.source === "UNSUPPORTED" || !options?.cities.length ? (
            <p className="mt-2 text-[12px] text-slate-500">
              {options?.source === "UNSUPPORTED"
                ? "This provider's catalogue is a flat list, so there is no city to filter by."
                : "No cities are available yet. Run one full sync, then come back to filter."}
            </p>
          ) : (
            <>
              <div className="mt-2 max-h-52 overflow-y-auto rounded border border-slate-200">
                {options.cities.map((city) => (
                  <label
                    key={city.id}
                    className="flex cursor-pointer items-center gap-2 border-b border-slate-100 px-3 py-2 text-[13px] last:border-b-0 hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={selected.includes(city.id)}
                      onChange={() => toggle(city.id)}
                    />
                    <span className="font-medium text-slate-800">{city.name}</span>
                    <span className="ml-auto font-mono text-[11px] text-slate-400">
                      #{city.id}
                    </span>
                  </label>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500">
                {selected.length === 0
                  ? `Full catalogue — all ${options.cities.length} cities.`
                  : `${selected.length} of ${options.cities.length} cities selected.`}{" "}
                {options.source === "PROVIDER"
                  ? "City names came from one read-only request to the provider."
                  : "City names come from the locations already synced for this environment."}
              </p>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}

// ==================== PROVIDER LOCATION INVENTORY ====================

const PAGE_SIZE = 25;
const LEVEL_OPTIONS = ["", "CITY", "ZONE", "AREA", "THANA"] as const;

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function ProviderLocationBrowser({
  providers,
  environment,
  selectedProviderId,
  onSelect,
}: {
  providers: CourierHubProvider[];
  environment: "SANDBOX" | "PRODUCTION";
  selectedProviderId: string;
  onSelect: (id: string) => void;
}) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [presentOnly, setPresentOnly] = useState(false);
  const [level, setLevel] = useState("");
  const [mapped, setMapped] = useState<"" | "yes" | "no">("");
  const [exportScope, setExportScope] = useState<"provider" | "all">("provider");
  const [exporting, setExporting] = useState(false);

  const effectiveProviderId = selectedProviderId || providers[0]?.id || "";

  const { data, isFetching } = useGetCourierProviderLocationsQuery(
    {
      providerId: effectiveProviderId,
      environment,
      q: q.trim() || undefined,
      isPresent: presentOnly ? true : undefined,
      level: level || undefined,
      mapped: mapped || undefined,
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
    },
    { skip: !effectiveProviderId }
  );

  const summaryQuery = useGetCourierCatalogueSummaryQuery(
    { providerId: effectiveProviderId, environment },
    { skip: !effectiveProviderId }
  );
  const summary = summaryQuery.data?.data;

  const [exportCatalogue] = useExportCourierCatalogueMutation();

  const rows = data?.data?.rows ?? [];
  const total = data?.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const handleExport = async () => {
    setExporting(true);
    try {
      const blob = await exportCatalogue({
        providerId: exportScope === "all" ? "all" : effectiveProviderId,
        environment,
        scope: "all",
        q: q.trim() || undefined,
        level: level || undefined,
        isPresent: presentOnly ? true : undefined,
        mapped: mapped || undefined,
      }).unwrap();
      downloadBlob(
        blob,
        `courier-catalogue-${exportScope === "all" ? "all" : "provider"}-${environment.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.xlsx`
      );
      toast.success("Excel export downloaded");
    } catch (error: any) {
      toast.error("Export failed", { description: error?.data?.message || "Please try again" });
    } finally {
      setExporting(false);
    }
  };

  return (
    <Card className="mt-5 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
        <div>
          <p className="text-[13px] font-semibold text-slate-900">Provider location catalogue</p>
          <p className="text-[11px] text-slate-500">Raw locations as returned by the provider, including rows not mapped to a FinixMart location.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            className="rounded border border-slate-300 bg-white px-2 py-1.5 text-[12px] text-slate-700"
            value={effectiveProviderId}
            onChange={(e) => { onSelect(e.target.value); setPage(1); }}
            aria-label="Provider"
          >
            {providers.map((p) => <option key={p.id} value={p.id}>{p.displayName}</option>)}
          </select>
          <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search name or id" className="w-52" />
          <select
            className="rounded border border-slate-300 bg-white px-2 py-1.5 text-[12px] text-slate-700"
            value={level}
            onChange={(e) => { setLevel(e.target.value); setPage(1); }}
            aria-label="Level"
          >
            <option value="">All levels</option>
            {LEVEL_OPTIONS.filter(Boolean).map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
          <select
            className="rounded border border-slate-300 bg-white px-2 py-1.5 text-[12px] text-slate-700"
            value={mapped}
            onChange={(e) => { setMapped(e.target.value as typeof mapped); setPage(1); }}
            aria-label="Mapping status"
          >
            <option value="">Mapped + unmapped</option>
            <option value="yes">Mapped only</option>
            <option value="no">Unmapped only</option>
          </select>
          <label className="flex items-center gap-1.5 text-[12px] text-slate-600">
            <input type="checkbox" checked={presentOnly} onChange={(e) => { setPresentOnly(e.target.checked); setPage(1); }} />
            Present only
          </label>
          <select
            className="rounded border border-slate-300 bg-white px-2 py-1.5 text-[12px] text-slate-700"
            value={exportScope}
            onChange={(e) => setExportScope(e.target.value as typeof exportScope)}
            aria-label="Export scope"
          >
            <option value="provider">This provider</option>
            <option value="all">All providers</option>
          </select>
          <Button size="sm" variant="secondary" onClick={handleExport} disabled={exporting || !effectiveProviderId}>
            <FileSpreadsheet className="h-3.5 w-3.5" /> {exporting ? "Exporting…" : "Export Excel"}
          </Button>
        </div>
      </div>

      {summary && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-slate-100 bg-slate-50/60 px-4 py-2 text-[11px] text-slate-600">
          <span><b className="tabular-nums">{fg(summary.present)}</b> present</span>
          <span><b className="tabular-nums">{fg(summary.absent)}</b> removed</span>
          <span>
            {(["CITY", "ZONE", "AREA", "THANA"] as const)
              .filter((l) => (summary.byLevel[l] ?? 0) > 0)
              .map((l) => `${l.toLowerCase()}s ${summary.byLevel[l]}`)
              .join(" · ") || "no levels"}
          </span>
          <span><b className="tabular-nums">{fg(summary.mappings)}</b> saved mappings</span>
          <span className="text-slate-500">{summary.completenessNote}</span>
        </div>
      )}

      {!effectiveProviderId ? (
        <EmptyState icon={<Search />} title="Select a provider" body="Provider locations appear after the first sync." />
      ) : isFetching && !rows.length ? (
        <div className="p-4"><Skeleton rows={4} /></div>
      ) : rows.length === 0 ? (
        <EmptyState icon={<Search />} title="No locations found" body="Run a sync, or relax the search filters." />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className={tableCls}>
              <thead>
                <tr>
                  <th className={thCls}>Level</th>
                  <th className={thCls}>Name</th>
                  <th className={thCls}>City</th>
                  <th className={thCls}>Zone</th>
                  <th className={thCls}>Provider id</th>
                  <th className={thCls}>Home</th>
                  <th className={thCls}>Pickup</th>
                  <th className={thCls}>State</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/60">
                    <td className={tdCls}><Badge tone="slate">{l.level}</Badge></td>
                    <td className={tdCls}>
                      <p className="font-medium text-slate-800">{l.name}</p>
                      {l.nameLocal && <p className="text-[11px] text-slate-500">{l.nameLocal}</p>}
                    </td>
                    <td className={tdCls}>{l.cityName ?? "—"}</td>
                    <td className={tdCls}>{l.zoneName ?? "—"}</td>
                    <td className={cx(tdCls, "font-mono text-[11px]")}>{l.externalId}</td>
                    <td className={tdCls}>{l.homeDeliveryAvailable ? "✓" : "–"}</td>
                    <td className={tdCls}>{l.pickupAvailable ? "✓" : "–"}</td>
                    <td className={tdCls}>
                      {l.isPresent ? <Badge tone="green" dot>Present</Badge> : <Badge tone="slate">Removed</Badge>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={page} pages={pages} onPage={setPage} total={total} pageSize={PAGE_SIZE} />
        </>
      )}
    </Card>
  );
}
