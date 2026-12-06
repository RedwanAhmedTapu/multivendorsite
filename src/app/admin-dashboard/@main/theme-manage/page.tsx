"use client";

import React, { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Grid,
  Home,
  Info,
  Layout,
  Loader2,
  Monitor,
  PanelTop,
  Power,
  RefreshCw,
  Settings,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  useActivateThemeMutation,
  useGetActiveThemeQuery,
  useGetAllThemesQuery,
  useGetLayoutOptionsQuery,
  useInitializeThemesMutation,
  useToggleThemeStatusMutation,
  type LayoutType,
  type Theme,
} from "@/features/themeApi";
import { useGetStorefrontThemeDraftQuery } from "@/features/storefrontThemeApi";
import { usePermissions } from "@/hooks/usePermissions";
import { ThemeWorkspaceShell } from "@/components/admin/theme-manager/ThemeWorkspaceShell";
import type { StorefrontThemeConfig } from "@/lib/storefront-theme/model";

const INDIGO = "#1682D4";
const CARD = "rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]";
const BTN_PRIMARY =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-primary bg-primary px-3 text-[12px] font-semibold text-white transition-colors hover:border-primary-hover hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-50";
const BTN_SECONDARY =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-[12px] font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 disabled:cursor-not-allowed disabled:opacity-50";

const LAYOUT_ICON: Record<LayoutType, LucideIcon> = {
  layout_1: Layout,
  layout_2: Monitor,
  layout_3: Grid,
};

const LAYOUT_SUMMARY: Record<LayoutType, { subtitle: string; heroTag: string }> = {
  layout_1: {
    subtitle: "Modern dark header, clean compact nav, full-width rounded hero slider.",
    heroTag: "Rounded full-width banner",
  },
  layout_2: {
    subtitle: "Utility topbar, horizontal icon category bar, campaign slider + QR App promo.",
    heroTag: "Slider + QR App panel",
  },
  layout_3: {
    subtitle: "Marketplace explorer header, spotlight hero, department bento grid & verified stores.",
    heroTag: "Marketplace explorer + Bento",
  },
};

function LayoutIcon({ layoutType, className = "h-4 w-4" }: { layoutType: LayoutType; className?: string }) {
  const Icon = LAYOUT_ICON[layoutType] ?? Layout;
  return <Icon className={className} aria-hidden="true" />;
}

function StatusBadge({ theme, isActive }: { theme: Theme; isActive: boolean }) {
  const tone = isActive
    ? "border-[#A7E3C7] bg-[#E9F8F0] text-[#12805A]"
    : theme.status === "active"
      ? "border-border-strong bg-primary-tint text-primary"
      : "border-slate-200 bg-slate-50 text-slate-500";
  const dot = isActive ? "bg-[#16A36A]" : theme.status === "active" ? "bg-primary" : "bg-slate-400";
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4 ${tone}`}>
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {isActive ? "Live" : theme.status === "active" ? "Enabled" : "Disabled"}
    </span>
  );
}

/** Structural wireframe preview matching each real layout's header, category nav, and hero arrangement. */
function LayoutPreview({ layoutType }: { layoutType: LayoutType }) {
  return (
    <div aria-hidden="true" className="h-24 overflow-hidden rounded-lg border border-slate-200/80 bg-slate-50/90 p-2">
      {layoutType === "layout_1" ? (
        <div className="flex h-full flex-col gap-1.5">
          {/* Dark modern header */}
          <div className="flex h-3 items-center justify-between rounded-sm bg-foreground px-1.5">
            <span className="h-1.5 w-6 rounded-sm bg-white/80" />
            <span className="h-1.5 w-14 rounded-sm bg-white/30" />
            <span className="h-1.5 w-4 rounded-sm bg-primary" />
          </div>
          {/* Clean full-container rounded hero */}
          <div className="flex-1 rounded-md bg-gradient-to-r from-primary/25 to-primary/10 ring-1 ring-primary/20" />
          {/* Clean product row */}
          <div className="grid grid-cols-4 gap-1">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-3 rounded-sm bg-slate-200/80" />
            ))}
          </div>
        </div>
      ) : layoutType === "layout_2" ? (
        <div className="flex h-full flex-col gap-1">
          {/* White header + horizontal icon nav */}
          <div className="flex h-2.5 items-center justify-between rounded-sm bg-white px-1.5 ring-1 ring-slate-200">
            <span className="h-1 w-5 rounded-sm bg-primary" />
            <span className="h-1 w-12 rounded-sm bg-slate-200" />
            <span className="h-1 w-4 rounded-sm bg-primary" />
          </div>
          <div className="flex h-2 items-center gap-1 rounded-sm bg-white/80 px-1">
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} className="h-1 flex-1 rounded-full bg-primary/30" />
            ))}
          </div>
          {/* Slider + QR App side panel */}
          <div className="flex flex-1 gap-1.5">
            <div className="w-3/4 rounded-md bg-primary/20 ring-1 ring-primary/20" />
            <div className="flex w-1/4 flex-col items-center justify-center gap-1 rounded-md bg-primary-tint p-1 ring-1 ring-border-strong">
              <span className="h-3.5 w-3.5 rounded-sm bg-primary/40" />
              <span className="h-1 w-full rounded-sm bg-primary/25" />
            </div>
          </div>
        </div>
      ) : (
        <div className="flex h-full flex-col gap-1">
          {/* Marketplace explorer topbar + header */}
          <div className="h-1.5 rounded-sm bg-primary" />
          <div className="flex h-2.5 items-center justify-between rounded-sm bg-white px-1.5 ring-1 ring-slate-200">
            <span className="h-1 w-6 rounded-sm bg-foreground" />
            <span className="h-1 w-12 rounded-sm bg-slate-200" />
          </div>
          {/* Spotlight split hero */}
          <div className="flex flex-1 gap-1">
            <div className="w-2/3 rounded-sm bg-primary/20 ring-1 ring-primary/20" />
            <div className="flex w-1/3 flex-col gap-1">
              <div className="h-1/2 rounded-sm bg-primary-tint ring-1 ring-border-strong" />
              <div className="h-1/2 rounded-sm bg-slate-200" />
            </div>
          </div>
          {/* Structured department bento + store strip */}
          <div className="grid grid-cols-3 gap-1">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-3 rounded-sm bg-white ring-1 ring-slate-200" />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function StatTile({
  label,
  value,
  hint,
  icon: Icon,
  accent = "indigo",
}: {
  label: string;
  value: React.ReactNode;
  hint: string;
  icon: LucideIcon;
  accent?: "indigo" | "sky" | "emerald";
}) {
  const tone = {
    indigo: "bg-primary-tint text-primary",
    sky: "bg-sky-50 text-sky-600",
    emerald: "bg-[#E9F8F0] text-[#12805A]",
  }[accent];
  return (
    <div className={`${CARD} p-3.5 sm:p-4`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-500">{label}</p>
          <p
            className="mt-1 truncate text-[19px] font-semibold tracking-tight text-slate-900 tabular-nums"
            title={typeof value === "string" ? value : undefined}
          >
            {value}
          </p>
          <p className="mt-1 truncate text-[11px] text-slate-500">{hint}</p>
        </div>
        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${tone}`}>
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
    </div>
  );
}

function extractErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === "object" && "data" in error) {
    const data = (error as { data?: { message?: string } }).data;
    if (typeof data?.message === "string" && data.message.trim()) return data.message;
  }
  return fallback;
}

const ThemeManager = () => {
  const { role } = usePermissions();
  const isAdmin = role === "ADMIN";
  const [selectedLayout, setSelectedLayout] = useState<LayoutType | null>(null);

  const { data: themesData, isLoading: themesLoading, error: themesError } = useGetAllThemesQuery();
  const { data: activeThemeData } = useGetActiveThemeQuery();
  const { data: layoutOptionsData } = useGetLayoutOptionsQuery();
  const { data: draftResponse } = useGetStorefrontThemeDraftQuery(undefined, { skip: !isAdmin });
  const [activateTheme, { isLoading: isActivating }] = useActivateThemeMutation();
  const [toggleThemeStatus, { isLoading: isToggling }] = useToggleThemeStatusMutation();
  const [initializeThemes, { isLoading: isInitializing }] = useInitializeThemesMutation();

  const themes = themesData?.data || [];
  const activeTheme = activeThemeData?.data;
  const layoutOptions = layoutOptionsData?.data || [];
  const draftConfig: StorefrontThemeConfig | null = draftResponse?.data?.config ?? null;
  const enabledCount = themes.filter((t) => t.status === "active").length;

  const handleActivate = async (layoutType: LayoutType) => {
    try {
      await activateTheme(layoutType).unwrap();
      toast.success(`Switched live storefront to ${layoutType.replace("_", " ")}.`);
      setSelectedLayout(null);
    } catch (error) {
      toast.error(extractErrorMessage(error, "Failed to activate theme layout."));
    }
  };

  const handleToggle = async (layoutType: LayoutType) => {
    try {
      await toggleThemeStatus(layoutType).unwrap();
      toast.success("Layout availability updated.");
    } catch (error) {
      toast.error(extractErrorMessage(error, "Could not change status for the active layout."));
    }
  };

  const handleInitialize = async () => {
    try {
      await initializeThemes().unwrap();
      toast.success("Default storefront layouts initialized.");
    } catch (error) {
      toast.error(extractErrorMessage(error, "Failed to initialize default themes."));
    }
  };

  const InitializeButton = ({ withIcon = true }: { withIcon?: boolean }) => (
    <button type="button" onClick={handleInitialize} disabled={isInitializing} className={BTN_SECONDARY}>
      {isInitializing ? (
        <>
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          Initializing…
        </>
      ) : (
        <>
          {withIcon && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
          Initialize themes
        </>
      )}
    </button>
  );

  if (themesLoading) {
    return (
      <ThemeWorkspaceShell
        activeTab="overview"
        title="Theme Manager"
        description="Choose the active storefront layout and customize headers, sliders, categories, and product cards."
        actions={<InitializeButton />}
      >
        <div aria-busy="true" aria-label="Loading themes" className="animate-pulse px-3 py-5 sm:px-6">
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-[92px] rounded-xl border border-slate-200 bg-white" />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-[320px] rounded-xl border border-slate-200 bg-white" />
            ))}
          </div>
        </div>
      </ThemeWorkspaceShell>
    );
  }

  if (themesError) {
    return (
      <ThemeWorkspaceShell
        activeTab="overview"
        title="Theme Manager"
        description="Choose the active storefront layout and customize headers, sliders, categories, and product cards."
        actions={<InitializeButton />}
      >
        <div className="px-3 py-5 sm:px-6">
          <section className={`${CARD} p-8`}>
            <div className="mx-auto max-w-md text-center">
              <span className="mx-auto grid h-10 w-10 place-items-center rounded-lg bg-rose-50 text-rose-600">
                <AlertCircle className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="mt-3 text-[15px] font-semibold text-slate-900">Couldn&apos;t load themes</h2>
              <p className="mt-1 text-[12px] leading-5 text-slate-500">
                The theme service didn&apos;t respond. Initialize the default themes to try again.
              </p>
              <div className="mt-4 flex justify-center">
                <InitializeButton withIcon={false} />
              </div>
            </div>
          </section>
        </div>
      </ThemeWorkspaceShell>
    );
  }

  return (
    <ThemeWorkspaceShell
      activeTab="overview"
      title="Theme Manager"
      description="Choose the active storefront layout and customize per-layout headers, sliders, categories, and homepage sections."
      actions={<InitializeButton />}
    >
      <div className="space-y-5 px-3 py-5 sm:px-6">
        {/* Live banner + KPI summary */}
        {activeTheme && (
          <div className="flex flex-col gap-3 rounded-xl border border-border-strong bg-primary-tint/70 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-white text-primary shadow-[0_1px_2px_rgba(15,23,42,0.06)]">
                <LayoutIcon layoutType={activeTheme.layoutType} />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-primary/80">Currently live</p>
                <p className="truncate text-[14px] font-semibold text-slate-900">
                  {activeTheme.name}
                  <span className="ml-1.5 font-mono text-[12px] font-normal text-slate-500">· {activeTheme.layoutType}</span>
                </p>
                <p className="mt-0.5 truncate text-[12px] text-slate-600">
                  {LAYOUT_SUMMARY[activeTheme.layoutType]?.subtitle ?? activeTheme.description}
                </p>
              </div>
            </div>

            {isAdmin && (
              <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                <Link
                  href={`/admin-dashboard/theme-manage/header?layout=${activeTheme.layoutType}`}
                  className={BTN_SECONDARY}
                >
                  <PanelTop className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  Edit header
                </Link>
                <Link
                  href={`/admin-dashboard/theme-manage/home?layout=${activeTheme.layoutType}`}
                  className={BTN_PRIMARY}
                >
                  <Home className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit slider &amp; sections
                </Link>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatTile
            label="Active theme"
            value={activeTheme?.name ?? "None"}
            hint={activeTheme ? `${activeTheme.layoutType} · serving storefront` : "No layout applied"}
            icon={Layout}
          />
          <StatTile
            label="Available themes"
            value={themes.length}
            hint={`${enabledCount} enabled · ${themes.length - enabledCount} disabled`}
            icon={Grid}
            accent="sky"
          />
          <StatTile
            label="Layout options"
            value={layoutOptions.length}
            hint="Independent header & hero support"
            icon={Settings}
            accent="emerald"
          />
        </div>

        {/* Storefront layouts grid */}
        {themes.length === 0 ? (
          <section className={`${CARD} px-6 py-10 text-center`}>
            <span className="mx-auto grid h-10 w-10 place-items-center rounded-lg bg-slate-100 text-slate-400">
              <Info className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 className="mt-3 text-[15px] font-semibold text-slate-900">No themes yet</h3>
            <p className="mt-1 text-[12px] text-slate-500">Initialize the default themes to get started.</p>
            <div className="mt-4 flex justify-center">
              <InitializeButton withIcon={false} />
            </div>
          </section>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {themes.map((theme) => {
              const ov = draftConfig?.layoutOverrides?.[theme.layoutType];
              const hasOverride = Boolean(ov?.header || ov?.home);
              return (
                <ThemeCard
                  key={theme.id}
                  theme={theme}
                  isActive={activeTheme?.id === theme.id}
                  hasOverride={hasOverride}
                  canConfigure={isAdmin}
                  isActivating={isActivating && selectedLayout === theme.layoutType}
                  isToggling={isToggling}
                  onActivate={() => {
                    setSelectedLayout(theme.layoutType);
                    handleActivate(theme.layoutType);
                  }}
                  onToggle={() => handleToggle(theme.layoutType)}
                />
              );
            })}
          </div>
        )}

        {/* Quick editor jump tiles (Admin) */}
        {isAdmin && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Link
              href="/admin-dashboard/theme-manage/header"
              className={`${CARD} flex items-center gap-3 p-4 transition-colors hover:border-border-strong hover:bg-primary-tint/30`}
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary-tint text-primary">
                <PanelTop className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-slate-900">Header &amp; Navigation</p>
                <p className="mt-0.5 text-[11px] leading-4 text-slate-500">
                  Global or per-layout topbar, navbar variant, search, mobile drawer, and navigation links.
                </p>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            </Link>

            <Link
              href="/admin-dashboard/theme-manage/home"
              className={`${CARD} flex items-center gap-3 p-4 transition-colors hover:border-border-strong hover:bg-primary-tint/30`}
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary-tint text-primary">
                <Home className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-slate-900">Homepage, Sliders &amp; Sections</p>
                <p className="mt-0.5 text-[11px] leading-4 text-slate-500">
                  Configure per-layout hero slider style, page container alignment, section order, and trust items.
                </p>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            </Link>
          </div>
        )}

        {/* Layout options */}
        {layoutOptions.length > 0 && (
          <section className={CARD}>
            <header className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
              <div>
                <h2 className="text-[13px] font-semibold text-slate-900">Layout architecture reference</h2>
                <p className="mt-0.5 text-[11px] text-slate-500">Each layout maintains distinct topbars, navigation, and hero structures.</p>
              </div>
              <span className="hidden rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-500 sm:inline-flex">
                {layoutOptions.length} layouts
              </span>
            </header>
            <div className="grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-2 lg:grid-cols-3">
              {layoutOptions.map((option) => (
                <div
                  key={option.value}
                  className="flex items-start gap-2.5 rounded-lg border border-slate-200 px-3 py-2.5 transition-colors hover:border-border-strong"
                >
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-primary-tint text-primary">
                    <LayoutIcon layoutType={option.value} className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[12px] font-semibold text-slate-800">{option.label}</p>
                    <p className="mt-0.5 text-[11px] leading-4 text-slate-500">
                      {LAYOUT_SUMMARY[option.value]?.subtitle ?? option.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </ThemeWorkspaceShell>
  );
};

interface ThemeCardProps {
  theme: Theme;
  isActive: boolean;
  hasOverride: boolean;
  canConfigure: boolean;
  isActivating: boolean;
  isToggling: boolean;
  onActivate: () => void;
  onToggle: () => void;
}

const ThemeCard: React.FC<ThemeCardProps> = ({
  theme,
  isActive,
  hasOverride,
  canConfigure,
  isActivating,
  isToggling,
  onActivate,
  onToggle,
}) => {
  const summary = LAYOUT_SUMMARY[theme.layoutType];
  return (
    <article
      className={`relative flex flex-col overflow-hidden rounded-xl border bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors ${
        isActive ? "border-border-strong ring-1 ring-primary/15" : "border-slate-200 hover:border-border-strong"
      }`}
    >
      {isActive && (
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[3px]"
          style={{ backgroundImage: `linear-gradient(90deg, ${INDIGO}, #818CF8)` }}
        />
      )}

      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${
                isActive ? "bg-primary-tint text-primary" : "bg-slate-100 text-slate-500"
              }`}
            >
              <LayoutIcon layoutType={theme.layoutType} />
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-[14px] font-semibold text-slate-900" title={theme.name}>
                {theme.name}
              </h3>
              <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">{theme.layoutType}</p>
            </div>
          </div>
          <StatusBadge theme={theme} isActive={isActive} />
        </div>

        <div className="mt-3.5">
          <LayoutPreview layoutType={theme.layoutType} />
        </div>

        <p className="mt-3 line-clamp-2 min-h-[2.5rem] text-[12px] leading-5 text-slate-600">
          {summary?.subtitle ?? theme.description ?? "Storefront homepage layout."}
        </p>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {summary && (
            <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
              {summary.heroTag}
            </span>
          )}
          {hasOverride && (
            <span className="rounded border border-border-strong bg-primary-tint px-1.5 py-0.5 text-[10px] font-semibold text-primary">
              Customized
            </span>
          )}
        </div>
      </div>

      {canConfigure && (
        <div className="mt-auto grid grid-cols-2 gap-1.5 border-t border-slate-100 px-4 py-2.5">
          <Link
            href={`/admin-dashboard/theme-manage/header?layout=${theme.layoutType}`}
            className="inline-flex h-8 items-center justify-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 text-[11px] font-semibold text-slate-700 transition-colors hover:border-border-strong hover:bg-primary-tint/60 hover:text-primary"
          >
            <PanelTop className="h-3 w-3" aria-hidden="true" />
            Header
          </Link>
          <Link
            href={`/admin-dashboard/theme-manage/home?layout=${theme.layoutType}`}
            className="inline-flex h-8 items-center justify-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 text-[11px] font-semibold text-slate-700 transition-colors hover:border-border-strong hover:bg-primary-tint/60 hover:text-primary"
          >
            <Home className="h-3 w-3" aria-hidden="true" />
            Home &amp; Slider
          </Link>
        </div>
      )}

      <div className={`flex gap-2 border-t border-slate-100 p-4 pt-3 ${canConfigure ? "" : "mt-auto"}`}>
        <button
          type="button"
          onClick={onActivate}
          disabled={isActive || isActivating}
          className={`${BTN_PRIMARY} flex-1`}
        >
          {isActivating ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              Activating…
            </>
          ) : isActive ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Live now
            </>
          ) : (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Activate
            </>
          )}
        </button>
        <button
          type="button"
          onClick={onToggle}
          disabled={isToggling}
          aria-label={`${theme.status === "active" ? "Disable" : "Enable"} ${theme.name}`}
          title={theme.status === "active" ? "Disable theme" : "Enable theme"}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-md border border-slate-300 bg-white text-slate-600 transition-colors hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isToggling ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Power className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </article>
  );
};

export default ThemeManager;
