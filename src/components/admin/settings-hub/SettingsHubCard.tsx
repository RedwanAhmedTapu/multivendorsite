"use client";

// One Hub tile. White surface with a colour accent rail + corner glow keeps the
// colour language from the dashboard while giving the status text a calm,
// high-contrast home (22px black type on a pastel wash was hard to read).
//
// Each card owns its own query state: a failed status renders a neutral
// "Unavailable" tile with a Retry button and never throws, so one dead
// endpoint cannot take the rest of the grid down.

import Link from "next/link";
import { ArrowRight, RotateCw } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { SettingsCardStatus } from "./useSettingsHubStatus";

export type SettingsTint = {
  /** Gradient tile behind the white glyph. */
  icon: string;
  /** 3px rail across the top edge. */
  accent: string;
  /** Hover border + coloured shadow. */
  hover: string;
};

export function SettingsHubCard({
  title,
  href,
  icon: Icon,
  tint,
  status,
}: {
  title: string;
  href: string;
  icon: LucideIcon;
  tint: SettingsTint;
  status: SettingsCardStatus;
}) {
  if (status.loading) {
    return (
      <div
        aria-busy="true"
        aria-label={`Loading ${title}`}
        className="h-full animate-pulse overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4"
      >
        <div className="h-[3px] w-full rounded-full bg-slate-100" />
        <div className="flex items-start justify-between">
          <div className="h-9 w-9 rounded-[10px] bg-slate-100" />
          <div className="h-4 w-4 rounded bg-slate-100" />
        </div>
        <div className="mt-3 h-[11px] w-20 rounded bg-slate-100" />
        <div className="mt-1.5 h-6 w-24 rounded bg-slate-200/80" />
        <div className="mt-2 h-[11px] w-28 rounded bg-slate-100" />
      </div>
    );
  }

  if (status.error) {
    return (
      <div
        role="group"
        aria-label={`${title} status unavailable`}
        className="relative h-full overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.05)]"
      >
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px] bg-slate-200" />
        <div className="flex items-start justify-between gap-2">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-[10px] opacity-40 grayscale ${tint.icon}`}
          >
            <Icon className="h-[17px] w-[17px] text-white" aria-hidden="true" />
          </div>
        </div>
        <p className="mt-3 truncate text-[12px] font-medium text-slate-600">{title}</p>
        <p className="mt-1 text-[25px] font-semibold leading-none tracking-[-0.02em] text-slate-300">
          —
        </p>
        <div className="mt-2 flex items-center justify-between gap-2">
          <p className="truncate text-[11px] text-slate-500">Status unavailable</p>
          <button
            type="button"
            onClick={status.retry}
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 py-1 text-[10.5px] font-semibold text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4FA9EC]"
            aria-label={`Retry loading ${title}`}
          >
            <RotateCw className="h-3 w-3" aria-hidden="true" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <Link
      href={href}
      aria-label={`${title}: ${status.value}. ${status.caption}. Open settings`}
      className="group block h-full rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4FA9EC] focus-visible:ring-offset-2"
    >
      <div
        className={`relative h-full overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.05)] transition-all duration-200 group-hover:-translate-y-0.5 ${tint.hover}`}
      >
        <span
          aria-hidden="true"
          className={`absolute inset-x-0 top-0 h-[3px] ${tint.accent}`}
        />
        <div className="relative">
          <div className="flex items-start justify-between gap-2">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-[10px] ${tint.icon} shadow-sm`}
            >
              <Icon className="h-[17px] w-[17px] text-white" aria-hidden="true" />
            </div>
            <ArrowRight
              className="mt-0.5 h-4 w-4 -translate-x-0.5 text-slate-300 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100"
              aria-hidden="true"
            />
          </div>
          <p className="mt-3 truncate text-[12px] font-medium text-slate-600">{title}</p>
          <p
            className="mt-1 truncate text-[25px] font-semibold leading-none tracking-[-0.02em] text-slate-900 tabular-nums"
            title={status.value}
          >
            {status.value}
          </p>
          <p className="mt-2 truncate text-[11.5px] text-slate-500" title={status.caption}>
            {status.caption}
          </p>
        </div>
      </div>
    </Link>
  );
}
