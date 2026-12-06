"use client";

// Default (white) header with the static top strip — layout_2 / layout_3.
// Markup moved verbatim from Navbar.tsx in Phase 1c; the only change is that
// state/handlers arrive via `nav`.

import Image from "next/image";
import Link from "next/link";
import { Menu, Search, Heart, ShoppingBag, ChevronDown, X, Package, HelpCircle, Globe, User, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Container } from "../../Container";
import { LoginModal } from "../../loginmodal/loginModal";
import NestedCategoryMenu from "../NestedCategoryMenu";
import { CountBadge, SearchSuggestions } from "../parts";
import type { NavbarController } from "../useNavbarState";

export default function DefaultNavbar({ nav }: { nav: NavbarController }) {
  const { isNavbarFixed } = nav;
  return (
    <>
      <LoginModal isOpen={nav.showLoginModal} onClose={() => nav.setShowLoginModal(false)} onLoginSuccess={nav.handleLoginSuccess} redirectPath={nav.loginRedirectPath} message={nav.loginRedirectPath ? "Please sign in to continue" : undefined} />
      {isNavbarFixed && <div className="h-[80px]" />}

      <header data-fm-chrome="" className={`w-full bg-white p-0 ${isNavbarFixed ? "fixed top-0 left-0 z-50 shadow-sm animate-in slide-in-from-top duration-300" : "relative"}`}>
        {/* Top Bar */}
        <div className={`border-b border-gray-200 ${isNavbarFixed ? "hidden" : "block"}`}>
          <Container bare width="standard" className="h-12 flex items-center justify-between text-xs">
            <div className="hidden md:flex items-center gap-4 lg:gap-6 text-gray-600">
              {["About Us", "Contact Us", "Help Center", "Find Stores", "Gift Cards"].map((l) => (
                <a key={l} href="#" className="hover:text-gray-900 whitespace-nowrap">{l}</a>
              ))}
            </div>
            <div className="md:hidden flex-1">
              <Link href="/"><Image src="/navlogo/IMG_3794.PNG" alt="FinixMart Logo" width={80} height={32} className="w-auto" /></Link>
            </div>
            <div className="flex items-center gap-3 md:gap-4 text-gray-600">
              <a href="#" className="hidden sm:flex items-center gap-1 hover:text-gray-900 whitespace-nowrap"><Package size={14} /><span>Track Order</span></a>
              <a href="#" className="hidden md:flex items-center gap-2 hover:text-gray-900 whitespace-nowrap"><HelpCircle size={16} /><span>Help Center</span></a>
              <a href="#" className="flex items-center gap-1 hover:text-gray-900 whitespace-nowrap"><Globe size={14} /><span>English</span></a>
            </div>
          </Container>
        </div>

        {/* Main Navbar */}
        <Container bare width="standard" className="h-20 flex items-center justify-between gap-4">
          <div className="hidden md:flex items-center flex-shrink-0">
            <Link href="/"><Image src="/navlogo/IMG_3794.PNG" alt="FinixMart Logo" width={90} height={36} className="w-auto" /></Link>
          </div>
          <div className="md:hidden">
            <Button variant="ghost" size="icon" onClick={() => nav.setIsMobileMenuOpen(!nav.isMobileMenuOpen)} className="h-9 w-9 p-0"><Menu size={20} /></Button>
          </div>

          {/* Search */}
          <div ref={nav.searchContainerRef} className="flex-1 max-w-2xl lg:max-w-3xl mx-0 lg:mx-4 relative">
            <div className="flex items-center border border-gray-300 rounded-lg bg-white overflow-hidden">
              {/* Mobile category */}
              <div className="relative flex md:hidden">
                <button onClick={() => nav.setIsPopoverOpen(!nav.isPopoverOpen)} className="flex items-center gap-1 px-3 h-10 bg-gray-50 hover:bg-gray-100 border-r border-gray-300 text-gray-700 text-xs whitespace-nowrap">
                  <span>All</span><ChevronDown size={14} />
                </button>
                {nav.isPopoverOpen && (
                  <div className="absolute top-full left-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-50 p-4" style={{ width: nav.popoverWidth }}>
                    <div className="flex justify-between items-center mb-3">
                      <h3 className="font-semibold text-sm">Select Categories</h3>
                      <X className="h-4 w-4 cursor-pointer" onClick={() => nav.setIsPopoverOpen(false)} />
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs text-gray-700">
                      {nav.rootCategories.map((cat) => (
                        <button key={cat.id} onClick={() => nav.handleCategoryClick(cat.slug)} className="text-left hover:text-[var(--fm-accent,#2495E8)] cursor-pointer truncate">{cat.name}</button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Desktop category */}
              <div className="relative hidden md:block">
                <button ref={nav.categoryButtonRef} onClick={(e) => { e.stopPropagation(); nav.setIsCategoryMenuOpen(!nav.isCategoryMenuOpen); }} className="flex items-center gap-2 px-4 h-12 bg-gray-50 hover:bg-gray-100 border-r border-gray-300 text-gray-700 text-sm whitespace-nowrap">
                  <span>All Categories</span><ChevronDown size={16} />
                </button>
              </div>

              <input type="text" value={nav.search} onChange={nav.handleSearchChange} onKeyDown={nav.handleKeyPress} onFocus={() => nav.search.trim() && nav.setShowSuggestions(true)} onBlur={() => setTimeout(() => nav.setShowSuggestions(false), 150)} placeholder="Search for anything" className="flex-1 h-10 md:h-12 px-3 md:px-4 text-gray-700 text-xs md:text-sm outline-none placeholder:text-gray-400" />
              <button onClick={nav.handleSearchSubmit} className="bg-[var(--fm-accent,#2495E8)] hover:bg-[var(--fm-accent-hover,#1677C8)] h-10 md:h-12 px-3 md:px-6 text-white flex items-center justify-center min-w-[40px] md:min-w-[60px]"><Search size={18} /></button>
            </div>

            {nav.isCategoryMenuOpen && (
              <div ref={nav.categoryMenuRef} className="absolute top-full left-0 mt-1 z-[100]">
                <NestedCategoryMenu categories={nav.allCategories} onCategorySelect={nav.handleCategoryClick} onClose={() => nav.setIsCategoryMenuOpen(false)} />
              </div>
            )}
            {nav.showSuggestions && (
              <SearchSuggestions query={nav.suggestionQuery} onSelect={nav.handleSuggestionSelect} onClose={() => nav.setShowSuggestions(false)} width={nav.searchContainerRef.current?.clientWidth} />
            )}
          </div>

          {/* Right Icons */}
          <div className="flex items-center gap-2 md:gap-4">
            {nav.isAuthenticated ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="hidden sm:flex items-center gap-2 text-gray-700 hover:text-[var(--fm-accent,#2495E8)] p-1">
                    <User size={22} /><span data-replay-mask className="hidden lg:block text-sm font-medium max-w-[120px] truncate">{nav.getUserDisplayName()}</span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuItem onClick={nav.handleUserDashboardClick} className="cursor-pointer"><User className="mr-2 h-4 w-4" /><span>Dashboard</span></DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={nav.handleLogout} className="cursor-pointer text-[var(--fm-danger-hover,#E05252)]"><LogOut className="mr-2 h-4 w-4" /><span>Logout</span></DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <button onClick={() => nav.setShowLoginModal(true)} className="hidden sm:flex items-center text-gray-700 hover:text-[var(--fm-accent,#2495E8)] p-1"><User size={22} /></button>
            )}

            {/* Wishlist */}
            <button onClick={nav.handleWishlistClick} className="hidden sm:flex relative items-center justify-center text-gray-700 hover:text-[var(--fm-accent,#2495E8)] p-1 w-8 h-8">
              <Heart size={22} />
              <CountBadge count={nav.wishlistCount} />
            </button>

            {/* Cart */}
            <button onClick={nav.handleCartClick} className="hidden sm:flex relative items-center gap-1 md:gap-2 bg-[var(--fm-cart,#2495E8)] hover:bg-[var(--fm-cart-hover,#1677C8)] text-white px-3 md:px-4 h-10 md:h-12 rounded-lg whitespace-nowrap">
              <span className="relative flex items-center">
                <ShoppingBag size={18} />
                <CountBadge count={nav.cartCount} />
              </span>
              <span className="font-medium text-xs md:text-sm">Cart</span>
            </button>
          </div>
        </Container>
      </header>
    </>
  );
}
