"use client";

// components/admin/theme-manager/DesignStudioPreview.tsx
//
// Center canvas of the unified Design Studio. Two modes:
//   • draft  — /storefront-preview iframe fed the SAVED theme draft over the
//     existing postMessage protocol (same mechanism as StorefrontPreviewModal).
//              Shows what publishing the saved draft would produce.
//   • live   — iframe of a real storefront URL (published state only).
// Device widths match StorefrontPreviewModal (desktop fluid / 768 / 390).

import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink, Monitor, RefreshCw, Smartphone, Tablet } from "lucide-react";
import type { HomeLayout, StorefrontThemeConfig } from "@/lib/storefront-theme/model";
import { isPreviewReadyMessage, STOREFRONT_PREVIEW_MESSAGE, type PreviewPaletteTokens } from "@/lib/storefront-theme/preview";

type Device = "desktop" | "tablet" | "mobile";

const DEVICES: { id: Device; label: string; width: number | null; Icon: typeof Monitor }[] = [
  { id: "desktop", label: "Desktop", width: null, Icon: Monitor },
  { id: "tablet", label: "Tablet", width: 768, Icon: Tablet },
  { id: "mobile", label: "Mobile", width: 390, Icon: Smartphone },
];

export default function DesignStudioPreview({
  mode,
  draftConfig,
  layoutType,
  liveUrl,
  paletteTokens,
  page,
  productSlug,
}: {
  /** "draft" streams the saved theme draft into /storefront-preview; "live" iframes a storefront URL. */
  mode: "draft" | "live";
  draftConfig?: StorefrontThemeConfig | null;
  layoutType?: HomeLayout;
  liveUrl?: string;
  paletteTokens?: PreviewPaletteTokens;
  /** Which canvas page the draft preview renders ("product" = single product page). */
  page?: "home" | "product";
  /** Real product slug for the product-page draft preview. */
  productSlug?: string | null;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [device, setDevice] = useState<Device>("desktop");
  const [frameKey, setFrameKey] = useState(0);

  const src = mode === "draft" ? "/storefront-preview" : liveUrl || "/";
  const badge = mode === "draft" ? "Saved draft" : "Live — published";

  const postDraft = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win || mode !== "draft" || !draftConfig) return;
    win.postMessage(
      {
        type: STOREFRONT_PREVIEW_MESSAGE,
        config: draftConfig,
        ...(layoutType ? { layoutType } : {}),
        ...(paletteTokens ? { palette: { tokens: paletteTokens } } : {}),
        ...(page ? { page } : {}),
        ...(page === "product" && productSlug ? { productSlug } : {}),
      },
      window.location.origin,
    );
  }, [mode, draftConfig, layoutType, paletteTokens, page, productSlug]);

  useEffect(() => {
    if (mode !== "draft") return;
    const onMessage = (event: MessageEvent) => {
      if (isPreviewReadyMessage({ origin: event.origin, expectedOrigin: window.location.origin, data: event.data })) {
        postDraft();
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [mode, postDraft]);

  useEffect(() => {
    if (mode === "draft") postDraft();
  }, [mode, postDraft, frameKey]);

  const frameWidth = DEVICES.find((d) => d.id === device)?.width ?? null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Canvas toolbar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-3 py-2">
        <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
          mode === "draft"
            ? "border-amber-200 bg-amber-50 text-amber-700"
            : "border-slate-200 bg-slate-50 text-slate-500"
        }`}>
          {badge}
        </span>
        <span className="text-[11px] text-slate-400">
          {mode === "draft"
            ? "Saved draft state — unsaved edits preview via each panel's Preview button"
            : "Published storefront — draft changes appear after publish"}
        </span>

        <div className="ml-auto flex items-center gap-1.5">
          <div className="flex items-center gap-1" role="group" aria-label="Preview device">
            {DEVICES.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setDevice(id)}
                aria-pressed={device === id}
                aria-label={label}
                title={label}
                className={`inline-flex h-7 w-8 items-center justify-center rounded border transition-colors ${
                  device === id
                    ? "border-primary bg-primary-tint text-primary"
                    : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setFrameKey((k) => k + 1)}
            aria-label="Reload preview"
            title="Reload preview"
            className="inline-flex h-7 w-8 items-center justify-center rounded border border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <a
            href={src}
            target="_blank"
            rel="noreferrer"
            aria-label="Open preview in new tab"
            title="Open in new tab"
            className="inline-flex h-7 w-8 items-center justify-center rounded border border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Canvas body */}
      <div className="min-h-0 flex-1 overflow-auto bg-slate-100 p-3">
        <iframe
          key={frameKey}
          ref={iframeRef}
          src={src}
          title={mode === "draft" ? "Storefront draft preview" : "Live storefront preview"}
          onLoad={postDraft}
          className="mx-auto block h-full min-h-[420px] rounded border border-slate-200 bg-white"
          style={{ width: "100%", maxWidth: frameWidth ?? undefined }}
        />
      </div>
    </div>
  );
}
