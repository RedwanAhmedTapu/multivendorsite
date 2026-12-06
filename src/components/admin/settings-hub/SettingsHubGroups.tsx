"use client";

// Grouped, colour-coded grid for the Settings Hub. Card visibility mirrors the
// gate of the page it opens (cards a user cannot reach are hidden, not
// disabled). The grid stays 1 / 2 / 3 / 4 columns across breakpoints.

import {
  AlignLeft,
  Box,
  CreditCard,
  FileText,
  Landmark,
  Layout,
  ListChecks,
  Palette,
  Percent,
  ReceiptText,
  ShieldAlert,
  ShieldCheck,
  Truck,
  Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { usePermissions } from "@/hooks/usePermissions";
import { SettingsHubCard, type SettingsTint } from "./SettingsHubCard";
import type { SettingsCardId, SettingsCardStatus } from "./useSettingsHubStatus";

const TINTS: Record<string, SettingsTint> = {
  indigo: {
    icon: "bg-gradient-to-br from-primary to-primary",
    accent: "bg-gradient-to-r from-primary to-[#a5b4fc]",
    hover: "group-hover:border-border-strong group-hover:shadow-[0_16px_30px_-20px_rgba(79,70,229,0.55)]",
  },
  violet: {
    icon: "bg-gradient-to-br from-[#7c3aed] to-[#8b5cf6]",
    accent: "bg-gradient-to-r from-[#7c3aed] to-[#c4b5fd]",
    hover: "group-hover:border-violet-200 group-hover:shadow-[0_16px_30px_-20px_rgba(124,58,237,0.55)]",
  },
  emerald: {
    icon: "bg-gradient-to-br from-[#16A36A] to-[#12805A]",
    accent: "bg-gradient-to-r from-[#12805A] to-[#6ee7b7]",
    hover: "group-hover:border-[#A7E3C7] group-hover:shadow-[0_16px_30px_-20px_rgba(16,185,129,0.5)]",
  },
  cyan: {
    icon: "bg-gradient-to-br from-[#06b6d4] to-[#0891b2]",
    accent: "bg-gradient-to-r from-[#0891b2] to-[#67e8f9]",
    hover: "group-hover:border-cyan-200 group-hover:shadow-[0_16px_30px_-20px_rgba(6,182,212,0.5)]",
  },
  teal: {
    icon: "bg-gradient-to-br from-primary to-primary",
    accent: "bg-gradient-to-r from-primary to-[#A9D4F5]",
    hover: "group-hover:border-border-strong group-hover:shadow-[0_16px_30px_-20px_rgba(20,184,166,0.5)]",
  },
  rose: {
    icon: "bg-gradient-to-br from-[#f43f5e] to-[#e11d48]",
    accent: "bg-gradient-to-r from-[#e11d48] to-[#fda4af]",
    hover: "group-hover:border-rose-200 group-hover:shadow-[0_16px_30px_-20px_rgba(244,63,94,0.45)]",
  },
  amber: {
    icon: "bg-gradient-to-br from-[#E9A23B] to-primary",
    accent: "bg-gradient-to-r from-[#E9A23B] to-[#fcd34d]",
    hover: "group-hover:border-amber-200 group-hover:shadow-[0_16px_30px_-20px_rgba(245,158,11,0.5)]",
  },
  sky: {
    icon: "bg-gradient-to-br from-[#0ea5e9] to-[#0284c7]",
    accent: "bg-gradient-to-r from-[#0284c7] to-[#7dd3fc]",
    hover: "group-hover:border-sky-200 group-hover:shadow-[0_16px_30px_-20px_rgba(14,165,233,0.5)]",
  },
  purple: {
    icon: "bg-gradient-to-br from-[#8b5cf6] to-[#7c3aed]",
    accent: "bg-gradient-to-r from-[#7c3aed] to-[#c4b5fd]",
    hover: "group-hover:border-purple-200 group-hover:shadow-[0_16px_30px_-20px_rgba(139,92,246,0.5)]",
  },
  fuchsia: {
    icon: "bg-gradient-to-br from-[#d946ef] to-[#c026d3]",
    accent: "bg-gradient-to-r from-[#c026d3] to-[#f0abfc]",
    hover: "group-hover:border-fuchsia-200 group-hover:shadow-[0_16px_30px_-20px_rgba(217,70,239,0.45)]",
  },
  pink: {
    icon: "bg-gradient-to-br from-[#ec4899] to-[#db2777]",
    accent: "bg-gradient-to-r from-[#db2777] to-[#f9a8d4]",
    hover: "group-hover:border-pink-200 group-hover:shadow-[0_16px_30px_-20px_rgba(236,72,153,0.45)]",
  },
  slate: {
    icon: "bg-gradient-to-br from-[#64748b] to-[#475569]",
    accent: "bg-gradient-to-r from-[#64748b] to-[#cbd5e1]",
    hover: "group-hover:border-slate-300 group-hover:shadow-[0_16px_30px_-20px_rgba(100,116,139,0.4)]",
  },
  blue: {
    icon: "bg-gradient-to-br from-[#3b82f6] to-primary",
    accent: "bg-gradient-to-r from-primary to-[#A9D4F5]",
    hover: "group-hover:border-blue-200 group-hover:shadow-[0_16px_30px_-20px_rgba(59,130,246,0.5)]",
  },
  orange: {
    icon: "bg-gradient-to-br from-primary to-primary",
    accent: "bg-gradient-to-r from-primary to-[#fdba74]",
    hover: "group-hover:border-orange-200 group-hover:shadow-[0_16px_30px_-20px_rgba(249,115,22,0.45)]",
  },
};

type HubCard = {
  id: SettingsCardId;
  title: string;
  href: string;
  icon: LucideIcon;
  tint: string;
};

type HubGroup = {
  key: string;
  title: string;
  dot: string;
  cards: HubCard[];
};

const GROUPS: HubGroup[] = [
  {
    key: "finance",
    title: "Finance",
    dot: "bg-[#4FA9EC]",
    cards: [
      { id: "commission", title: "Commission", href: "/admin-dashboard/commission", icon: Percent, tint: "indigo" },
      { id: "payouts", title: "Vendor Payouts", href: "/admin-dashboard/payouts", icon: Wallet, tint: "violet" },
      { id: "banks", title: "Bank Settings", href: "/admin-dashboard/settings/banks", icon: Landmark, tint: "emerald" },
      { id: "payments", title: "Payment Providers", href: "/admin-dashboard/settings/payment-providers", icon: CreditCard, tint: "cyan" },
    ],
  },
  {
    key: "security",
    title: "Security",
    dot: "bg-[#4FA9EC]",
    cards: [
      { id: "security", title: "Account Security", href: "/admin-dashboard/settings/authsettings", icon: ShieldCheck, tint: "teal" },
      { id: "fraud", title: "Fraud Providers", href: "/admin-dashboard/settings/fraud-providers", icon: ShieldAlert, tint: "rose" },
    ],
  },
  {
    key: "legal",
    title: "Legal & Content",
    dot: "bg-amber-400",
    cards: [
      { id: "terms", title: "Terms & Conditions", href: "/admin-dashboard/settings/terms", icon: FileText, tint: "amber" },
      { id: "footer", title: "Footer Settings", href: "/admin-dashboard/settings/footer", icon: AlignLeft, tint: "sky" },
    ],
  },
  {
    key: "appearance",
    title: "Appearance",
    dot: "bg-fuchsia-400",
    cards: [
      { id: "themes", title: "Themes & Layouts", href: "/admin-dashboard/theme-manage", icon: Layout, tint: "purple" },
      { id: "productCard", title: "Product Card Design", href: "/admin-dashboard/theme-manage/product-card", icon: Box, tint: "fuchsia" },
      { id: "palettes", title: "Global Color Palette", href: "/admin-dashboard/themes", icon: Palette, tint: "pink" },
    ],
  },
  {
    key: "other",
    title: "Other",
    dot: "bg-slate-400",
    cards: [
      { id: "productFields", title: "Product Required Fields", href: "/admin-dashboard/settings/product-required-settings", icon: ListChecks, tint: "slate" },
      { id: "shippingApis", title: "Shipping APIs", href: "/admin-dashboard/shippingapi", icon: Truck, tint: "blue" },
      { id: "orderCharges", title: "Order Charges", href: "/admin-dashboard/ordercharge", icon: ReceiptText, tint: "orange" },
    ],
  },
];

export function SettingsHubGroups({
  statuses,
}: {
  statuses: Record<SettingsCardId, SettingsCardStatus>;
}) {
  const { can, role } = usePermissions();

  const visible = (id: SettingsCardId): boolean => {
    switch (id) {
      case "security":
        return true; // every staff member, as today
      case "commission":
        return can("orderManagement");
      case "payouts":
        return role === "ADMIN";
      case "productCard":
        return role === "ADMIN";
      case "palettes":
        return can("themeManagement");
      default:
        return can("OWNER_ONLY");
    }
  };

  return (
    <div className="space-y-5">
      {GROUPS.map((group) => {
        const cards = group.cards.filter((c) => visible(c.id));
        if (cards.length === 0) return null;
        return (
          <section key={group.key} aria-labelledby={`settings-group-${group.key}`}>
            <div className="mb-2.5 flex items-center gap-2">
              <span className={`h-1.5 w-1.5 rounded-full ${group.dot}`} aria-hidden="true" />
              <h2
                id={`settings-group-${group.key}`}
                className="text-[12px] font-semibold tracking-tight text-slate-700"
              >
                {group.title}
              </h2>
              <span className="h-px flex-1 bg-slate-200/70" aria-hidden="true" />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {cards.map((card) => (
                <SettingsHubCard
                  key={card.id}
                  title={card.title}
                  href={card.href}
                  icon={card.icon}
                  tint={TINTS[card.tint]}
                  status={statuses[card.id]}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
