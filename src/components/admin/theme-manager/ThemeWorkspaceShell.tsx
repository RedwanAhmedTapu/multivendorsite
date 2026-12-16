"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { AlignLeft, Box, ExternalLink, Home, Layout, Palette, PanelTop, Ruler } from "lucide-react";
import { SettingsPageHeader } from "@/components/admin/settings-hub/SettingsPageHeader";
import { useGetActiveHomeLayoutQuery } from "@/features/storefrontThemeApi";
import { usePermissions } from "@/hooks/usePermissions";
import type { HomeLayout } from "@/lib/storefront-theme/model";

export type WorkspaceTab = "design" | "overview" | "header" | "home" | "layout" | "product-card" | "palette";

const LAYOUT_SHORT_LABEL: Record<HomeLayout, string> = {
  layout_1: "Layout 1 · Modern",
  layout_2: "Layout 2 · Top Nav",
  layout_3: "Layout 3 · Marketplace",
};

export function ThemeWorkspaceShell({
  activeTab,
  title,
  description,
  actions,
  children,
}: {
  activeTab: WorkspaceTab;
  title: string;
  description: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { role } = usePermissions();
  const isAdmin = role === "ADMIN";
  const { data: activeLayoutRes } = useGetActiveHomeLayoutQuery();
  const liveLayout = (activeLayoutRes?.data?.layoutType ?? "layout_1") as HomeLayout;

  const primaryTabs: { id: WorkspaceTab; label: string; href: string; icon: typeof Layout; adminOnly?: boolean }[] = [
    { id: "design", label: "Design Studio", href: "/admin-dashboard/theme-manage/design", icon: Layout, adminOnly: true },
    { id: "overview", label: "Layouts & Studio", href: "/admin-dashboard/theme-manage", icon: Layout },
    { id: "header", label: "Header & Navigation", href: "/admin-dashboard/theme-manage/header", icon: PanelTop, adminOnly: true },
    { id: "home", label: "Homepage & Sections", href: "/admin-dashboard/theme-manage/home", icon: Home, adminOnly: true },
    { id: "layout", label: "Layout & Spacing", href: "/admin-dashboard/theme-manage/layout", icon: Ruler, adminOnly: true },
    { id: "product-card", label: "Product Cards", href: "/admin-dashboard/theme-manage/product-card", icon: Box, adminOnly: true },
    // The ONLY color surface: one global palette for the whole application.
    { id: "palette", label: "Global Color Palette", href: "/admin-dashboard/themes", icon: Palette },
  ];

  const visibleTabs = primaryTabs.filter((tab) => !tab.adminOnly || isAdmin);

  return (
    <div
      className="min-h-full bg-[#f8fafc] pb-8 text-slate-900"
      style={{ fontFamily: "var(--font-plus-jakarta), ui-sans-serif, system-ui, sans-serif" }}
    >
      <div className="border-b border-slate-200/90 bg-white">
        <div className="mx-auto max-w-[1440px] px-3 pb-0 pt-4 sm:px-6">
          <SettingsPageHeader title={title} />

          <div className="flex flex-col gap-3 pb-4 md:flex-row md:items-start md:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary-tint text-primary">
                  <Layout className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">{title}</h1>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7E3C7] bg-[#E9F8F0] px-2.5 py-0.5 text-[11px] font-semibold text-[#12805A]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#16A36A]" aria-hidden="true" />
                      Live: {LAYOUT_SHORT_LABEL[liveLayout] ?? liveLayout}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[12px] leading-5 text-slate-500 sm:text-[13px]">{description}</p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 md:shrink-0">
              <Link
                href="/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-[12px] font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50"
              >
                <ExternalLink className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                View live site
              </Link>
              {actions}
            </div>
          </div>

          <div className="flex flex-col gap-2 pb-3 sm:flex-row sm:items-center sm:justify-between">
            <nav aria-label="Theme studio sections" className="flex flex-wrap items-center gap-1.5">
              {visibleTabs.map((tab) => {
                const Icon = tab.icon;
                const active = tab.id === activeTab;
                return (
                  <Link
                    key={tab.id}
                    href={tab.href}
                    aria-current={active ? "page" : undefined}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                      active
                        ? "border-primary bg-primary-tint text-primary shadow-[0_1px_2px_rgba(22,130,212,0.08)]"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="whitespace-nowrap">{tab.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href="/admin-dashboard/settings/footer"
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition-colors hover:border-border-strong hover:bg-primary-tint/60 hover:text-primary"
              >
                <AlignLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Footer Settings
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1440px]">{children}</div>
    </div>
  );
}
