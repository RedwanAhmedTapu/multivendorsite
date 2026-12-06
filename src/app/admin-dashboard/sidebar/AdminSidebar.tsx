// src/app/admin-dashboard/sidebar/AdminSidebar.tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, LogOut, PanelLeftClose, PanelLeftOpen, Settings, X } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/store/store";
import { useLogoutMutation } from "@/features/authApi";
import { clearAuth } from "@/features/authSlice";
// Same Stitch token sheet as the payout console; every rule is scoped to
// .payout-console so the rest of the admin UI is untouched.
import "@/app/payout-console/payout-console.css";

type Icon = React.ComponentType<React.SVGProps<SVGSVGElement>>;

type MenuItem = {
  title: string;
  href: string;
  icon: Icon;
  color?: string;
  badge?: string;
  subItems?: MenuItem[];
};

type SidebarSection = {
  title?: string;
  items: MenuItem[];
};

type Logo = {
  icon?: Icon;
  title: string;
  subtitle?: string;
};

type AdminSidebarProps = {
  logo: Logo;
  sections: SidebarSection[];
  mobileOpen?: boolean;
  onClose?: () => void;
  isCollapsed?: boolean;
  onToggle?: () => void;
};

const ROW = "relative flex w-full items-center rounded-lg text-sm transition-colors duration-150";
const ROW_ACTIVE =
  "bg-primary text-white font-semibold shadow-[0_6px_16px_-8px_rgba(36,149,232,0.55)]";
const ROW_SUB_ACTIVE = "bg-primary text-white font-semibold shadow-[0_4px_12px_-8px_rgba(36,149,232,0.55)]";
const ROW_IDLE = "text-foreground font-medium hover:bg-primary-tint hover:text-foreground";

function getDefaultOpenMenus(sections: SidebarSection[]): Record<string, boolean> {
  const map: Record<string, boolean> = {};
  sections.forEach((section) => {
    section.items.forEach((item) => {
      if (item.subItems) map[item.title] = true;
    });
  });
  return map;
}

/** Smoothly collapses label content to zero width when the sidebar collapses. */
function Collapsible({ collapsed, children, className = "" }: { collapsed: boolean; children: React.ReactNode; className?: string }) {
  return (
    <span
      className={`block overflow-hidden whitespace-nowrap transition-all duration-300 ease-in-out ${
        collapsed ? "max-w-0 opacity-0" : "max-w-[240px] opacity-100"
      } ${className}`}
    >
      {children}
    </span>
  );
}

export function AdminSidebar({
  logo,
  sections,
  mobileOpen = false,
  onClose,
  isCollapsed = false,
  onToggle,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const dispatch = useDispatch();

  const { user } = useSelector((state: RootState) => state.auth);
  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>(
    () => getDefaultOpenMenus(sections)
  );
  const [logoutMutation, { isLoading: isLoggingOut }] = useLogoutMutation();

  // Lock background scrolling while the mobile drawer is open.
  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileOpen]);

  const toggleMenu = (title: string) => {
    setOpenMenus((prev) => ({ ...prev, [title]: !prev[title] }));
  };

  // Nested routes belong to their parent: /admin-dashboard/courier/credentials
  // must keep the Courier section highlighted. Among hrefs that match the
  // pathname (exact or as a path prefix — never a bare startsWith, which would
  // false-positive on /admin-dashboard/couriers), only the LONGEST one is
  // active, so sibling items like "Courier Provider" don't light up when a
  // deeper sibling such as "Courier Credentials" is the real match.
  const allHrefs = sections.flatMap((section) =>
    section.items.flatMap((item) =>
      item.subItems ? item.subItems.map((sub) => sub.href) : [item.href]
    )
  );
  const hrefMatches = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);
  const activeHref = allHrefs.filter(hrefMatches).sort((a, b) => b.length - a.length)[0];
  const isActive = (href: string) => href === activeHref && hrefMatches(href);
  const isParentActive = (subItems?: MenuItem[]) =>
    subItems?.some((item) => isActive(item.href)) || false;

  const handleLogout = async () => {
    try {
      await logoutMutation().unwrap();
      dispatch(clearAuth());
      router.push("/login");
    } catch {
      dispatch(clearAuth());
      router.push("/login");
    }
  };

  const getUserInitials = (name?: string) => {
    if (!name) return "A";
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const logoMark = (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-[#1773C9] shadow-[0_4px_12px_-4px_rgba(36,149,232,0.5)]">
      {logo.icon ? (
        <logo.icon className="h-[18px] w-[18px] text-white" />
      ) : (
        <span className="font-headline-sm text-headline-sm font-bold text-white">
          {logo.title.charAt(0)}
        </span>
      )}
    </div>
  );

  const settingsLink = (
    <Link
      href="/admin-dashboard/settings"
      onClick={onClose}
      className="rounded-lg p-2 text-muted-foreground transition-colors duration-150 hover:bg-primary-tint hover:text-primary"
      aria-label="Settings"
      title="Settings"
    >
      <Settings className="h-[18px] w-[18px]" />
    </Link>
  );

  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-foreground/45 backdrop-blur-[2px] md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`
          payout-console admin-sidebar-shell flex h-screen w-full flex-col overflow-hidden
          border-r border-border bg-[#F5F8FC] text-foreground
          max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-50 max-md:w-72
          max-md:transition-transform max-md:duration-300 max-md:ease-in-out
          ${mobileOpen ? "max-md:translate-x-0" : "max-md:-translate-x-full"}
        `}
      >
        <style jsx>{`
          .admin-sidebar-nav::-webkit-scrollbar {
            display: none;
          }
        `}</style>
        <style jsx global>{`
          .payout-console.admin-sidebar-shell,
          .payout-console.admin-sidebar-shell .font-headline-sm,
          .payout-console.admin-sidebar-shell .font-label-lg,
          .payout-console.admin-sidebar-shell .font-label-md,
          .payout-console.admin-sidebar-shell .font-label-sm,
          .payout-console.admin-sidebar-shell .font-body-sm,
          .payout-console.admin-sidebar-shell .font-code-sm {
            font-family: var(--font-plus-jakarta), "Plus Jakarta Sans", system-ui, sans-serif;
          }
          @media (prefers-reduced-motion: reduce) {
            .payout-console.admin-sidebar-shell,
            .payout-console.admin-sidebar-shell * {
              transition-duration: 0.01ms !important;
              animation-duration: 0.01ms !important;
            }
          }
        `}</style>

        {/* ── Brand ── */}
        <div className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border px-4">
          {isCollapsed ? (
            <div className="flex w-full items-center justify-center gap-2">
              {logoMark}
              {settingsLink}
            </div>
          ) : (
            <>
              <div className="flex min-w-0 items-center gap-3">
                {logoMark}
                <div className="flex min-w-0 flex-col">
                  <span className="truncate font-headline-sm text-headline-sm font-bold leading-tight tracking-tight text-foreground">
                    {logo.title}
                  </span>
                  {logo.subtitle && (
                    <span className="truncate font-code-sm text-code-sm uppercase tracking-widest text-muted-foreground">
                      {logo.subtitle}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {mobileOpen && (
                  <button
                    onClick={onClose}
                    className="rounded-lg p-2 text-muted-foreground transition-colors duration-150 hover:bg-primary-tint hover:text-foreground md:hidden"
                    aria-label="Close menu"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
                <span className="hidden h-5 w-px bg-border md:block" />
                <span className="hidden md:block">{settingsLink}</span>
              </div>
            </>
          )}
        </div>

        {/* ── Navigation ── */}
        <nav
          className={`admin-sidebar-nav flex-1 overflow-y-auto py-4 ${
            isCollapsed ? "px-3" : "px-4"
          }`}
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" } as React.CSSProperties}
        >
          {sections.map((section, sIdx) => (
            <div key={sIdx} className={sIdx > 0 ? "mt-6" : ""}>
              <div className="space-y-1">
                {section.items.map((item) => {
                  const parentActive = isParentActive(item.subItems);
                  const itemActive = isActive(item.href);
                  return (
                    <div key={item.title}>
                      {item.subItems ? (
                        <div>
                          <button
                            onClick={() => !isCollapsed && toggleMenu(item.title)}
                            title={isCollapsed ? item.title : undefined}
                            aria-label={item.title}
                            className={`${ROW} ${
                              isCollapsed
                                ? "justify-center px-0 py-2.5"
                                : "justify-between gap-3 px-3 py-2.5"
                            } ${parentActive ? ROW_ACTIVE : ROW_IDLE}`}
                          >
                            <span className={`flex min-w-0 items-center ${isCollapsed ? "" : "gap-3"}`}>
                              <item.icon
                                className={`h-[18px] w-[18px] shrink-0 ${
                                  parentActive ? "text-white" : "text-muted-foreground"
                                }`}
                              />
                              <Collapsible collapsed={isCollapsed}>
                                <span className="flex min-w-0 items-center gap-2">
                                  <span className="truncate font-label-md text-label-md">{item.title}</span>
                                  {item.badge && (
                                    <span
                                      className={`shrink-0 rounded-full px-1.5 py-0.5 font-code-sm text-code-sm ${
                                        parentActive
                                          ? "bg-white/20 text-white"
                                          : "bg-primary-tint text-primary"
                                      }`}
                                    >
                                      {item.badge}
                                    </span>
                                  )}
                                </span>
                              </Collapsible>
                            </span>
                            <Collapsible collapsed={isCollapsed} className="shrink-0">
                              <ChevronDown
                                className={`h-4 w-4 shrink-0 transition-transform duration-300 ${
                                  parentActive ? "text-white" : "text-muted-foreground"
                                } ${openMenus[item.title] ? "rotate-180" : ""}`}
                              />
                            </Collapsible>
                          </button>

                          {!isCollapsed && (
                            <div
                              className="overflow-hidden"
                              style={{
                                maxHeight: openMenus[item.title]
                                  ? `${item.subItems.length * 36 + 8}px`
                                  : "0px",
                                opacity: openMenus[item.title] ? 1 : 0,
                                transition: "max-height 350ms ease-in-out, opacity 250ms ease-in-out",
                              }}
                            >
                              <nav className="my-1 ml-[27px] space-y-0.5 border-l border-border py-1 pl-3 pr-1">
                                {item.subItems.map((sub) => {
                                  const active = isActive(sub.href);
                                  return (
                                    <Link
                                      key={sub.title}
                                      href={sub.href}
                                      onClick={onClose}
                                      className={`flex items-center justify-between rounded-lg px-3 py-2 font-label-md text-label-md transition-colors duration-150 ${
                                        active ? ROW_SUB_ACTIVE : ROW_IDLE
                                      }`}
                                    >
                                      <span className="truncate">{sub.title}</span>
                                      {sub.badge && (
                                        <span className="ml-2 shrink-0 rounded-full bg-primary-tint px-1.5 py-0.5 font-code-sm text-code-sm text-primary">
                                          {sub.badge}
                                        </span>
                                      )}
                                    </Link>
                                  );
                                })}
                              </nav>
                            </div>
                          )}
                        </div>
                      ) : (
                        <Link
                          href={item.href}
                          onClick={onClose}
                          title={isCollapsed ? item.title : undefined}
                          aria-label={item.title}
                          className={`${ROW} ${isCollapsed ? "justify-center gap-0 px-0 py-2.5" : "gap-3 px-3 py-2.5"} ${
                            itemActive ? ROW_ACTIVE : ROW_IDLE
                          }`}
                        >
                          <item.icon
                            className={`h-[18px] w-[18px] shrink-0 ${
                              itemActive ? "text-white" : "text-muted-foreground"
                            }`}
                          />
                          <Collapsible collapsed={isCollapsed}>
                            <span className="flex min-w-0 items-center gap-2">
                              <span className="truncate font-label-md text-label-md">{item.title}</span>
                              {item.badge && (
                                <span
                                  className={`shrink-0 rounded-full px-1.5 py-0.5 font-code-sm text-code-sm ${
                                    itemActive
                                      ? "bg-white/20 text-white"
                                      : "bg-primary-tint text-primary"
                                  }`}
                                >
                                  {item.badge}
                                </span>
                              )}
                            </span>
                          </Collapsible>
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* ── Footer — user card + logout + collapse ── */}
        <div className={`shrink-0 border-t border-border ${isCollapsed ? "p-3" : "p-4"}`}>
          {!isCollapsed ? (
            <div className="rounded-xl border border-border bg-white p-3 shadow-[0_1px_2px_rgba(23,43,69,0.05)]">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-[#1773C9] font-label-lg text-label-lg font-bold text-white shadow-inner">
                  {getUserInitials(user?.name)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-label-md text-label-md font-semibold text-foreground">
                    {user?.name || "Admin"}
                  </div>
                  <div className="truncate font-code-sm text-code-sm text-muted-foreground">
                    {user?.phone || user?.email || ""}
                  </div>
                </div>
                <span className="rounded-md border border-border bg-[#F5F8FC] px-1.5 py-0.5 font-code-sm text-code-sm font-semibold uppercase text-primary">
                  {user?.role || "Admin"}
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-[#EDF2F8] pt-3">
                <span className="flex items-center gap-1.5 font-code-sm text-code-sm text-muted-foreground">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Session Active
                </span>
                <button
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className="flex items-center gap-1 rounded-lg px-2 py-1 font-label-sm text-label-sm font-semibold text-[#DC2626] transition-colors duration-150 hover:bg-[#FEF2F2] hover:text-[#B91C1C] disabled:opacity-50"
                >
                  {isLoggingOut ? (
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  ) : (
                    <>
                      <LogOut className="h-[14px] w-[14px]" />
                      <span>Logout</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-[#1773C9] font-label-lg text-label-lg font-bold text-white shadow-inner">
                {getUserInitials(user?.name)}
              </div>
              <button
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="rounded-xl border border-border bg-white p-2 text-[#DC2626] transition-colors duration-150 hover:bg-[#FEF2F2] hover:text-[#B91C1C] disabled:opacity-50"
                title="Logout"
                aria-label="Logout"
              >
                {isLoggingOut ? (
                  <div className="h-[18px] w-[18px] animate-spin rounded-full border-2 border-current border-t-transparent" />
                ) : (
                  <LogOut className="h-[18px] w-[18px]" />
                )}
              </button>
            </div>
          )}
          {onToggle && (
            <div className="mt-3 flex justify-end">
              <button
                onClick={onToggle}
                className="rounded-lg p-1.5 text-muted-foreground transition-colors duration-150 hover:bg-primary-tint hover:text-primary"
                aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                {isCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
