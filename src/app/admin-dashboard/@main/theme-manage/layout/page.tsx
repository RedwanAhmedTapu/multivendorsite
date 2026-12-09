"use client";

// /admin-dashboard/theme-manage/layout — global layout & spacing editor.
//
// Edits layout.grid (global) and layoutOverrides.*.home.grid (per layout) in
// the shared storefront-theme draft. The backend storefront-theme endpoints
// are ADMIN-only; this page checks the role too so employees get a clear
// message and the editor never requests the draft for them.

import { ShieldAlert } from "lucide-react";
import { usePermissions } from "@/hooks/usePermissions";
import StorefrontLayoutEditor from "@/components/admin/theme-manager/StorefrontLayoutEditor";
import { ThemeWorkspaceShell } from "@/components/admin/theme-manager/ThemeWorkspaceShell";
import { FormSkeleton, HeaderSkeleton, PageSkeleton } from "@/components/admin/ui/AdminSkeletons";

export default function StorefrontLayoutPage() {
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
          <p className="mt-1 text-sm text-red-600">Only the platform administrator can change the storefront layout spacing.</p>
        </div>
      </div>
    );
  }

  return (
    <ThemeWorkspaceShell
      activeTab="layout"
      title="Layout & Spacing"
      description="Set the global responsive spacing grid — page padding, section gaps and footer spacing — globally or tailored per active storefront layout."
    >
      <div className="pt-4">
        <StorefrontLayoutEditor />
      </div>
    </ThemeWorkspaceShell>
  );
}
