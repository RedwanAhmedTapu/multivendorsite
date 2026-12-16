"use client";

// components/admin/theme-manager/PlaceholderPanel.tsx
//
// Inspector content for pages whose layout variants are staged (product
// listing, cart, checkout) or that live in a sibling admin system (palette,
// banners). Explains status honestly and links to the live page — never
// renders fake controls.

import Link from "next/link";
import { ArrowUpRight, Construction } from "lucide-react";
import { CARD } from "./theme-editor-ui";
import type { StudioPage } from "./DesignStudioRail";

export default function PlaceholderPanel({ page }: { page: StudioPage }) {
  const external = page.kind === "link";
  const panelHref = page.panelHref ?? page.liveUrl;
  return (
    <div className="flex h-full flex-col items-center justify-center px-6 py-16 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-xl border border-slate-200 bg-slate-50 text-slate-400">
        <Construction className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="mt-4 text-sm font-semibold text-slate-800">{page.label}</h2>
      <p className="mt-1 max-w-sm text-[12px] leading-5 text-slate-500">
        {page.hint ?? "This area is not configurable in the design studio yet."}
      </p>
      {panelHref && (
        <Link
          href={panelHref}
          target="_blank"
          rel="noreferrer"
          className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-[12px] font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50"
        >
          View live page <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      )}
      {external && (
        <p className="mt-3 text-[10px] text-slate-400">Managed in its own admin section with its own save/publish flow.</p>
      )}
    </div>
  );
}
