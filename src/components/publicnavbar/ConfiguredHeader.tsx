"use client";

// Configured storefront header (Phase 1d). Rendered ONLY when a published
// storefront theme exists; the legacy variants remain untouched for the
// fallback path. Everything here is driven by the validated config:
// topbar variant, navbar variant (modern/default/minimal) and the mobile
// drawer variant (slide/fullscreen/accordion).

import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Menu, Search, Heart, ShoppingBag, ChevronDown, X, Globe, Phone, User, LogOut, ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Container } from "../Container";
import { LoginModal } from "../loginmodal/loginModal";
import NestedCategoryMenu from "./NestedCategoryMenu";
import { CountBadge, SearchSuggestions } from "./parts";
import type { NavbarController } from "./useNavbarState";
import type { HeaderPlan } from "@/lib/storefront-theme/plan";
import { normalizeHomeLayout, visibleDrawerItems } from "@/lib/storefront-theme/plan";
import { resolveStorefrontLayout } from "@/lib/storefront-home/layout";
import AppPromoSlot from "@/components/storefront-home/AppPromoSlot";
import type { HomeLayout, NavItem, SimpleLink, TopbarConfig } from "@/lib/storefront-theme/model";
import {
  fixedHeaderSpacerClass,
  headerBarHeightClass,
  topbarHeightClass,
} from "@/lib/storefront-theme/header";

type ConfiguredPlan = Extract<HeaderPlan, { mode: "configured" }>;
type Tone = "dark" | "light";

// ─── Topbar ───────────────────────────────────────────────────────────────────

function TopbarLink({ link, className }: { link: SimpleLink; className: string }) {
  return (
    <Link href={link.href} className={className}>
      {link.label}
    </Link>
  );
}

/**
 * Temporary demo content for responsive testing of the Topbar.
 * Only active in development; never overwrites admin-managed settings.
 * Easy to remove after testing: delete the DEMO_TOPBAR block below.
 */
const DEMO_TOPBAR = process.env.NODE_ENV === "development"
  ? {
      enabled: true,
      variant: "classic",
      message: "Free Delivery on Orders Above ৳1,000",
      leftLinks: [],
      rightLinks: [
        { id: "demo-contact", label: "+880 1700-123456", href: "tel:+8801700123456" },
        { id: "demo-email", label: "support@finixmart.com.bd", href: "mailto:support@finixmart.com.bd" },
        { id: "demo-app", label: "Download Our App & Get Exclusive Offers", href: "#" },
      ],
      showLanguage: false,
      phone: "+880 1700-123456",
      height: "normal",
    }
  : null;

function Topbar({ topbar, width, promoLeft, promoRight }: {
  topbar: TopbarConfig;
  width: import("@/lib/storefront-theme/model").ContainerWidth;
  /** App-promo placement slots (topbar-left / topbar-right). */
  promoLeft?: ReactNode;
  promoRight?: ReactNode;
}) {
  // In development, overlay demo data when no admin Topbar is configured so the
  // responsive behavior can be tested with realistic content. Never touches
  // production defaults or the database.
  const effectiveTopbar = (DEMO_TOPBAR && !topbar.enabled && !topbar.message && !topbar.phone && !topbar.leftLinks.length && !topbar.rightLinks.length)
    ? DEMO_TOPBAR
    : topbar;

  const right = effectiveTopbar.rightLinks;
  const language = effectiveTopbar.showLanguage ? (
    <span className="flex items-center gap-1 whitespace-nowrap"><Globe size={13} /> English</span>
  ) : null;
  const phone = effectiveTopbar.phone ? (
    <a href={`tel:${effectiveTopbar.phone.replace(/[^+0-9]/g, "")}`} className="flex items-center gap-1 whitespace-nowrap">
      <Phone size={13} /> {effectiveTopbar.phone}
    </a>
  ) : null;

  if (effectiveTopbar.variant === "announcement") {
    return (
      <div className="bg-[var(--fm-accent,#2495E8)] text-white">
        <Container bare width={width} className={`${topbarHeightClass("announcement", effectiveTopbar.height)} flex items-center justify-center gap-4 text-xs`}>
          {promoLeft}
          {effectiveTopbar.message ? <span className="min-w-0 truncate text-center font-medium">{effectiveTopbar.message}</span> : <span className="truncate font-medium">{leftFirst(effectiveTopbar)}</span>}
          {phone && <span className="hidden sm:flex items-center">{phone}</span>}
          {promoRight}
        </Container>
      </div>
    );
  }

  if (effectiveTopbar.variant === "contact") {
    return (
      <div className="bg-gray-50 border-b border-gray-200">
        <Container bare width={width} className={`${topbarHeightClass("contact", effectiveTopbar.height)} flex items-center justify-between gap-4 text-xs text-gray-600`}>
          <div className="flex items-center gap-4 min-w-0">
            {promoLeft}
            {phone}
            {effectiveTopbar.message && <span className="hidden min-w-0 truncate md:inline">{effectiveTopbar.message}</span>}
          </div>
          <div className="flex items-center gap-3 md:gap-4">
            {promoRight}
            {right.map((l) => <TopbarLink key={l.id} link={l} className="hover:text-gray-900 whitespace-nowrap hidden sm:inline" />)}
            {language}
          </div>
        </Container>
      </div>
    );
  }

  // classic
  return (
    <div className="bg-gray-50 border-b border-gray-200">
      <Container bare width={width} className={`${topbarHeightClass("classic", effectiveTopbar.height)} flex items-center justify-between gap-4 text-xs text-gray-600`}>
        <div className="hidden md:flex items-center gap-4 lg:gap-6 min-w-0">
          {promoLeft}
          {effectiveTopbar.leftLinks.map((l) => <TopbarLink key={l.id} link={l} className="hover:text-gray-900 whitespace-nowrap" />)}
          {!effectiveTopbar.leftLinks.length && effectiveTopbar.message && <span className="min-w-0 truncate">{effectiveTopbar.message}</span>}
        </div>
        <div className="flex items-center gap-3 md:gap-4">
          {promoRight}
          {right.map((l) => <TopbarLink key={l.id} link={l} className="hover:text-gray-900 whitespace-nowrap hidden sm:inline" />)}
          {phone}
          {language}
        </div>
      </Container>
    </div>
  );
}

function leftFirst(topbar: TopbarConfig) {
  return topbar.leftLinks[0]?.label ?? topbar.rightLinks[0]?.label ?? "";
}

// ─── Desktop nav ─────────────────────────────────────────────────────────────

function Badge({ text, tone }: { text: string; tone: Tone }) {
  return (
    <span className={`ml-1.5 rounded px-1 py-0.5 text-[10px] font-semibold leading-none ${tone === "dark" ? "bg-white/15 text-white" : "bg-[var(--fm-accent-tint,#E9F2FC)] text-[var(--fm-accent,#2495E8)]"}`}>
      {text}
    </span>
  );
}

function DesktopNav({ items, tone }: { items: NavItem[]; tone: Tone }) {
  if (!items.length) return null;
  const linkClass = tone === "dark"
    ? "flex items-center gap-0.5 text-sm font-medium text-white/90 hover:text-white whitespace-nowrap"
    : "flex items-center gap-0.5 text-sm font-medium text-gray-700 hover:text-[var(--fm-accent,#2495E8)] whitespace-nowrap";
  return (
    <nav className="hidden lg:flex items-center gap-5">
      {items.map((item) => (
        <div key={item.id} className="relative group">
          <Link href={item.href} className={linkClass}>
            {item.label}
            {item.badge && <Badge text={item.badge} tone={tone} />}
            {item.children.length > 0 && <ChevronDown size={14} className="opacity-70" />}
          </Link>
          {item.children.length > 0 && (
            <div className="invisible opacity-0 group-hover:visible group-hover:opacity-100 focus-within:visible focus-within:opacity-100 transition-opacity absolute left-0 top-full z-[100] mt-2 min-w-[200px] rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
              {item.children.map((child) => (
                <Link key={child.id} href={child.href} className="block px-4 py-2 text-sm text-gray-700 hover:bg-[var(--fm-accent-tint,#E9F2FC)] hover:text-[var(--fm-accent,#2495E8)]">
                  {child.label}
                </Link>
              ))}
            </div>
          )}
        </div>
      ))}
    </nav>
  );
}

// ─── Actions ─────────────────────────────────────────────────────────────────

function HeaderActions({ nav, tone }: { nav: NavbarController; tone: Tone }) {
  const iconClass = tone === "dark" ? "text-white hover:opacity-80" : "text-gray-700 hover:text-[var(--fm-accent,#2495E8)]";
  return (
    <div className="flex items-center gap-1 sm:gap-2">
      {nav.isAuthenticated ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className={`hidden sm:flex items-center gap-1 p-1 ${iconClass}`}>
              <User size={20} /><span data-replay-mask className="hidden xl:block text-sm font-medium max-w-[110px] truncate">{nav.getUserDisplayName()}</span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem onClick={nav.handleUserDashboardClick} className="cursor-pointer"><User className="mr-2 h-4 w-4" /><span>Dashboard</span></DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={nav.handleLogout} className="cursor-pointer text-[var(--fm-danger-hover,#E05252)]"><LogOut className="mr-2 h-4 w-4" /><span>Logout</span></DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <button onClick={() => nav.setShowLoginModal(true)} aria-label="Sign in" className={`hidden sm:flex p-1 ${iconClass}`}><User size={20} /></button>
      )}
      <button onClick={nav.handleWishlistClick} aria-label="Wishlist" className={`relative flex items-center justify-center p-1 w-8 h-8 ${iconClass}`}>
        <Heart size={20} />
        <CountBadge count={nav.wishlistCount} />
      </button>
      <button onClick={nav.handleCartClick} aria-label="Cart" className={`relative flex items-center justify-center p-1 w-8 h-8 ${iconClass}`}>
        <ShoppingBag size={20} />
        <CountBadge count={nav.cartCount} />
      </button>
    </div>
  );
}

// ─── Mobile drawer ──────────────────────────────────────────────────────────

function DrawerItem({
  item,
  onClose,
  accordion,
}: {
  item: NavItem;
  onClose: () => void;
  accordion: boolean;
}) {
  const [open, setOpen] = useState(false);
  const rowClass = "flex items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-gray-800";
  if (!item.children.length) {
    return (
      <Link href={item.href} onClick={onClose} className={`${rowClass} hover:bg-[var(--fm-accent-tint,#E9F2FC)]`}>
        <span className="flex items-center gap-1.5">{item.label}{item.badge && <Badge text={item.badge} tone="light" />}</span>
        <ChevronRight size={16} className="text-gray-400" />
      </Link>
    );
  }
  if (!accordion) {
    return (
      <div>
        <Link href={item.href} onClick={onClose} className={`${rowClass} hover:bg-[var(--fm-accent-tint,#E9F2FC)]`}>
          <span className="flex items-center gap-1.5">{item.label}{item.badge && <Badge text={item.badge} tone="light" />}</span>
          <ChevronRight size={16} className="text-gray-400" />
        </Link>
        <div className="pb-1 pl-4">
          {item.children.map((child) => (
            <Link key={child.id} href={child.href} onClick={onClose} className="block py-1.5 pr-4 text-sm text-gray-600 hover:text-[var(--fm-accent,#2495E8)]">
              {child.label}
            </Link>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div>
      <div className="flex items-stretch">
        <Link href={item.href} onClick={onClose} className={`${rowClass} flex-1 hover:bg-[var(--fm-accent-tint,#E9F2FC)]`}>
          <span className="flex items-center gap-1.5">{item.label}{item.badge && <Badge text={item.badge} tone="light" />}</span>
        </Link>
        <button
          type="button"
          aria-expanded={open}
          aria-label={`${open ? "Collapse" : "Expand"} ${item.label}`}
          onClick={() => setOpen((v) => !v)}
          className="px-4 text-gray-500 hover:bg-gray-50"
        >
          <ChevronDown size={16} className={`transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </div>
      {open && (
        <div className="pb-1 pl-4">
          {item.children.map((child) => (
            <Link key={child.id} href={child.href} onClick={onClose} className="block py-1.5 pr-4 text-sm text-gray-600 hover:text-[var(--fm-accent,#2495E8)]">
              {child.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function MobileDrawer({
  nav,
  plan,
  open,
  onClose,
}: {
  nav: NavbarController;
  plan: ConfiguredPlan;
  open: boolean;
  onClose: () => void;
}) {
  const { drawer, navbar } = plan.config.header;
  const [showAll, setShowAll] = useState(false);
  const { visible, hiddenCount } = visibleDrawerItems(plan.items, drawer, showAll);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  const panelClass =
    drawer.variant === "fullscreen"
      ? "fixed inset-0 z-[120] bg-white flex flex-col"
      : drawer.variant === "accordion"
        ? "fixed inset-y-0 left-0 z-[120] w-[86%] max-w-sm bg-white shadow-2xl flex flex-col animate-in slide-in-from-left duration-200"
        : "fixed inset-y-0 right-0 z-[120] w-[86%] max-w-sm bg-white shadow-2xl flex flex-col animate-in slide-in-from-right duration-200";

  return (
    <div className="fixed inset-0 z-[110]" role="dialog" aria-modal="true" aria-label="Site menu">
      <button aria-label="Close menu" onClick={onClose} className="absolute inset-0 bg-black/40" />
      <div className={panelClass}>
        <div className="flex h-14 items-center justify-between border-b border-gray-100 px-4">
          <Link href="/" onClick={onClose}><Image src="/navlogo/IMG_3794.PNG" alt="FinixMart Logo" width={90} height={36} className="w-auto" /></Link>
          <button onClick={onClose} aria-label="Close menu" className="rounded p-2 text-gray-600 hover:bg-gray-100"><X size={20} /></button>
        </div>

        {navbar.showSearch && (
          <div className="border-b border-gray-100 p-3">
            <div className="flex w-full items-center gap-1">
              <Input
                value={nav.search}
                onChange={nav.handleSearchChange}
                onKeyDown={nav.handleKeyPress}
                placeholder="Search for anything"
                className="h-10 flex-1 text-sm"
              />
              <Button onClick={() => { nav.handleSearchSubmit(); onClose(); }} size="icon" className="h-10 w-10 bg-[var(--fm-accent,#2495E8)] hover:bg-[var(--fm-accent-hover,#1677C8)]"><Search size={16} /></Button>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto">
          {visible.map((item) => (
            <DrawerItem key={item.id} item={item} onClose={onClose} accordion={drawer.variant === "accordion"} />
          ))}
          {hiddenCount > 0 && (
            <button onClick={() => setShowAll(true)} className="w-full px-4 py-3 text-left text-sm font-medium text-[var(--fm-accent,#2495E8)]">
              Show all {plan.items.length} links
            </button>
          )}
          {visible.length === 0 && (
            <p className="px-4 py-6 text-sm text-gray-500">No navigation links yet.</p>
          )}
        </div>

        <div className="border-t border-gray-100 p-4">
          {nav.isAuthenticated ? (
            <Button onClick={() => { nav.handleUserDashboardClick(); onClose(); }} className="w-full bg-[var(--fm-accent,#2495E8)] hover:bg-[var(--fm-accent-hover,#1677C8)]">My dashboard</Button>
          ) : (
            <Button onClick={() => { nav.setShowLoginModal(true); onClose(); }} className="w-full bg-[var(--fm-accent,#2495E8)] hover:bg-[var(--fm-accent-hover,#1677C8)]">Sign in</Button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Header ─────────────────────────────────────────────────────────────────

export default function ConfiguredHeader({
  nav,
  plan,
  layoutType,
}: {
  nav: NavbarController;
  plan: ConfiguredPlan;
  layoutType?: HomeLayout;
}) {
  const { navbar, topbar } = plan.config.header;
  const dark = plan.variant === "modern";
  const slim = plan.variant === "minimal";
  const tone: Tone = dark ? "dark" : "light";
  const fixed = navbar.sticky && nav.isNavbarFixed;

  // Close the drawer after navigating.
  useEffect(() => {
    nav.setIsMobileMenuOpen(false);
  }, [nav.pathname]);

  const headerClass = dark
    ? "w-full bg-[var(--fm-accent-dark,#172B45)] text-white"
    : "w-full bg-white";
  const barHeight = headerBarHeightClass(slim, navbar.height);
  const headerWidth = resolveStorefrontLayout(plan.config, layoutType ?? nav.activeLayoutType)?.container ?? "standard";
  // App-promo chrome slots resolve against the same published theme; the
  // per-layout home override wins, else the global placement applies.
  const promoLayout = normalizeHomeLayout(layoutType ?? nav.activeLayoutType);
  const promoTheme = plan.config;

  return (
    <>
      <LoginModal
        isOpen={nav.showLoginModal}
        onClose={() => nav.setShowLoginModal(false)}
        onLoginSuccess={nav.handleLoginSuccess}
        redirectPath={nav.loginRedirectPath}
        message={nav.loginRedirectPath ? "Please sign in to continue" : undefined}
      />
      {fixed && <div className={fixedHeaderSpacerClass(slim, navbar.height)} aria-hidden="true" data-fm-header-spacer="" />}

      <header data-fm-chrome="" className={`${headerClass} ${dark ? "" : "border-b border-gray-200/80"} ${fixed ? "fixed top-0 left-0 z-50 shadow-sm animate-in slide-in-from-top duration-300" : "relative"}`}>
        {topbar && !fixed && (
          <Topbar
            topbar={topbar}
            width={headerWidth}
            promoLeft={<AppPromoSlot theme={promoTheme} layoutId={promoLayout} slot="topbar-left" containerWidth={headerWidth} />}
            promoRight={<AppPromoSlot theme={promoTheme} layoutId={promoLayout} slot="topbar-right" containerWidth={headerWidth} />}
          />
        )}

        <AppPromoSlot theme={promoTheme} layoutId={promoLayout} slot="below-topbar" containerWidth={headerWidth} />

        <Container bare width={headerWidth} className={`${barHeight} flex items-center justify-between gap-3`}>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => nav.setIsMobileMenuOpen(true)}
              aria-label="Open menu"
              aria-expanded={nav.isMobileMenuOpen}
              className={`lg:hidden ${dark ? "text-white hover:bg-white/10" : "text-gray-700"}`}
            >
              <Menu size={22} />
            </Button>
            <Link href="/" className="flex-shrink-0">
              <Image src="/navlogo/IMG_3794.PNG" alt="FinixMart Logo" width={slim ? 80 : 90} height={slim ? 32 : 36} className="max-h-8 w-auto md:max-h-9" />
            </Link>
            <AppPromoSlot theme={promoTheme} layoutId={promoLayout} slot="navbar-left" containerWidth={headerWidth} />
          </div>

          {navbar.showSearch && (
            <div ref={nav.searchContainerRef} className="hidden md:flex flex-1 max-w-2xl mx-2 relative">
              <div className="flex w-full items-center overflow-hidden rounded-lg border border-gray-300 bg-white">
                {navbar.showCategoryMenu && nav.allCategories.length > 0 && (
                  <button
                    ref={nav.categoryButtonRef}
                    onClick={(e) => { e.stopPropagation(); nav.setIsCategoryMenuOpen(!nav.isCategoryMenuOpen); }}
                    className="hidden lg:flex items-center gap-1 border-r border-gray-300 bg-gray-50 px-3 text-xs text-gray-700 hover:bg-gray-100 whitespace-nowrap"
                  >
                    All Categories <ChevronDown size={14} />
                  </button>
                )}
                <input
                  type="text"
                  value={nav.search}
                  onChange={nav.handleSearchChange}
                  onKeyDown={nav.handleKeyPress}
                  onFocus={() => nav.search.trim() && nav.setShowSuggestions(true)}
                  onBlur={() => setTimeout(() => nav.setShowSuggestions(false), 150)}
                  placeholder="Search for anything"
                  className="h-10 flex-1 px-3 text-sm text-gray-700 outline-none placeholder:text-gray-400"
                />
                <button onClick={nav.handleSearchSubmit} aria-label="Search" className="flex h-10 min-w-[44px] items-center justify-center bg-[var(--fm-accent,#2495E8)] text-white hover:bg-[var(--fm-accent-hover,#1677C8)]">
                  <Search size={17} />
                </button>
              </div>
              {nav.isCategoryMenuOpen && (
                <div ref={nav.categoryMenuRef} className="absolute top-full left-0 z-[100] mt-1">
                  <NestedCategoryMenu categories={nav.allCategories} onCategorySelect={nav.handleCategoryClick} onClose={() => nav.setIsCategoryMenuOpen(false)} />
                </div>
              )}
              {nav.showSuggestions && (
                <SearchSuggestions query={nav.suggestionQuery} onSelect={nav.handleSuggestionSelect} onClose={() => nav.setShowSuggestions(false)} width={nav.searchContainerRef.current?.clientWidth} />
              )}
            </div>
          )}

          <div className="flex items-center gap-2">
            <DesktopNav items={plan.items} tone={tone} />
            <AppPromoSlot theme={promoTheme} layoutId={promoLayout} slot="navbar-right" containerWidth={headerWidth} />
            <HeaderActions nav={nav} tone={tone} />
          </div>
        </Container>
      </header>

      {/* Below-navbar strip: sibling of the header so a fixed/sticky header
          keeps its own height contract; on mobile this is also the default
          fallback for cramped slots (navbar-right, hero-side, topbar-*). */}
      <AppPromoSlot theme={promoTheme} layoutId={promoLayout} slot="below-navbar" containerWidth={headerWidth} />

      <MobileDrawer nav={nav} plan={plan} open={nav.isMobileMenuOpen} onClose={() => nav.setIsMobileMenuOpen(false)} />
    </>
  );
}
