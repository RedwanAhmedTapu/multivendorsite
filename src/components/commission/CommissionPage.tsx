"use client";

// Admin › Commission — one page, four compact tabs. The active tab lives in
// the URL and every tab stays mounted, so switching tabs never loses state.
import { Suspense, useCallback, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { BadgeCheck, Building2, Calculator, Globe2, LayoutDashboard, Percent } from "lucide-react";
import { usePermissions } from "@/hooks/usePermissions";
import { Notice, PageHeader, PageTabs } from "@/components/payouts/ui";
import { PanelSkeleton, Sk, StatsSkeleton } from "@/components/admin/ui/AdminSkeletons";
import OverviewTab from "@/components/commission/OverviewTab";
import GlobalTab from "@/components/commission/GlobalTab";
import VendorSpecificTab from "@/components/commission/VendorSpecificTab";
import BadgeWiseTab from "@/components/commission/BadgeWiseTab";
import RateCheckerTab from "@/components/commission/RateCheckerTab";
import "@/app/admin-dashboard/@main/commission/commission-theme.css";

const TABS = ["overview", "global", "vendor", "badge", "checker"] as const;
type TabKey = (typeof TABS)[number];

const TAB_META: { key: TabKey; label: string; icon: React.ReactNode }[] = [
  { key: "overview", label: "Overview", icon: <LayoutDashboard size={13} /> },
  { key: "global", label: "Global", icon: <Globe2 size={13} /> },
  { key: "vendor", label: "Vendor Specific", icon: <Building2 size={13} /> },
  { key: "badge", label: "Badge Wise", icon: <BadgeCheck size={13} /> },
  { key: "checker", label: "Rate Checker", icon: <Calculator size={13} /> },
];

function CommissionSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading commission" className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <Sk className="h-9 w-9 rounded-lg" />
        <div className="space-y-1.5">
          <Sk className="h-4 w-28" />
          <Sk className="h-2.5 w-72 max-w-full" />
        </div>
      </div>
      <div className="mb-4 flex items-center gap-3 border-b border-[#E2E8F0] pb-2">
        {[0, 1, 2, 3, 4].map((i) => (
          <Sk key={i} soft className="h-3.5 w-20 rounded" />
        ))}
      </div>
      <StatsSkeleton count={4} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.35fr_1fr]">
        <PanelSkeleton rows={6} cols={5} />
        <PanelSkeleton rows={5} cols={1} head={false} />
      </div>
    </div>
  );
}

export default function CommissionPage() {
  return (
    <Suspense fallback={<CommissionSkeleton />}>
      <CommissionShell />
    </Suspense>
  );
}

function CommissionShell() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const raw = params.get("tab") as TabKey | null;
  const active: TabKey = raw && TABS.includes(raw) ? raw : "overview";
  const { can, isLoading, isOwner } = usePermissions();
  const [visited, setVisited] = useState<Set<TabKey>>(() => new Set<TabKey>([active]));

  const go = useCallback(
    (tab: TabKey) => {
      setVisited((prev) => {
        const next = new Set(prev);
        next.add(tab);
        return next;
      });
      router.replace(`${pathname}?tab=${tab}`, { scroll: false });
    },
    [router, pathname],
  );

  if (isLoading) return <CommissionSkeleton />;
  if (!can("orderManagement")) {
    return (
      <div className="payout-scope cm-proto">
        <Notice tone="amber">
          The commission module is available to administrators and staff with order management access.
        </Notice>
      </div>
    );
  }

  return (
    <div className="payout-scope cm-proto space-y-3">
      <PageHeader
        title="Commission"
        subtitle="Platform rates in percent — global, per vendor and badge-wise. Every change is appended to history."
        icon={<Percent size={17} />}
      />

      <PageTabs
        items={TAB_META}
        active={active}
        onChange={(key) => go(key as TabKey)}
        label="Commission sections"
      />

      {!isOwner && (
        <Notice tone="slate">
          Read-only: rate changes are restricted to platform administrators; saving a change here will be rejected by the server.
        </Notice>
      )}

      <div className={active === "overview" ? "" : "hidden"}>
        <OverviewTab />
      </div>
      <div className={active === "global" ? "" : "hidden"}>{visited.has("global") && <GlobalTab />}</div>
      <div className={active === "vendor" ? "" : "hidden"}>{visited.has("vendor") && <VendorSpecificTab />}</div>
      <div className={active === "badge" ? "" : "hidden"}>{visited.has("badge") && <BadgeWiseTab />}</div>
      <div className={active === "checker" ? "" : "hidden"}>{visited.has("checker") && <RateCheckerTab />}</div>
    </div>
  );
}
