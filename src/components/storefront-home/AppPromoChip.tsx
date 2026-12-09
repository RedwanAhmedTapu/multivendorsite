"use client";

// components/storefront-home/AppPromoChip.tsx
//
// Minimal app-download chip for logo-adjacent chrome slots ("navbar-left",
// "footer-brand" — the compactPosition targets for layouts 1/3). Renders a
// small QR thumb + "Download App" label that opens a modal with the full QR
// and store links. Sized to survive 280px navbars/footers: the QR is 32px on
// mobile, 40px from `sm` up, and the label truncates instead of overflowing.

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import {
  AppleIcon,
  PlayIcon,
  StoreButtons,
  hasPromoImage,
  type AppPromoSectionConfig,
} from "./AppPromoSection";

function ChipQr({ section, className }: { section: AppPromoSectionConfig; className?: string }) {
  const src = section.settings.imageUrl?.trim();
  if (!section.settings.showQr || !src) {
    return (
      <span
        className={`flex shrink-0 items-center justify-center rounded-md border border-border bg-card ${className ?? ""}`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="h-1/2 w-1/2 text-muted-foreground" fill="currentColor">
          <path d="M17 18c-.89 0-1.43-.2-2-.5-.57.3-1.11.5-2 .5a2.76 2.76 0 0 1-2-1 2.76 2.76 0 0 1-2 1c-.89 0-1.43-.2-2-.5-.57.3-1.11.5-2 .5-1.66 0-3-1.34-3-3 0-.68.23-1.3.63-1.79L7 6.1A3 3 0 0 1 10 4h4a3 3 0 0 1 3 2.1l1.37 3.11c.4.49.63 1.11.63 1.79 0 1.66-1.34 3-3 3z" />
        </svg>
      </span>
    );
  }
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      className={`shrink-0 rounded-md border border-border bg-card object-contain ${className ?? ""}`}
    />
  );
}

export default function AppPromoChip({ section }: { section: AppPromoSectionConfig }) {
  const [open, setOpen] = useState(false);
  const { title, subtitle, iosUrl, androidUrl } = section.settings;
  const ios = iosUrl?.trim();
  const android = androidUrl?.trim();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Download the app — ${title}`}
        className="flex min-w-0 max-w-full items-center gap-1.5 rounded-md px-1 py-0.5 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-2 sm:px-1.5"
      >
        <ChipQr section={section} className="h-8 w-8 sm:h-10 sm:w-10" />
        <span className="min-w-0 text-left">
          <span className="block truncate text-[10px] font-semibold leading-tight text-foreground sm:text-sm">
            {title || "Download App"}
          </span>
          {subtitle ? (
            <span className="hidden truncate text-[9px] leading-tight text-muted-foreground sm:block">
              {subtitle}
            </span>
          ) : null}
        </span>
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={title || "Download the app"}
          onClick={() => setOpen(false)}
        >
          <div
            className="relative w-full max-w-xs rounded-xl border border-border bg-card p-5 text-center shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
            {hasPromoImage(section) ? (
              <img
                src={section.settings.imageUrl!.trim()}
                alt={title || "App QR code"}
                className="mx-auto h-40 w-40 rounded-lg border border-border bg-card object-contain"
              />
            ) : null}
            <h3 className="mt-3 text-base font-semibold text-foreground">{title || "Download the App"}</h3>
            {subtitle ? <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p> : null}
            {section.settings.showButtons && (ios || android) ? (
              <div className="mt-4 flex flex-col items-stretch gap-2">
                {ios ? (
                  <a href={ios} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 rounded-lg bg-foreground px-4 py-2.5 text-background transition-opacity hover:opacity-90">
                    <AppleIcon className="h-4 w-4 shrink-0" />
                    <span className="text-xs font-bold">App Store</span>
                  </a>
                ) : null}
                {android ? (
                  <a href={android} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 rounded-lg bg-foreground px-4 py-2.5 text-background transition-opacity hover:opacity-90">
                    <PlayIcon className="h-4 w-4 shrink-0" />
                    <span className="text-xs font-bold">Google Play</span>
                  </a>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
