"use client";

// Vendor Management–style shell for the admin payout console: no Stitch header,
// no Material Symbols. A single segment-pill rail replaces the old tab bar.

import type { ReactNode } from "react";
import { SegmentPills, type SegmentItem } from "./primitives";

export const PAYOUT_TABS: SegmentItem[] = [
  { key: "overview", label: "Overview", href: "/admin-dashboard/payouts?tab=overview" },
  { key: "pending", label: "Pending Payouts", href: "/admin-dashboard/payouts?tab=pending" },
  { key: "batches", label: "Batches", href: "/admin-dashboard/payouts?tab=batches" },
  { key: "transactions", label: "Transactions", href: "/admin-dashboard/payouts?tab=transactions" },
  { key: "earnings", label: "Vendor Earnings", href: "/admin-dashboard/payouts?tab=earnings" },
  { key: "rules", label: "Vendor Rules", href: "/admin-dashboard/payouts?tab=rules" },
  { key: "settings", label: "Cycle Settings", href: "/admin-dashboard/payouts?tab=settings" },
  { key: "reports", label: "Reports", href: "/admin-dashboard/payouts?tab=reports" },
  { key: "audit", label: "Audit Log", href: "/admin-dashboard/payouts?tab=audit" },
];

export function VaShell({ tab, children }: { tab: string; children: ReactNode }) {
  return (
    <div className="payout-console va-proto min-h-full bg-surface text-on-surface">
      <div className="px-gutter-desktop pt-space-md pb-space-xs bg-surface">
        <div className="flex flex-col gap-space-sm lg:flex-row lg:items-center lg:justify-between">
          <SegmentPills items={PAYOUT_TABS} active={tab} />
          <div className="font-code-sm text-code-sm text-slate-500">
            Admin only · manual settlement rail
          </div>
        </div>
      </div>
      {children}
    </div>
  );
}
