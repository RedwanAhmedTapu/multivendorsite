// src/app/vendor-dashboard/layout.tsx
"use client";

import { useState, ReactNode, useMemo } from "react";
import {
  LayoutDashboard, Package, ShoppingCart, Calculator, BarChart3, Megaphone,
  Star, MessageSquare, Settings, MessageCircle, Plus, List, Tag, Receipt,
  TrendingUp, BookOpen, Crown, Users, StoreIcon, Wallet, PieChart,
  User, Database, FolderOpen, Bell,
} from "lucide-react";

import { VendorSidebar } from "./sidebar/VendorSidebar";
import PrivateRoute from "@/components/privateroute/PrivateRoute";
import { DashboardNavbar } from "@/components/dashboard/DashboardNavbar";
import { usePermissions } from "@/hooks/usePermissions";
import { filterSectionsByPermission, type PermissionAwareSection } from "@/utils/permissionNav";
import { flattenNavSections } from "@/utils/navSearch";

type VendorLayoutProps = { main: ReactNode };

// ── Sidebar widths must match VendorSidebar (w-72 = 288px, w-20 = 80px) ──
const SIDEBAR_EXPANDED_WIDTH = 288;
const SIDEBAR_COLLAPSED_WIDTH = 80;

function VendorLayout({ main }: VendorLayoutProps) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const { can, isLoading: permissionsLoading } = usePermissions();

  const logo = { title: "Finixmart", subtitle: "Vendor Panel" };

  // Same convention as admin-dashboard: omit permissionKey for things
  // every staff member should see; use one of the 7 keys for gated
  // sections; use "OWNER_ONLY" for things no employee checkbox should
  // ever unlock (financial/store-config/account-settings areas).
  // Navigation reorganized into the reference hierarchy (POS → Product
  // Management → Orders → Analytics → Promotions → Advertisement →
  // Membership → Reviews → Live Chat → Accounting → Wallet/Payouts →
  // Shop Management → Employees → File Manager → Notifications → Help →
  // Settings). Every pre-existing item, route and permissionKey is preserved;
  // section titles are presentation-only grouping.
  const sections: PermissionAwareSection[] = [
    {
      title: "Overview",
      items: [
        { title: "Dashboard", href: "/vendor-dashboard", icon: LayoutDashboard, color: "text-primary" },
      ],
    },
    {
      title: "Point of Sale",
      items: [
        // POS: the owner, or staff holding posAccess (server re-checks every POS call).
        // Each child deep-links to a ?tab= on the POS page; the page itself
        // still filters owner-only tabs (Settings) and grant-gated ones.
        {
          title: "POS Terminal",
          href: "#",
          icon: Calculator,
          color: "text-[#7c3aed]",
          permissionKey: "posAccess",
          subItems: [
            { title: "Terminal", href: "/vendor-dashboard/pos?tab=terminal", icon: ShoppingCart },
            { title: "Invoices", href: "/vendor-dashboard/pos?tab=invoices", icon: Receipt },
            { title: "Customers", href: "/vendor-dashboard/pos?tab=customers", icon: Users },
            { title: "Dashboard", href: "/vendor-dashboard/pos?tab=dashboard", icon: BarChart3 },
            { title: "Settings", href: "/vendor-dashboard/pos?tab=settings", icon: Settings },
          ],
        },
      ],
    },
    {
      title: "Product Management",
      items: [
        {
          title: "Products",
          href: "#",
          icon: Package,
          color: "text-[#7c3aed]",
          subItems: [
            { title: "Add Product", href: "/vendor-dashboard/products/add", icon: Plus, permissionKey: "productManagement" },
            { title: "Manage Products", href: "/vendor-dashboard/products/product-manage", icon: List, permissionKey: "productManagement" },
            { title: "Bulk Template", href: "/vendor-dashboard/products/bulk-template", icon: BookOpen, permissionKey: "productManagement" },
            { title: "Inventory Management", href: "/vendor-dashboard/products/stock-inventory", icon: BookOpen, permissionKey: "inventoryManagement" },
            { title: "Brand Management", href: "/vendor-dashboard/products/brands", icon: BookOpen, permissionKey: "productManagement" },
          ],
        },
        {
          title: "Purchase",
          href: "#",
          icon: Package,
          color: "text-[#7c3aed]",
          permissionKey: "inventoryManagement",
          subItems: [
            { title: " Suppliers", href: "/vendor-dashboard/products/supplier", icon: List },
            { title: "Purchase Entry", href: "/vendor-dashboard/products/purchase-entry", icon: Plus },
            { title: "Purchase Details", href: "/vendor-dashboard/products/purchase-details", icon: List },
          ],
        },
      ],
    },
    {
      title: "Order Management",
      items: [
        {
          title: "Orders",
          href: "#",
          icon: ShoppingCart,
          color: "text-primary",
          permissionKey: "orderManagement",
          subItems: [{ title: "All Orders", href: "/vendor-dashboard/orders", icon: List }],
        },
      ],
    },
    {
      title: "Analytics",
      items: [
        {
          title: "Analytics",
          href: "#",
          icon: BarChart3,
          color: "text-primary",
          permissionKey: "analytics",
          subItems: [{ title: "Business Advisor", href: "/vendor-dashboard/buisnessadvisor", icon: TrendingUp }],
        },
      ],
    },
    {
      title: "Promotions",
      items: [
        {
          title: "Promotions",
          href: "#",
          icon: Megaphone,
          color: "text-[#7c3aed]",
          permissionKey: "offerManagement",
          subItems: [
            { title: "All Offers", href: "/vendor-dashboard/offer/offer-manage", icon: Tag },
            // Campaign programmes the vendor can join (backend: offerManagement).
            { title: "Campaigns", href: "/vendor-dashboard/campaigns", icon: Megaphone },
          ],
        },
      ],
    },
    {
      title: "Advertisement",
      items: [
        // Owner only until an advertising permission exists for vendor staff (UI visibility, not authorization).
        { title: "Advertisements", href: "/vendor-dashboard/advertisements", icon: Megaphone, color: "text-[#7c3aed]", permissionKey: "OWNER_ONLY" },
      ],
    },
    {
      title: "Membership",
      items: [
        // FinixMart plan and earnings payouts are the owner's business (backend: VENDOR role only).
        { title: "Subscription Plan", href: "/vendor-dashboard/subscription", icon: Crown, color: "text-[#7c3aed]", permissionKey: "OWNER_ONLY" },
      ],
    },
    {
      title: "Customers",
      items: [
        // NOTE: /vendor-dashboard/customers has no route — link removed.
        {
          title: "Reviews",
          href: "#",
          icon: Star,
          color: "text-[#7c3aed]",
          permissionKey: "customerSupport",
          subItems: [
            { title: "All Reviews", href: "/vendor-dashboard/reviews", icon: List },
          ],
        },
        { title: "Live Chat", href: "/vendor-dashboard/chat", icon: MessageSquare, color: "text-primary", permissionKey: "customerSupport" },
      ],
    },
    {
      title: "Accounting",
      items: [
        { title: "Accounting", href: "/vendor-dashboard/accounting", icon: Calculator, color: "text-[#6d28d9]", permissionKey: "OWNER_ONLY" },
      ],
    },
    {
      title: "Wallet & Payouts",
      items: [
        { title: "Payouts", href: "/vendor-dashboard/payouts", icon: Wallet, color: "text-primary", permissionKey: "OWNER_ONLY" },
      ],
    },
    {
      title: "Shop Management",
      items: [
        {
          title: "Store",
          href: "#",
          icon: StoreIcon,
          color: "text-[#7c3aed]",
          permissionKey: "OWNER_ONLY",
          subItems: [
            { title: "Store Decoration", href: "/vendor-store-decoration", icon: PieChart },
            // "Store Settings" child removed — it pointed at the same
            // /vendor-dashboard/settings hub as Account Settings → Settings.
          ],
        },
      ],
    },
    {
      title: "Employees & HR",
      items: [
      
        { title: "My HR", href: "/vendor-dashboard/hrm/my-profile", icon: User },
      ],
    },
    {
      title: "File Manager",
      items: [
        {
          title: "Storage",
          href: "#",
          icon: Database,
          color: "text-primary",
          permissionKey: "OWNER_ONLY",
          subItems: [
            { title: "Storage Overview", href: "/vendor-dashboard/vendor-storage", icon: PieChart },
            { title: "File Manager", href: "/vendor-dashboard/vendor-file-manage", icon: FolderOpen },
          ],
        },
      ],
    },
    {
      title: "Notifications",
      items: [
        // Self-service notification centre — same destination as the navbar bell.
        { title: "Notifications", href: "/vendor-dashboard/notifications", icon: Bell, color: "text-primary" },
      ],
    },
    {
      title: "Help Center",
      items: [
        // /vendor-dashboard/help has no route — removed. Contact Admin stays.
        { title: "Contact Admin", href: "/vendor-dashboard/support", icon: MessageCircle },
      ],
    },
    {
      title: "Settings & API",
      items: [
        {
          title: "Account Settings",
          href: "#",
          icon: Settings,
          color: "text-[#6d28d9]",
          permissionKey: "OWNER_ONLY",
          subItems: [{ title: "Settings", href: "/vendor-dashboard/settings", icon: User }],
        },
      ],
    },
  ];

  const visibleSections = useMemo(() => filterSectionsByPermission(sections, can), [can]);
  const searchMenuItems = useMemo(() => flattenNavSections(visibleSections), [visibleSections]);

  const toggleSidebar = () => setSidebarOpen((prev) => !prev);
  const sidebarWidth = sidebarOpen ? SIDEBAR_EXPANDED_WIDTH : SIDEBAR_COLLAPSED_WIDTH;

  if (permissionsLoading) {
    return <div className="flex h-screen items-center justify-center bg-background">Loading…</div>;
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      <div className="relative hidden shrink-0 transition-[width] duration-300 lg:block" style={{ width: sidebarWidth }}>
        <VendorSidebar
          logo={logo}
          sections={visibleSections}
          mobileOpen={mobileSidebarOpen}
          onClose={() => setMobileSidebarOpen(false)}
          isCollapsed={!sidebarOpen}
          onToggle={toggleSidebar}
        />
      </div>

      <div className="lg:hidden">
        <VendorSidebar
          logo={logo}
          sections={visibleSections}
          mobileOpen={mobileSidebarOpen}
          onClose={() => setMobileSidebarOpen(false)}
          isCollapsed={false}
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <DashboardNavbar
          onMobileMenuClick={() => setMobileSidebarOpen(true)}
          menuItems={searchMenuItems}
          settingsHref="/vendor-dashboard/settings"
          logoutRedirect="/vendor/login"
          notificationsHref="/vendor-dashboard/notifications"
          fallbackTitle="Dashboard"
        />
        <main className="flex-1 overflow-y-auto bg-background">
          <div className="p-4 pt-2 sm:p-6">{main}</div>
        </main>
      </div>
    </div>
  );
}

/** Blocks an admin's employee (vendorId === null) from ever landing on a
 *  vendor dashboard — mirrors RequireAdminSide on the other layout. */
function RequireVendorSide({ children }: { children: ReactNode }) {
  const { me, isLoading, isAdminSide, role } = usePermissions();

  if (isLoading) return <div className="flex h-screen items-center justify-center">Loading…</div>;
  if (role === "EMPLOYEE" && isAdminSide) {
    return (
      <div className="flex h-screen items-center justify-center text-center p-6">
        <div>
          <p className="text-lg font-semibold text-red-600">Access denied</p>
          <p className="text-sm text-gray-500 mt-1">Your account belongs to the platform admin, not a vendor.</p>
        </div>
      </div>
    );
  }
  if (!me) return null;
  return <>{children}</>;
}

export default function ProtectedVendorLayout({ main }: { main: ReactNode }) {
  return (
    <PrivateRoute allowedRoles={["VENDOR", "EMPLOYEE"]}>
      <RequireVendorSide>
        <VendorLayout main={main} />
      </RequireVendorSide>
    </PrivateRoute>
  );
}
