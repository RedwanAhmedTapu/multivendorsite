"use client";

// /admin-dashboard/theme-manage/home — storefront homepage editor (Step A:
// the trust strip). The backend storefront-theme endpoints are ADMIN-only;
// this page checks the role too so employees get a clear message and the
// editor never requests the draft for them.

import { ShieldAlert } from "lucide-react";
import { usePermissions } from "@/hooks/usePermissions";
import StorefrontHomeEditor from "@/components/admin/theme-manager/StorefrontHomeEditor";
import { ThemeWorkspaceShell } from "@/components/admin/theme-manager/ThemeWorkspaceShell";
import { FormSkeleton, HeaderSkeleton, PageSkeleton } from "@/components/admin/ui/AdminSkeletons";

export default function StorefrontHomePage() {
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
          <p className="mt-1 text-sm text-red-600">Only the platform administrator can change the storefront home page.</p>
        </div>
      </div>
    );
  }

  return (
    <ThemeWorkspaceShell
      activeTab="home"
      title="Homepage & Sections"
      description="Control page geometry, section order, hero, categories, and service strip — globally or tailored per active storefront layout."
    >
      <div className="pt-4">
        <StorefrontHomeEditor />
      </div>
    </ThemeWorkspaceShell>
  );
}
