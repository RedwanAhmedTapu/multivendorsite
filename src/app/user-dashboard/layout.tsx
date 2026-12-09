"use client";

import { useState, useEffect, ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useSelector } from "react-redux";
import { RootState } from "@/store/store";
import { useGetMyConversationsQuery } from "@/features/chatApi";
import { UserSidebar } from "./sidebar/Sidebar";
import PrivateRoute from "@/components/privateroute/PrivateRoute";
import { UserNavbar } from "./navbar/Navbar";
import {
  User, Home, ShoppingCart, Package, MapPin, Tag, Star,
  Heart, MessageSquare, Settings, LogOut, CreditCard,
  FileText, Shield, Bell, HelpCircle, Calendar,
  Wallet, Gift, Truck, RefreshCcw, XCircle,
  History, Award, ShieldCheck,
  Clock,
  CheckCircle,
  Edit,
  Phone,
  Globe,
  Palette,
  Mail,
  Monitor,
  Eye
} from "lucide-react";

type Icon = React.ComponentType<React.SVGProps<SVGSVGElement>>;

type MenuItem = {
  title: string;
  href: string;
  icon: Icon;
  color?: string;
  badge?: string | number;
  subItems?: MenuItem[];
};

type SidebarSection = {
  title?: string;
  items: MenuItem[];
};

type FlatMenuItem = {
  title: string;
  href: string;
  icon: Icon;
  keywords: string[];
};

const flattenMenuItems = (sections: SidebarSection[]): FlatMenuItem[] => {
  const flat: FlatMenuItem[] = [];

  const addItem = (title: string, href: string, icon: Icon, parentTitle?: string) => {
    const baseKeywords = [
      title.toLowerCase(),
      ...title.toLowerCase().split(" "),
    ];
    if (parentTitle) {
      baseKeywords.push(parentTitle.toLowerCase());
      baseKeywords.push(...parentTitle.toLowerCase().split(" "));
    }
    flat.push({
      title,
      href,
      icon,
      keywords: [...new Set(baseKeywords)],
    });
  };

  sections.forEach((section) => {
    section.items.forEach((item) => {
      const effectiveHref = item.href !== "#" ? item.href : item.subItems?.[0]?.href || "#";
      addItem(item.title, effectiveHref, item.icon, section.title);
      
      item.subItems?.forEach((sub) => {
        addItem(sub.title, sub.href, sub.icon, item.title);
      });
    });
  });

  return flat;
};

export default function UserProtectedLayout({ 
  children,
  main 
}: { 
  children: ReactNode;
  main: ReactNode;
}) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const { user } = useSelector((s: RootState) => s.auth);

  // Unread support-chat badge (same conversation list the chat UI uses)
  const { data: conversations } = useGetMyConversationsQuery(
    { limit: 50 },
    { skip: !user?.id, pollingInterval: 30000 }
  );
  const supportUnread = (conversations?.data ?? [])
    .filter((c) => c.conversation.type === "USER_SUPPORT")
    .reduce((sum, c) => sum + (c.unreadCount ?? 0), 0);

  const logo = {
    icon: ShoppingCart,
    title: "FinixMart",
    subtitle: "My Account",
    iconBgColor: "bg-blue-500",
  };

  const sections: SidebarSection[] = [
    {
      items: [
        { title: "Dashboard", href: "/user-dashboard", icon: Home, color: "text-blue-600" },
      ],
    },
    {
      title: "Manage My Account",
      items: [
        {
          title: "Account Settings",
          href: "#",
          icon: User,
          subItems: [
            { title: "My Profile", href: "/user-dashboard/profile", icon: User },
            { title: "Address Book", href: "/user-dashboard/address", icon: MapPin },
            { title: "Change Password", href: "/user-dashboard/change-password", icon: Shield },
          ],
        },
        {
          title: "Support",
          href: "#",
          icon: HelpCircle,
          subItems: [
            {
              title: "Customer Support",
              href: "/user-dashboard/support",
              icon: MessageSquare,
              badge: supportUnread > 0 ? supportUnread : undefined,
            },
            { title: "Help Center", href: "/help-center", icon: HelpCircle },
          ],
        },
      ],
    },
    {
      title: "My Orders",
      items: [
        {
          title: "Orders",
          href: "#",
          icon: Package,
          subItems: [
            { title: "All Orders", href: "/user-dashboard/orders", icon: Package },
            { title: "Pending Orders", href: "/user-dashboard/orders/pending", icon: Clock },
          ],
        },
        {
          title: "Order Issues",
          href: "#",
          icon: RefreshCcw,
          subItems: [
            { title: "My Returns", href: "/user-dashboard/orders/returns", icon: RefreshCcw },
            { title: "My Cancellations", href: "/user-dashboard/orders/cancellations", icon: XCircle },
            // { title: "Refund Status", href: "/user-dashboard/refunds", icon: CreditCard },
          ],
        },
      ],
    },
    {
      title: "Vouchers & Rewards",
      items: [
        {
          title: "Voucher Center",
          href: "#",
          icon: Tag,
          subItems: [
            { title: "My Vouchers", href: "/user-dashboard/vouchers", icon: Tag },
            // { title: "My Voucher", href: "/user-dashboard/myvoucher", icon: Gift },
            // { title: "Reward Points", href: "/user-dashboard/rewards", icon: Award, badge: "1,250" },
          ],
        },
      ],
    },
    // {
    //   title: "My Reviews & Feedback",
    //   items: [
    //     {
    //       title: "Reviews",
    //       href: "#",
    //       icon: Star,
    //       subItems: [
    //         { title: "My Reviews", href: "/user-dashboard/reviews", icon: Star },
    //         { title: "Write a Review", href: "/user-dashboard/reviews/write", icon: Edit },
    //         { title: "Product Ratings", href: "/user-dashboard/ratings", icon: Star },
    //       ],
    //     },
    //   ],
    // },
    {
      title: "Wishlist & Favorites",
      items: [
        {
          title: "Wishlist",
          href: "/user-dashboard/wishlist",
          icon: Heart,
          // badge: 12,
        },
       
      ],
    },
    // {
    //   title: "Account Security",
    //   items: [
    //     {
    //       title: "Security",
    //       href: "#",
    //       icon: Shield,
    //       subItems: [
    //         { title: "Login Activity", href: "/user-dashboard/security/login-activity", icon: History },
    //         { title: "Two-Factor Auth", href: "/user-dashboard/security/2fa", icon: Shield },
    //         { title: "Trusted Devices", href: "/user-dashboard/security/devices", icon: Monitor },
    //       ],
    //     },
    //     {
    //       title: "Notifications",
    //       href: "/user-dashboard/notifications",
    //       icon: Bell,
    //       badge: 5,
    //     },
    //   ],
    // },
    // {
    //   title: "Settings",
    //   items: [
    //     {
    //       title: "Preferences",
    //       href: "#",
    //       icon: Settings,
    //       subItems: [
    //         { title: "Language", href: "/user-dashboard/settings/language", icon: Globe },
    //         { title: "Theme", href: "/user-dashboard/settings/theme", icon: Palette },
    //         { title: "Email Preferences", href: "/user-dashboard/settings/email", icon: Mail },
    //       ],
    //     },
    //   ],
    // },
    {
      items: [
        {
          title: "Logout",
          href: "/logout",
          icon: LogOut,
          color: "text-red-600",
        },
      ],
    },
  ];

  const searchMenuItems = flattenMenuItems(sections);

  const footer = {
    user: { 
      name: "John Doe", 
      email: "john.doe@example.com",
      avatar: "JD",
      membership: "Premium Member"
    },
    logoutAction: () => console.log("Logout!"),
  };

  const toggleSidebar = () => setSidebarOpen(!sidebarOpen);

  return (
    <PrivateRoute allowedRoles={["CUSTOMER"]}>
      <div className="flex h-screen overflow-hidden bg-[#F6F9FC]">
        {/* Sidebar */}
        <UserSidebar
          logo={logo}
          sections={sections}
          mobileOpen={mobileSidebarOpen}
          onClose={() => setMobileSidebarOpen(false)}
          isCollapsed={!sidebarOpen}
        />

        {/* Main Content Area */}
        <div
          className="flex-1 flex flex-col overflow-hidden relative h-full min-w-0"
        >
          {/* Fixed Top Navbar */}
          <div className="sticky top-0 z-30">
            <UserNavbar
              onMobileMenuClick={() => setMobileSidebarOpen(true)}
              onMenuClick={toggleSidebar}
              isSidebarOpen={sidebarOpen}
              showMenuButton={true}
              menuItems={searchMenuItems}
            />
          </div>

          {/* Page Content - only this scrolls */}
          <main className="flex-1 overflow-y-auto bg-[#F6F9FC] p-4 pb-20 md:p-6 lg:p-8">
            {/* Render the @main slot if it exists, otherwise render children */}
            {main || children}
          </main>
        </div>
      </div>
    </PrivateRoute>
  );
}