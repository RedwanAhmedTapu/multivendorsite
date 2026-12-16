// src/components/courier/hub/MappingPanel.tsx
//
// Master-centric mapping for the Courier Integration Hub.
//
// Default view is the Master Location Directory: one row per eligible master
// THANA (district-parented; test fixtures never qualify) with a per-provider
// mapping status cell. The provider-unit dry-run and the saved-mapping table
// live under the "Provider dry-run" tab.
//
// Rules this UI encodes:
//   · mapping writes are always human-decided or matcher-exact; nothing here
//     fuzzy-matches by name alone.
//   · "Apply" inserts only AUTO rows; bulk apply requires an explicit
//     unit→master pair per row and reports per-row results.
//   · Sandbox and production catalogues map independently.

"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import * as XLSX from "xlsx";
import {
  AlertTriangle, CheckCircle2, DownloadCloud, Eye, FileSpreadsheet, History,
  Layers, MapPin, PencilLine, PlayCircle, Power, RefreshCw, ShieldCheck,
  Trash2, XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  Badge, Button, Card, EmptyState, Field, Modal, Notice, Pager,
  PillTabs, SearchBox, Skeleton, cx, inputCls, tableCls, tdCls, thCls,
} from "@/components/payouts/ui";
import { CourierShell } from "@/components/courier/CourierShell";
import { CourierProviderBrand } from "@/components/courier/CourierProviderLogo";
import { useCourierEnvironment } from "@/components/courier/CourierEnvironment";
import {
  useApplyMappingsMutation,
  useBulkApplyMappingsMutation,
  useBulkDeleteCourierMappingsMutation,
  useCreateReviewedMappingMutation,
  useDeleteCourierMappingMutation,
  useExportMappingPreviewMutation,
  useGetCourierHubProvidersQuery,
  useGetMappingDirectoryDetailQuery,
  useGetMappingDirectoryQuery,
  useGetCourierMappingHistoryQuery,
  useGetMappingsQuery,
  useGetMasterLocationsQuery,
  useGetMappingPreviewQuery,
  useLazyGetMappingDirectoryQuery,
  useUpdateCourierMappingMutation,
  useUpdateMappingLocationMutation,
  type CourierHubProvider,
  type CourierMappingRow,
  type DirectoryProvider,
  type DirectoryRow,
  type MappingCellStatus,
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

const CELL_META: Record<MappingCellStatus, { tone: "green" | "amber" | "red" | "slate" | "blue"; label: string }> = {
  NOT_MAPPED: { tone: "slate", label: "Not mapped" },
  AUTO_CANDIDATE: { tone: "green", label: "Auto candidate" },
  NEEDS_REVIEW: { tone: "amber", label: "Needs review" },
  MANUALLY_MAPPED: { tone: "blue", label: "Manual" },
  VERIFIED: { tone: "green", label: "Verified" },
  DISABLED: { tone: "slate", label: "Disabled" },
  CONFLICT: { tone: "red", label: "Conflict" },
};

const OVERALL_OPTIONS: Array<{ key: string; label: string }> = [
  { key: "", label: "All statuses" },
  { key: "NOT_MAPPED", label: "Not mapped" },
  { key: "AUTO_CANDIDATE", label: "Auto candidate" },
  { key: "NEEDS_REVIEW", label: "Needs review" },
  { key: "MANUALLY_MAPPED", label: "Manually mapped" },
  { key: "VERIFIED", label: "Verified" },
  { key: "DISABLED", label: "Disabled" },
  { key: "CONFLICT", label: "Conflict" },
];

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

function CellBadge({ status }: { status?: MappingCellStatus }) {
  if (!status) return <span className="text-[11px] text-slate-400">—</span>;
  const meta = CELL_META[status];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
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

// ==================== DIRECTORY ====================

function DirectoryView({
  environment,
  providers: hubProviders,
  onOpenDetail,
  onBulkMap,
}: {
  environment: "SANDBOX" | "PRODUCTION";
  providers: CourierHubProvider[];
  onOpenDetail: (locationId: string) => void;
  onBulkMap: (rows: DirectoryRow[]) => void;
}) {
  const [qInput, setQInput] = useState("");
  const [q, setQ] = useState("");
  const [districtId, setDistrictId] = useState("");
  const [providerId, setProviderId] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [exporting, setExporting] = useState(false);
  const [fetchAll] = useLazyGetMappingDirectoryQuery();

  useEffect(() => {
    const t = setTimeout(() => { setQ(qInput.trim()); setPage(1); }, 400);
    return () => clearTimeout(t);
  }, [qInput]);

  const query = useGetMappingDirectoryQuery({
    environment,
    q: q || undefined,
    districtId: districtId || undefined,
    providerId: providerId || undefined,
    status: status || undefined,
    page,
    take: PAGE_SIZE,
  });
  const dir = query.data?.data;
  const rows = dir?.rows ?? [];
  const providers = dir?.providers ?? [];
  const providerIds = dir?.providerIds ?? [];
  const pages = Math.max(1, Math.ceil((dir?.total ?? 0) / PAGE_SIZE));

  // Stable column set: every hub provider gets a column; providers without any
  // catalogue/mapping data in this environment render "—" (e.g. Steadfast,
  // which does not support location sync).
  const columns: DirectoryProvider[] = useMemo(() => {
    const seen = new Set(providerIds);
    const cols: DirectoryProvider[] = providers.map((p) => ({ id: p.id, slug: p.slug, name: p.name }));
    for (const hp of hubProviders ?? []) {
      if (!seen.has(hp.id)) {
        cols.push({ id: hp.id, slug: hp.slug ?? hp.id, name: hp.displayName ?? hp.name ?? hp.id });
      }
    }
    return cols;
  }, [providers, providerIds, hubProviders]);

  const stats = dir?.stats;
  const pageIds = rows.map((r) => r.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selected.has(id));

  const toggleRow = (id: string, checked: boolean) =>
    setSelected((cur) => {
      const next = new Set(cur);
      if (checked) next.add(id); else next.delete(id);
      return next;
    });

  const togglePage = (checked: boolean) =>
    setSelected((cur) => {
      const next = new Set(cur);
      for (const id of pageIds) {
        if (checked) next.add(id); else next.delete(id);
      }
      return next;
    });

  const selectedRows = rows.filter((r) => selected.has(r.id));

  const handleExport = async () => {
    setExporting(true);
    try {
      const all: DirectoryRow[] = [];
      let p = 1;
      for (;;) {
        const res = await fetchAll({
          environment,
          q: q || undefined,
          districtId: districtId || undefined,
          providerId: providerId || undefined,
          status: status || undefined,
          page: p,
          take: 100,
        }).unwrap();
        const data = res.data;
        if (!data?.rows.length) break;
        all.push(...data.rows);
        if (all.length >= data.total || p * 100 >= 5000) break;
        p += 1;
      }
      const header = ["District", "Thana/Upazila", "Master ID", ...columns.map((c) => c.name), "Overall", "Last mapping at"];
      const body = all.map((r) => [
        r.districtName,
        r.name,
        r.externalCode ?? r.id,
        ...columns.map((c) => (providerIds.includes(c.id) ? CELL_META[r.cells[c.id] ?? "NOT_MAPPED"].label : "N/A")),
        CELL_META[r.overall].label,
        r.lastMappingAt ? new Date(r.lastMappingAt).toISOString() : "",
      ]);
      const ws = XLSX.utils.aoa_to_sheet([header, ...body]);
      ws["!cols"] = header.map(() => ({ wch: 18 }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Master Locations");
      XLSX.writeFile(wb, `courier-mapping-directory-${environment.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.xlsx`);
      toast.success(`Exported ${all.length} master locations`);
    } catch (error: any) {
      toast.error("Export failed", { description: error?.data?.message || "Please try again" });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Master thanas" value={stats?.total ?? 0} tone="text-slate-900" />
        <Stat label="Not mapped" value={stats?.notMapped ?? 0} tone="text-slate-600" />
        <Stat label="Auto candidates" value={stats?.autoCandidate ?? 0} tone="text-[#12805A]" />
        <Stat label="Needs review" value={stats?.needsReview ?? 0} tone="text-amber-600" />
        <Stat label="In progress" value={stats?.inProgress ?? 0} tone="text-primary" />
      </div>

      <Card
        className="mt-4"
        title="Master location directory"
        subtitle="One row per master thana — provider columns show each courier's mapping state for this environment"
        flush
        action={
          <div className="flex flex-wrap items-center gap-2">
            <SearchBox value={qInput} onChange={setQInput} placeholder="Search district, thana or ID…" className="w-full sm:w-56" />
            <select className={cx(inputCls, "max-w-[150px] text-[12px]")} value={districtId} onChange={(e) => { setDistrictId(e.target.value); setPage(1); }} aria-label="District filter">
              <option value="">All districts</option>
              {(dir?.districts ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <select className={cx(inputCls, "max-w-[150px] text-[12px]")} value={providerId} onChange={(e) => { setProviderId(e.target.value); setPage(1); }} aria-label="Provider filter">
              <option value="">All providers</option>
              {columns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select className={cx(inputCls, "max-w-[150px] text-[12px]")} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Status filter">
              {OVERALL_OPTIONS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
            </select>
            <Button size="sm" variant="secondary" onClick={handleExport} disabled={exporting || !dir?.total} title="Export filtered directory to Excel">
              <FileSpreadsheet className="h-3.5 w-3.5" /> {exporting ? "Exporting…" : "Export"}
            </Button>
          </div>
        }
      >
        {query.isLoading && !dir ? (
          <div className="p-4"><Skeleton rows={6} /></div>
        ) : query.isError ? (
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-6">
            <p className="text-[12.5px] text-slate-600">Could not load the mapping directory.</p>
            <Button size="sm" variant="secondary" onClick={() => query.refetch()}><RefreshCw className="h-3.5 w-3.5" /> Retry</Button>
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<MapPin />}
            title="No master locations"
            body={dir?.total === 0 && !q && !districtId && !status
              ? "The master location hierarchy has not been imported yet — seeded thanas appear here automatically once present."
              : "No master locations match these filters."}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/60 px-4 py-2">
              <label className="flex items-center gap-1.5 text-[12px] text-slate-600">
                <input type="checkbox" checked={allPageSelected} onChange={(e) => togglePage(e.target.checked)} />
                Select page
              </label>
              <span className="text-[11px] text-slate-500">{selected.size} selected</span>
              <div className="ml-auto">
                <Button size="sm" onClick={() => onBulkMap(selectedRows)} disabled={!selected.size} title="Map each selected master location to an individually chosen provider unit">
                  Map selected…
                </Button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className={tableCls}>
                <thead>
                  <tr>
                    <th className={thCls}></th>
                    <th className={thCls}>District</th>
                    <th className={thCls}>Thana / Upazila</th>
                    <th className={thCls}>Master ID</th>
                    {columns.map((c) => (
                      <th key={c.id} className={thCls}>{c.name}</th>
                    ))}
                    <th className={thCls}>Overall</th>
                    <th className={thCls}>Last updated</th>
                    <th className={thCls}></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr
                      key={row.id}
                      className="cursor-pointer transition-colors hover:bg-primary-tint/30"
                      onClick={() => onOpenDetail(row.id)}
                    >
                      <td className={tdCls} onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selected.has(row.id)}
                          onChange={(e) => toggleRow(row.id, e.target.checked)}
                          aria-label={`Select ${row.name}`}
                        />
                      </td>
                      <td className={tdCls}>{row.districtName}</td>
                      <td className={cx(tdCls, "font-medium text-slate-800")}>{row.name}</td>
                      <td className={cx(tdCls, "font-mono text-[11px] text-slate-500")}>{row.externalCode ?? row.id.slice(0, 10)}</td>
                      {columns.map((c) => (
                        <td key={c.id} className={tdCls}>
                          {providerIds.includes(c.id) ? <CellBadge status={row.cells[c.id]} /> : <span className="text-[11px] text-slate-400">N/A</span>}
                        </td>
                      ))}
                      <td className={tdCls}><CellBadge status={row.overall} /></td>
                      <td className={cx(tdCls, "whitespace-nowrap text-[11px] text-slate-500")}>{when(row.lastMappingAt ?? row.updatedAt)}</td>
                      <td className={tdCls} onClick={(e) => e.stopPropagation()}>
                        <Button size="sm" variant="ghost" onClick={() => onOpenDetail(row.id)} title="Open mapping workspace">
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager page={page} pages={pages} onPage={setPage} total={dir?.total ?? 0} pageSize={PAGE_SIZE} />
          </>
        )}
      </Card>
    </div>
  );
}

// ==================== DETAIL DRAWER ====================

function DirectoryDrawer({
  locationId,
  environment,
  providers,
  onClose,
  onChanged,
  busy,
  setBusy,
}: {
  locationId: string | null;
  environment: "SANDBOX" | "PRODUCTION";
  providers: DirectoryProvider[];
  onClose: () => void;
  onChanged: () => void;
  busy: boolean;
  setBusy: (v: boolean) => void;
}) {
  const { requestConfirm } = useCourierEnvironment();
  const detailQuery = useGetMappingDirectoryDetailQuery(
    { locationId: locationId ?? "", environment },
    { skip: !locationId },
  );
  const detail = detailQuery.data?.data;
  const [bulkApply] = useBulkApplyMappingsMutation();
  const [updateCourierMapping] = useUpdateCourierMappingMutation();
  const [deleteCourierMapping] = useDeleteCourierMappingMutation();

  const saveCandidate = async (providerId: string, unitKey: string) => {
    const confirmed = await requestConfirm({
      provider: providers.find((p) => p.id === providerId)?.name ?? providerId,
      action: "Save this provider unit as the mapping for this master location",
      detail: "Writes one verified mapping for the selected environment. A master thana can hold one mapping per provider.",
      confirmLabel: environment === "PRODUCTION" ? "Run in PRODUCTION" : "Save mapping",
    });
    if (!confirmed) return;
    setBusy(true);
    try {
      const res = await bulkApply({
        providerId,
        environment,
        items: [{ unitKey, locationId: locationId! }],
        reason: "Saved from mapping workspace",
      }).unwrap();
      const row = res.data?.results?.[0];
      if (row?.status === "created") toast.success("Mapping saved");
      else toast.error("Could not save mapping", { description: row?.message || "Skipped" });
      onChanged();
    } catch (error: any) {
      toast.error("Could not save mapping", { description: error?.data?.message || "Please try again" });
    } finally {
      setBusy(false);
    }
  };

  const toggleMapping = async (mappingId: string, activate: boolean) => {
    const confirmed = await requestConfirm({
      provider: "this provider",
      action: activate ? "Activate this mapping" : "Deactivate this mapping",
      detail: activate
        ? "The mapping becomes usable for quotes and booking again."
        : "The mapping stops being used for new quotes and bookings. Existing shipments are unaffected.",
      confirmLabel: activate ? "Activate" : "Deactivate",
      destructive: !activate,
    });
    if (!confirmed) return;
    setBusy(true);
    try {
      await updateCourierMapping({
        mappingId,
        environment,
        isActive: activate,
        reason: activate ? "Re-activated via mapping workspace" : "Deactivated via mapping workspace",
      }).unwrap();
      toast.success(activate ? "Mapping activated" : "Mapping deactivated");
      onChanged();
    } catch (error: any) {
      toast.error("Could not update mapping", { description: error?.data?.message || "Please try again" });
    } finally {
      setBusy(false);
    }
  };

  const verifyMapping = async (mappingId: string) => {
    const confirmed = await requestConfirm({
      provider: "this provider",
      action: "Mark this legacy mapping as verified",
      detail: "Records that an admin has confirmed the provider ids against the master location.",
      confirmLabel: "Mark verified",
    });
    if (!confirmed) return;
    setBusy(true);
    try {
      await updateCourierMapping({ mappingId, environment, legacyUnverified: false, reason: "Verified via mapping workspace" }).unwrap();
      toast.success("Mapping marked verified");
      onChanged();
    } catch (error: any) {
      toast.error("Could not verify mapping", { description: error?.data?.message || "Please try again" });
    } finally {
      setBusy(false);
    }
  };

  const deleteMapping = async (mappingId: string, label: string) => {
    const confirmed = await requestConfirm({
      provider: "this provider",
      action: `Delete mapping “${label}”`,
      detail: "Permanently removes this provider→master mapping. Quotes and bookings for this route will fail until remapped. An audit snapshot is kept.",
      confirmLabel: environment === "PRODUCTION" ? "Delete in PRODUCTION" : "Delete mapping",
      destructive: true,
    });
    if (!confirmed) return;
    const phrase = environment === "PRODUCTION"
      ? window.prompt('Type PRODUCTION to confirm deleting live courier mappings:')
      : undefined;
    if (environment === "PRODUCTION" && phrase !== "PRODUCTION") {
      toast.error("Deletion cancelled — confirmation phrase not entered");
      return;
    }
    setBusy(true);
    try {
      await deleteCourierMapping({
        mappingId,
        environment,
        confirm: true,
        confirmPhrase: phrase ?? undefined,
        reason: "Deleted via mapping workspace",
      }).unwrap();
      toast.success("Mapping deleted");
      onChanged();
    } catch (error: any) {
      toast.error("Could not delete mapping", { description: error?.data?.message || "Please try again" });
    } finally {
      setBusy(false);
    }
  };

  if (!locationId) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/30" onClick={onClose}>
      <div
        className="flex h-full w-full max-w-2xl flex-col overflow-y-auto bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Mapping workspace"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-500">
              {detail?.location.districtName ?? "…"} · Master location
            </p>
            <h2 className="mt-0.5 text-[18px] font-semibold tracking-tight text-slate-900">
              {detail?.location.name ?? "…"}
            </h2>
            <p className="mt-0.5 font-mono text-[11px] text-slate-500">
              {detail?.location.externalCode ?? detail?.location.id}
            </p>
          </div>
          <Button size="sm" variant="ghost" onClick={onClose}>Close</Button>
        </div>

        <div className="flex-1 space-y-4 px-5 py-4">
          {detailQuery.isLoading ? (
            <Skeleton rows={5} />
          ) : !detail ? (
            <p className="text-[12px] text-slate-500">Could not load this location.</p>
          ) : (
            <>
              {detail.providers.map((prov) => (
                <section key={prov.id} className="rounded border border-slate-200">
                  <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-3 py-2">
                    <div className="flex items-center gap-2">
                      <CourierProviderBrand name={prov.slug} displayName={prov.name} size={20} />
                      <span className="text-[13px] font-semibold text-slate-800">{prov.name}</span>
                      <CellBadge status={prov.status} />
                    </div>
                    <span className="text-[11px] text-slate-500">{prov.mappings.length} mapping{prov.mappings.length === 1 ? "" : "s"}</span>
                  </header>

                  {prov.mappings.length > 0 && (
                    <ul className="divide-y divide-slate-100">
                      {prov.mappings.map((m) => (
                        <li key={m.id} className="px-3 py-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-[12px] font-medium text-slate-800">
                                {[m.courierCityName, m.courierZoneName, m.courierAreaName].filter(Boolean).join(" → ") || m.courierAreaId}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {m.environment}
                                {m.isActive === false && " · inactive"}
                                {m.legacyUnverified && " · unverified"}
                                {" · "}synced {when(m.lastSyncedAt)}
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {m.legacyUnverified && m.isActive !== false && (
                                <Button size="sm" variant="ghost" disabled={busy} onClick={() => verifyMapping(m.id)}>
                                  <ShieldCheck className="h-3.5 w-3.5" /> Verify
                                </Button>
                              )}
                              <Button size="sm" variant="ghost" disabled={busy} onClick={() => toggleMapping(m.id, m.isActive === false)}>
                                <Power className="h-3.5 w-3.5" /> {m.isActive === false ? "Enable" : "Disable"}
                              </Button>
                              <Button size="sm" variant="danger" disabled={busy} onClick={() => deleteMapping(m.id, m.courierAreaName ?? m.courierAreaId)}>
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}

                  {prov.candidates.length === 0 ? (
                    <p className="px-3 py-3 text-[12px] text-slate-500">
                      No provider units in this district's catalogue — the location sync may be incomplete for this provider.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {prov.candidates.slice(0, 40).map((cand) => {
                        const { unit, decision } = cand;
                        const already = Boolean(cand.existingMappingId);
                        const pickable = !already && decision.status !== "ALREADY_MAPPED" && Boolean(unit.areaId);
                        return (
                          <li key={unit.key} className="px-3 py-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate text-[12px] font-medium text-slate-800">
                                  {unit.name}
                                  <span className="ml-1.5 font-normal text-slate-500">
                                    {[unit.cityName, unit.zoneName].filter(Boolean).join(" → ")}
                                  </span>
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {already
                                    ? "Already mapped"
                                    : decision.reason}
                                  {unit.areaName ? ` · area ${unit.areaName}` : ""}
                                </p>
                              </div>
                              {pickable && (
                                <Button
                                  size="sm"
                                  variant={decision.status === "AUTO" ? "primary" : "secondary"}
                                  disabled={busy}
                                  onClick={() => saveCandidate(prov.id, unit.key)}
                                >
                                  {decision.status === "AUTO" ? "Apply" : "Map"}
                                </Button>
                              )}
                              {already && <Badge tone="blue">Mapped</Badge>}
                            </div>
                          </li>
                        );
                      })}
                      {prov.candidates.length > 40 && (
                        <li className="px-3 py-2 text-[11px] text-slate-500">
                          Showing 40 of {prov.candidates.length} candidate units.
                        </li>
                      )}
                    </ul>
                  )}
                </section>
              ))}

              {detail.history.length > 0 && (
                <section className="rounded border border-slate-200">
                  <header className="border-b border-slate-100 bg-slate-50/70 px-3 py-2">
                    <p className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-800">
                      <History className="h-3.5 w-3.5" /> Change history
                    </p>
                  </header>
                  <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto">
                    {detail.history.map((h) => (
                      <li key={h.id} className="px-3 py-2 text-[11px] text-slate-600">
                        <span className="font-medium text-slate-800">{h.action}</span>
                        {" · "}{when(h.createdAt)}{h.userId ? ` · ${h.userId}` : ""}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ==================== BULK MAP ====================

function BulkRowPicker({
  row,
  providers,
  environment,
  selection,
  onChange,
}: {
  row: { id: string; name: string; districtName: string };
  providers: DirectoryProvider[];
  environment: "SANDBOX" | "PRODUCTION";
  selection?: { providerId: string; unitKey: string };
  onChange: (v: { providerId: string; unitKey: string } | null) => void;
}) {
  const [providerId, setProviderId] = useState(selection?.providerId ?? providers[0]?.id ?? "");
  const detailQuery = useGetMappingDirectoryDetailQuery({ locationId: row.id, environment });
  const detail = detailQuery.data?.data;
  const prov = detail?.providers.find((p) => p.id === providerId);
  const units = prov?.candidates ?? [];

  return (
    <li className="px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] font-medium text-slate-800">{row.name}</p>
          <p className="text-[11px] text-slate-500">{row.districtName}</p>
        </div>
        <select
          className={cx(inputCls, "max-w-[140px] text-[12px]")}
          value={providerId}
          onChange={(e) => { setProviderId(e.target.value); onChange(null); }}
          aria-label={`Provider for ${row.name}`}
        >
          {providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select
          className={cx(inputCls, "max-w-[240px] text-[12px]")}
          value={selection?.unitKey ?? ""}
          onChange={(e) => onChange(e.target.value ? { providerId, unitKey: e.target.value } : null)}
          aria-label={`Provider unit for ${row.name}`}
          disabled={detailQuery.isLoading}
        >
          <option value="">{detailQuery.isLoading ? "Loading units…" : units.length ? "Choose provider unit…" : "No units in catalogue"}</option>
          {units.map((c) => (
            <option key={c.unit.key} value={c.unit.key}>
              {[c.unit.cityName, c.unit.zoneName, c.unit.name].filter(Boolean).join(" · ")}
              {c.decision.status === "AUTO" ? " (auto)" : ""}
            </option>
          ))}
        </select>
      </div>
    </li>
  );
}

function BulkMapModal({
  rows,
  providers,
  environment,
  onClose,
  onDone,
}: {
  rows: Array<{ id: string; name: string; districtName: string }>;
  providers: DirectoryProvider[];
  environment: "SANDBOX" | "PRODUCTION";
  onClose: () => void;
  onDone: () => void;
}) {
  const [selections, setSelections] = useState<Record<string, { providerId: string; unitKey: string } | null>>({});
  const [bulkApply, { isLoading: applying }] = useBulkApplyMappingsMutation();
  const [results, setResults] = useState<Array<{ locationId: string; name: string; status: string; message?: string }>>([]);

  const chosen = Object.entries(selections).filter(([, v]) => v?.unitKey);
  const allSameProvider = chosen.every(([, v]) => v!.providerId === chosen[0]?.[1]?.providerId);

  const runApply = async () => {
    if (!chosen.length) return;
    // bulk-apply is per provider; group items by provider.
    const byProvider = new Map<string, Array<{ unitKey: string; locationId: string }>>();
    for (const [locationId, v] of chosen) {
      if (!byProvider.has(v!.providerId)) byProvider.set(v!.providerId, []);
      byProvider.get(v!.providerId)!.push({ unitKey: v!.unitKey, locationId });
    }
    const out: typeof results = [];
    for (const [pid, items] of byProvider) {
      try {
        const res = await bulkApply({
          providerId: pid,
          environment,
          items,
          reason: "Bulk map from directory",
        }).unwrap();
        const nameByLoc = new Map(rows.map((r) => [r.id, r.name]));
        for (const r of res.data?.results ?? []) {
          out.push({ locationId: r.locationId, name: nameByLoc.get(r.locationId) ?? r.locationId, status: r.status, message: r.message });
        }
      } catch (error: any) {
        toast.error("Bulk apply failed", { description: error?.data?.message || "Please try again" });
      }
    }
    setResults(out);
    onDone();
  };

  return (
    <Modal
      open={rows.length > 0}
      title={`Map ${rows.length} master location${rows.length === 1 ? "" : "s"}`}
      onClose={onClose}
      footer={
        results.length ? (
          <Button variant="secondary" onClick={onClose}>Done</Button>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose} disabled={applying}>Cancel</Button>
            <Button onClick={() => void runApply()} disabled={!chosen.length || applying}>
              {applying ? "Saving…" : `Save ${chosen.length} mapping${chosen.length === 1 ? "" : "s"}`}
            </Button>
          </>
        )
      }
    >
      {!allSameProvider && chosen.length > 1 && (
        <Notice tone="amber">
          <span className="text-[12px]">Rows use different providers — they will be applied as separate bulk operations.</span>
        </Notice>
      )}
      {results.length ? (
        <ul className="mt-2 max-h-72 divide-y divide-slate-100 overflow-y-auto rounded border border-slate-200">
          {results.map((r, i) => (
            <li key={i} className="flex items-center justify-between gap-2 px-3 py-2 text-[12px]">
              <span className="font-medium text-slate-800">{r.name}</span>
              <span className={cx("text-[11px]", r.status === "created" ? "text-[#12805A]" : r.status === "skipped" ? "text-amber-600" : "text-rose-600")}>
                {r.status}{r.message ? ` — ${r.message}` : ""}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <p className="mb-2 text-[12px] leading-5 text-slate-600">
            Pick a provider unit for each master location. Units come from the synced catalogue in this
            location's district; every row is revalidated server-side before saving.
          </p>
          <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto rounded border border-slate-200">
            {rows.map((r) => (
              <BulkRowPicker
                key={r.id}
                row={r}
                providers={providers}
                environment={environment}
                selection={selections[r.id] ?? undefined}
                onChange={(v) => setSelections((cur) => ({ ...cur, [r.id]: v }))}
              />
            ))}
          </ul>
        </>
      )}
    </Modal>
  );
}

// ==================== MAIN ====================

export function MappingPanel() {
  const [view, setView] = useState<"directory" | "dryrun">("directory");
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
    { skip: !effectiveProviderId || view !== "dryrun" },
  );
  const preview = previewQuery.data?.data;

  const [applyMappings] = useApplyMappingsMutation();
  const [createReviewed] = useCreateReviewedMappingMutation();
  const [updateMapping] = useUpdateMappingLocationMutation();
  const [updateCourierMapping] = useUpdateCourierMappingMutation();
  const [deleteCourierMapping] = useDeleteCourierMappingMutation();
  const [bulkDeleteMappings] = useBulkDeleteCourierMappingsMutation();
  const [exportPreview] = useExportMappingPreviewMutation();
  const [exportingPreview, setExportingPreview] = useState(false);

  const [savedQ, setSavedQ] = useState("");
  const [savedPage, setSavedPage] = useState(1);
  const [savedFilter, setSavedFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE" | "LEGACY">("ALL");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [historyFor, setHistoryFor] = useState<string | null>(null);
  const savedQuery = useGetMappingsQuery(
    {
      providerId: effectiveProviderId,
      environment,
      q: savedQ.trim() || undefined,
      isActive: savedFilter === "ACTIVE" ? true : savedFilter === "INACTIVE" ? false : undefined,
      legacyUnverified: savedFilter === "LEGACY" ? true : undefined,
      take: PAGE_SIZE,
      skip: (savedPage - 1) * PAGE_SIZE,
    },
    { skip: !effectiveProviderId || view !== "dryrun" },
  );
  const saved = savedQuery.data?.data;
  const savedPages = Math.max(1, Math.ceil((saved?.total ?? 0) / PAGE_SIZE));

  const [detailFor, setDetailFor] = useState<string | null>(null);
  const [bulkRows, setBulkRows] = useState<Array<{ id: string; name: string; districtName: string }>>([]);
  const directoryProviders = (providers as any[]).map((p) => ({
    id: p.id,
    slug: p.slug ?? p.id,
    name: p.displayName ?? p.name ?? p.id,
  }));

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

  /** PRODUCTION deletes need the typed phrase on top of the confirm modal. */
  const productionPhrase = async (): Promise<string | undefined> => {
    if (environment !== "PRODUCTION") return undefined;
    const phrase = window.prompt(
      'Type PRODUCTION to confirm deleting live courier mappings:',
    );
    return phrase === "PRODUCTION" ? phrase : null as unknown as string;
  };

  const handleExportPreview = async () => {
    setExportingPreview(true);
    try {
      const blob = await exportPreview({ providerId: effectiveProviderId, environment }).unwrap();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `courier-dryrun-${provider?.slug ?? "provider"}-${environment.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Dry-run exported");
    } catch (error: any) {
      toast.error("Export failed", { description: error?.data?.message || "Please try again" });
    } finally {
      setExportingPreview(false);
    }
  };

  const toggleActive = async (row: CourierMappingRow) => {
    const next = !row.isActive;
    const confirmed = await requestConfirm({
      provider: provider?.displayName ?? "this provider",
      action: next ? "Activate this mapping" : "Deactivate this mapping",
      detail: next
        ? "The mapping becomes usable for quotes and booking again."
        : "The mapping stops being used for new quotes and bookings. Existing shipments are unaffected. Nothing is deleted.",
      confirmLabel: next ? "Activate" : "Deactivate",
      destructive: !next,
    });
    if (!confirmed) return;
    setBusy(true);
    try {
      await updateCourierMapping({
        mappingId: row.id,
        environment,
        isActive: next,
        reason: next ? "Re-activated via mapping admin" : "Deactivated via mapping admin",
      }).unwrap();
      toast.success(next ? "Mapping activated" : "Mapping deactivated");
    } catch (error: any) {
      toast.error("Could not update mapping", { description: error?.data?.message || "Please try again" });
    } finally {
      setBusy(false);
    }
  };

  const verifyMapping = async (row: CourierMappingRow) => {
    const confirmed = await requestConfirm({
      provider: provider?.displayName ?? "this provider",
      action: "Mark this legacy mapping as verified",
      detail: "Records that an admin has confirmed the provider ids against the master location. It becomes eligible as verified mapping data.",
      confirmLabel: "Mark verified",
    });
    if (!confirmed) return;
    setBusy(true);
    try {
      await updateCourierMapping({
        mappingId: row.id,
        environment,
        legacyUnverified: false,
        reason: "Verified via mapping admin",
      }).unwrap();
      toast.success("Mapping marked verified");
    } catch (error: any) {
      toast.error("Could not verify mapping", { description: error?.data?.message || "Please try again" });
    } finally {
      setBusy(false);
    }
  };

  const deleteOne = async (row: CourierMappingRow) => {
    const confirmed = await requestConfirm({
      provider: provider?.displayName ?? "this provider",
      action: `Delete mapping “${row.courierAreaName ?? row.locationName ?? row.id}”`,
      detail:
        "Permanently removes this provider→master mapping. Quotes and bookings for this route will fail until a mapping is recreated. " +
        "An audit snapshot is kept, so the row can be restored from history.",
      confirmLabel: environment === "PRODUCTION" ? "Delete in PRODUCTION" : "Delete mapping",
      destructive: true,
    });
    if (!confirmed) return;
    const phrase = await productionPhrase();
    if (environment === "PRODUCTION" && phrase !== "PRODUCTION") {
      toast.error("Deletion cancelled — confirmation phrase not entered");
      return;
    }
    setBusy(true);
    try {
      await deleteCourierMapping({
        mappingId: row.id,
        environment,
        confirm: true,
        confirmPhrase: phrase,
        reason: "Deleted via mapping admin",
      }).unwrap();
      toast.success("Mapping deleted");
    } catch (error: any) {
      toast.error("Could not delete mapping", { description: error?.data?.message || "Please try again" });
    } finally {
      setBusy(false);
    }
  };

  const deleteSelected = async () => {
    const ids = [...selectedIds];
    if (!ids.length) return;
    const confirmed = await requestConfirm({
      provider: provider?.displayName ?? "this provider",
      action: `Delete ${ids.length} selected mapping${ids.length === 1 ? "" : "s"}`,
      detail:
        "Permanently removes the selected provider→master mappings. Routes they covered will fail quoting/booking until remapped. " +
        "Every record is audit-snapshotted before deletion under one bulk operation id.",
      confirmLabel: environment === "PRODUCTION" ? "Delete in PRODUCTION" : `Delete ${ids.length} mappings`,
      destructive: true,
    });
    if (!confirmed) return;
    const phrase = await productionPhrase();
    if (environment === "PRODUCTION" && phrase !== "PRODUCTION") {
      toast.error("Deletion cancelled — confirmation phrase not entered");
      return;
    }
    setBusy(true);
    try {
      const result = await bulkDeleteMappings({
        ids,
        environment,
        confirm: true,
        confirmPhrase: phrase,
        reason: "Bulk delete via mapping admin",
      }).unwrap();
      const d = result.data;
      toast.success(`Deleted ${d?.deleted ?? 0} mapping${(d?.deleted ?? 0) === 1 ? "" : "s"}`, {
        description: d && (d.skipped || d.errors) ? `${d.skipped} skipped, ${d.errors} failed` : undefined,
      });
      setSelectedIds(new Set());
    } catch (error: any) {
      toast.error("Bulk delete failed", { description: error?.data?.message || "Please try again" });
    } finally {
      setBusy(false);
    }
  };

  const loading = providersQuery.isLoading && !providers.length;

  return (
    <CourierShell
      activeTab="mapping"
      title="Mapping"
      description="Map synced courier units to FinixMart master thanas — directory first, exact matches only."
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
            <b>Directory first.</b> Each master thana shows its mapping state per courier. Auto candidates and
            exact matches can be applied safely; aliases and ambiguous names always need a human pick.
            Nothing overwrites or deletes an existing mapping silently.
          </span>
        </span>
      </Notice>

      <PillTabs
        className="mt-4"
        value={view}
        onChange={(k) => setView(k as typeof view)}
        options={[
          { key: "directory", label: "Master locations" },
          { key: "dryrun", label: "Provider dry-run", count: stats?.total },
        ]}
      />

      {view === "directory" ? (
        <div className="mt-4">
          <DirectoryView
            environment={environment}
            providers={providers as any}
            onOpenDetail={setDetailFor}
            onBulkMap={(rows) =>
              setBulkRows(rows.map((r) => ({ id: r.id, name: r.name, districtName: r.districtName })))
            }
          />
        </div>
      ) : loading ? (
        <div className="mt-4"><Skeleton rows={5} /></div>
      ) : !effectiveProviderId ? (
        <div className="mt-4">
          <EmptyState icon={<MapPin />} title="No courier providers" body="Add a provider and run a location sync before mapping." />
        </div>
      ) : (
        <>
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
                {provider && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                    <CourierProviderBrand
                      name={provider.name}
                      displayName={provider.displayName}
                      logo={provider.logo}
                      size={18}
                    />
                    {provider.displayName}
                  </p>
                )}
              </Field>
              <Field label="Environment" hint={provider && !provider.hasAdapter ? "This provider has no adapter; only stored rows are matched." : "Set by the switch at the top of this page."}>
                <div className="flex h-9 items-center rounded-md border border-slate-200 bg-slate-50 px-3 text-[13px] font-medium text-slate-700">
                  {environment === "PRODUCTION" ? "Production" : "Sandbox"}
                </div>
              </Field>
            </div>
          </Card>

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
                <Button size="sm" variant="secondary" onClick={handleExportPreview} disabled={exportingPreview || !rows.length} title="Export all dry-run decisions to Excel">
                  <FileSpreadsheet className="h-3.5 w-3.5" /> {exportingPreview ? "Exporting…" : "Export"}
                </Button>
                <Button size="sm" onClick={() => void runApply()} disabled={!stats?.auto || busy} title={!stats?.auto ? "No eligible auto matches — review or map them manually first" : "Insert AUTO mappings only; review/unmatched rows are preserved"}>
                  <PlayCircle className="h-3.5 w-3.5" /> Apply {stats?.auto ?? 0} safe match{(stats?.auto ?? 0) === 1 ? "" : "es"}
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
            subtitle="Verified mappings are used for booking; legacy rows stay unverified until reviewed. Inactive rows are skipped by quotes and booking."
            action={
              <div className="flex flex-wrap items-center gap-2">
                <select
                  className={cx(inputCls, "max-w-[160px] text-[12px]")}
                  value={savedFilter}
                  onChange={(e) => { setSavedFilter(e.target.value as typeof savedFilter); setSavedPage(1); setSelectedIds(new Set()); }}
                  aria-label="Mapping status filter"
                >
                  <option value="ALL">All statuses</option>
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                  <option value="LEGACY">Legacy / unverified</option>
                </select>
                <SearchBox value={savedQ} onChange={(v) => { setSavedQ(v); setSavedPage(1); }} placeholder="Search saved mappings…" className="w-full sm:w-56" />
              </div>
            }
            flush
          >
            {saved?.rows.length ? (
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/60 px-4 py-2">
                <label className="flex items-center gap-1.5 text-[12px] text-slate-600">
                  <input
                    type="checkbox"
                    checked={saved.rows.length > 0 && saved.rows.every((r) => selectedIds.has(r.id))}
                    onChange={(e) => {
                      setSelectedIds((cur) => {
                        const next = new Set(cur);
                        for (const r of saved.rows) {
                          if (e.target.checked) next.add(r.id); else next.delete(r.id);
                        }
                        return next;
                      });
                    }}
                  />
                  Select page
                </label>
                <span className="text-[11px] text-slate-500">{selectedIds.size} selected</span>
                <div className="ml-auto">
                  <Button size="sm" variant="danger" onClick={deleteSelected} disabled={!selectedIds.size || busy}>
                    <Trash2 className="h-3.5 w-3.5" /> Delete selected
                  </Button>
                </div>
              </div>
            ) : null}
            {savedQuery.isLoading ? (
              <div className="p-4"><Skeleton rows={4} /></div>
            ) : !saved?.rows.length ? (
              <EmptyState icon={<MapPin />} title="No saved mappings yet" body="Apply safe matches or save a reviewed unit above." />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className={tableCls}>
                    <thead>
                      <tr>
                        <th className={thCls}></th>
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
                          selected={selectedIds.has(row.id)}
                          onSelect={(checked) =>
                            setSelectedIds((cur) => {
                              const next = new Set(cur);
                              if (checked) next.add(row.id); else next.delete(row.id);
                              return next;
                            })
                          }
                          onChange={() => setPicker({ mode: "edit", mappingId: row.id, label: row.courierAreaName ?? row.locationName ?? row.id })}
                          onToggleActive={() => toggleActive(row)}
                          onVerify={() => verifyMapping(row)}
                          onDelete={() => deleteOne(row)}
                          onHistory={() => setHistoryFor(row.id)}
                          busy={busy}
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

          <MappingHistoryModal
            mappingId={historyFor}
            providerName={provider?.displayName}
            onClose={() => setHistoryFor(null)}
          />
        </>
      )}

      <DirectoryDrawer
        locationId={detailFor}
        environment={environment}
        providers={directoryProviders}
        onClose={() => setDetailFor(null)}
        onChanged={() => { setDetailFor(null); }}
        busy={busy}
        setBusy={setBusy}
      />

      <BulkMapModal
        rows={bulkRows}
        providers={directoryProviders}
        environment={environment}
        onClose={() => setBulkRows([])}
        onDone={() => setBulkRows([])}
      />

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

function SavedRowView({
  row,
  selected,
  onSelect,
  onChange,
  onToggleActive,
  onVerify,
  onDelete,
  onHistory,
  busy,
}: {
  row: CourierMappingRow;
  selected: boolean;
  onSelect: (checked: boolean) => void;
  onChange: () => void;
  onToggleActive: () => void;
  onVerify: () => void;
  onDelete: () => void;
  onHistory: () => void;
  busy: boolean;
}) {
  const unitName = [row.courierCityName, row.courierZoneName, row.courierAreaName].filter(Boolean).join(" → ");
  return (
    <tr className={cx("transition-colors hover:bg-slate-50/60", !row.isActive && "opacity-60")}>
      <td className={tdCls}>
        <input
          type="checkbox"
          checked={selected}
          onChange={(e) => onSelect(e.target.checked)}
          aria-label={`Select mapping ${row.courierAreaName ?? row.id}`}
        />
      </td>
      <td className={cx(tdCls, "max-w-[300px]")}>
        <p className="truncate text-[12px] font-medium text-slate-800">{unitName || row.courierAreaId}</p>
        <p className="text-[11px] text-slate-500">
          Area {row.courierAreaId}
          {row.courierZoneId ? ` · Zone ${row.courierZoneId}` : ""}
          {row.courierCityId ? ` · City ${row.courierCityId}` : ""}
        </p>
      </td>
      <td className={tdCls}>
        <p className="text-[12px] font-medium text-slate-800">{row.locationName ?? "—"}</p>
        <p className="text-[11px] text-slate-500">{row.districtName ?? "—"}</p>
      </td>
      <td className={tdCls}>
        <div className="flex flex-wrap gap-1">
          {!row.isActive && <Badge tone="slate">Inactive</Badge>}
          {row.isActive && row.legacyUnverified && <Badge tone="amber">Legacy — unverified</Badge>}
          {row.isActive && !row.legacyUnverified && <Badge tone="green" dot>Verified</Badge>}
        </div>
      </td>
      <td className={cx(tdCls, "whitespace-nowrap text-[11px] text-slate-500")}>{when(row.lastSyncedAt)}</td>
      <td className={tdCls}>
        <div className="flex flex-wrap justify-end gap-1">
          <Button size="sm" variant="secondary" onClick={onChange} disabled={busy}>
            <PencilLine className="h-3.5 w-3.5" /> Change
          </Button>
          {row.isActive && row.legacyUnverified && (
            <Button size="sm" variant="ghost" onClick={onVerify} disabled={busy} title="Mark as verified">
              <ShieldCheck className="h-3.5 w-3.5" /> Verify
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={onToggleActive} disabled={busy} title={row.isActive ? "Deactivate" : "Activate"}>
            <Power className="h-3.5 w-3.5" /> {row.isActive ? "Disable" : "Enable"}
          </Button>
          <Button size="sm" variant="ghost" onClick={onHistory} disabled={busy} title="Change history">
            <History className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="danger" onClick={onDelete} disabled={busy} title="Delete mapping">
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </td>
    </tr>
  );
}

function MappingHistoryModal({
  mappingId,
  providerName,
  onClose,
}: {
  mappingId: string | null;
  providerName?: string;
  onClose: () => void;
}) {
  const { data, isLoading } = useGetCourierMappingHistoryQuery(
    { mappingId: mappingId ?? "" },
    { skip: !mappingId },
  );
  const rows = data?.data?.rows ?? [];

  const describe = (entry: (typeof rows)[number]) => {
    const nd = (entry.newData ?? {}) as Record<string, any>;
    const od = (entry.oldData ?? {}) as Record<string, any>;
    if (entry.action === "COURIER_MAPPING_DELETE") {
      return `Deleted — was ${od.locationId ?? "?"} → area ${od.courierAreaId ?? "?"}`;
    }
    const parts: string[] = [];
    if (nd.locationId && nd.locationId !== od.locationId) parts.push(`thana → ${nd.locationId}`);
    if (nd.isActive !== undefined && nd.isActive !== od.isActive) parts.push(nd.isActive ? "activated" : "deactivated");
    if (nd.legacyUnverified !== undefined && nd.legacyUnverified !== od.legacyUnverified)
      parts.push(nd.legacyUnverified ? "marked unverified" : "marked verified");
    if (nd.reason) parts.push(`reason: ${nd.reason}`);
    if (nd.bulkOperationId) parts.push(`bulk ${nd.bulkOperationId}`);
    return parts.join("; ") || entry.action;
  };

  return (
    <Modal open={Boolean(mappingId)} title="Mapping change history" onClose={onClose}>
      <p className="mb-3 text-[12px] text-slate-500">
        Audit trail for {providerName ? `${providerName} ` : ""}mapping <span className="font-mono">{mappingId}</span>.
        Audit records are append-only and are never removed by mapping deletes.
      </p>
      {isLoading ? (
        <Skeleton rows={3} />
      ) : rows.length === 0 ? (
        <p className="py-6 text-center text-[12px] text-slate-500">No recorded changes for this mapping.</p>
      ) : (
        <ul className="max-h-80 space-y-2 overflow-y-auto">
          {rows.map((entry) => (
            <li key={entry.id} className="rounded border border-slate-200 px-3 py-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge tone={entry.action.includes("DELETE") ? "red" : "blue"}>{entry.action}</Badge>
                <span className="text-[11px] text-slate-500">{when(entry.createdAt)}</span>
              </div>
              <p className="mt-1 text-[12px] text-slate-700">{describe(entry)}</p>
              {entry.userId && <p className="mt-0.5 text-[10px] text-slate-400">by {entry.userId}</p>}
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
