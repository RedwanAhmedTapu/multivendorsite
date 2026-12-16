"use client";

// /admin-dashboard/theme-manage/design — unified Design Studio.
//
// One workspace for the whole storefront design surface: grouped page rail,
// live/draft preview canvas and the contextual inspector (the same editors
// used by the classic theme-manage screens). The backend theme endpoints are
// ADMIN-only; this page checks the role too so employees get a clear message
// and the editors never request the draft for them.

import { ShieldAlert } from "lucide-react";
import { usePermissions } from "@/hooks/usePermissions";
import DesignStudio from "@/components/admin/theme-manager/DesignStudio";
import { FormSkeleton, HeaderSkeleton, PageSkeleton } from "@/components/admin/ui/AdminSkeletons";

export default function DesignStudioPage() {
  const { me, role, isLoading } = usePermissions();

  if (isLoading) {
    return (
      <PageSkeleton>
        <HeaderSkeleton actions={2} />
        <FormSkeleton sections={3} fields={4} footer={false} />
      </PageSkeleton>
    );
  }

  if (!me || role !== "ADMIN") {
    return (
      <div className="m-6 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-6">
        <ShieldAlert className="h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
        <div>
          <p className="font-semibold text-red-700">Access denied</p>
          <p className="mt-1 text-sm text-red-600">Only the platform administrator can change the storefront design.</p>
        </div>
      </div>
    );
  }

  return <DesignStudio />;
}
