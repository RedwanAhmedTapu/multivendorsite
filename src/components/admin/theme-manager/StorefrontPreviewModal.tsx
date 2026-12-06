"use client";

// Full-storefront preview modal (Phase 1e). Renders /storefront-preview in an
// iframe and streams the UNSAVED draft to it over same-origin postMessage, so
// the admin sees exactly what would go live without publishing anything.

import { useCallback, useEffect, useRef, useState } from "react";
import { Eye, ExternalLink, Monitor, Smartphone, Tablet, X } from "lucide-react";
import type { HomeLayout, StorefrontThemeConfig } from "@/lib/storefront-theme/model";
import { HOME_LAYOUTS } from "@/lib/storefront-theme/registry";
import type { PreviewPaletteTokens } from "@/lib/storefront-theme/preview";
import { isPreviewReadyMessage, STOREFRONT_PREVIEW_MESSAGE } from "@/lib/storefront-theme/preview";

type Device = "desktop" | "tablet" | "mobile";

const LAYOUT_SHORT: Record<HomeLayout, string> = {
  layout_1: "Layout 1",
  layout_2: "Layout 2",
  layout_3: "Layout 3",
};

const DEVICES: { id: Device; label: string; width: number | null; Icon: typeof Monitor }[] = [
  { id: "desktop", label: "Desktop", width: null, Icon: Monitor },
  { id: "tablet", label: "Tablet", width: 768, Icon: Tablet },
  { id: "mobile", label: "Mobile", width: 390, Icon: Smartphone },
];

export default function StorefrontPreviewModal({
  open,
  onClose,
  draft,
  layoutType,
  onLayoutChange,
  paletteTokens,
  badge = "Draft — not live",
}: {
  open: boolean;
  onClose: () => void;
  draft: StorefrontThemeConfig;
  layoutType?: HomeLayout;
  onLayoutChange?: (layout: HomeLayout) => void;
  /** Resolved palette token map (Global Color Palette page) — preview-only. */
  paletteTokens?: PreviewPaletteTokens;
  /** Header badge text; defaults to the editor draft wording. */
  badge?: string;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [device, setDevice] = useState<Device>("desktop");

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

  // The iframe pings when hydrated; answer with the current draft (this also
  // covers the case where the first post raced the iframe's listener).
  useEffect(() => {
    if (!open) return;
    const onMessage = (event: MessageEvent) => {
      if (isPreviewReadyMessage({ origin: event.origin, expectedOrigin: window.location.origin, data: event.data })) {
        postDraft();
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [open, postDraft]);

  // Push later draft edits live while the modal stays open.
  useEffect(() => {
    if (open) postDraft();
  }, [open, postDraft]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  const frameWidth = DEVICES.find((d) => d.id === device)?.width ?? null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-6" role="dialog" aria-modal="true" aria-label="Storefront preview">
      <button aria-label="Close preview" onClick={onClose} className="absolute inset-0 bg-slate-900/50" />

      <div className="relative flex h-full w-full max-w-[1360px] flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xl">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-800">Storefront preview</h2>
            <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700">
              {badge}
            </span>
          </div>

          {onLayoutChange && (
            <div className="flex items-center gap-1" role="group" aria-label="Preview layout">
              {HOME_LAYOUTS.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onLayoutChange(id)}
                  aria-pressed={layoutType === id}
                  className={`inline-flex h-8 items-center rounded border px-2 text-[11px] font-semibold transition-colors ${
                    layoutType === id
                      ? "border-primary bg-primary-tint text-primary"
                      : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {LAYOUT_SHORT[id]}
                </button>
              ))}
            </div>
          )}

          <div className="ml-auto flex items-center gap-1" role="group" aria-label="Preview device">
            {DEVICES.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setDevice(id)}
                aria-pressed={device === id}
                aria-label={label}
                title={label}
                className={`inline-flex h-8 items-center gap-1.5 rounded border px-2 text-[12px] font-medium transition-colors ${
                  device === id
                    ? "border-primary bg-primary-tint text-primary"
                    : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>

          <a
            href="/storefront-preview"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded border border-slate-300 bg-white px-2 text-[12px] font-medium text-slate-600 hover:bg-slate-50"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">New tab</span>
          </a>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-1 justify-center overflow-auto bg-slate-100 p-3">
          <iframe
            ref={iframeRef}
            src="/storefront-preview"
            title="Storefront preview"
            onLoad={postDraft}
            className="h-full min-h-[480px] rounded border border-slate-200 bg-white"
            style={{ width: "100%", maxWidth: frameWidth ?? undefined }}
          />
        </div>

        <p className="border-t border-slate-200 px-4 py-2 text-[11px] text-slate-500">
          Streams your current editor state (including unsaved edits) to the preview at real breakpoint widths. Nothing changes on the live storefront until you publish.
        </p>
      </div>
    </div>
  );
}
