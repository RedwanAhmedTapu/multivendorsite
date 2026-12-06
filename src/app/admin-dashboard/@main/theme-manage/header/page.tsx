"use client";

// /admin-dashboard/theme-manage/header — storefront header editor.
//
// The backend storefront-theme endpoints are ADMIN-only (the real security
// boundary); this page checks the role too so employees get a clear message
// and the editor never requests the draft for them.

import { ShieldAlert } from "lucide-react";
import { usePermissions } from "@/hooks/usePermissions";
import StorefrontHeaderEditor from "@/components/admin/theme-manager/StorefrontHeaderEditor";
import { ThemeWorkspaceShell } from "@/components/admin/theme-manager/ThemeWorkspaceShell";
import { FormSkeleton, HeaderSkeleton, PageSkeleton } from "@/components/admin/ui/AdminSkeletons";

export default function StorefrontHeaderPage() {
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
          <p className="mt-1 text-sm text-red-600">Only the platform administrator can change the storefront header.</p>
        </div>
      </div>
    );
  }

  return (
    <ThemeWorkspaceShell
      activeTab="header"
      title="Header & Navigation"
      description="Configure the storefront navbar, announcement top bar, mobile drawer, and global navigation links — with per-layout overrides when needed."
    >
      <div className="pt-4">
        <StorefrontHeaderEditor />
      </div>
    </ThemeWorkspaceShell>
  );
}
