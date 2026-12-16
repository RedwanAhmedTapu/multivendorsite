// src/components/dashboard/SidebarToggle.tsx
//
// Collapse/expand control rendered INSIDE the sidebar header — never
// floating outside the sidebar boundary. Shared by admin and vendor.

"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

type SidebarToggleProps = {
  collapsed: boolean;
  onClick: () => void;
  /** Extra classes for layout-specific placement. */
  className?: string;
};

export function SidebarToggle({ collapsed, onClick, className = "" }: SidebarToggleProps) {
  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 ${className}`}
    >
      <Icon className="h-[18px] w-[18px]" />
    </button>
  );
}
