// src/components/courier/hub/MappingPanel.tsx
//
// Location mapping for the Courier Integration Hub.
//
// Rules this UI encodes:
//   · the preview is a dry-run — it writes nothing and is safe to open any time.
//   · "Apply" inserts only AUTO rows (exact normalized name + matching parent
//     district). Alias spellings, ambiguous names and parent-district mismatches
//     are never auto-saved; an admin must pick the master thana explicitly.
//   · nothing here updates or deletes an existing mapping. Editing re-points one
//     mapping at another THANA, and the server refuses to reuse a thana.
//   · a Pathao zone maps once; the badge marks the representative area that the
//     booking API will receive when the customer address has no specific area.

"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  AlertTriangle, CheckCircle2, DownloadCloud, Layers, MapPin,
  PencilLine, PlayCircle, RefreshCw, ShieldCheck, XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  Badge, Button, Card, EmptyState, Field, Modal, Notice, Pager,
  PillTabs, SearchBox, Skeleton, cx, inputCls, tableCls, tdCls, thCls,
} from "@/components/payouts/ui";
import { CourierShell } from "@/components/courier/CourierShell";
import { useCourierEnvironment } from "@/components/courier/CourierEnvironment";
import {
  useApplyMappingsMutation,
  useCreateReviewedMappingMutation,
  useGetCourierHubProvidersQuery,
  useGetMappingsQuery,
  useGetMasterLocationsQuery,
  useGetMappingPreviewQuery,
  useUpdateMappingLocationMutation,
  type CourierMappingRow,
  type MappingMatchStatus,
  type MappingPreviewRow,
  type MappingUnit,
  type MasterLocationOption,
} from "@/features/courierHubApi";

const PAGE_SIZE = 25;
const PREVIEW_RENDER_CAP = 300;

const STATUS_META: Record<MappingMatchStatus, { tone: "green" | "amber" | "red" | "slate" | "blue"; label: string; icon: ReactNode }> = {
  AUTO: { tone: "green", label: "Auto", icon: <CheckCircle2 /> },
  NEEDS_REVIEW: { tone: "amber", label: "Needs review", icon: <AlertTriangle /> },
  UNMATCHED: { tone: "slate", label: "Unmatched", icon: <XCircle /> },
  ALREADY_MAPPED: { tone: "blue", label: "Already mapped", icon: <ShieldCheck /> },
};

const when = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "—";

function DecisionBadge({ status }: { status: MappingMatchStatus }) {
  const meta = STATUS_META[status];
  return (
    <Badge tone={meta.tone} dot>
      <span className="inline-flex items-center gap-1 [&>svg]:h-3 [&>svg]:w-3">
        {meta.icon}
        {meta.label}
      </span>
    </Badge>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <Card className="p-3.5">
      <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-500">{label}</p>
      <p className={cx("mt-1 text-[22px] font-semibold tracking-tight tabular-nums", tone)}>{value.toLocaleString()}</p>
    </Card>
  );
}

function UnitCell({ unit }: { unit: MappingUnit }) {
  const path = [unit.cityName, unit.zoneName].filter(Boolean).join(" → ");
  return (
    <div className="min-w-0">
      <p className="truncate text-[13px] font-medium text-slate-800">{unit.name}</p>
      {path && <p className="truncate text-[11px] text-slate-500">{path}</p>}
      <div className="mt-1 flex flex-wrap gap-1">
        {unit.representative && (
          <Badge tone="blue">Representative · {unit.areaName}</Badge>
        )}
        {unit.zoneExternalId && <Badge tone="slate">{unit.memberCount} area{unit.memberCount === 1 ? "" : "s"} in zone</Badge>}
        {!unit.homeDeliveryAvailable && <Badge tone="amber">No home delivery</Badge>}
      </div>
    </div>
  );
}

type PickerTarget =
  | { mode: "create"; unitKey: string; label: string }
  | { mode: "edit"; mappingId: string; label: string };

function LocationPickerDialog({
  open,
  title,
  hint,
  onClose,
  onPick,
  busy,
}: {
  open: boolean;
  title: string;
  hint?: string;
  onClose: () => void;
  onPick: (location: MasterLocationOption) => void;
  busy: boolean;
}) {
  const [term, setTerm] = useState("");
  useEffect(() => {
    if (open) setTerm("");
  }, [open]);

  const { data, isFetching } = useGetMasterLocationsQuery(
    { q: term.trim() || undefined, take: 50 },
    { skip: !open },
  );
  const locations = data?.data ?? [];

  return (
    <Modal open={open} title={title} onClose={onClose}>
      {hint && <p className="mb-3 text-[12px] leading-5 text-slate-600">{hint}</p>}
      <SearchBox value={term} onChange={setTerm} placeholder="Search master thanas by name…" />
      <div className="mt-3 max-h-72 overflow-y-auto rounded border border-slate-200">
        {isFetching && !locations.length ? (
          <div className="p-3"><Skeleton rows={3} /></div>
        ) : locations.length === 0 ? (
          <p className="px-3 py-6 text-center text-[12px] text-slate-500">No THANA matches “{term}”.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {locations.map((loc) => (
              <li key={loc.id}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onPick(loc)}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-primary-tint/50 disabled:opacity-50"
                >
                  <span className="text-[13px] font-medium text-slate-800">{loc.name}</span>
                  <span className="text-[11px] text-slate-500">{loc.districtName ?? "—"}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}

export function MappingPanel() {
  const [providerId, setProviderId] = useState("");
  const { environment, requestConfirm } = useCourierEnvironment();
  const [filter, setFilter] = useState<"ALL" | MappingMatchStatus>("ALL");
  const [q, setQ] = useState("");
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [picker, setPicker] = useState<PickerTarget | null>(null);
  const [busy, setBusy] = useState(false);

  const providersQuery = useGetCourierHubProvidersQuery(environment);
  const providers = providersQuery.data?.data ?? [];
  const effectiveProviderId = providerId || providers[0]?.id || "";
  const provider = providers.find((p) => p.id === effectiveProviderId);

  const previewQuery = useGetMappingPreviewQuery(
    { providerId: effectiveProviderId, environment },
    { skip: !effectiveProviderId },
  );
  const preview = previewQuery.data?.data;

  const [applyMappings] = useApplyMappingsMutation();
  const [createReviewed] = useCreateReviewedMappingMutation();
  const [updateMapping] = useUpdateMappingLocationMutation();

  const [savedQ, setSavedQ] = useState("");
  const [savedPage, setSavedPage] = useState(1);
  const savedQuery = useGetMappingsQuery(
    {
      providerId: effectiveProviderId,
      environment,
      q: savedQ.trim() || undefined,
      take: PAGE_SIZE,
      skip: (savedPage - 1) * PAGE_SIZE,
    },
    { skip: !effectiveProviderId },
  );
  const saved = savedQuery.data?.data;
  const savedPages = Math.max(1, Math.ceil((saved?.total ?? 0) / PAGE_SIZE));

  const rows = preview?.rows ?? [];
  const stats = preview?.stats;

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter !== "ALL" && row.decision.status !== filter) return false;
      if (!needle) return true;
      const { unit } = row;
      return [unit.name, unit.cityName, unit.zoneName, unit.areaName]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(needle));
    });
  }, [rows, filter, q]);

  const visibleRows = filtered.slice(0, PREVIEW_RENDER_CAP);

  const runApply = async () => {
    const auto = stats?.auto ?? 0;
    const confirmed = await requestConfirm({
      provider: provider?.displayName ?? "this provider",
      action: `Apply ${auto} automatic mapping${auto === 1 ? "" : "s"}`,
      detail:
        "Inserts only units whose name and parent district match exactly, marked verified. " +
        "Nothing is updated or deleted; rows in review are left untouched.",
      confirmLabel: environment === "PRODUCTION" ? "Run in PRODUCTION" : "Apply mappings",
    });
    if (!confirmed) return;
    setBusy(true);
    try {
      const result = await applyMappings({ providerId: effectiveProviderId, environment }).unwrap();
      toast.success(`Inserted ${result.data?.created ?? 0} high-confidence mapping${(result.data?.created ?? 0) === 1 ? "" : "s"}`, {
        description: "Review rows were not touched.",
      });
    } catch (error: any) {
      toast.error("Could not apply mappings", { description: error?.data?.message || "Please try again" });
    } finally {
      setBusy(false);
    }
  };

  const saveReviewed = async (unitKey: string, locationId: string) => {
    const unitName = rows.find((r) => r.unit.key === unitKey)?.unit.name ?? "this unit";
    const confirmed = await requestConfirm({
      provider: provider?.displayName ?? "this provider",
      action: `Save a reviewed mapping for “${unitName}”`,
      detail: "Writes one verified mapping. A master thana can be used by one mapping per provider and environment.",
      confirmLabel: environment === "PRODUCTION" ? "Run in PRODUCTION" : "Save mapping",
    });
    if (!confirmed) return;
    setBusy(true);
    try {
      await createReviewed({ providerId: effectiveProviderId, environment, unitKey, locationId }).unwrap();
      toast.success("Reviewed mapping saved");
      setPicker(null);
    } catch (error: any) {
      toast.error("Could not save mapping", { description: error?.data?.message || "Please try again" });
    } finally {
      setBusy(false);
    }
  };

  const changeMapping = async (mappingId: string, locationId: string) => {
    const confirmed = await requestConfirm({
      provider: provider?.displayName ?? "this provider",
      action: "Re-point an existing mapping at another master thana",
      detail: "The provider unit stays the same; only the FinixMart thana changes. Nothing is deleted.",
      confirmLabel: environment === "PRODUCTION" ? "Run in PRODUCTION" : "Re-point mapping",
      destructive: true,
    });
    if (!confirmed) return;
    setBusy(true);
    try {
      await updateMapping({ mappingId, locationId, environment }).unwrap();
      toast.success("Mapping re-pointed");
      setPicker(null);
    } catch (error: any) {
      toast.error("Could not update mapping", { description: error?.data?.message || "Please try again" });
    } finally {
      setBusy(false);
    }
  };

  const onPick = (loc: MasterLocationOption) => {
    if (!picker) return;
    if (picker.mode === "create") void saveReviewed(picker.unitKey, loc.id);
    else void changeMapping(picker.mappingId, loc.id);
  };

  const loading = providersQuery.isLoading && !providers.length;

  return (
    <CourierShell
      activeTab="mapping"
      title="Mapping"
      description="Map synced courier units to FinixMart master thanas — dry-run first, exact matches only."
      actions={
        <Button variant="secondary" onClick={() => { previewQuery.refetch(); savedQuery.refetch(); }}>
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </Button>
      }
    >

      <Notice tone="violet">
        <span className="flex items-start gap-2">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            <b>Dry-run first.</b> Apply inserts only exact-name matches inside the same parent district, as verified
            mappings. Alias spellings, ambiguous names and parent-district mismatches stay in review — nothing is
            overwritten or deleted. A Pathao zone maps once, using the marked representative area for booking when the
            customer address has no specific area.
          </span>
        </span>
      </Notice>

      <Card className="mt-4" title="Scope" subtitle="Sandbox and production catalogues map independently">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Courier provider">
            <select
              className={inputCls}
              value={effectiveProviderId}
              onChange={(e) => { setProviderId(e.target.value); setSavedPage(1); setQ(""); setChoices({}); setFilter("ALL"); }}
              disabled={loading || providers.length === 0}
            >
              {providers.length === 0 && <option value="">No providers</option>}
              {providers.map((p) => (
                <option key={p.id} value={p.id}>{p.displayName}</option>
              ))}
            </select>
          </Field>
          <Field label="Environment" hint={provider && !provider.hasAdapter ? "This provider has no adapter; only stored rows are matched." : "Set by the switch at the top of this page."}>
            <div className="flex h-9 items-center rounded-md border border-slate-200 bg-slate-50 px-3 text-[13px] font-medium text-slate-700">
              {environment === "PRODUCTION" ? "Production" : "Sandbox"}
            </div>
          </Field>
        </div>
      </Card>

      {loading ? (
        <div className="mt-4"><Skeleton rows={5} /></div>
      ) : !effectiveProviderId ? (
        <div className="mt-4">
          <EmptyState icon={<MapPin />} title="No courier providers" body="Add a provider and run a location sync before mapping." />
        </div>
      ) : (
        <>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Stat label="Auto-ready" value={stats?.auto ?? 0} tone="text-[#12805A]" />
            <Stat label="Needs review" value={stats?.needsReview ?? 0} tone="text-amber-600" />
            <Stat label="Unmatched" value={stats?.unmatched ?? 0} tone="text-slate-600" />
            <Stat label="Already mapped" value={stats?.alreadyMapped ?? 0} tone="text-primary" />
            <Stat label="Master thanas" value={stats?.masterThanas ?? 0} tone="text-slate-900" />
          </div>

          <Card className="mt-4" title="Dry-run decisions" subtitle={`${filtered.length} of ${rows.length} provider units in ${environment}`}
            action={
              <div className="flex flex-wrap items-center gap-2">
                <SearchBox value={q} onChange={setQ} placeholder="Filter units…" className="w-full sm:w-56" />
                <Button size="sm" onClick={() => void runApply()} disabled={!stats?.auto || busy} title={!stats?.auto ? "No high-confidence matches to apply" : "Insert AUTO mappings"}>
                  <PlayCircle className="h-3.5 w-3.5" /> Apply {stats?.auto ?? 0} auto
                </Button>
              </div>
            }
          >
            <PillTabs
              className="mb-3"
              value={filter}
              onChange={(k) => setFilter(k as typeof filter)}
              options={[
                { key: "ALL", label: "All", count: stats?.total ?? 0 },
                { key: "AUTO", label: "Auto", count: stats?.auto ?? 0 },
                { key: "NEEDS_REVIEW", label: "Needs review", count: stats?.needsReview ?? 0 },
                { key: "UNMATCHED", label: "Unmatched", count: stats?.unmatched ?? 0 },
                { key: "ALREADY_MAPPED", label: "Mapped", count: stats?.alreadyMapped ?? 0 },
              ]}
            />

            {previewQuery.isLoading ? (
              <Skeleton rows={5} />
            ) : rows.length === 0 ? (
              <EmptyState
                icon={<Layers />}
                title="No synced provider units"
                body={`Run a location sync for ${provider?.displayName ?? "this provider"} in ${environment}, then come back.`}
                action={
                  <Link href="/admin-dashboard/courier/sync">
                    <Button size="sm"><DownloadCloud className="h-3.5 w-3.5" /> Open Location Sync</Button>
                  </Link>
                }
              />
            ) : filtered.length === 0 ? (
              <EmptyState icon={<MapPin />} title="No units match this filter" body="Clear the filter or the search box." />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className={tableCls}>
                    <thead>
                      <tr>
                        <th className={thCls}>Provider unit</th>
                        <th className={thCls}>Decision</th>
                        <th className={thCls}>Master thana</th>
                        <th className={thCls}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleRows.map((row) => (
                        <PreviewRowView
                          key={row.unit.key}
                          row={row}
                          choice={choices[row.unit.key]}
                          onChoice={(id) => setChoices((c) => ({ ...c, [row.unit.key]: id }))}
                          onSave={(locationId) => saveReviewed(row.unit.key, locationId)}
                          onSearch={() => setPicker({ mode: "create", unitKey: row.unit.key, label: row.unit.name })}
                          busy={busy}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
                {filtered.length > PREVIEW_RENDER_CAP && (
                  <p className="mt-2 text-[11px] text-slate-500">
                    Showing the first {PREVIEW_RENDER_CAP} of {filtered.length} units — narrow the search to see the rest.
                    All units are still included when you apply.
                  </p>
                )}
              </>
            )}
          </Card>

          <div id="saved-mappings">
          <Card
            className="mt-4"
            title="Saved mappings"
            subtitle="Verified mappings are used for booking; legacy rows stay unverified until reviewed."
            action={<SearchBox value={savedQ} onChange={(v) => { setSavedQ(v); setSavedPage(1); }} placeholder="Search saved mappings…" className="w-full sm:w-56" />}
            flush
          >
            {savedQuery.isLoading ? (
              <div className="p-4"><Skeleton rows={4} /></div>
            ) : !saved?.rows.length ? (
              <EmptyState icon={<MapPin />} title="No saved mappings yet" body="Apply auto matches or save a reviewed unit above." />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className={tableCls}>
                    <thead>
                      <tr>
                        <th className={thCls}>Provider unit</th>
                        <th className={thCls}>Master thana</th>
                        <th className={thCls}>Status</th>
                        <th className={thCls}>Last synced</th>
                        <th className={thCls}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {saved.rows.map((row) => (
                        <SavedRowView
                          key={row.id}
                          row={row}
                          onChange={() => setPicker({ mode: "edit", mappingId: row.id, label: row.courierAreaName ?? row.locationName ?? row.id })}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pager page={savedPage} pages={savedPages} onPage={setSavedPage} total={saved.total} pageSize={PAGE_SIZE} />
              </>
            )}
          </Card>
          </div>
        </>
      )}

      <LocationPickerDialog
        key={picker ? (picker.mode === "create" ? picker.unitKey : picker.mappingId) : "closed"}
        open={Boolean(picker)}
        title={picker?.mode === "edit" ? `Re-point “${picker.label}”` : `Choose a thana for “${picker?.label ?? ""}”`}
        hint={
          picker?.mode === "edit"
            ? "The provider unit stays the same; only the master thana changes. A thana can be used by one mapping per provider and environment."
            : undefined
        }
        onClose={() => setPicker(null)}
        onPick={onPick}
        busy={busy}
      />
    </CourierShell>
  );
}

function PreviewRowView({
  row,
  choice,
  onChoice,
  onSave,
  onSearch,
  busy,
}: {
  row: MappingPreviewRow;
  choice?: string;
  onChoice: (id: string) => void;
  onSave: (locationId: string) => void;
  onSearch: () => void;
  busy: boolean;
}) {
  const { unit, decision } = row;
  const selected = choice ?? decision.candidates[0]?.id ?? "";
  const candidate = decision.candidates.find((c) => c.id === selected);

  return (
    <tr className="align-top transition-colors hover:bg-primary-tint/30">
      <td className={cx(tdCls, "max-w-[320px] py-3")}>
        <UnitCell unit={unit} />
      </td>
      <td className={cx(tdCls, "py-3")}>
        <DecisionBadge status={decision.status} />
        <p className="mt-1 max-w-[260px] text-[11px] leading-4 text-slate-500">{decision.reason}</p>
      </td>
      <td className={cx(tdCls, "py-3")}>
        {decision.status === "AUTO" && candidate && (
          <div>
            <p className="text-[12px] font-medium text-slate-800">{candidate.name}</p>
            <p className="text-[11px] text-slate-500">{candidate.parentDistrictName}</p>
          </div>
        )}
        {decision.status === "NEEDS_REVIEW" && decision.candidates.length > 0 && (
          <select
            className={cx(inputCls, "max-w-[240px] text-[12px]")}
            value={selected}
            onChange={(e) => onChoice(e.target.value)}
            aria-label={`Master thana for ${unit.name}`}
          >
            {decision.candidates.map((c) => (
              <option key={c.id} value={c.id}>{c.name} · {c.parentDistrictName}</option>
            ))}
          </select>
        )}
        {(decision.status === "NEEDS_REVIEW" || decision.status === "UNMATCHED") && decision.candidates.length === 0 && (
          <p className="text-[11px] text-slate-500">No candidate — pick manually.</p>
        )}
        {decision.status === "ALREADY_MAPPED" && (
          <p className="text-[11px] text-slate-500">Saved below in “Saved mappings”.</p>
        )}
      </td>
      <td className={cx(tdCls, "py-3")}>
        <div className="flex justify-end gap-1">
          {decision.status === "AUTO" && <span className="text-[11px] text-slate-400">Included in apply</span>}
          {decision.status === "NEEDS_REVIEW" && decision.candidates.length > 0 && (
            <>
              <Button size="sm" variant="ghost" onClick={onSearch}>Search</Button>
              <Button size="sm" disabled={!selected || busy} onClick={() => onSave(selected)}>Save</Button>
            </>
          )}
          {decision.status === "NEEDS_REVIEW" && decision.candidates.length === 0 && (
            <Button size="sm" variant="secondary" onClick={onSearch}>Choose thana</Button>
          )}
          {decision.status === "UNMATCHED" && (
            <Button size="sm" variant="secondary" onClick={onSearch}>Choose thana</Button>
          )}
          {decision.status === "ALREADY_MAPPED" && (
            <Button size="sm" variant="ghost" onClick={() => document.getElementById("saved-mappings")?.scrollIntoView({ behavior: "smooth" })}>
              View saved
            </Button>
          )}
        </div>
      </td>
    </tr>
  );
}

function SavedRowView({ row, onChange }: { row: CourierMappingRow; onChange: () => void }) {
  const unitName = [row.courierCityName, row.courierZoneName, row.courierAreaName].filter(Boolean).join(" → ");
  return (
    <tr className="transition-colors hover:bg-slate-50/60">
      <td className={cx(tdCls, "max-w-[320px]")}>
        <p className="truncate text-[12px] font-medium text-slate-800">{unitName || row.courierAreaId}</p>
        <p className="text-[11px] text-slate-500">Area ID {row.courierAreaId}</p>
      </td>
      <td className={tdCls}>
        <p className="text-[12px] font-medium text-slate-800">{row.locationName ?? "—"}</p>
        <p className="text-[11px] text-slate-500">{row.districtName ?? "—"}</p>
      </td>
      <td className={tdCls}>
        {row.legacyUnverified
          ? <Badge tone="amber">Needs review</Badge>
          : <Badge tone="green" dot>Confirmed</Badge>}
      </td>
      <td className={cx(tdCls, "whitespace-nowrap text-[11px] text-slate-500")}>{when(row.lastSyncedAt)}</td>
      <td className={tdCls}>
        <div className="flex justify-end">
          <Button size="sm" variant="secondary" onClick={onChange}>
            <PencilLine className="h-3.5 w-3.5" /> Change
          </Button>
        </div>
      </td>
    </tr>
  );
}

export default MappingPanel;
