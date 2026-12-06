"use client";

// Shared header for every page reachable from the Settings Hub: a breadcrumb
// (FinixMart / Admin / Settings / <page>) and a "Back to Settings" link.
// Kept dependency-free on purpose — importing the payouts kit would pull
// recharts into pages that never render a chart.

import Link from "next/link";
import { ArrowLeft } from "lucide-react";

const HUB_HREF = "/admin-dashboard/settings";

export function BackToSettings({ className = "" }: { className?: string }) {
  return (
    <Link
      href={HUB_HREF}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition-colors hover:border-border-strong hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4FA9EC] focus-visible:ring-offset-1 ${className}`}
    >
      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
      Back to Settings
    </Link>
  );
}

export function SettingsPageHeader({ title }: { title: string }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap text-[11px] text-slate-500"
      >
        <span>FinixMart</span>
        <span className="text-slate-300" aria-hidden="true">/</span>
        <span>Admin</span>
        <span className="text-slate-300" aria-hidden="true">/</span>
        <Link
          href={HUB_HREF}
          className="font-medium text-slate-600 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4FA9EC]"
        >
          Settings
        </Link>
        <span className="text-slate-300" aria-hidden="true">/</span>
        <span className="font-semibold text-slate-800" aria-current="page">
          {title}
        </span>
      </nav>
      <BackToSettings />
    </div>
  );
}
