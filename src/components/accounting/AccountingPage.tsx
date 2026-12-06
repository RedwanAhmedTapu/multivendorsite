"use client";

// Shared accounting module — used by both the vendor dashboard and the admin
// dashboard. The entity (platform books vs the caller's own vendor books) is
// resolved from the authenticated user via usePermissions; it is never taken
// from client input, and the backend re-enforces the same boundary.

import { Suspense, useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { BarChart3, BookOpen, Calculator, CalendarDays, FilePlus2, LayoutDashboard, Landmark, Receipt } from "lucide-react";
import { Skeleton } from "@/components/accounting/ui";
import { usePermissions } from "@/hooks/usePermissions";
import { ACCOUNTING_TABS, isAccountingTab, type AccountingEntity, type AccountingTabKey } from "./types";
import OverviewSection from "./OverviewSection";
import AdminOverviewSection from "./AdminOverviewSection";
import VouchersSection from "./VouchersSection";
import CreateVoucherSection from "./CreateVoucherSection";
import AccountsSection from "./AccountsSection";
import PeriodsSection from "./PeriodsSection";
import { LedgerReport, TrialBalanceReport } from "./ReportSections";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
const PAGE = "min-h-full rounded-xl bg-[#f8fafc] p-3 sm:p-4 lg:p-5";

const ICONS: Record<AccountingTabKey, typeof LayoutDashboard> = {
  overview: LayoutDashboard,
  vouchers: Receipt,
  "new-voucher": FilePlus2,
  accounts: Landmark,
  periods: CalendarDays,
  "trial-balance": BarChart3,
  ledger: BookOpen,
};

function AccountingSkeleton() {
  return (
    <div className={PAGE}>
      <div aria-busy="true" aria-label="Loading accounting">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-border-strong/70" />
          <div className="space-y-1.5">
            <div className="h-4 w-40 animate-pulse rounded bg-slate-200" />
            <div className="h-2.5 w-64 max-w-full animate-pulse rounded bg-slate-100" />
          </div>
        </div>
        <div className="mb-4 flex gap-1 overflow-hidden rounded-xl border border-slate-200 bg-white p-0.5">
          {ACCOUNTING_TABS.map((t, i) => (
            <div key={t.key} className={cx("h-7 shrink-0 animate-pulse rounded-lg", i === 0 ? "w-24 bg-slate-300/70" : "w-20 bg-slate-100")} />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-2xl border border-slate-200 bg-white p-3.5"><Skeleton rows={2} /></div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function AccountingPage() {
  return <Suspense fallback={<AccountingSkeleton />}><Accounting /></Suspense>;
}

function Accounting() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { me, isLoading: permissionsLoading } = usePermissions();

  const raw = params.get("tab");
  const tab: AccountingTabKey = isAccountingTab(raw) ? raw : "overview";
  const go = useCallback((t: AccountingTabKey) => router.replace(`${pathname}?tab=${t}`, { scroll: false }), [router, pathname]);

  // Vendor owners and vendor staff operate on their own vendor books;
  // admin-side users (ADMIN, or EMPLOYEE with no vendor) operate on the
  // platform books. me.vendorId is the vendor.id — the accounting entityId.
  const entity: AccountingEntity | null = me
    ? me.vendorId
      ? { entityType: "VENDOR", entityId: me.vendorId }
      : { entityType: "ADMIN" }
    : null;

  if (permissionsLoading || !entity) {
    return <AccountingSkeleton />;
  }

  const isVendorBooks = entity.entityType === "VENDOR";

  return (
    <div className={PAGE}>
      <header className="mb-3 flex flex-wrap items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary to-[#7c3aed] text-white shadow-[0_4px_12px_rgba(67,56,202,0.28)]">
          <Calculator className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <h1 className="text-base font-extrabold tracking-tight text-slate-900">Accounting</h1>
          <p className="text-[11px] text-slate-500">
            {isVendorBooks ? "Your store's ledger, vouchers, accounts and reports" : "Platform ledger, vouchers, accounts and reports"}
          </p>
        </div>
        <span className="ml-auto hidden rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-500 sm:inline-flex">
          {new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
        </span>
      </header>

      <nav aria-label="Accounting sections" className="-mx-3 mb-4 overflow-x-auto px-3 sm:mx-0 sm:px-0">
        <div className="flex min-w-max items-center gap-0.5 rounded-xl border border-slate-200 bg-white p-0.5 sm:min-w-0 sm:flex-wrap">
          {ACCOUNTING_TABS.map((t) => {
            const Icon = ICONS[t.key];
            const on = t.key === tab;
            return (
              <button
                key={t.key}
                onClick={() => go(t.key)}
                aria-current={on ? "page" : undefined}
                className={cx(
                  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition",
                  on ? "bg-slate-900 text-white shadow-sm" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </nav>

      <main className="min-w-0">
        {tab === "overview" && (isVendorBooks ? <OverviewSection onNavigate={go} /> : <AdminOverviewSection onNavigate={go} />)}
        {tab === "vouchers" && <VouchersSection entity={entity} onCreate={() => go("new-voucher")} />}
        {tab === "new-voucher" && <CreateVoucherSection entity={entity} onDone={() => go("vouchers")} />}
        {tab === "accounts" && <AccountsSection entity={entity} />}
        {tab === "periods" && <PeriodsSection entity={entity} />}
        {tab === "trial-balance" && <TrialBalanceReport entity={entity} />}
        {tab === "ledger" && <LedgerReport entity={entity} />}
      </main>
    </div>
  );
}
