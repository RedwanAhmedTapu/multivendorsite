"use client";

// Vendor › POS: the former full-screen /pos app folded into the vendor
// dashboard as tabs. Terminal, invoices, customers, dashboard and settings
// share one compact header and a horizontal tab bar; the terminal keeps its
// full-width product grid + cart inside a bounded panel so it scrolls itself.

import Link from "next/link";
import { Suspense, useCallback, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { BarChart2, Receipt, Settings, ShoppingCart, Users } from "lucide-react";
import type { PosMe, PosStaff, PosSubscriptionStatus } from "@/features/posApi";
import { posBannerFor, operatorFromMe } from "@/lib/pos/subscription-view";
import { EmptyState } from "@/app/pos/ui";
import PosAccessGate from "@/app/pos/access-gate";
import PosTerminalView from "@/app/pos/components/PosTerminalView";
import InvoicesView from "@/app/pos/components/views/Invoicesview";
import CustomersView from "@/app/pos/components/views/Customersview";
import DashboardView from "@/app/pos/components/views/Dashboardview";
import SettingsView from "@/app/pos/components/views/SettingsView";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
const PAGE = "min-h-full rounded-xl bg-[#f8fafc] p-3 sm:p-4 lg:p-5";
// On lg the panel is viewport-bounded so each section scrolls internally; on
// smaller screens it grows with the page (the terminal stacks its cart below).
const PANEL =
  "rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(13,27,46,0.04)] lg:h-[calc(100vh-13rem)] lg:min-h-[540px] lg:overflow-hidden";

type PosTabKey = "terminal" | "invoices" | "customers" | "dashboard" | "settings";

interface PosTab {
  key: PosTabKey;
  label: string;
  icon: typeof ShoppingCart;
  adminOnly?: boolean;
}

// Tab order matches the approved POS layout; the terminal is the landing tab.
const POS_TABS: PosTab[] = [
  { key: "terminal", label: "Terminal", icon: ShoppingCart },
  { key: "invoices", label: "Invoices", icon: Receipt },
  { key: "customers", label: "Customers", icon: Users },
  { key: "dashboard", label: "Dashboard", icon: BarChart2 },
  { key: "settings", label: "Settings", icon: Settings, adminOnly: true },
];

function isPosTab(value: string | null): value is PosTabKey {
  return POS_TABS.some((t) => t.key === value);
}

function PosSkeleton() {
  return (
    <div className={PAGE}>
      <div aria-busy="true" aria-label="Loading point of sale">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <div className="h-9 w-9 animate-pulse rounded-xl bg-violet-200/70" />
          <div className="space-y-1.5">
            <div className="h-4 w-36 animate-pulse rounded bg-slate-200" />
            <div className="h-2.5 w-56 max-w-full animate-pulse rounded bg-slate-100" />
          </div>
        </div>
        <div className="mb-4 flex gap-1 overflow-hidden rounded-xl border border-slate-200 bg-white p-0.5">
          {POS_TABS.map((t, i) => (
            <div
              key={t.key}
              className={cx(
                "h-7 shrink-0 animate-pulse rounded-lg",
                i === 0 ? "w-24 bg-slate-300/70" : "w-20 bg-slate-100",
              )}
            />
          ))}
        </div>
        <div className="h-[520px] animate-pulse rounded-2xl border border-slate-200 bg-white lg:h-[calc(100vh-13rem)]" />
      </div>
    </div>
  );
}

export default function VendorPosPage() {
  return (
    <Suspense fallback={<PosSkeleton />}>
      <VendorPos />
    </Suspense>
  );
}

function VendorPos() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const raw = params.get("tab");
  const tab: PosTabKey = isPosTab(raw) ? raw : "terminal";
  const go = useCallback(
    (t: PosTabKey) => router.replace(`${pathname}?tab=${t}`, { scroll: false }),
    [router, pathname],
  );

  return (
    <PosAccessGate>
      {({ me, sub }) => <PosShell me={me} sub={sub} tab={tab} go={go} />}
    </PosAccessGate>
  );
}

function PosShell({
  me,
  sub,
  tab,
  go,
}: {
  me: PosMe;
  sub: PosSubscriptionStatus;
  tab: PosTabKey;
  go: (t: PosTabKey) => void;
}) {
  const operator: PosStaff = useMemo(() => operatorFromMe(me), [me]);
  const storeName = me.isOwner ? me.displayName || "Your store" : "Your store";
  const tabs = POS_TABS.filter((t) => !t.adminOnly || operator.isAdmin);
  const allowed = tabs.some((t) => t.key === tab);
  const operationsLocked = !sub.entitlement.canOperate && sub.enforcement === "enforce";
  const banner = posBannerFor(sub);
  const bannerTone =
    banner?.tone === "danger"
      ? "border-rose-200 bg-rose-50 text-rose-700"
      : banner?.tone === "warn"
        ? "border-amber-200 bg-amber-50 text-amber-700"
        : "border-sky-200 bg-sky-50 text-sky-700";

  const locked = (what: string) => (
    <div className="flex min-h-[320px] items-center justify-center p-6">
      <EmptyState
        icon={<span className="text-4xl">🔒</span>}
        text={`${what} is paused until the POS subscription is active. Past invoices stay viewable.`}
      />
    </div>
  );

  return (
    <div className={PAGE}>
      <header className="mb-3 flex flex-wrap items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 text-white shadow-[0_4px_12px_rgba(124,58,237,0.28)]">
          <ShoppingCart className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <h1 className="text-base font-extrabold tracking-tight text-slate-900">Point of Sale</h1>
          <p className="truncate text-[11px] text-slate-500">
            {storeName} · {me.vendorId} · {operator.displayName}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span
            className={cx(
              "hidden items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold sm:inline-flex",
              operationsLocked
                ? "border-amber-200 bg-amber-50 text-amber-700"
                : "border-violet-200 bg-violet-50 text-violet-700",
            )}
          >
            <span
              className={cx("h-1.5 w-1.5 rounded-full", operationsLocked ? "bg-amber-500" : "bg-[#16A36A]")}
            />
            {operationsLocked ? "Subscription paused" : "Store online"}
          </span>
          <span className="hidden rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-500 sm:inline-flex">
            {new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
          </span>
        </div>
      </header>

      {banner && (
        <div
          role="status"
          className={cx(
            "mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px] font-semibold",
            bannerTone,
          )}
        >
          <span>{banner.text}</span>
          {me.isOwner && banner.cta && (
            <Link
              href="/vendor-dashboard/subscription"
              className="rounded-lg bg-white/80 px-2.5 py-1 font-bold underline-offset-2 hover:underline"
            >
              {banner.cta}
            </Link>
          )}
        </div>
      )}

      <nav aria-label="POS sections" className="-mx-3 mb-4 overflow-x-auto px-3 sm:mx-0 sm:px-0">
        <div className="flex min-w-max items-center gap-0.5 rounded-xl border border-slate-200 bg-white p-0.5 sm:min-w-0 sm:flex-wrap">
          {tabs.map((t) => {
            const Icon = t.icon;
            const on = t.key === tab;
            return (
              <button
                key={t.key}
                onClick={() => go(t.key)}
                aria-current={on ? "page" : undefined}
                className={cx(
                  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition",
                  on
                    ? "bg-gradient-to-r from-violet-600 to-cyan-500 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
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
        {!allowed ? (
          <div className={cx(PANEL, "flex min-h-[320px] items-center justify-center")}>
            <EmptyState icon={<span className="text-4xl">🚫</span>} text="You don't have access to this section" />
          </div>
        ) : tab === "terminal" ? (
          <div className={PANEL}>
            {operationsLocked ? locked("Selling") : <PosTerminalView staff={operator} storeName={storeName} vendorId={me.vendorId} />}
          </div>
        ) : tab === "invoices" ? (
          <div className={PANEL}>
            <InvoicesView storeName={storeName} vendorId={me.vendorId} />
          </div>
        ) : tab === "customers" ? (
          <div className={PANEL}>
            <CustomersView
              staff={{ ...operator, permissions: { ...operator.permissions, canManageCustomers: !operationsLocked } }}
            />
          </div>
        ) : tab === "dashboard" ? (
          <div className={PANEL}>
            {me.grants.posReports ? (
              <DashboardView />
            ) : (
              <div className="flex min-h-[320px] items-center justify-center">
                <EmptyState icon={<span className="text-4xl">🚫</span>} text="Permission required" />
              </div>
            )}
          </div>
        ) : tab === "settings" ? (
          <div className={PANEL}>
            {operationsLocked ? locked("Changing settings") : <SettingsView staff={operator} storeName={storeName} vendorId={me.vendorId} />}
          </div>
        ) : null}
      </main>
    </div>
  );
}
