"use client";

// components/admin/theme-manager/DesignStudio.tsx
//
// Unified Theme & Layout editor shell (Stage 1). One screen for the whole
// storefront design surface: grouped page rail on the left, live/draft
// preview canvas in the center, and the existing per-area editor as the
// contextual inspector on the right. No configuration lives here — every
// panel is the same editor component used by its standalone page, writing
// to the same draft/publish backends.

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ExternalLink, LayoutGrid, PanelLeft, PanelRight, StretchHorizontal } from "lucide-react";
import type { HomeLayout } from "@/lib/storefront-theme/model";
import { HOME_LAYOUTS } from "@/lib/storefront-theme/registry";
import {
  useGetActiveHomeLayoutQuery,
  useGetPreviewProductsQuery,
  useGetStorefrontThemeDraftQuery,
} from "@/features/storefrontThemeApi";
import { normalizeLayoutId } from "@/lib/homepage-config/core";
import DesignStudioRail, { STUDIO_PAGES, type StudioPage } from "./DesignStudioRail";
import DesignStudioPreview from "./DesignStudioPreview";
import PlaceholderPanel from "./PlaceholderPanel";
import StorefrontHeaderEditor from "./StorefrontHeaderEditor";
import StorefrontHomeEditor from "./StorefrontHomeEditor";
import StorefrontProductEditor from "./StorefrontProductEditor";
import StorefrontLayoutEditor from "./StorefrontLayoutEditor";
import { ProductCardEditor } from "@/components/admin/product-card-editor/ProductCardEditor";
import FooterSettingsManager from "@/components/footer/FooterSettingsManager";
import { StudioChromeContext } from "./studio-chrome";

const LAYOUT_SHORT: Record<HomeLayout, string> = {
  layout_1: "Layout 1",
  layout_2: "Layout 2",
  layout_3: "Layout 3",
};

type PanelKey = "nav" | "preview" | "inspector";
type PanelVisibility = Record<PanelKey, boolean>;
const ALL_PANELS: PanelVisibility = { nav: true, preview: true, inspector: true };

/** Theme-draft editors that preview the draft canvas (home canvas or product page). */
const DRAFT_PREVIEW_PAGES = new Set(["header", "home", "spacing", "product"]);

export default function DesignStudio() {
  const [selectedId, setSelectedId] = useState("home");
  const [previewLayout, setPreviewLayout] = useState<HomeLayout | null>(null);

  // ── Workspace panel visibility ──────────────────────────────────────────
  // One shared state drives all three panels. `visibility` is the user's
  // current desktop preference; `savedNormalRef` snapshots it when the
  // Product Cards focused mode auto-collapses nav+preview, and restores it
  // when the admin leaves that section — manual toggles inside focus mode
  // never touch the snapshot.
  const [visibility, setVisibility] = useState<PanelVisibility>(ALL_PANELS);
  const visibilityRef = useRef(visibility);
  visibilityRef.current = visibility;
  const savedNormalRef = useRef<PanelVisibility | null>(null);
  const focusPage = selectedId === "product-cards";
  useEffect(() => {
    if (focusPage) {
      if (savedNormalRef.current === null) {
        savedNormalRef.current = visibilityRef.current;
        setVisibility({ nav: false, preview: false, inspector: true });
      }
    } else if (savedNormalRef.current !== null) {
      setVisibility(savedNormalRef.current);
      savedNormalRef.current = null;
    }
  }, [focusPage]);

  const togglePanel = (key: PanelKey) =>
    setVisibility((v) => ({ ...v, [key]: !v[key] }));

  // Below lg the three panels stack would be unusable, so exactly one panel
  // fills the workspace and this switcher picks which.
  const [mobilePanel, setMobilePanel] = useState<PanelKey>("inspector");

  const activeLayoutQuery = useGetActiveHomeLayoutQuery();
  const liveLayout = normalizeLayoutId(activeLayoutQuery.data?.data?.layoutType ?? "layout_1") as HomeLayout;
  const effectivePreviewLayout = previewLayout ?? liveLayout;

  const draftQuery = useGetStorefrontThemeDraftQuery();
  const draftConfig = draftQuery.data?.data?.config ?? null;
  const hasUnpublishedChanges = draftQuery.data?.data?.meta?.hasUnpublishedChanges ?? false;

  const selected: StudioPage = STUDIO_PAGES.find((p) => p.id === selectedId) ?? STUDIO_PAGES[1];

  // Single product live/draft preview needs a real product URL — reuse the
  // admin preview-products endpoint (trending has real catalog data; featured
  // can be empty) only while that page is open.
  const { data: previewProducts } = useGetPreviewProductsQuery(
    { source: "trending", limit: 1 },
    { skip: selected.id !== "product" },
  );
  const productSlug = previewProducts?.data?.[0]?.slug;

  const liveUrl = useMemo(() => {
    if (selected.id === "product" && productSlug) return `/products/${productSlug}`;
    return selected.liveUrl ?? "/";
  }, [selected, productSlug]);

  const previewMode = DRAFT_PREVIEW_PAGES.has(selected.id) ? "draft" : "live";

  const inspector = (() => {
    switch (selected.id) {
      case "header": return <StorefrontHeaderEditor />;
      case "home": return <StorefrontHomeEditor />;
      case "product": return <StorefrontProductEditor />;
      case "spacing": return <StorefrontLayoutEditor />;
      case "product-cards": return <ProductCardEditor />;
      case "footer": return <FooterSettingsManager />;
      default: return <PlaceholderPanel page={selected} />;
    }
  })();

  return (
    <div className="flex h-[calc(100vh-4rem)] min-h-[560px] flex-col bg-slate-50">
      {/* ── Top bar ─────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-3 py-2 sm:px-4">
        <div className="flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-md bg-primary-tint text-primary">
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <p className="text-[13px] font-semibold text-slate-900">Design Studio</p>
            <p className="text-[10px] text-slate-400">{selected.label}</p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7E3C7] bg-[#E9F8F0] px-2 py-0.5 text-[10px] font-semibold text-[#12805A]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#16A36A]" aria-hidden="true" />
          Live: {LAYOUT_SHORT[liveLayout]}
        </span>
        {hasUnpublishedChanges && (
          <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
            Unpublished draft
          </span>
        )}

        {/* Layout selector — drives the draft preview's layoutType */}
        <div className="flex items-center gap-1" role="group" aria-label="Preview layout">
          {HOME_LAYOUTS.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setPreviewLayout(id)}
              aria-pressed={effectivePreviewLayout === id}
              className={`inline-flex h-7 items-center rounded border px-2 text-[11px] font-semibold transition-colors ${
                effectivePreviewLayout === id
                  ? "border-primary bg-primary-tint text-primary"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {LAYOUT_SHORT[id]}
            </button>
          ))}
        </div>

        {/* Single-panel (<1366px): exactly one panel fills the workspace —
            this switcher picks which. Wide screens use the icon toggles. */}
        <div className="flex items-center gap-1 min-[1366px]:hidden" role="group" aria-label="Workspace panel">
          {([
            { key: "nav" as const, label: "Pages", Icon: PanelLeft },
            { key: "preview" as const, label: "Preview", Icon: StretchHorizontal },
            { key: "inspector" as const, label: "Edit", Icon: PanelRight },
          ]).map(({ key, label, Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setMobilePanel(key)}
              aria-pressed={mobilePanel === key}
              className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-semibold transition-colors ${
                mobilePanel === key
                  ? "border-primary bg-primary-tint text-primary"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-1.5">
          {/* Desktop panel visibility toggles — always reachable here, never
              inside a panel that can be hidden. */}
          <div className="hidden items-center gap-1 min-[1366px]:flex" role="group" aria-label="Panel visibility">
            {([
              { key: "nav" as const, label: "Toggle navigation panel", Icon: PanelLeft },
              { key: "preview" as const, label: "Toggle preview panel", Icon: StretchHorizontal },
              { key: "inspector" as const, label: "Toggle inspector panel", Icon: PanelRight },
            ]).map(({ key, label, Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => togglePanel(key)}
                aria-pressed={visibility[key]}
                aria-label={label}
                title={label}
                className={`inline-flex h-7 w-8 items-center justify-center rounded-md border transition-colors ${
                  visibility[key]
                    ? "border-primary/40 bg-primary-tint text-primary"
                    : "border-slate-200 bg-white text-slate-400 hover:bg-slate-50"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ))}
          </div>
          <Link
            href="/admin-dashboard/theme-manage"
            className="hidden h-7 items-center rounded-md border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 sm:inline-flex"
          >
            Classic view
          </Link>
          <Link
            href="/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
          >
            <ExternalLink className="h-3 w-3" aria-hidden="true" /> Storefront
          </Link>
        </div>
      </div>

      {/* ── Workspace ─────────────────────────────────────────────────
          ≥1366px: three independent panels driven by `visibility` (the admin
          chrome leaves ~1100px there, so three panels only fit on wide
          screens). Below that exactly one panel (`mobilePanel`) fills the
          workspace and the top-bar switcher picks it — measured: at 1024–1280
          the workspace is only ~700–960px wide, too narrow for three panels. */}
      <div className="flex min-h-0 flex-1 flex-col min-[1366px]:flex-row">
        {/* Left rail — pages & sections */}
        <aside
          data-studio-panel="nav"
          className={`min-h-0 shrink-0 overflow-hidden border-b border-slate-200 bg-white min-[1366px]:border-b-0 min-[1366px]:border-r ${
            mobilePanel === "nav" ? "max-[1365.98px]:flex-1" : "max-[1365.98px]:hidden"
          } ${visibility.nav ? "min-[1366px]:block min-[1366px]:w-52" : "min-[1366px]:hidden"}`}
        >
          <DesignStudioRail
            selected={selected.id}
            onSelect={setSelectedId}
            dirty={hasUnpublishedChanges}
          />
        </aside>

        {/* Center preview */}
        <main
          data-studio-panel="preview"
          className={`flex min-h-0 min-w-0 flex-1 flex-col bg-slate-100 ${
            mobilePanel === "preview" ? "" : "max-[1365.98px]:hidden"
          } ${visibility.preview ? "" : "min-[1366px]:hidden"}`}
        >
          <DesignStudioPreview
            mode={previewMode}
            draftConfig={draftConfig}
            layoutType={effectivePreviewLayout}
            liveUrl={liveUrl}
            page={selected.id === "product" ? "product" : "home"}
            productSlug={productSlug ?? null}
          />
        </main>

        {/* Right inspector — compact sticky lifecycle toolbar via context */}
        <aside
          data-studio-panel="inspector"
          className={`min-h-0 w-full shrink-0 overflow-y-auto border-t border-slate-200 bg-white min-[1366px]:border-l min-[1366px]:border-t-0 ${
            mobilePanel === "inspector" ? "max-[1365.98px]:flex-1" : "max-[1365.98px]:hidden"
          } ${
            !visibility.inspector
              ? "min-[1366px]:hidden"
              : visibility.preview
                ? "min-[1366px]:w-[540px] min-[1600px]:w-[620px]"
                : "min-[1366px]:flex-1" // preview hidden → inspector absorbs the space
          }`}
        >
          {selected.hint && selected.kind !== "editor" && (
            <p className="border-b border-slate-100 bg-slate-50 px-4 py-2 text-[11px] text-slate-500">
              {selected.hint}
            </p>
          )}
          <StudioChromeContext.Provider value={{ compactLifecycle: true }}>
            {inspector}
          </StudioChromeContext.Provider>
        </aside>
      </div>
    </div>
  );
}
