"use client";

// All navbar state, queries and handlers in one place (Phase 1c extraction).
// The legacy variants receive this controller as props; their markup is
// unchanged, so with no published storefront theme the rendered output is
// exactly what Navbar.tsx produced before the split.

import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent, type RefObject } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { useGetCategoriesQuery } from "@/features/apiSlice";
import { useGetCartCountQuery, useGetWishlistCountQuery } from "@/features/cartWishApi";
import { useGetActiveThemeQuery } from "@/features/themeApi";
import { clearAuth } from "@/features/authSlice";
import type { RootState } from "@/store/store";
import { NAVBAR_STICKY_SCROLL_RATIO } from "@/lib/storefront-theme/plan";
import { useSsrActiveLayout } from "./ActiveLayoutContext";

export interface NavbarCategory {
  id: string;
  name: string;
  slug: string;
  parentId?: string | null;
  children?: NavbarCategory[];
  image?: string | null;
}

export interface NavbarController {
  pathname: string;
  user: RootState["auth"]["user"];
  isAuthenticated: boolean;
  isVendorAuth: boolean;
  activeLayoutType: string;

  search: string;
  handleSearchChange: (e: ChangeEvent<HTMLInputElement>) => void;
  handleSearchSubmit: () => void;
  handleKeyPress: (e: KeyboardEvent) => void;
  showSuggestions: boolean;
  setShowSuggestions: (open: boolean) => void;
  suggestionQuery: string;
  handleSuggestionSelect: (slug: string, name: string) => void;
  searchContainerRef: RefObject<HTMLDivElement | null>;
  mobileSearchContainerRef: RefObject<HTMLDivElement | null>;

  isNavbarFixed: boolean;
  isMobileMenuOpen: boolean;
  setIsMobileMenuOpen: (open: boolean) => void;
  isPopoverOpen: boolean;
  setIsPopoverOpen: (open: boolean) => void;
  popoverWidth: number;
  isCategoryMenuOpen: boolean;
  setIsCategoryMenuOpen: (open: boolean) => void;
  categoryButtonRef: RefObject<HTMLButtonElement | null>;
  categoryMenuRef: RefObject<HTMLDivElement | null>;
  handleCategoryClick: (slug: string) => void;

  showLoginModal: boolean;
  setShowLoginModal: (open: boolean) => void;
  loginRedirectPath: string;
  handleLoginSuccess: () => void;

  cartCount: number;
  wishlistCount: number;
  handleCartClick: () => void;
  handleWishlistClick: () => void;
  handleUserDashboardClick: () => void;
  handleLogout: () => void;
  getUserDisplayName: () => string;

  rootCategories: NavbarCategory[];
  allCategories: NavbarCategory[];
}

export function useNavbarState(): NavbarController {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useDispatch();

  const [search, setSearch] = useState("");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isNavbarFixed, setIsNavbarFixed] = useState(false);
  const [popoverWidth, setPopoverWidth] = useState(0);
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const [isCategoryMenuOpen, setIsCategoryMenuOpen] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginRedirectPath, setLoginRedirectPath] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestionQuery, setSuggestionQuery] = useState("");

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const mobileSearchContainerRef = useRef<HTMLDivElement>(null);
  const categoryButtonRef = useRef<HTMLButtonElement>(null);
  const categoryMenuRef = useRef<HTMLDivElement>(null);

  const { user } = useSelector((state: RootState) => state.auth);
  const isAuthenticated = !!user;
  const isVendorAuth = pathname === "/vendorauth";

  const ssrActiveLayout = useSsrActiveLayout();
  const { data: categoriesData } = useGetCategoriesQuery();
  const { data: activeThemeData } = useGetActiveThemeQuery();
  const activeLayoutType = activeThemeData?.data?.layoutType || ssrActiveLayout || "layout_1";

  const { data: cartCountData } = useGetCartCountQuery(undefined, {
    skip: !isAuthenticated,
  });
  const { data: wishlistCountData } = useGetWishlistCountQuery(undefined, {
    skip: !isAuthenticated,
  });

  const cartCount = cartCountData?.data?.totalItems ?? 0;
  const wishlistCount = wishlistCountData?.data?.count ?? 0;

  const rootCategories: NavbarCategory[] = categoriesData?.filter((c: NavbarCategory) => !c.parentId) || [];
  const allCategories: NavbarCategory[] = categoriesData || [];

  useEffect(() => {
    const t = setTimeout(() => setSuggestionQuery(search), 200);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const onScroll = () => setIsNavbarFixed(window.scrollY > window.innerHeight * NAVBAR_STICKY_SCROLL_RATIO);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (searchContainerRef.current) setPopoverWidth(searchContainerRef.current.clientWidth);
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        isCategoryMenuOpen &&
        !categoryButtonRef.current?.contains(e.target as Node) &&
        !categoryMenuRef.current?.contains(e.target as Node)
      ) setIsCategoryMenuOpen(false);
    };
    if (isCategoryMenuOpen) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [isCategoryMenuOpen]);

  const handleSearchChange = (e: ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    setShowSuggestions(true);
  };

  const handleCategoryClick = (slug: string) => {
    router.push(`/category/${slug}`);
    setIsPopoverOpen(false);
    setIsCategoryMenuOpen(false);
  };

  const handleSearchSubmit = () => {
    setShowSuggestions(false);
    if (!search.trim()) return;
    if (pathname === "/products") {
      const params = new URLSearchParams(searchParams.toString());
      params.set("search", search.trim());
      router.replace(`/products?${params.toString()}`, { scroll: false });
    } else {
      router.push(`/products?search=${encodeURIComponent(search.trim())}`);
    }
  };

  const handleKeyPress = (e: KeyboardEvent) => {
    if (e.key === "Enter") handleSearchSubmit();
    if (e.key === "Escape") setShowSuggestions(false);
  };

  const handleSuggestionSelect = (slug: string, name: string) => {
    setSearch(name);
    setShowSuggestions(false);
    handleCategoryClick(slug);
  };

  const handleLogout = () => { dispatch(clearAuth()); router.push("/"); };

  const handleCartClick = () => {
    if (isAuthenticated) router.push("/cart");
    else { setLoginRedirectPath("/cart"); setShowLoginModal(true); }
  };

  const handleWishlistClick = () => {
    if (isAuthenticated) router.push("/wishlist");
    else { setLoginRedirectPath("/wishlist"); setShowLoginModal(true); }
  };

  const handleUserDashboardClick = () => {
    if (user?.role === "CUSTOMER") router.push(`/user-dashboard?userid=${user.id}`);
    else if (user?.role === "VENDOR") router.push("/vendor-dashboard");
    else if (user?.role === "ADMIN") router.push("/admin-dashboard");
  };

  const handleLoginSuccess = () => {
    setShowLoginModal(false);
    if (loginRedirectPath) { router.push(loginRedirectPath); setLoginRedirectPath(""); }
  };

  const getUserDisplayName = () => user?.name || user?.email || "User";

  return {
    pathname,
    user,
    isAuthenticated,
    isVendorAuth,
    activeLayoutType,
    search,
    handleSearchChange,
    handleSearchSubmit,
    handleKeyPress,
    showSuggestions,
    setShowSuggestions,
    suggestionQuery,
    handleSuggestionSelect,
    searchContainerRef,
    mobileSearchContainerRef,
    isNavbarFixed,
    isMobileMenuOpen,
    setIsMobileMenuOpen,
    isPopoverOpen,
    setIsPopoverOpen,
    popoverWidth,
    isCategoryMenuOpen,
    setIsCategoryMenuOpen,
    categoryButtonRef,
    categoryMenuRef,
    handleCategoryClick,
    showLoginModal,
    setShowLoginModal,
    loginRedirectPath,
    handleLoginSuccess,
    cartCount,
    wishlistCount,
    handleCartClick,
    handleWishlistClick,
    handleUserDashboardClick,
    handleLogout,
    getUserDisplayName,
    rootCategories,
    allCategories,
  };
}
