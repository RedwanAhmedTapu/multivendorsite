"use client";

// components/admin/theme-manager/DesignStudioRail.tsx
//
// Left rail of the unified Design Studio: grouped page navigator. Each entry
// mounts the existing editor for that storefront area in the inspector —
// nothing here stores configuration itself.

import type { LucideIcon } from "lucide-react";
import {
  CreditCard,
  FileText,
  Footprints,
  Image as ImageIcon,
  LayoutGrid,
  Package,
  PanelTop,
  Palette,
  Ruler,
  ShoppingBag,
  Store,
} from "lucide-react";

export type StudioGroup = "storefront" | "shopping" | "global";

export interface StudioPage {
  id: string;
  label: string;
  group: StudioGroup;
  icon: LucideIcon;
  /** One-line explanation shown in the inspector header for placeholder/link pages. */
  hint?: string;
  /** "editor" mounts a theme-draft editor; "component" a self-contained editor; "link" an outbound panel; "placeholder" a staged panel. */
  kind: "editor" | "component" | "link" | "placeholder";
  /** Live URL used by the preview canvas for non-draft pages. */
  liveUrl?: string;
  /** Admin URL the placeholder panel links to for "link"-kind pages. */
  panelHref?: string;
  /** True when the backing editor saves directly (no draft) — shown as a badge. */
  immediateSave?: boolean;
}

export const STUDIO_GROUPS: { id: StudioGroup; label: string }[] = [
  { id: "storefront", label: "Storefront" },
  { id: "shopping", label: "Shopping Experience" },
  { id: "global", label: "Global Design" },
];

export const STUDIO_PAGES: StudioPage[] = [
  // ── Storefront ──────────────────────────────────────────────────────
  { id: "header", label: "Header & Navigation", group: "storefront", icon: PanelTop, kind: "editor", liveUrl: "/" },
  { id: "home", label: "Homepage", group: "storefront", icon: Store, kind: "editor", liveUrl: "/" },
  { id: "footer", label: "Footer", group: "storefront", icon: Footprints, kind: "component", liveUrl: "/", immediateSave: true, hint: "Footer content saves immediately — it does not use the theme draft." },
  // ── Shopping Experience ─────────────────────────────────────────────
  { id: "product-listing", label: "Product Listing", group: "shopping", icon: LayoutGrid, kind: "placeholder", liveUrl: "/products", hint: "The listing grid (columns, density, card design) is configured under Product Cards & Listing Grid. Alternate listing layouts are staged." },
  { id: "product", label: "Single Product", group: "shopping", icon: Package, kind: "editor", liveUrl: "/products", hint: "Seller/warranty arrangement and page density, per layout." },
  { id: "cart", label: "Cart", group: "shopping", icon: ShoppingBag, kind: "placeholder", liveUrl: "/cart", hint: "Cart layout variants are staged — the contract reserves pages.cart.layout; the live cart keeps its current design." },
  { id: "checkout", label: "Checkout", group: "shopping", icon: CreditCard, kind: "placeholder", liveUrl: "/checkout", hint: "Checkout layout variants are staged — the contract marks checkout visualOnly; the live checkout keeps its current design." },
  // ── Global Design ──────────────────────────────────────────────────
  { id: "spacing", label: "Layout & Spacing", group: "global", icon: Ruler, kind: "editor", liveUrl: "/" },
  { id: "product-cards", label: "Product Cards & Listing Grid", group: "global", icon: ImageIcon, kind: "component", liveUrl: "/products", hint: "Card design plus the listing grid it drives on /products and category pages." },
  { id: "colors", label: "Colors & Theme", group: "global", icon: Palette, kind: "link", liveUrl: "/", panelHref: "/admin-dashboard/themes", hint: "The global color palette has its own draft lifecycle and scoped preview." },
  { id: "banners", label: "Sliders & Banners", group: "global", icon: FileText, kind: "link", liveUrl: "/", panelHref: "/admin-dashboard/banners", hint: "Hero slide content is managed in the banner admin." },
];

export default function DesignStudioRail({
  selected,
  onSelect,
  dirty,
}: {
  selected: string;
  onSelect: (id: string) => void;
  /** Ids of pages whose shared theme draft currently has unsaved changes (advisory dot). */
  dirty?: boolean;
}) {
  return (
    <nav aria-label="Design studio pages" className="flex h-full flex-col overflow-y-auto">
      {STUDIO_GROUPS.map((group) => {
        const pages = STUDIO_PAGES.filter((p) => p.group === group.id);
        if (pages.length === 0) return null;
        return (
          <div key={group.id} className="border-b border-slate-100 px-3 py-3 last:border-b-0">
            <p className="px-1 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {pages.map((page) => {
                const Icon = page.icon;
                const active = page.id === selected;
                return (
                  <li key={page.id}>
                    <button
                      type="button"
                      onClick={() => onSelect(page.id)}
                      aria-current={active ? "page" : undefined}
                      className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12px] font-semibold transition-colors ${
                        active
                          ? "bg-primary-tint text-primary"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? "text-primary" : "text-slate-400"}`} aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">{page.label}</span>
                      {page.immediateSave && (
                        <span className="rounded bg-amber-50 px-1 py-0.5 text-[8px] font-bold uppercase text-amber-700" title="Saves immediately">
                          direct
                        </span>
                      )}
                      {dirty && page.kind === "editor" && (
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" title="Unsaved draft changes" aria-label="unsaved changes" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}

      {/* Save-mode legend — every panel keeps its own persistence; this makes
          the difference visible without merging the systems. */}
      <div className="mt-auto space-y-1 border-t border-slate-100 px-3 py-2.5">
        {[
          { dot: "bg-amber-400", text: "Draft → Save → Publish" },
          { dot: "bg-sky-400", text: "Saves immediately" },
          { dot: "bg-slate-300", text: "Separate admin system" },
        ].map((item) => (
          <p key={item.text} className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-wide text-slate-400">
            <span className={`h-1.5 w-1.5 rounded-full ${item.dot}`} aria-hidden="true" />
            {item.text}
          </p>
        ))}
      </div>
    </nav>
  );
}
