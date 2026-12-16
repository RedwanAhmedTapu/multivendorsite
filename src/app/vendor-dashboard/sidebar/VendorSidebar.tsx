"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, LogOut, X } from "lucide-react";
import { useDispatch } from "react-redux";
import { useLogoutMutation } from "@/features/authApi";
import { clearAuth } from "@/features/authSlice";
import { SidebarToggle } from "@/components/dashboard/SidebarToggle";

type Icon = React.ComponentType<React.SVGProps<SVGSVGElement>>;

type MenuItem = {
  title: string;
  href: string;
  icon: Icon;
  color?: string;
  badge?: string;
  /** Open in a separate tab — only on click, never on load; no credentials in the URL. */
  openInNewTab?: boolean;
  subItems?: MenuItem[];
};

/** target/rel for items that open in a new tab (safe: no opener access). */
const newTabProps = (item: MenuItem) =>
  item.openInNewTab ? ({ target: "_blank", rel: "noopener noreferrer" } as const) : {};

type SidebarSection = {
  title?: string;
  items: MenuItem[];
};

type Logo = {
  icon?: Icon;
  title: string;
  subtitle?: string;
};

type VendorSidebarProps = {
  logo: Logo;
  sections: SidebarSection[];
  mobileOpen?: boolean;
  onClose?: () => void;
  isCollapsed?: boolean;
  /** Desktop collapse/expand — rendered inside the sidebar header. */
  onToggle?: () => void;
};

function getDefaultOpenMenus(sections: SidebarSection[]): Record<string, boolean> {
  const map: Record<string, boolean> = {};
  sections.forEach((section) => {
    section.items.forEach((item) => {
      if (item.subItems) map[item.title] = true;
    });
  });
  return map;
}

const ROW =
  "relative flex w-full items-center rounded-lg text-sm transition-colors duration-150";
const ROW_ACTIVE = "bg-primary-tint text-primary font-semibold";
const ROW_IDLE = "text-slate-600 font-medium hover:bg-slate-100 hover:text-slate-900";

export function VendorSidebar({
  logo,
  sections,
  mobileOpen = false,
  onClose,
  isCollapsed = false,
  onToggle,
}: VendorSidebarProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const dispatch = useDispatch();

  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>(
    () => getDefaultOpenMenus(sections)
  );

  const [logoutMutation, { isLoading: isLoggingOut }] = useLogoutMutation();

  const toggleMenu = (title: string) => {
    setOpenMenus((prev) => ({ ...prev, [title]: !prev[title] }));
  };

  // Nested routes belong to their parent: pick the LONGEST href that
  // equals or prefixes the current path so sibling items don't both light
  // up (same rule as AdminSidebar).
  const allHrefs = sections.flatMap((section) =>
    section.items.flatMap((item) => {
      const own = item.href !== "#" ? [item.href] : [];
      const subs = item.subItems ? item.subItems.map((sub) => sub.href) : [];
      return [...own, ...subs];
    })
  );
  // Hrefs may carry a query (e.g. /pos?tab=invoices): match the path part,
  // then the tab param — the POS page treats a missing/invalid tab as
  // "terminal", so a bare /pos URL lights the Terminal child.
  const pathOf = (href: string) => href.split("?")[0];
  const tabOf = (href: string) => {
    const q = href.split("?")[1];
    return q ? new URLSearchParams(q).get("tab") : null;
  };
  const hrefMatches = (href: string) => {
    const path = pathOf(href);
    if (!(pathname === path || pathname?.startsWith(`${path}/`))) return false;
    const want = tabOf(href);
    if (want === null) return true;
    return want === (searchParams.get("tab") ?? "terminal");
  };
  const activeHref = allHrefs.filter(hrefMatches).sort((a, b) => b.length - a.length)[0];
  const isActive = (href: string) => href === activeHref && hrefMatches(href);
  const isParentActive = (subItems?: MenuItem[]) =>
    subItems?.some((item) => isActive(item.href)) || false;

  const handleLogout = async () => {
    try {
      await logoutMutation().unwrap();
      dispatch(clearAuth());
      router.push("/vendor/login");
    } catch {
      dispatch(clearAuth());
      router.push("/vendor/login");
    }
  };

  // Lock background scrolling + close on Escape while the mobile drawer is open.
  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen, onClose]);

  // Sidebar is only ever visually "collapsed" on desktop — the mobile
  // drawer always shows the full expanded layout for readability.
  const renderCollapsed = isCollapsed && !mobileOpen;

  const logoMark = (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary">
      {logo.icon ? (
        <logo.icon className="h-[18px] w-[18px] text-white" />
      ) : (
        <span className="text-sm font-bold text-white">{logo.title.charAt(0)}</span>
      )}
    </div>
  );

  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-[2px] lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`
          relative flex h-dvh w-full flex-col overflow-hidden
          border-r border-slate-200 bg-white text-slate-800
          transition-[width] duration-300 ease-in-out
          max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:z-50 max-lg:w-72
          max-lg:transition-transform
          ${mobileOpen ? "max-lg:translate-x-0" : "max-lg:-translate-x-full"}
        `}
      >
        <style>{`
          .vendor-sidebar-nav::-webkit-scrollbar { display: none; }
        `}</style>

        {/* Brand + collapse toggle */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-slate-100 ${
            renderCollapsed ? "flex-col justify-center gap-2 px-2 py-2" : "justify-between gap-2 px-4"
          }`}
        >
          {renderCollapsed ? (
            <>
              {logoMark}
              {onToggle && <SidebarToggle collapsed onClick={onToggle} />}
            </>
          ) : (
            <>
              <div className="flex min-w-0 items-center gap-3">
                {logoMark}
                <div className="min-w-0">
                  <h1 className="truncate text-sm font-bold leading-tight tracking-tight text-slate-900">
                    {logo.title}
                  </h1>
                  {logo.subtitle && (
                    <p className="mt-0.5 truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                      {logo.subtitle}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {mobileOpen && (
                  <button
                    onClick={onClose}
                    className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 lg:hidden"
                    aria-label="Close menu"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
                {onToggle && <SidebarToggle collapsed={false} onClick={onToggle} className="hidden lg:flex" />}
              </div>
            </>
          )}
        </div>

        {/* Nav */}
        <nav
          className={`vendor-sidebar-nav flex-1 space-y-0.5 overflow-y-auto py-3 ${
            renderCollapsed ? "px-2" : "px-3"
          }`}
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" } as React.CSSProperties}
        >
          {sections.map((section, sIdx) => (
            <div key={sIdx} className={sIdx > 0 ? "mt-4 border-t border-slate-100 pt-4" : ""}>
              {section.title && !renderCollapsed && (
                <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {section.title}
                </p>
              )}
              {section.items.map((item) => {
                const parentActive = isParentActive(item.subItems);
                const itemActive = item.subItems ? parentActive : isActive(item.href);
                return (
                  <div key={item.title} className="mb-0.5">
                    {item.subItems ? (
                      <div>
                        <button
                          onClick={() => !renderCollapsed && toggleMenu(item.title)}
                          title={renderCollapsed ? item.title : undefined}
                          aria-expanded={!renderCollapsed ? !!openMenus[item.title] : undefined}
                          className={`${ROW} ${renderCollapsed ? "justify-center px-0 py-2.5" : "justify-between gap-3 px-3 py-2.5"} ${
                            itemActive ? ROW_ACTIVE : ROW_IDLE
                          }`}
                        >
                          <span className={`flex items-center ${renderCollapsed ? "" : "gap-3"}`}>
                            <item.icon
                              className={`h-[18px] w-[18px] shrink-0 ${
                                itemActive ? "text-primary" : "text-slate-400"
                              }`}
                            />
                            {!renderCollapsed && (
                              <span className="truncate text-[13px] font-semibold">
                                {item.title}
                                {item.badge && (
                                  <span className="ml-2 rounded-full bg-rose-50 px-1.5 py-0.5 text-[9px] font-bold text-rose-600">
                                    {item.badge}
                                  </span>
                                )}
                              </span>
                            )}
                          </span>
                          {!renderCollapsed && (
                            <ChevronDown
                              className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                                openMenus[item.title] ? "rotate-180" : ""
                              }`}
                            />
                          )}
                        </button>

                        {!renderCollapsed && (
                          <div
                            className="overflow-hidden"
                            style={{
                              maxHeight: openMenus[item.title]
                                ? `${item.subItems.length * 36 + 12}px`
                                : "0px",
                              opacity: openMenus[item.title] ? 1 : 0,
                              transition: "max-height 300ms ease-in-out, opacity 200ms ease-in-out",
                            }}
                          >
                            <div className="relative ml-[22px] mt-1 space-y-0.5 pb-1 pl-4">
                              {item.subItems.map((sub) => {
                                const active = isActive(sub.href);
                                return (
                                  <Link
                                    key={sub.title}
                                    href={sub.href}
                                    {...newTabProps(sub)}
                                    onClick={onClose}
                                    className={`relative flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] transition-colors duration-150 ${
                                      active
                                        ? "bg-primary-tint font-semibold text-primary"
                                        : "font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                                    }`}
                                  >
                                    <span
                                      className={`absolute -left-[17px] top-1/2 h-1 w-1 -translate-y-1/2 rounded-full ${
                                        active ? "bg-primary" : "bg-slate-300"
                                      }`}
                                    />
                                    <span className="truncate">{sub.title}</span>
                                    {sub.badge && (
                                      <span className="ml-auto rounded-full bg-rose-50 px-1.5 py-0.5 text-[9px] font-bold text-rose-600">
                                        {sub.badge}
                                      </span>
                                    )}
                                  </Link>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <Link
                        href={item.href}
                        {...newTabProps(item)}
                        onClick={onClose}
                        title={renderCollapsed ? (item.openInNewTab ? `${item.title} (opens in a new tab)` : item.title) : undefined}
                        aria-current={itemActive ? "page" : undefined}
                        className={`${ROW} ${renderCollapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"} ${
                          itemActive ? ROW_ACTIVE : ROW_IDLE
                        }`}
                      >
                        <item.icon
                          className={`h-[18px] w-[18px] shrink-0 ${
                            itemActive ? "text-primary" : "text-slate-400"
                          }`}
                        />
                        {!renderCollapsed && (
                          <span className="truncate text-[13px] font-semibold">
                            {item.title}
                            {item.badge && (
                              <span className="ml-2 rounded-full bg-rose-50 px-1.5 py-0.5 text-[9px] font-bold text-rose-600">
                                {item.badge}
                              </span>
                            )}
                            {item.openInNewTab && <span className="sr-only"> (opens in a new tab)</span>}
                          </span>
                        )}
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Footer — logout */}
        <div className={`shrink-0 border-t border-slate-100 ${renderCollapsed ? "p-2" : "p-3"}`}>
          {!renderCollapsed ? (
            <button
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-600 transition-colors duration-150 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
            >
              {isLoggingOut ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-rose-500 border-t-transparent" />
              ) : (
                <>
                  <LogOut className="h-4 w-4" />
                  <span>Logout</span>
                </>
              )}
            </button>
          ) : (
            <div className="flex justify-center">
              <button
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="rounded-lg p-2.5 text-rose-600 transition-colors hover:bg-rose-50 hover:text-rose-700"
                title="Logout"
                aria-label="Logout"
              >
                {isLoggingOut ? (
                  <span className="block h-5 w-5 animate-spin rounded-full border-2 border-rose-500 border-t-transparent" />
                ) : (
                  <LogOut className="h-5 w-5" />
                )}
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
