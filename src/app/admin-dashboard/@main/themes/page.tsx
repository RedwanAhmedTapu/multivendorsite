"use client";

// /admin-dashboard/themes — GLOBAL COLOR PALETTE (single source of truth).
//
// One screen, one decision: pick a professionally designed palette, preview
// it across the whole application, press "Confirm & Apply". There are no
// per-section color fields anywhere in the admin (homepage / navbar / header /
// announcement / promotional / category colours were all removed in favour of
// this). Confirm & Apply writes the selection through the EXISTING palette
// configuration + assignment APIs for every global theme scope, so the
// storefront and all dashboards switch together.
//
// Backend contracts (unchanged): publish → POST /themes/palettes/:id/publish,
// apply → PUT /themes/assignments per scope, reset → POST
// /themes/palettes/:id/restore-default + the same assignments. The real
// security boundary is requirePermission('themeManagement') on the backend;
// usePermissions() only gates the UI.

import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Loader2,
  Lock,
  Palette as PaletteIcon,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { SettingsPageHeader } from "@/components/admin/settings-hub/SettingsPageHeader";
import { Button } from "@/components/ui/button";
import { HeaderSkeleton, PageSkeleton, Sk } from "@/components/admin/ui/AdminSkeletons";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { GlobalPalettePreview } from "@/components/admin/theme-palettes/GlobalPalettePreview";
import { PaletteStorefrontPreview } from "@/components/admin/theme-palettes/PaletteStorefrontPreview";
import { usePermissions } from "@/hooks/usePermissions";
import type { RootState } from "@/store/store";
import {
  useGetAssignmentsQuery,
  useGetPaletteQuery,
  useGetPalettesQuery,
  usePublishPaletteMutation,
  useRestorePresetDefaultMutation,
  useUpsertAssignmentMutation,
} from "@/features/themePaletteApi";
import { PALETTE_PRESETS, getPalettePreset, presetIdFromName } from "@/lib/palette/presets";
import { resolvedForDisplay } from "@/lib/palette/editor";
import {
  buildApplyPlan,
  buildPaletteOptions,
  buildResetPlan,
  describeGlobalPalette,
  findDefaultPaletteRow,
  isOptionActive,
  type PaletteOption,
} from "@/lib/palette/global";
import { tokenLabel } from "@/lib/palette/editor";
import type { ResolvedPaletteTokens, SemanticToken } from "@/lib/palette/tokens";

const COLOR_ROLES: SemanticToken[] = ["primary", "secondary", "background", "card", "text", "accent"];

const STATUS_LABEL = { DRAFT: "Draft", PUBLISHED: "Published", ARCHIVED: "Archived" } as const;

type Pending = { kind: "apply"; option: PaletteOption } | { kind: "reset" } | null;

export default function GlobalColorPalettePage() {
  const router = useRouter();
  const { me, isLoading: permissionsLoading, can } = usePermissions();
  const allowed = can("themeManagement");
  const accessToken = useSelector((state: RootState) => state.auth.accessToken);

  const palettesQuery = useGetPalettesQuery(undefined, { skip: !allowed });
  const assignmentsQuery = useGetAssignmentsQuery(undefined, { skip: !allowed });
  const [publishPalette] = usePublishPaletteMutation();
  const [restoreDefault] = useRestorePresetDefaultMutation();
  const [upsertAssignment] = useUpsertAssignmentMutation();

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [busy, setBusy] = useState(false);

  const palettes = useMemo(() => palettesQuery.data?.data ?? [], [palettesQuery.data]);
  const assignments = useMemo(() => assignmentsQuery.data?.data ?? [], [assignmentsQuery.data]);
  const state = useMemo(() => describeGlobalPalette(assignments), [assignments]);
  const options = useMemo(() => buildPaletteOptions(palettes, PALETTE_PRESETS), [palettes]);
  const defaultRow = useMemo(() => findDefaultPaletteRow(palettes), [palettes]);

  // The selection starts on whatever the application currently renders, so the
  // admin always sees the live palette first and can compare against it.
  useEffect(() => {
    if (selectedKey !== null || options.length === 0) return;
    const active = options.find((o) => isOptionActive(o, state)) ?? options[0];
    setSelectedKey(active.key);
  }, [options, state, selectedKey]);

  const selected = options.find((o) => o.key === selectedKey) ?? null;

  if (permissionsLoading) {
    return (
      <PageSkeleton>
        <HeaderSkeleton actions={2} />
        <div className="grid gap-4 lg:grid-cols-[1fr_1.1fr]">
          <Sk className="h-96 rounded-xl" />
          <Sk className="h-96 rounded-xl" />
        </div>
      </PageSkeleton>
    );
  }
  if (!me || !allowed) {
    return (
      <div className="m-6 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-6">
        <ShieldAlert className="h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
        <div>
          <p className="font-semibold text-red-700">Access denied</p>
          <p className="mt-1 text-sm text-red-600">
            You need the theme management permission to change the application color palette. Ask the platform administrator to grant it.
          </p>
        </div>
      </div>
    );
  }

  /** Applies a plan: publish (when needed) → assign every global scope → expire caches. */
  const applyPlan = async (steps: ReturnType<typeof buildApplyPlan>["steps"]) => {
    for (const step of steps) {
      if (step.kind === "publish") {
        // The default palette is restored to its built-in values rather than
        // re-published from its current (possibly edited) tokens.
        if (step.paletteId === defaultRow?.id) await restoreDefault(step.paletteId).unwrap();
        else await publishPalette({ id: step.paletteId }).unwrap();
      } else {
        await upsertAssignment({ scope: step.scope, paletteId: step.paletteId }).unwrap();
      }
    }
    // Instant propagation: expire the palette cache tag the root layout reads
    // (the 5-minute ISR window would otherwise still apply).
    try {
      if (accessToken) {
        await fetch("/api/revalidate-homepage", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
          body: JSON.stringify({ scope: "palette" }),
          cache: "no-store",
        });
      }
    } catch {
      // Non-fatal: the 5-minute safety net still applies.
    }
  };

  const runPending = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      if (pending.kind === "apply") {
        const plan = buildApplyPlan(pending.option);
        await applyPlan(plan.steps);
        toast.success(`“${plan.name}” is now the application palette.`);
      } else {
        if (!defaultRow) throw new Error("The FinixMart default palette row is not available yet — reload and try again.");
        const plan = buildResetPlan(defaultRow);
        await applyPlan(plan.steps);
        toast.success("Restored the FinixMart default palette everywhere.");
      }
      setPending(null);
      void palettesQuery.refetch();
      void assignmentsQuery.refetch();
      router.refresh();
    } catch (error) {
      const message =
        error && typeof error === "object" && "data" in error
          ? ((error as { data?: { message?: string } }).data?.message ?? "Could not apply the palette.")
          : (error as Error)?.message || "Could not apply the palette.";
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const isActiveSelection = selected ? isOptionActive(selected, state) : false;
  const canConfirm = selected !== null && !isActiveSelection && Boolean(selected.paletteId);

  return (
    <div className="space-y-5 p-4 md:p-6">
      <SettingsPageHeader title="Color Palette" />

      <header className="flex flex-col gap-1">
        <h1 className="flex items-center gap-2 text-xl font-semibold text-slate-900">
          <PaletteIcon className="h-5 w-5 text-primary" aria-hidden="true" />
          Global Color Palette
        </h1>
        <p className="max-w-3xl text-sm text-slate-500">
          One palette controls the entire FinixMart application — storefront, product pages, admin, vendor and customer
          dashboards, and every shared component. Pick a palette, check the preview, then press Confirm &amp; Apply.
        </p>
        <p className="flex flex-wrap items-center gap-2 pt-1 text-sm" aria-live="polite">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border-strong bg-primary-tint px-2.5 py-1 text-xs font-semibold text-primary-hover">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Active everywhere: {assignmentsQuery.isLoading ? "Loading…" : `${state.name}${state.version ? ` (v${state.version})` : ""}`}
          </span>
          {!state.isDefault && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setPending({ kind: "reset" })}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary underline underline-offset-2 hover:text-primary-hover disabled:opacity-50"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" /> Reset to Default
            </button>
          )}
        </p>
      </header>

      {palettesQuery.isError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm">
          <p className="flex items-center gap-2 font-semibold text-red-700">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" /> Could not load palettes
          </p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void palettesQuery.refetch()}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" /> Try again
          </Button>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
          {/* ── palette list ─────────────────────────────────────────────── */}
          <section aria-label="Available color palettes" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">Available palettes</h2>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">{options.length} built-in &amp; custom</span>
                {/* Secondary entry for bespoke palettes. Selecting a palette
                    never requires this — it only adds one to the list. */}
                <Link
                  href="/admin-dashboard/themes/new"
                  className="inline-flex items-center gap-0.5 text-xs font-medium text-primary hover:underline"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" /> Custom
                </Link>
              </div>
            </div>
            <ul className="space-y-2.5">
              {options.map((option) => (
                <li key={option.key}>
                  <PaletteOptionCard
                    option={option}
                    selected={option.key === selectedKey}
                    active={isOptionActive(option, state)}
                    onSelect={() => setSelectedKey(option.key)}
                  />
                </li>
              ))}
            </ul>
          </section>

          {/* ── preview + confirm ────────────────────────────────────────── */}
          <section aria-label="Palette preview" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Application preview</h2>
              {selected && (
                <span className="text-xs text-slate-500">
                  {selected.kind === "PRESET" ? "Built-in palette" : "Custom palette"} · {STATUS_LABEL[selected.status]}
                </span>
              )}
            </div>

            {selected === null ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                Select a palette to preview it.
              </div>
            ) : (
              <SelectedPreview option={selected} />
            )}
          </section>
        </div>
      )}

      {/* ── footer actions ─────────────────────────────────────────────── */}
      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
        <p className="flex items-center gap-1.5 text-xs text-slate-500">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          Layout, typography and product-card designs are not changed by a palette.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setPending({ kind: "reset" })} disabled={busy || !defaultRow}>
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" /> Reset to Default
          </Button>
          <Button size="sm" className="bg-primary hover:bg-primary-hover" onClick={() => selected && setPending({ kind: "apply", option: selected })} disabled={busy || !canConfirm}>
            <Check className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" /> Confirm &amp; Apply
          </Button>
        </div>
      </div>

      <ApplyDialog
        pending={pending}
        busy={busy}
        selected={selected}
        defaultName={defaultRow?.name ?? "FinixMart Default Blue"}
        onCancel={() => !busy && setPending(null)}
        onConfirm={runPending}
      />
    </div>
  );
}

// ── palette option card ─────────────────────────────────────────────────────

function PaletteOptionCard({
  option,
  selected,
  active,
  onSelect,
}: {
  option: PaletteOption;
  selected: boolean;
  active: boolean;
  onSelect: () => void;
}) {
  const roles = COLOR_ROLES.map((token) => ({ token, color: option.tokens[token] }));
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`w-full rounded-xl border bg-white p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4FA9EC] ${
        selected ? "border-primary ring-1 ring-primary/25" : "border-slate-200 hover:border-border-strong"
      }`}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border ${
            selected ? "border-primary bg-primary text-white" : "border-slate-300 bg-white text-transparent"
          }`}
        >
          <Check className="h-3 w-3" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="truncate text-[13px] font-semibold text-slate-900">{option.name}</p>
            {active && (
              <span className="rounded-full bg-[#E9F8F0] px-1.5 py-0.5 text-[10px] font-semibold text-[#12805A]">Live</span>
            )}
            {option.status === "DRAFT" && (
              <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">Draft</span>
            )}
            {option.isDefault && (
              <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">Default</span>
            )}
          </div>
          <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">{option.description}</p>
          {/* the six palette roles */}
          <div className="mt-2 flex gap-1" aria-hidden="true">
            {roles.map(({ token, color }) => (
              <span
                key={token}
                title={tokenLabel(token)}
                className="h-6 flex-1 rounded"
                style={{ backgroundColor: color, boxShadow: "inset 0 0 0 1px rgba(15,23,42,0.08)" }}
              />
            ))}
          </div>
          <dl className="mt-1.5 grid grid-cols-3 gap-x-2 gap-y-0.5 text-[10px] text-slate-500 sm:grid-cols-6">
            {roles.map(({ token, color }) => (
              <div key={token} className="min-w-0">
                <dt className="truncate">{tokenLabel(token)}</dt>
                <dd className="truncate font-mono text-[10px] text-slate-700">{color}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </button>
  );
}

// ── selected palette preview ────────────────────────────────────────────────

function SelectedPreview({ option }: { option: PaletteOption }) {
  // Custom palettes only carry a placeholder in the list payload — load the
  // full token map through the shared detail cache for an accurate preview.
  const preset = option.kind === "PRESET" ? getPalettePreset(presetIdFromName(option.name) ?? "") : null;
  const detailQuery = useGetPaletteQuery(option.paletteId, { skip: option.kind !== "CUSTOM" || !option.paletteId });
  const tokens: ResolvedPaletteTokens = useMemo(() => {
    if (preset) return resolvedForDisplay(preset.tokens);
    if (detailQuery.data?.data.tokens) return resolvedForDisplay(detailQuery.data.data.tokens);
    return option.tokens;
  }, [preset, detailQuery.data, option.tokens]);

  return (
    <div className="space-y-3">
      <PaletteStorefrontPreview tokens={tokens} />

      <div className="rounded-xl border border-slate-200 bg-white p-3">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-900">Palette colors</h3>
          <span className="flex items-center gap-1 text-[10px] text-slate-500">
            <Sparkles className="h-3 w-3" aria-hidden="true" /> Applied to every component
          </span>
        </div>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {COLOR_ROLES.map((token) => (
            <div key={token} className="flex items-center gap-2 rounded-lg border border-slate-100 p-1.5">
              <span
                aria-hidden="true"
                className="h-7 w-7 shrink-0 rounded-md"
                style={{ backgroundColor: tokens[token], boxShadow: "inset 0 0 0 1px rgba(15,23,42,0.08)" }}
              />
              <div className="min-w-0">
                <dt className="truncate text-[10px] text-slate-500">{tokenLabel(token)}</dt>
                <dd className="truncate font-mono text-[11px] text-slate-800">{tokens[token]}</dd>
              </div>
            </div>
          ))}
        </dl>
      </div>

      {option.kind === "CUSTOM" && (
        <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
          <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
          Custom palettes are managed from{" "}
          <Link href={`/admin-dashboard/themes/${option.paletteId}`} className="inline-flex items-center gap-0.5 font-medium text-primary hover:underline">
            the palette editor <ArrowRight className="h-2.5 w-2.5" aria-hidden="true" />
          </Link>
        </p>
      )}
    </div>
  );
}

// ── confirm dialog ──────────────────────────────────────────────────────────

function ApplyDialog({
  pending,
  busy,
  selected,
  defaultName,
  onCancel,
  onConfirm,
}: {
  pending: Pending;
  busy: boolean;
  selected: PaletteOption | null;
  defaultName: string;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}) {
  const isReset = pending?.kind === "reset";
  const option = pending?.kind === "apply" ? pending.option : selected;
  const title = isReset ? "Reset to the FinixMart default palette?" : `Apply “${option?.name ?? ""}” everywhere?`;
  const body = isReset
    ? `The storefront and every dashboard will return to the original ${defaultName} palette (brand blue #2495E8 on #F5F8FC). Layout, typography and component designs are not changed.`
    : `The storefront, admin dashboard, vendor dashboard and customer dashboard will all switch to “${option?.name}”. ${
        option?.status === "DRAFT" ? "The palette will be published as a new version first." : ""
      }`;
  return (
    <AlertDialog open={pending !== null} onOpenChange={(open) => !open && !busy && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{body}</AlertDialogDescription>
        </AlertDialogHeader>
        {!isReset && option && <GlobalPalettePreview tokens={option.tokens} compact />}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={busy}
            className={isReset ? "bg-slate-700 hover:bg-slate-800" : "bg-primary hover:bg-primary-hover"}
            onClick={async (e) => {
              e.preventDefault();
              await onConfirm();
            }}
          >
            {busy ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
            {isReset ? "Reset to Default" : "Confirm & Apply"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
