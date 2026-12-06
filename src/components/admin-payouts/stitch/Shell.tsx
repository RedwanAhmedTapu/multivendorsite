"use client";

// Pixel-faithful clone of the Stitch "FinixMart Admin Console" shell
// (vendor_payouts_overview/code.html): header + tab rail. The sidebar is the
// admin dashboard's own AdminSidebar, so the console no longer draws one.

import { ReactNode } from "react";
import Link from "next/link";

export const TABS = [
  { key: "overview", label: "Overview", path: "vendor-payouts" },
  { key: "pending", label: "Pending Payouts", path: "pending-payouts" },
  { key: "batches", label: "Batches", path: "batches" },
  { key: "transactions", label: "Transactions", path: "transactions" },
  { key: "earnings", label: "Vendor Earnings", path: "vendor-earnings" },
  { key: "rules", label: "Vendor Rules", path: "vendor-rules" },
  { key: "settings", label: "Cycle Settings", path: "cycle-settings" },
  { key: "reports", label: "Reports", path: "reports", legacy: true },
  { key: "audit", label: "Audit Log", path: "audit-log", legacy: true },
] as const;

const ACTIVE_TAB = "pb- space-sm transition-colors whitespace-nowrap text-primary font-semibold border-b-2 border-primary";
const IDLE_TAB = "pb- space-sm font-label-md text-label-md text-on-surface-variant hover:text-on-surface transition-colors whitespace-nowrap";

export function Shell({ tab, children }: { tab: string; children: ReactNode }) {
  const today = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

  return (
    <div className="payout-console min-h-full bg-surface text-on-surface">
      <header className="sticky top-0 z-40 h-16 bg-surface/85 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
        <div className="h-16 px-gutter-desktop flex items-center justify-between gap-space-md">
          <div className="flex items-center gap-space-sm font-label-md text-label-md text-secondary">
            <span className="hover:text-on-surface cursor-pointer">FinixMart</span>
            <span className="material-symbols-outlined text-[14px]">chevron_right</span>
            <span className="hover:text-on-surface cursor-pointer">Vendors</span>
            <span className="material-symbols-outlined text-[14px]">chevron_right</span>
            <span className="font-semibold text-on-surface">Vendor Payouts</span>
          </div>
          <div className="flex items-center gap-space-lg">
            <div className="relative flex items-center w-72">
              <span className="material-symbols-outlined absolute left-3 text-secondary text-[18px]">search</span>
              <input className="w-full h-9 pl-9 pr-12 rounded-lg bg-surface-container-lowest font-body-sm text-body-sm text-on-surface placeholder:text-secondary focus:outline-none focus:ring-1 focus:ring-primary shadow-[0_1px_8px_rgba(0,0,0,0.04)]" placeholder="Search vendors, payouts, batch IDs..." type="text" />
              <kbd className="absolute right-2.5 px-1.5 py-0.5 rounded bg-surface-container-high text-on-surface-variant font-code-sm text-code-sm font-medium">⌘K</kbd>
            </div>
            <div className="flex items-center gap-space-sm px-space-sm py-1 rounded-lg bg-surface-container-low">
              <span className="w-2 h-2 rounded-full bg-primary"></span>
              <span className="font-code-sm text-code-sm font-medium text-on-surface">USD / BDT 118.25</span>
            </div>
            <div className="flex items-center gap-1 font-code-sm text-code-sm text-secondary">
              <span className="material-symbols-outlined text-[16px]">calendar_today</span>
              <span>Today, {today}</span>
            </div>
            <button className="relative p-1.5 rounded-lg hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface transition-colors">
              <span className="material-symbols-outlined text-[20px]">notifications</span>
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-error"></span>
            </button>
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-on-primary text-[18px]">person</span>
            </div>
          </div>
        </div>
      </header>

      <div className="bg-surface">
        <div className="w-full px-gutter-desktop pt-space-md pb-space-xs bg-surface">
          <nav className="flex items-center gap-space-lg overflow-x-auto" data-active-classes="text-primary font-semibold border-b-2 border-primary">
            {TABS.map((t) => (
              <Link
                key={t.key}
                aria-current={tab === t.key ? "page" : undefined}
                className={tab === t.key ? ACTIVE_TAB : IDLE_TAB}
                data-path={t.path}
                href={`/admin-dashboard/payouts?tab=${t.key}`}
              >
                {t.label}
              </Link>
            ))}
          </nav>
        </div>
        {children}
      </div>
    </div>
  );
}
