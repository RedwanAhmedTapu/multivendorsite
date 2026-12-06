"use client";

// Sticky preview rail for the theme editors. Reuses the existing
// /storefront-preview iframe and the same postMessage protocol as the modal,
// but shows a scaled 390 / 768 / 1440 canvas so the admin can judge the
// current draft while editing. The iframe ignores pointer events; clicking the
// frame opens the full-size modal.

import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink, Monitor, Smartphone, Tablet } from "lucide-react";
import type { HomeLayout, StorefrontThemeConfig } from "@/lib/storefront-theme/model";
import type { PreviewPaletteTokens } from "@/lib/storefront-theme/preview";
import { isPreviewReadyMessage, STOREFRONT_PREVIEW_MESSAGE } from "@/lib/storefront-theme/preview";
import { CARD } from "./theme-editor-ui";

type Device = "mobile" | "tablet" | "desktop";

const DEVICES: Record<Device, { label: string; width: number; scale: number; Icon: typeof Monitor }> = {
  mobile: { label: "390px", width: 390, scale: 0.8, Icon: Smartphone },
  tablet: { label: "768px", width: 768, scale: 0.42, Icon: Tablet },
  desktop: { label: "1440px", width: 1440, scale: 0.22, Icon: Monitor },
};

/** Visible height of the scaled canvas, in px. */
const FRAME_HEIGHT = 380;

export default function ThemePreviewRail({ draft, layoutType, paletteTokens, badge = "Unsaved draft", onOpenFull, title = "Draft preview" }: {
  draft: StorefrontThemeConfig;
  layoutType?: HomeLayout;
  /** Resolved palette token map (Global Color Palette page) — preview-only. */
  paletteTokens?: PreviewPaletteTokens;
  /** Header chip text; defaults to the editor draft wording. */
  badge?: string;
  onOpenFull: () => void;
  title?: string;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [device, setDevice] = useState<Device>("mobile");

  const postDraft = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      {
        type: STOREFRONT_PREVIEW_MESSAGE,
        config: draft,
        ...(layoutType ? { layoutType } : {}),
        ...(paletteTokens ? { palette: { tokens: paletteTokens } } : {}),
      },
      window.location.origin,
    );
  }, [draft, layoutType, paletteTokens]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (isPreviewReadyMessage({ origin: event.origin, expectedOrigin: window.location.origin, data: event.data })) {
        postDraft();
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [postDraft]);

  useEffect(() => {
    postDraft();
  }, [postDraft]);

  const spec = DEVICES[device];
  const frameWidth = Math.round(spec.width * spec.scale);
  const innerHeight = Math.round(FRAME_HEIGHT / spec.scale);

  return (
    <section className={`${CARD} overflow-hidden`} aria-label={title}>
      <header className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-3 py-2.5">
        <h2 className="text-[12px] font-semibold text-slate-800">{title}</h2>
        <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
          {badge}
        </span>
        {layoutType && (
          <span className="rounded border border-border-strong bg-primary-tint px-1.5 py-0.5 text-[10px] font-semibold text-primary">
            {layoutType.replace("_", " ")}
          </span>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-1" role="group" aria-label="Preview width">
          {(Object.keys(DEVICES) as Device[]).map((id) => {
            const { label, Icon } = DEVICES[id];
            const active = id === device;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setDevice(id)}
                aria-pressed={active}
                aria-label={`Preview at ${label}`}
                title={label}
                className={`inline-flex h-6 items-center gap-1 rounded border px-1.5 text-[10px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                  active
                    ? "border-primary bg-primary-tint text-primary"
                    : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                }`}
              >
                <Icon className="h-3 w-3" aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>
      </header>

      <div className="flex justify-center overflow-x-auto bg-slate-100 p-2 sm:p-3">
        <div
          className="relative max-w-full overflow-hidden rounded border border-slate-200 bg-white shadow-sm"
          style={{ width: frameWidth, height: FRAME_HEIGHT }}
        >
          <iframe
            ref={iframeRef}
            src="/storefront-preview"
            title={`${title} at ${spec.label}`}
            tabIndex={-1}
            onLoad={postDraft}
            className="pointer-events-none absolute left-0 top-0 border-0"
            style={{
              width: spec.width,
              height: innerHeight,
              transform: `scale(${spec.scale})`,
              transformOrigin: "top left",
            }}
          />
          <button
            type="button"
            onClick={onOpenFull}
            aria-label={`Open the full ${spec.label} preview`}
            className="absolute inset-0 bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
          />
        </div>
      </div>

      <footer className="flex items-center justify-between gap-2 border-t border-slate-200 px-3 py-1.5">
        <p className="text-[10px] text-slate-500">Scaled preview of the current editor state.</p>
        <button type="button" onClick={onOpenFull} className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary hover:underline">
          <ExternalLink className="h-3 w-3" aria-hidden="true" /> Full preview
        </button>
      </footer>
    </section>
  );
}
