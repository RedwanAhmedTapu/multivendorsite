"use client";

// Payout module shell. Replaces the indigo Stitch rail with a Professional Blue
// tab rail scoped to the payout module only — the admin sidebar is untouched.
// Routes stay on /admin-dashboard/payouts?tab=… so deep links keep working.

import type { ReactNode } from "react";
import Link from "next/link";
import {
  BarChart3,
  Banknote,
  CalendarCog,
  FileBarChart,
  Layers,
  ListOrdered,
  ScrollText,
  SlidersHorizontal,
  Wallet,
} from "lucide-react";

export const PAYOUT_TABS = [
  { key: "overview", label: "Overview", icon: BarChart3 },
  { key: "pending", label: "Pending Payouts", icon: Banknote },
  { key: "batches", label: "Batches", icon: Layers },
  { key: "transactions", label: "Transactions", icon: ListOrdered },
  { key: "earnings", label: "Vendor Earnings", icon: Wallet },
  { key: "rules", label: "Vendor Rules", icon: SlidersHorizontal },
  { key: "settings", label: "Cycle Settings", icon: CalendarCog },
  { key: "reports", label: "Reports", icon: FileBarChart },
  { key: "audit", label: "Audit Log", icon: ScrollText },
] as const;

export function PbShell({ tab, children }: { tab: string; children: ReactNode }) {
  return (
    <div className="payout-type min-h-full bg-[#F5F8FC]">
      <div className="mx-auto w-full max-w-[1680px] px-3 pb-10 pt-4 sm:px-5 lg:px-6">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary-tint text-primary-hover">
                <Banknote className="h-4 w-4" aria-hidden />
              </span>
              <h1 className="text-[18px] font-bold leading-6 tracking-[-0.01em] text-foreground sm:text-[20px]">
                Vendor Payouts
              </h1>
              <span className="hidden rounded-md border border-border-strong bg-primary-tint px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-primary-hover sm:inline">
                Ledger v1
              </span>
            </div>
            <p className="mt-0.5 max-w-3xl text-[12px] leading-5 text-muted-foreground">
              Marketplace settlement ledger, payout batches and vendor payable balances. POS in-store sales are
              self-collected by vendors and excluded from platform clearing.
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-md border border-[#E2EAF1] bg-white px-2 py-1 text-[11px] font-medium text-muted-foreground sm:self-auto">
            <span className="h-1.5 w-1.5 rounded-full bg-[#E9A23B]" aria-hidden />
            Admin only · manual settlement rail
          </span>
        </div>

        <nav
          aria-label="Vendor payout sections"
          className="-mx-1 overflow-x-auto border-b border-[#E2EAF1] px-1"
        >
          <div className="flex min-w-max items-center gap-0.5">
            {PAYOUT_TABS.map((t) => {
              const on = t.key === tab;
              const Icon = t.icon;
              return (
                <Link
                  key={t.key}
                  href={`/admin-dashboard/payouts?tab=${t.key}`}
                  aria-current={on ? "page" : undefined}
                  className={
                    on
                      ? "relative flex items-center gap-1.5 px-2.5 pb-2.5 pt-1.5 text-[13px] font-semibold text-primary-hover"
                      : "relative flex items-center gap-1.5 px-2.5 pb-2.5 pt-1.5 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground"
                  }
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden />
                  {t.label}
                  <span
                    aria-hidden
                    className={
                      on
                        ? "absolute inset-x-1 -bottom-px h-0.5 rounded-full bg-primary"
                        : "absolute inset-x-1 -bottom-px h-0.5 rounded-full bg-transparent"
                    }
                  />
                </Link>
              );
            })}
          </div>
        </nav>

        <div className="pt-4">{children}</div>
      </div>
    </div>
  );
}
