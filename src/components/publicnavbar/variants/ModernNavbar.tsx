"use client";

// Modern (dark) header — layout_1. Markup moved verbatim from Navbar.tsx in
// Phase 1c; the only change is that state/handlers arrive via `nav`.

import Image from "next/image";
import Link from "next/link";
import { Menu, Search, ChevronDown, User, LogOut, Heart, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

export default function ModernNavbar({ nav }: { nav: NavbarController }) {
  const { isNavbarFixed } = nav;
  return (
    <>
      <LoginModal isOpen={nav.showLoginModal} onClose={() => nav.setShowLoginModal(false)} onLoginSuccess={nav.handleLoginSuccess} redirectPath={nav.loginRedirectPath} message={nav.loginRedirectPath ? "Please sign in to continue" : undefined} />
      {isNavbarFixed && <div className="h-28 md:h-36" />}

      <header data-fm-chrome="" className={`w-full bg-[var(--fm-accent-dark,#172B45)] text-white ${isNavbarFixed ? "fixed top-0 left-0 z-50 shadow-lg animate-in slide-in-from-top duration-300" : "relative"}`}>
        <div className="h-14 md:h-24 flex items-center">
          <Container bare width="standard" className="flex items-center justify-between">

            {/* Mobile */}
            <div className="flex items-center gap-2 md:hidden">
              <Button variant="ghost" size="sm" onClick={() => nav.setIsMobileMenuOpen(!nav.isMobileMenuOpen)} className="text-white p-1 h-7 w-7"><Menu size={16} /></Button>
              <Link href="/"><Image src="/navlogo/IMG_3794.PNG" alt="FinixMart Logo" width={90} height={36} className="w-auto" /></Link>
            </div>

            {/* Desktop Logo */}
            <div className="hidden md:flex">
              <Link href="/"><Image src="/navlogo/IMG_3794.PNG" alt="FinixMart Logo" width={300} height={300} className="w-auto" /></Link>
            </div>

            {/* Search */}
            <div ref={nav.searchContainerRef} className="hidden md:flex flex-1 max-w-3xl mx-2 lg:mx-4 relative">
              <div className="flex w-full items-center border border-gray-300 rounded-md bg-white overflow-hidden">
                <button ref={nav.categoryButtonRef} onClick={(e) => { e.stopPropagation(); nav.setIsCategoryMenuOpen(!nav.isCategoryMenuOpen); }} className="flex items-center justify-between px-3 bg-white text-gray-700 h-9 lg:h-10 min-w-[100px] hover:bg-gray-50 text-xs border-r border-gray-300">
                  <span>All Categories</span><ChevronDown className="h-3 w-3 ml-2 text-gray-600" />
                </button>
                <Input value={nav.search} onChange={nav.handleSearchChange} onKeyDown={nav.handleKeyPress} onFocus={() => nav.search.trim() && nav.setShowSuggestions(true)} onBlur={() => setTimeout(() => nav.setShowSuggestions(false), 150)} placeholder="Search for anything" className="h-9 lg:h-10 px-3 text-gray-700 flex-1 border-0 rounded-none text-xs focus-visible:ring-0 focus-visible:ring-offset-0" />
                <Button onClick={nav.handleSearchSubmit} className="bg-[var(--fm-accent,#2495E8)] hover:bg-[var(--fm-accent-hover,#1677C8)] h-9 lg:h-10 px-3 min-w-[40px] rounded-none border-0"><Search size={16} /></Button>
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

            {/* Right */}
            <div className="flex items-center gap-1 md:gap-2 lg:gap-3">
              {nav.isAuthenticated ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="link" className="text-white hidden sm:flex items-center gap-1 text-xs px-2">
                      <User size={14} /><span data-replay-mask className="max-w-[100px] truncate">{nav.getUserDisplayName()}</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuItem onClick={nav.handleUserDashboardClick} className="cursor-pointer"><User className="mr-2 h-4 w-4" /><span>Dashboard</span></DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={nav.handleLogout} className="cursor-pointer text-[var(--fm-danger-hover,#E05252)]"><LogOut className="mr-2 h-4 w-4" /><span>Logout</span></DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <>
                  <Link href="/vendorauth"><Button variant="link" className="text-white hidden sm:block text-xs">Become a Seller</Button></Link>
                  <Link href="/register"><Button variant="link" className="text-white hidden sm:block text-xs">Sign Up</Button></Link>
                  <Button variant="link" onClick={() => nav.setShowLoginModal(true)} className="text-white hidden sm:block text-xs">Sign in</Button>
                </>
              )}

              {/* Wishlist with badge */}
              <button onClick={nav.handleWishlistClick} className="relative flex items-center justify-center text-white w-8 h-8 hover:opacity-80">
                <Heart size={16} />
                <CountBadge count={nav.wishlistCount} />
              </button>

              {/* Cart with badge */}
              <button onClick={nav.handleCartClick} className="relative flex items-center justify-center text-white w-8 h-8 hover:opacity-80">
                <ShoppingBag size={16} />
                <CountBadge count={nav.cartCount} />
              </button>
            </div>
          </Container>
        </div>

        {/* Mobile Search */}
        <div className="md:hidden pb-2 bg-[var(--fm-accent-dark,#172B45)]">
          <Container bare width="standard">
            <div ref={nav.mobileSearchContainerRef} className="relative flex w-full gap-x-1">
              <Input value={nav.search} onChange={nav.handleSearchChange} onKeyDown={nav.handleKeyPress} onFocus={() => nav.search.trim() && nav.setShowSuggestions(true)} onBlur={() => setTimeout(() => nav.setShowSuggestions(false), 150)} placeholder="Search for anything" className="bg-white rounded-l-md border border-gray-300 text-gray-700 text-xs h-8 flex-1" />
              <Button onClick={nav.handleSearchSubmit} className="bg-[var(--fm-accent,#2495E8)] hover:bg-[var(--fm-accent-hover,#1677C8)] rounded-r-md px-2 h-8 min-w-[36px]"><Search size={14} /></Button>
              {nav.showSuggestions && (
                <SearchSuggestions query={nav.suggestionQuery} onSelect={nav.handleSuggestionSelect} onClose={() => nav.setShowSuggestions(false)} width={nav.mobileSearchContainerRef.current?.clientWidth} />
              )}
            </div>
          </Container>
        </div>
      </header>
    </>
  );
}
