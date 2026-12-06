"use client";

// Role-aware redirect for the legacy /accounting/** deep links. The target
// dashboard is chosen from the authenticated user (never from the URL):
// vendor owners and vendor staff (me.vendorId set) go to the vendor
// dashboard; ADMIN and admin-side employees go to the admin dashboard.
// Each target dashboard re-checks the role via PrivateRoute, and the
// accounting API re-enforces entity scoping server-side.

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { usePermissions } from "@/hooks/usePermissions";

export default function AccountingRoleRedirect({ tab }: { tab?: string }) {
  const router = useRouter();
  const { me, isLoading } = usePermissions();

  useEffect(() => {
    if (isLoading || !me) return;
    const base = me.vendorId ? "/vendor-dashboard/accounting" : "/admin-dashboard/accounting";
    router.replace(tab ? `${base}?tab=${tab}` : base);
  }, [me, isLoading, router, tab]);

  return null;
}
