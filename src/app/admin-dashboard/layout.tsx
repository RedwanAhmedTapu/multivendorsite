// src/app/admin-dashboard/layout.tsx
"use client";

import { useState, ReactNode, useMemo, useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  User, Users, Layers, Box, Store, Tag, Layout,
  Settings, PlusCircle, Mail, HelpCircle, Database, CreditCard,
  BarChart2, Home, FileText, Star, MapPin,
  RotateCcw, Megaphone, ShieldCheck, Scale,
  MessageSquare, Palette, Percent, Sparkles, Calculator, Shirt, Ruler, Bell,
  Wallet, Zap, Clock
} from "lucide-react";

import { AdminSidebar } from "./sidebar/AdminSidebar";
import { ShellSkeleton } from "@/components/admin/ui/AdminSkeletons";
import PrivateRoute from "@/components/privateroute/PrivateRoute";
import { DashboardNavbar } from "@/components/dashboard/DashboardNavbar";
import { usePermissions } from "@/hooks/usePermissions";
import { filterSectionsByPermission, type PermissionAwareSection } from "@/utils/permissionNav";
import { flattenNavSections } from "@/utils/navSearch";

// ── Sidebar widths (must match the CSS w-72 / w-20) ──
const SIDEBAR_EXPANDED_WIDTH = 288; // w-72
const SIDEBAR_COLLAPSED_WIDTH = 80;  // w-20

function AdminLayout({ main }: { main: ReactNode }) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const { can, isLoading: permissionsLoading } = usePermissions();
  const pathname = usePathname();
  // Console screens (vendor payouts and the vendor approval directory) are
  // full-bleed: they keep the admin sidebar but draw their own payout-console
  // surface and gutters, so the content wrapper drops its padding here.
  const isConsoleScreen =
    pathname?.startsWith("/admin-dashboard/payouts") ||
    pathname === "/admin-dashboard/vendormanage/vendor-approval";

  const logo = {
    icon: Layers,
    title: "FinixMart",
    subtitle: "Admin Dashboard",
  };

  // Every item below carries a `permissionKey`. Omit it for things every
  // logged-in staff member should see. Use "OWNER_ONLY" for things no
  // employee checkbox should ever unlock (Vendors, Locations, Courier
  // config, financial/content admin) — only ADMIN itself sees those. The
  // Settings link is visible to all staff; the Hub filters its own cards.
  // Adjust the mapping below to match how your client actually
  // wants employee checkboxes to map to these sections; this is a
  // reasonable, conservative default (when in doubt, OWNER_ONLY).
  // Navigation reorganized into enterprise groups (Overview → Account →
  // Orders → Catalog → Vendors → Customers → Team → Finance → Marketing →
  // Appearance → Content → System). Every pre-existing item, route and
  // permissionKey is preserved; section titles/order are presentation-only.
 

const sections: PermissionAwareSection[] = [
  // =========================================================
  // 01. OVERVIEW
  // =========================================================
  {
    title: "Overview",
    items: [
      {
        title: "Dashboard",
        href: "/admin-dashboard",
        icon: Home,
        color: "text-primary",
      },
      {
        title: "Business Advisor",
        href: "/admin-dashboard/business-advisor",
        icon: BarChart2,
        color: "text-primary",
        permissionKey: "analytics",
      },
    ],
  },

  // =========================================================
  // 02. ORDERS & FULFILLMENT
  // =========================================================
  {
    title: "Orders & Fulfillment",
    items: [
      {
        title: "Orders",
        href: "#",
        icon: FileText,
        color: "text-primary",
        permissionKey: "orderManagement",
        subItems: [
          {
            title: "All Orders",
            href: "/admin-dashboard/order",
            icon: Database,
          },
          {
            title: "Review Queue",
            href: "/admin-dashboard/order-review",
            icon: ShieldCheck,
          },
          {
            title: "Order Acceptance",
            href: "/admin-dashboard/order-acceptance",
            icon: Clock,
          },
          {
            title: "Payment Reconciliation",
            href: "/admin-dashboard/payment-reconciliation",
            icon: Scale,
          },
          {
            title: "Refunds",
            href: "/admin-dashboard/refunds",
            icon: RotateCcw,
          },
        ],
      },
    ],
  },

  // =========================================================
  // 03. VENDORS & PARTNERS
  // =========================================================
  {
    title: "Vendors & Partners",
    items: [
      {
        title: "Vendors",
        href: "#",
        icon: Store,
        color: "text-[#7c3aed]",
        permissionKey: "OWNER_ONLY",
        subItems: [
          {
            title: "All Vendors",
            href: "/admin-dashboard/vendormanage/vendor-approval",
            icon: Users,
          },
          {
            title: "Performance",
            href: "/admin-dashboard/vendormanage/performance",
            icon: BarChart2,
          },
          {
            title: "Vendor Payouts",
            href: "/admin-dashboard/payouts",
            icon: CreditCard,
          },
          {
            title: "Commission",
            href: "/admin-dashboard/commission",
            icon: Percent,
          },
        ],
      },
      {
        title: "Agents",
        href: "/admin-dashboard/agents",
        icon: Users,
        color: "text-primary",
        permissionKey: "agentManagement",
      },
    ],
  },

  // =========================================================
  // 04. CATALOG & PRODUCTS
  // =========================================================
  {
    title: "Catalog & Products",
    items: [
      {
        title: "Products",
        href: "#",
        icon: Box,
        color: "text-primary",
        permissionKey: "productManagement",
        subItems: [
          {
            title: "All Products",
            href: "/admin-dashboard/products",
            icon: Database,
          },
          {
            title: "Product Recommendations",
            href: "/admin-dashboard/products/recommendations",
            icon: Sparkles,
          },
          {
            title: "Review Moderation",
            href: "/admin-dashboard/reviews",
            icon: Star,
            permissionKey: "productManagement",
          },
        ],
      },
      {
        title: "Categories & Brands",
        href: "#",
        icon: Layers,
        color: "text-[#7c3aed]",
        permissionKey: "OWNER_ONLY",
        subItems: [
          {
            title: "Categories",
            href: "/admin-dashboard/category/category-manage",
            icon: Layers,
          },
          {
            title: "Bulk Categories",
            href: "/admin-dashboard/category/bulk-category-upload",
            icon: Layers,
          },
          {
            title: "Add Brand",
            href: "/admin-dashboard/brands",
            icon: Layers,
          },
          {
            title: "Brand Management",
            href: "/admin-dashboard/brands/management",
            icon: Layers,
          },
        ],
      },
      {
        title: "Try-On",
        href: "/admin-dashboard/try-on",
        icon: Shirt,
        color: "text-[#7c3aed]",
        permissionKey: "OWNER_ONLY",
      },
    ],
  },

  // =========================================================
  // 05. CUSTOMERS & SUPPORT
  // =========================================================
  {
    title: "Customers & Support",
    items: [
      {
        title: "Customers",
        href: "#",
        icon: Users,
        color: "text-[#6d28d9]",
        subItems: [
          {
            title: "All Customers",
            href: "/admin-dashboard/customer-manage/accountmanage",
            icon: User,
            permissionKey: "customerSupport",
          },
          {
            title: "Customer Reviews",
            href: "/admin-dashboard/customer-manage/customer-review",
            icon: Star,
            permissionKey: "customerSupport",
          },
        ],
      },
      {
        title: "Live Chat",
        href: "/admin-dashboard/chat",
        icon: MessageSquare,
        color: "text-primary",
        permissionKey: "customerSupport",
      },
    ],
  },

  // =========================================================
  // 06. LOGISTICS & SHIPPING
  // =========================================================
  {
    title: "Logistics & Shipping",
    items: [
      {
        title: "Locations",
        href: "/admin-dashboard/locations",
        icon: MapPin,
        color: "text-[#6d28d9]",
        permissionKey: "OWNER_ONLY",
      },
      {
        title: "Courier & Shipping",
        href: "#",
        icon: MapPin,
        color: "text-[#6d28d9]",
        permissionKey: "OWNER_ONLY",
        subItems: [
          {
            title: "Providers",
            href: "/admin-dashboard/courier",
            icon: Settings,
          },
          {
            title: "Credentials",
            href: "/admin-dashboard/courier/credentials",
            icon: Settings,
          },
          {
            title: "Location Sync",
            href: "/admin-dashboard/courier/sync",
            icon: RotateCcw,
          },
          {
            title: "Mapping",
            href: "/admin-dashboard/courier/mapping",
            icon: MapPin,
          },
          {
            title: "Pickup Stores",
            href: "/admin-dashboard/courier/courier-store",
            icon: Settings,
          },
        ],
      },
    ],
  },

  // =========================================================
  // 07. FINANCE & SUBSCRIPTIONS
  // =========================================================
  {
    title: "Finance & Subscriptions",
    items: [
      {
        title: "Accounting",
        href: "/admin-dashboard/accounting",
        icon: Calculator,
        color: "text-primary",
        permissionKey: "OWNER_ONLY",
      },
      {
        title: "Order Charges",
        href: "/admin-dashboard/ordercharge",
        icon: Percent,
        color: "text-primary",
        permissionKey: "OWNER_ONLY",
      },
      {
        title: "Subscriptions & Memberships",
        href: "#",
        icon: CreditCard,
        color: "text-primary",
        subItems: [
          {
            title: "Plans & Subscriptions",
            href: "/admin-dashboard/subscriptions",
            icon: Star,
            color: "text-[#7c3aed]",
            permissionKey: "OWNER_ONLY",
          },
        ],
      },
    ],
  },

  // =========================================================
  // 08. MARKETING & GROWTH
  // =========================================================
  {
    title: "Marketing & Growth",
    items: [
      {
        title: "Offers & Coupons",
        href: "#",
        icon: Tag,
        color: "text-primary",
        subItems: [
          {
            title: "All Offers",
            href: "/admin-dashboard/offer-manage",
            icon: Database,
            permissionKey: "offerManagement",
          },
          {
            title: "Add Offer",
            href: "/admin-dashboard/offer-manage/add-offer",
            icon: PlusCircle,
            permissionKey: "offerManagement",
          },
        ],
      },
      {
        title: "Email & SMS Campaigns",
        href: "/admin-dashboard/promotions/email-sms",
        icon: Mail,
        color: "text-primary",
        permissionKey: "OWNER_ONLY",
      },
      {
        title: "Advertisements",
        href: "/admin-dashboard/advertisements",
        icon: Megaphone,
        color: "text-[#7c3aed]",
        permissionKey: "OWNER_ONLY",
      },
    ],
  },

  // =========================================================
  // 09. CONTENT & APPEARANCE
  // =========================================================
  {
    title: "Content & Appearance",
    items: [
      {
        title: "Content",
        href: "#",
        icon: FileText,
        color: "text-primary",
        subItems: [
          {
            title: "Banners",
            href: "/admin-dashboard/banners",
            icon: Layout,
            permissionKey: "OWNER_ONLY",
          },
          {
            title: "Campaign Pages & Programmes",
            href: "/admin-dashboard/campaigns",
            icon: Layout,
            permissionKey: "marketingManagement",
          },
          {
            title: "Blogs",
            href: "/admin-dashboard/content/blogs",
            icon: FileText,
            permissionKey: "OWNER_ONLY",
          },
          {
            title: "FAQ",
            href: "/admin-dashboard/content/faq",
            icon: HelpCircle,
            permissionKey: "OWNER_ONLY",
          },
        ],
      },
      {
        title: "Appearance",
        href: "#",
        icon: Palette,
        color: "text-primary",
        permissionKey: "OWNER_ONLY",
        subItems: [
          {
            title: "Themes & Layouts",
            href: "/admin-dashboard/theme-manage",
            icon: Layout,
          },
          {
            title: "Product Card Design",
            href: "/admin-dashboard/theme-manage/product-card",
            icon: Box,
          },
          {
            title: "Layout & Spacing",
            href: "/admin-dashboard/theme-manage/layout",
            icon: Ruler,
          },
          {
            title: "Global Color Palette",
            href: "/admin-dashboard/themes",
            icon: Palette,
            permissionKey: "themeManagement",
          },
        ],
      },
    ],
  },

  // =========================================================
  // 10. TEAM, SECURITY & SETTINGS
  // =========================================================
  {
    title: "Team, Security & Settings",
    items: [
      {
        title: "Employees",
        href: "#",
        icon: Users,
        color: "text-primary",
        subItems: [
          {
            title: "My HR",
            href: "/admin-dashboard/employees/hrm/my-profile",
            icon: User,
          },
        ],
      },
      {
        title: "Account Security",
        href: "/admin-dashboard/settings/authsettings",
        icon: ShieldCheck,
        color: "text-primary",
      },
      {
        title: "Notifications",
        href: "/admin-dashboard/notifications",
        icon: Bell,
        color: "text-primary",
      },
      {
        title: "Settings",
        href: "/admin-dashboard/settings",
        icon: Settings,
        color: "text-[#7c3aed]",
      },
    ],
  },
];



  const visibleSections = useMemo(() => filterSectionsByPermission(sections, can), [can]);
  const searchMenuItems = useMemo(() => flattenNavSections(visibleSections), [visibleSections]);

  const toggleSidebar = () => setSidebarOpen((prev) => !prev);
  const sidebarWidth = sidebarOpen ? SIDEBAR_EXPANDED_WIDTH : SIDEBAR_COLLAPSED_WIDTH;

  // Tablets get the compact (icons-only) sidebar by default; the user can
  // still expand it with the toggle. Runs after mount to avoid hydration
  // mismatch — the server render always starts expanded.
  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  }, []);

  // While /api/auth/me is loading, don't flash the full unfiltered menu —
  // show nothing (or a skeleton) rather than briefly revealing sections an
  // employee shouldn't see.
  if (permissionsLoading) {
    return <ShellSkeleton />;
  }

  return (
    <div className="flex h-screen overflow-hidden" style={{ backgroundColor: "#F5F8FC" }}>
      {/* ── Desktop / tablet sidebar (static in flow) ── */}
      <div className="relative hidden shrink-0 transition-[width] duration-300 ease-in-out lg:block" style={{ width: sidebarWidth }}>
        <AdminSidebar
          logo={logo}
          sections={visibleSections}
          mobileOpen={mobileSidebarOpen}
          onClose={() => setMobileSidebarOpen(false)}
          isCollapsed={!sidebarOpen}
          onToggle={toggleSidebar}
        />
      </div>

      {/* ── Mobile sidebar drawer ── */}
      <div className="lg:hidden">
        <AdminSidebar
          logo={logo}
          sections={visibleSections}
          mobileOpen={mobileSidebarOpen}
          onClose={() => setMobileSidebarOpen(false)}
          isCollapsed={false}
        />
      </div>

      {/* ── Main content area ── */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <DashboardNavbar
          onMobileMenuClick={() => setMobileSidebarOpen(true)}
          menuItems={searchMenuItems}
          settingsHref="/admin-dashboard/settings"
          logoutRedirect="/login"
          notificationsHref="/admin-dashboard/notifications"
          fallbackTitle="Admin Dashboard"
        />
        <main className="flex-1 overflow-y-auto" style={{ backgroundColor: "#F5F8FC" }}>
          {isConsoleScreen ? (
            main
          ) : (
            <div className="pt-1.5">
              <div className="p-3 sm:p-4">{main}</div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

/**
 * Guards against a VENDOR's employee ever landing on the admin dashboard.
 * ADMIN and admin's own EMPLOYEE (vendorId === null) pass through;
 * VENDOR and a vendor's EMPLOYEE (vendorId set) never should reach this
 * layout at all — PrivateRoute's allowedRoles already blocks VENDOR/CUSTOMER,
 * but role alone doesn't distinguish "admin's employee" from "vendor's
 * employee" (both are role EMPLOYEE) — vendorId does. This mirrors the
 * blockVendorEmployees backend middleware from the HRM module, on the UI side.
 */
function RequireAdminSide({ children }: { children: ReactNode }) {
  const { me, isLoading, isAdminSide, role } = usePermissions();

  if (isLoading) return <ShellSkeleton />;
  if (role === "EMPLOYEE" && !isAdminSide) {
    return (
      <div className="flex h-screen items-center justify-center text-center p-6">
        <div>
          <p className="text-lg font-semibold text-red-600">Access denied</p>
          <p className="text-sm text-gray-500 mt-1">Your account belongs to a vendor, not the platform admin.</p>
        </div>
      </div>
    );
  }
  if (!me) return null;
  return <>{children}</>;
}

export default function AdminProtectedLayout({ main }: { main: ReactNode }) {
  return (
    <PrivateRoute allowedRoles={["ADMIN", "EMPLOYEE"]}>
      <RequireAdminSide>
        <AdminLayout main={main} />
      </RequireAdminSide>
    </PrivateRoute>
  );
}
