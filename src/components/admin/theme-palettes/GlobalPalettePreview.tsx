"use client";

// components/admin/theme-palettes/GlobalPalettePreview.tsx
//
// "This is how the whole application will look" preview for one palette.
// Token values are applied INLINE on this container only (scoped custom
// properties), never on :root, so previewing can never affect the real admin
// UI. The mock surfaces below are the actual surfaces the palette governs:
// storefront chrome (navbar, announcement strip, hero, category chips,
// product card, footer) and a dashboard shell (sidebar, KPI card, table row,
// status badge) — built from the same semantic tokens the real components
// consume, so what the admin sees here is what the app renders.

import type { CSSProperties } from "react";
import { ArrowRight, LayoutDashboard, Package, Search, ShoppingCart, Star, User } from "lucide-react";
import { paletteToCssVars } from "@/lib/palette/css";
import type { ResolvedPaletteTokens } from "@/lib/palette/tokens";

export function GlobalPalettePreview({ tokens, compact = false }: { tokens: ResolvedPaletteTokens; compact?: boolean }) {
  const style = Object.fromEntries(paletteToCssVars(tokens)) as CSSProperties;

  return (
    <div
      data-palette-preview=""
      style={style}
      className="overflow-hidden rounded-xl border border-slate-200 bg-[var(--background)]"
      aria-label="Application preview with the selected palette"
    >
      {/* announcement strip + navbar */}
      <div style={{ backgroundColor: "var(--primary)" }} className="px-3 py-1 text-center text-[10px] font-medium" >
        <span style={{ color: "var(--primary-foreground)" }}>Free delivery on orders over ৳ 2,000</span>
      </div>
      <div
        className="flex items-center gap-2 border-b px-3 py-2"
        style={{ backgroundColor: "var(--card)", borderColor: "var(--border)" }}
      >
        <span className="text-[12px] font-bold" style={{ color: "var(--primary)" }}>
          FinixMart
        </span>
        <div
          className="ml-2 flex h-6 flex-1 items-center gap-1 rounded px-2 text-[10px]"
          style={{ backgroundColor: "var(--muted)", color: "var(--muted-foreground)" }}
        >
          <Search className="h-3 w-3" aria-hidden="true" />
          Search products…
        </div>
        <span className="grid h-6 w-6 place-items-center rounded" style={{ backgroundColor: "var(--primary)", color: "var(--primary-foreground)" }}>
          <ShoppingCart className="h-3 w-3" aria-hidden="true" />
        </span>
        <span className="grid h-6 w-6 place-items-center rounded-full" style={{ backgroundColor: "var(--primary-tint)", color: "var(--primary-dark)" }}>
          <User className="h-3 w-3" aria-hidden="true" />
        </span>
      </div>

      {/* category nav */}
      <div className="flex gap-1 overflow-hidden border-b px-3 py-1.5" style={{ borderColor: "var(--border)" }}>
        {["All", "Electronics", "Fashion", "Home", "Deals"].map((label, i) => (
          <span
            key={label}
            className="whitespace-nowrap rounded-full px-2 py-0.5 text-[9px] font-medium"
            style={
              i === 0
                ? { backgroundColor: "var(--primary)", color: "var(--primary-foreground)" }
                : { backgroundColor: "var(--secondary)", color: "var(--secondary-foreground)" }
            }
          >
            {label}
          </span>
        ))}
      </div>

      <div className="grid gap-2 p-3 sm:grid-cols-[1.4fr_1fr]">
        {/* hero / promo banner */}
        <div
          className="flex flex-col justify-center gap-1.5 rounded-lg p-3"
          style={{ backgroundColor: "var(--primary-tint)" }}
        >
          <span className="text-[13px] font-bold leading-tight" style={{ color: "var(--primary-dark)" }}>
            Season sale up to 40% off
          </span>
          <span className="text-[9px]" style={{ color: "var(--muted-foreground)" }}>
            Thousands of products from verified stores.
          </span>
          <span
            className="mt-1 inline-flex w-fit items-center gap-1 rounded px-2 py-1 text-[9px] font-semibold"
            style={{ backgroundColor: "var(--primary)", color: "var(--primary-foreground)" }}
          >
            Shop now <ArrowRight className="h-2.5 w-2.5" aria-hidden="true" />
          </span>
        </div>

        {/* product card */}
        <div className="rounded-lg border p-2" style={{ backgroundColor: "var(--card)", borderColor: "var(--border)" }}>
          <div className="h-10 rounded" style={{ backgroundColor: "var(--muted)" }} />
          <p className="mt-1.5 line-clamp-2 text-[10px] font-medium leading-tight" style={{ color: "var(--foreground)" }}>
            Wireless noise-cancelling headphones
          </p>
          <p className="text-[10px] font-bold" style={{ color: "var(--primary)" }}>
            ৳ 4,290
          </p>
          <div className="mt-1 flex items-center justify-between">
            <span className="flex items-center gap-0.5 text-[9px]" style={{ color: "var(--warning)" }}>
              <Star className="h-2.5 w-2.5 fill-current" aria-hidden="true" /> 4.8
            </span>
            <span
              className="rounded px-1.5 py-0.5 text-[8px] font-semibold"
              style={{ backgroundColor: "var(--success)", color: "var(--success-foreground)" }}
            >
              In stock
            </span>
          </div>
        </div>
      </div>

      {!compact && (
        <>
          {/* dashboard shell */}
          <div className="mx-3 mb-3 flex overflow-hidden rounded-lg border" style={{ borderColor: "var(--border)" }}>
            <div className="w-16 shrink-0 p-2" style={{ backgroundColor: "var(--sidebar)", color: "var(--sidebar-foreground)" }}>
              <p className="mb-1.5 text-[8px] font-bold opacity-80">ADMIN</p>
              {[
                { icon: LayoutDashboard, label: "Overview", active: true },
                { icon: Package, label: "Orders", active: false },
                { icon: User, label: "Customers", active: false },
              ].map(({ icon: Icon, label, active }) => (
                <span
                  key={label}
                  className="mb-0.5 flex items-center gap-1 rounded px-1 py-0.5 text-[8px]"
                  style={
                    active
                      ? { backgroundColor: "var(--sidebar-primary)", color: "var(--sidebar-primary-foreground)" }
                      : { color: "var(--sidebar-foreground)" }
                  }
                >
                  <Icon className="h-2.5 w-2.5" aria-hidden="true" />
                  {label}
                </span>
              ))}
            </div>
            <div className="flex-1 p-2" style={{ backgroundColor: "var(--background)" }}>
              <div className="mb-1.5 flex gap-1.5">
                {["Revenue", "Orders"].map((label) => (
                  <div key={label} className="flex-1 rounded border p-1.5" style={{ backgroundColor: "var(--card)", borderColor: "var(--border)" }}>
                    <p className="text-[7px] uppercase tracking-wide" style={{ color: "var(--muted-foreground)" }}>
                      {label}
                    </p>
                    <p className="text-[10px] font-bold" style={{ color: "var(--foreground)" }}>
                      {label === "Revenue" ? "৳ 128,400" : "1,284"}
                    </p>
                  </div>
                ))}
              </div>
              <div className="overflow-hidden rounded border" style={{ borderColor: "var(--border)", backgroundColor: "var(--card)" }}>
                <div className="flex items-center justify-between border-b px-1.5 py-1 text-[8px]" style={{ borderColor: "var(--border)", color: "var(--muted-foreground)" }}>
                  <span>Order</span>
                  <span>Status</span>
                </div>
                <div className="flex items-center justify-between px-1.5 py-1 text-[8px]" style={{ color: "var(--foreground)" }}>
                  <span>#FM-10241</span>
                  <span className="rounded px-1 py-0.5 text-[7px] font-semibold" style={{ backgroundColor: "var(--primary-tint)", color: "var(--primary-dark)" }}>
                    Shipped
                  </span>
                </div>
                <div className="flex items-center justify-between border-t px-1.5 py-1 text-[8px]" style={{ borderColor: "var(--border)", color: "var(--foreground)" }}>
                  <span>#FM-10242</span>
                  <span className="rounded px-1 py-0.5 text-[7px] font-semibold" style={{ backgroundColor: "var(--success)", color: "var(--success-foreground)" }}>
                    Paid
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* buttons / inputs / states */}
          <div className="flex flex-wrap items-center gap-1.5 px-3 pb-3">
            <PreviewChip label="Primary" bg="var(--primary)" fg="var(--primary-foreground)" />
            <PreviewChip label="Hover" bg="var(--primary-hover)" fg="var(--primary-foreground)" />
            <PreviewChip label="Secondary" bg="var(--secondary)" fg="var(--secondary-foreground)" />
            <PreviewChip label="Outline" bg="var(--card)" fg="var(--foreground)" border="var(--border-strong)" />
            <PreviewChip label="Danger" bg="var(--destructive)" fg="var(--destructive-foreground)" />
          </div>
        </>
      )}
    </div>
  );
}

function PreviewChip({ label, bg, fg, border }: { label: string; bg: string; fg: string; border?: string }) {
  return (
    <span
      className="rounded px-2 py-1 text-[9px] font-semibold"
      style={{ backgroundColor: bg, color: fg, border: border ? `1px solid ${border}` : "1px solid transparent" }}
    >
      {label}
    </span>
  );
}
