"use client";

// Admin › Vendor payouts — Professional Blue console (Stage 2).
// ADMIN only (the backend enforces it too). No payout provider is connected:
// admins transfer money themselves and record the reference here. Stage 2 is a
// read-only UI pass; financial mutations are intentionally not wired.

import { Suspense, type ComponentType } from "react";
import { useSearchParams } from "next/navigation";
import { useGetMeQuery } from "@/features/authApi";
import "@/app/payout-console/payout-console.css";
import "@/app/admin-dashboard/@main/vendormanage/vendor-approval/vendor-approval.css";
import "./pb.css";
import { PbShell, PAYOUT_TABS } from "@/components/admin-payouts/pb/PbShell";
import { OverviewScreen } from "@/components/admin-payouts/pb/screens/Overview";
import { PendingScreen } from "@/components/admin-payouts/pb/screens/Pending";
import { BatchesScreen } from "@/components/admin-payouts/pb/screens/Batches";
import { TransactionsScreen } from "@/components/admin-payouts/pb/screens/Transactions";
import { EarningsScreen } from "@/components/admin-payouts/pb/screens/Earnings";
import { RulesScreen } from "@/components/admin-payouts/pb/screens/Rules";
import { SettingsScreen } from "@/components/admin-payouts/pb/screens/Settings";
import { ReportsScreen } from "@/components/admin-payouts/pb/screens/Reports";
import { AuditScreen } from "@/components/admin-payouts/pb/screens/Audit";

const SCREENS: Record<string, ComponentType> = {
  overview: OverviewScreen,
  pending: PendingScreen,
  batches: BatchesScreen,
  transactions: TransactionsScreen,
  earnings: EarningsScreen,
  rules: RulesScreen,
  settings: SettingsScreen,
  reports: ReportsScreen,
  audit: AuditScreen,
};

const TAB_KEYS = new Set<string>(PAYOUT_TABS.map((t) => t.key));

function ConsoleSkeleton() {
  return (
    <div className="min-h-full bg-[#F5F8FC]" aria-busy="true" aria-label="Loading vendor payouts">
      <div className="mx-auto w-full max-w-[1680px] px-3 pb-10 pt-4 sm:px-5 lg:px-6">
        <div className="h-8 w-56 rounded-lg bg-[#E4EFF9]" />
        <div className="mt-3 h-9 w-full rounded-lg bg-[#E4EFF9]" />
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 rounded-xl bg-[#E4EFF9]" />
          ))}
        </div>
        <div className="mt-3 h-72 rounded-xl bg-[#E4EFF9]" />
      </div>
    </div>
  );
}

export default function AdminPayoutsPage() {
  return <Suspense fallback={<ConsoleSkeleton />}><Console /></Suspense>;
}

function Console() {
  const { data: me, isLoading } = useGetMeQuery();
  const params = useSearchParams();
  const raw = params.get("tab") ?? "overview";
  const tab = TAB_KEYS.has(raw) ? raw : "overview";

  if (isLoading) return <ConsoleSkeleton />;
  if (me?.data?.role !== "ADMIN") {
    return (
      <div className="min-h-full bg-[#F5F8FC] px-4 py-10 text-foreground">
        <div className="mx-auto max-w-xl rounded-xl border border-[#E2EAF1] bg-white p-6 shadow-[0_1px_3px_rgba(23,43,69,0.06)]">
          <h1 className="text-[20px] font-bold">Vendor payouts</h1>
          <p className="mt-2 text-[13px] leading-5 text-muted-foreground">
            Vendor payouts are available to FinixMart administrators only.
          </p>
        </div>
      </div>
    );
  }

  const Screen = SCREENS[tab] ?? OverviewScreen;
  return (
    <PbShell tab={tab}>
      <Screen />
    </PbShell>
  );
}
