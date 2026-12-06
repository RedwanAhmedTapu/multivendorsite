"use client";

// Public header shell. Owns the route-level decisions (hidden routes, vendor
// auth header) and delegates rendering to the variant components. With no
// published storefront theme `resolveHeaderPlan` returns today's mapping
// (layout_1 → modern, layout_2/3 → default), so the storefront renders
// exactly as before the Phase 1c split.

import type { JSX } from "react";
import Image from "next/image";
import Link from "next/link";
import { Container } from "../Container";
import { useNavbarState } from "./useNavbarState";
import { isHeaderHiddenPath, resolveHeaderPlan } from "@/lib/storefront-theme/plan";
import type { StorefrontThemeConfig } from "@/lib/storefront-theme/model";
import ModernNavbar from "./variants/ModernNavbar";
import DefaultNavbar from "./variants/DefaultNavbar";
import ConfiguredHeader from "./ConfiguredHeader";

export default function Navbar({
  storefrontTheme = null,
}: {
  storefrontTheme?: StorefrontThemeConfig | null;
}): JSX.Element {
  const nav = useNavbarState();

  if (isHeaderHiddenPath(nav.pathname)) return <></>;

  if (nav.isVendorAuth) {
    return (
      <header data-fm-chrome="" className="w-full bg-white border-b border-gray-100 shadow-sm">
        <Container className="h-16 flex items-center justify-between px-4 lg:px-0">
          <Link href="/"><Image src="/navlogo/IMG_3794.PNG" alt="FinixMart Logo" width={110} height={40} className="w-auto" /></Link>
          <Link href="/" className="text-xs font-medium text-gray-400 hover:text-[var(--fm-accent,#2495E8)] transition-colors">← Back to shop</Link>
        </Container>
      </header>
    );
  }

  // --fm-* accent vars carry today's exact colors as fallbacks; the homepage's
  // palette injection overrides them for "/" only (other routes unchanged).
  const plan = resolveHeaderPlan({ layoutType: nav.activeLayoutType, published: storefrontTheme });
  if (plan.mode === "configured") return <ConfiguredHeader nav={nav} plan={plan} />;
  return plan.variant === "modern" ? <ModernNavbar nav={nav} /> : <DefaultNavbar nav={nav} />;
}
