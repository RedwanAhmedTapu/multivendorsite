// src/components/dashboard/DashboardNavbar.tsx
//
// Shared sticky navbar for the admin and vendor dashboards. Role-specific
// behavior is injected via props (settings route, post-logout redirect,
// fallback title) — the permission-filtered search index is passed in by
// the layout so results can never exceed what the sidebar shows.

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { ChevronDown, LogOut, Menu, Settings } from "lucide-react";
import { RootState } from "@/store/store";
import { useLogoutMutation } from "@/features/authApi";
import { clearAuth } from "@/features/authSlice";
import { GlobalNavSearch } from "./GlobalNavSearch";
import { NotificationBell } from "./NotificationBell";
import type { NavSearchItem } from "@/utils/navSearch";

type DashboardNavbarProps = {
  /** Opens the mobile sidebar drawer — the only nav trigger below lg. */
  onMobileMenuClick: () => void;
  /** Permission-filtered, flattened nav index (flattenNavSections output). */
  menuItems: NavSearchItem[];
  /** Role-specific settings destination for the profile menu. */
  settingsHref: string;
  /** Where to send the user after logout. */
  logoutRedirect: string;
  /** Notification history page for this dashboard. */
  notificationsHref: string;
  /** Shown when the current path matches no nav item (e.g. detail pages). */
  fallbackTitle?: string;
};

export function DashboardNavbar({
  onMobileMenuClick,
  menuItems,
  settingsHref,
  logoutRedirect,
  notificationsHref,
  fallbackTitle = "Dashboard",
}: DashboardNavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const dispatch = useDispatch();
  const { user } = useSelector((state: RootState) => state.auth);
  const [logoutMutation, { isLoading: isLoggingOut }] = useLogoutMutation();

  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  // Page title: longest href that equals or prefixes the current path —
  // same rule the sidebars use for active-state detection.
  const pageTitle = useMemo(() => {
    const matches = menuItems.filter(
      (item) => pathname === item.href || pathname?.startsWith(`${item.href}/`)
    );
    if (matches.length === 0) return fallbackTitle;
    matches.sort((a, b) => b.href.length - a.href.length);
    return matches[0].title;
  }, [menuItems, pathname, fallbackTitle]);

  // Close the profile menu on outside click / Escape.
  useEffect(() => {
    if (!profileOpen) return;
    const onDown = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setProfileOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [profileOpen]);

  const handleLogout = async () => {
    try {
      await logoutMutation().unwrap();
    } finally {
      dispatch(clearAuth());
      router.push(logoutRedirect);
    }
  };

  const getUserInitials = (name?: string) => {
    if (!name) return "U";
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const subtitle =
    user?.role === "VENDOR" || user?.role === "EMPLOYEE"
      ? user?.vendor?.storeName || user?.role
      : user?.role || "Admin";

  return (
    <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center gap-3 border-b border-slate-200 bg-white/85 px-4 backdrop-blur-md sm:px-6">
      {/* Mobile drawer trigger — sidebar is off-canvas below lg. */}
      <button
        type="button"
        onClick={onMobileMenuClick}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 lg:hidden"
        aria-label="Open navigation menu"
      >
        <Menu className="h-5 w-5" />
      </button>

      {/* Current page title */}
      <h1 className="hidden min-w-0 shrink-0 truncate text-sm font-bold text-slate-900 md:block lg:max-w-[220px]">
        {pageTitle}
      </h1>

      {/* Global page search */}
      <div className="min-w-0 flex-1">
        <GlobalNavSearch items={menuItems} />
      </div>

      {/* Notifications */}
      <NotificationBell historyHref={notificationsHref} />

      {/* Profile */}
      <div className="relative shrink-0" ref={profileRef}>
        <button
          type="button"
          onClick={() => setProfileOpen((p) => !p)}
          aria-haspopup="menu"
          aria-expanded={profileOpen}
          aria-label="Account menu"
          className="flex items-center gap-2.5 rounded-lg py-1 pl-1 pr-2 transition-colors hover:bg-slate-50"
        >
          {user?.avatar ? (
            <img
              src={user.avatar}
              alt={user.name || "User"}
              className="h-9 w-9 rounded-full object-cover"
            />
          ) : (
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-bold text-white">
              {getUserInitials(user?.name)}
            </span>
          )}
          <span className="hidden min-w-0 text-left sm:block">
            <span className="block max-w-[140px] truncate text-sm font-semibold leading-tight text-slate-900">
              {user?.name || "User"}
            </span>
            <span className="block max-w-[140px] truncate text-[11px] font-medium capitalize text-slate-400">
              {subtitle}
            </span>
          </span>
          <ChevronDown
            className={`hidden h-4 w-4 text-slate-400 transition-transform sm:block ${
              profileOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        {profileOpen && (
          <div
            role="menu"
            className="absolute right-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg"
          >
            <div className="border-b border-slate-100 bg-slate-50 px-4 py-3">
              <p className="truncate text-sm font-semibold text-slate-900">
                {user?.name || "User"}
              </p>
              <p className="truncate text-xs text-slate-500">
                {user?.email || user?.phone || ""}
              </p>
              {user?.role && (
                <span className="mt-1.5 inline-block rounded-full bg-primary-tint px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                  {user.role}
                </span>
              )}
            </div>
            <div className="p-1.5">
              <Link
                href={settingsHref}
                role="menuitem"
                onClick={() => setProfileOpen(false)}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-primary"
              >
                <Settings className="h-4 w-4 text-slate-400" />
                Settings
              </Link>
            </div>
            <div className="border-t border-slate-100 p-1.5">
              <button
                type="button"
                role="menuitem"
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-50"
              >
                {isLoggingOut ? (
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-rose-500 border-t-transparent" />
                ) : (
                  <LogOut className="h-4 w-4" />
                )}
                {isLoggingOut ? "Logging out…" : "Logout"}
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
