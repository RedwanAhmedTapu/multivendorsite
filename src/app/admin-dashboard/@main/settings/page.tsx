"use client";

// Admin Settings Hub — one entry point for every settings surface.
// Cards are filtered by the same permission/role as the page they open and
// each one loads its own status; a failing card degrades to "Unavailable".

import { SettingsHubGroups } from "@/components/admin/settings-hub/SettingsHubGroups";
import { useSettingsHubStatus } from "@/components/admin/settings-hub/useSettingsHubStatus";
import { usePermissions } from "@/hooks/usePermissions";

function HubSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading settings overview">
      {[0, 1].map((group) => (
        <div key={group}>
          <div className="mb-2.5 flex items-center gap-2">
            <div className="h-1.5 w-1.5 rounded-full bg-slate-200" />
            <div className="h-3 w-24 animate-pulse rounded bg-slate-200/70" />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-full animate-pulse overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4"
              >
                <div className="h-[3px] w-full rounded-full bg-slate-100" />
                <div className="h-9 w-9 rounded-[10px] bg-slate-100" />
                <div className="mt-3 h-[11px] w-20 rounded bg-slate-100" />
                <div className="mt-1.5 h-6 w-24 rounded bg-slate-200/80" />
                <div className="mt-2 h-[11px] w-28 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function AdminSettingsHubPage() {
  const { isLoading } = usePermissions();
  const statuses = useSettingsHubStatus();

  return (
    <div className="min-h-screen">
      <div className="mx-auto max-w-[1400px] px-3 py-4 sm:px-4">
        <header className="mb-5">
          <nav
            aria-label="Breadcrumb"
            className="mb-1 flex items-center gap-1.5 text-[11px] text-slate-500"
          >
            <span>FinixMart</span>
            <span className="text-slate-300" aria-hidden="true">/</span>
            <span>Admin</span>
            <span className="text-slate-300" aria-hidden="true">/</span>
            <span className="font-semibold text-slate-800" aria-current="page">Settings</span>
          </nav>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-[22px] font-semibold tracking-tight text-slate-900">Settings</h1>
              <p className="mt-1 text-xs text-slate-500">
                Commission, payouts, security and storefront appearance — live status at a glance.
              </p>
            </div>
            <span className="rounded-full bg-gradient-to-r from-primary to-[#7c3aed] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white shadow-[0_4px_12px_-6px_rgba(79,70,229,0.55)]">
              Settings Hub
            </span>
          </div>
        </header>

        {isLoading ? <HubSkeleton /> : <SettingsHubGroups statuses={statuses} />}
      </div>
    </div>
  );
}
