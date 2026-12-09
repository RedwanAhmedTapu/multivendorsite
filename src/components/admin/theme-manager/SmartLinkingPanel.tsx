"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Building2,
  Check,
  Copy,
  FileText,
  FolderTree,
  Globe,
  Info,
  Link2,
  Loader2,
  Megaphone,
  Package,
  Plus,
  Search,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useGetCategoriesQuery } from "@/features/apiSlice";
import { useListCampaignsQuery } from "@/features/campaignPageApi";
import { useGetProductsQuery, useSearchProductsQuery } from "@/features/productApi";
import { useGetStorefrontNavSuggestionsQuery, type NavSuggestion } from "@/features/themeApi";
import { useGetVendorsQuery } from "@/features/vendorManageApi";
import { analyzeNavBudget } from "@/lib/storefront-theme/nav-budget";
import type { NavItem } from "@/lib/storefront-theme/model";
import { CARD, INPUT } from "./theme-editor-ui";

export type SmartLinkGroup =
  | "all"
  | "categories"
  | "products"
  | "brands"
  | "stores"
  | "campaigns"
  | "pages"
  | "custom";

export interface SmartLinkDestination {
  id: string;
  group: Exclude<SmartLinkGroup, "all" | "custom">;
  kind: NavItem["kind"];
  label: string;
  href: string;
  meta: string | null;
  productCount: number | null;
  parentId?: string | null;
}

export interface SmartLinkTarget {
  id: string;
  label: string;
  currentLabel?: string;
  currentHref?: string | null;
  supportsNavKind?: boolean;
}

const VALID_HREF_RE =
  /^(?:\/(?!\/)[^\s<>"']*|#[^\s<>"']*|https:\/\/[^\s<>"']+|mailto:[^\s<>"']+|tel:[+0-9 ()-]{3,24})$/;
const MAX_HREF_LEN = 500;

export function validateSmartLinkHref(raw: string): { ok: true; href: string } | { ok: false; error: string } {
  const href = raw.trim();
  if (!href) return { ok: false, error: "Enter a destination path or URL." };
  if (href.length > MAX_HREF_LEN) return { ok: false, error: `Link must be at most ${MAX_HREF_LEN} characters.` };
  if (!VALID_HREF_RE.test(href)) {
    return { ok: false, error: "Use /relative-path, #anchor, https://..., mailto:..., or tel:..." };
  }
  return { ok: true, href };
}

const EXTRA_PUBLIC_PAGES: { label: string; href: string; meta: string }[] = [
  { label: "Homepage", href: "/", meta: "Main storefront home" },
  { label: "All Products", href: "/products", meta: "Full searchable catalog" },
  { label: "Wishlist", href: "/wishlist", meta: "Saved items" },
  { label: "Cart", href: "/cart", meta: "Shopping cart" },
  { label: "Track Order", href: "/track", meta: "Public order tracking" },
  { label: "About FinixMart", href: "/about", meta: "Marketplace overview" },
  { label: "Help Center", href: "/help-center", meta: "Customer support" },
  { label: "Terms & Conditions", href: "/terms-condition", meta: "Storefront policy" },
  { label: "Vendor Sign In", href: "/vendorauth", meta: "Seller portal login" },
  { label: "Become a Seller", href: "/vendor-register", meta: "Vendor onboarding" },
];

interface CategoryTreeNode {
  id: string;
  name: string;
  slug?: string;
  productCount?: number;
  children?: CategoryTreeNode[];
}

function flattenCategoryTree(
  nodes: CategoryTreeNode[],
  countsById: Map<string, number>,
  parentName: string | null = null,
  rootParentId: string | null = null,
): SmartLinkDestination[] {
  const out: SmartLinkDestination[] = [];
  for (const node of nodes) {
    if (!node?.id || !node?.name) continue;
    const href = `/category/${node.slug || node.id}`;
    const resolvedParentId = rootParentId ?? node.id;
    const count = countsById.get(node.id) ?? (typeof node.productCount === "number" ? node.productCount : null);
    out.push({
      id: `cat:${node.id}`,
      group: "categories",
      kind: "category",
      label: node.name,
      href,
      meta: parentName ? `${parentName} › Subcategory` : "Department category",
      productCount: count,
      parentId: resolvedParentId,
    });
    if (Array.isArray(node.children) && node.children.length > 0) {
      out.push(
        ...flattenCategoryTree(
          node.children,
          countsById,
          parentName ? `${parentName} › ${node.name}` : node.name,
          resolvedParentId,
        ),
      );
    }
  }
  return out;
}

const TABS: { id: SmartLinkGroup; label: string }[] = [
  { id: "all", label: "All" },
  { id: "categories", label: "Categories" },
  { id: "products", label: "Products" },
  { id: "stores", label: "Stores" },
  { id: "campaigns", label: "Campaigns" },
  { id: "brands", label: "Brands" },
  { id: "pages", label: "Pages" },
  { id: "custom", label: "Custom URL" },
];

const GROUP_BADGE: Record<Exclude<SmartLinkGroup, "all" | "custom">, { label: string; Icon: typeof Tag }> = {
  categories: { label: "Category", Icon: FolderTree },
  products: { label: "Product", Icon: Package },
  brands: { label: "Brand", Icon: Tag },
  stores: { label: "Store", Icon: Building2 },
  campaigns: { label: "Campaign", Icon: Megaphone },
  pages: { label: "Page", Icon: FileText },
};

export default function SmartLinkingPanel({
  mode = "navigation",
  targets = [],
  activeTargetId = null,
  onSelectTarget,
  onApplyToTarget,
  onAddNavItems,
  addDisabled = false,
  className = "",
  onClose,
}: {
  mode?: "navigation" | "field";
  targets?: SmartLinkTarget[];
  activeTargetId?: string | null;
  onSelectTarget?: (targetId: string | null) => void;
  onApplyToTarget?: (dest: { label: string; href: string; kind: NavItem["kind"] }) => void;
  onAddNavItems?: (suggestions: NavSuggestion[]) => void;
  addDisabled?: boolean;
  className?: string;
  /** When provided (e.g. inside a drawer), renders a close button in the header. */
  onClose?: () => void;
}) {
  const [group, setGroup] = useState<SmartLinkGroup>("all");
  const [search, setSearch] = useState("");
  const [selectedParentCat, setSelectedParentCat] = useState<string>("all");
  const [pickedForAdd, setPickedForAdd] = useState<Record<string, NavSuggestion>>({});
  const [customHref, setCustomHref] = useState("");
  const [customLabel, setCustomLabel] = useState("");
  const [copiedHref, setCopiedHref] = useState<string | null>(null);

  const trimmed = search.trim();
  const needle = trimmed.toLowerCase();

  // Live backend queries (all existing APIs; read-only in this panel)
  const navQuery = useGetStorefrontNavSuggestionsQuery();
  const catQuery = useGetCategoriesQuery();
  const productsListQuery = useGetProductsQuery({ page: 1, limit: 15 });
  const productSearchQuery = useSearchProductsQuery({ q: trimmed }, { skip: trimmed.length < 2 });
  const vendorsQuery = useGetVendorsQuery({ status: "ACTIVE", limit: 25, ...(trimmed ? { search: trimmed } : {}) });
  const campaignsQuery = useListCampaignsQuery();

  const activeTarget = useMemo(
    () => targets.find((t) => t.id === activeTargetId) ?? null,
    [targets, activeTargetId],
  );

  // Build unified catalog of live destinations
  const categoryParents = useMemo(
    () => (Array.isArray(catQuery.data) ? (catQuery.data as CategoryTreeNode[]) : []),
    [catQuery.data],
  );

  const allDestinations = useMemo<SmartLinkDestination[]>(() => {
    const countsById = new Map<string, number>();
    for (const c of navQuery.data?.data?.categories ?? []) {
      const id = c.id.replace(/^cat:/, "");
      if (typeof c.productCount === "number") countsById.set(id, c.productCount);
    }

    const categories: SmartLinkDestination[] = categoryParents.length > 0
      ? flattenCategoryTree(categoryParents, countsById)
      : (navQuery.data?.data?.categories ?? []).map((c) => ({
          id: c.id,
          group: "categories",
          kind: "category",
          label: c.label,
          href: c.href,
          meta: c.meta,
          productCount: c.productCount,
        }));

    const brands: SmartLinkDestination[] = (navQuery.data?.data?.brands ?? []).map((b) => ({
      id: b.id,
      group: "brands",
      kind: "brand",
      label: b.label,
      href: b.href,
      meta: b.meta ?? "Brand filter (/products?brands=…)",
      productCount: b.productCount,
    }));

    const pageMap = new Map<string, SmartLinkDestination>();
    for (const p of navQuery.data?.data?.pages ?? []) {
      pageMap.set(p.href, {
        id: p.id,
        group: "pages",
        kind: "page",
        label: p.label,
        href: p.href,
        meta: p.meta ?? "Storefront page",
        productCount: p.productCount,
      });
    }
    for (const p of EXTRA_PUBLIC_PAGES) {
      if (!pageMap.has(p.href)) {
        pageMap.set(p.href, {
          id: `page:${p.href}`,
          group: "pages",
          kind: "page",
          label: p.label,
          href: p.href,
          meta: p.meta,
          productCount: null,
        });
      }
    }
    const pages = Array.from(pageMap.values());

    const rawProducts = trimmed.length >= 2
      ? Array.isArray(productSearchQuery.data)
        ? productSearchQuery.data
        : ((productSearchQuery.data as { data?: typeof productsListQuery.data } | undefined)?.data as
            | NonNullable<typeof productsListQuery.data>["data"]
            | undefined) ?? []
      : productsListQuery.data?.data ?? [];

    const products: SmartLinkDestination[] = rawProducts.slice(0, 15).map((p) => ({
      id: `prod:${p.id}`,
      group: "products",
      kind: "page",
      label: p.name,
      href: `/products/${p.slug || p.id}`,
      meta: p.vendor?.storeName ? `Product · ${p.vendor.storeName}` : "Product detail",
      productCount: null,
    }));

    const vendors = vendorsQuery.data?.data ?? [];
    const stores: SmartLinkDestination[] = vendors.map((v) => ({
      id: `store:${v.id}`,
      group: "stores",
      kind: "page",
      label: v.storeName,
      href: `/store/${v.id}`,
      meta: v.verificationStatus === "VERIFIED" ? "Verified seller storefront" : "Active seller storefront",
      productCount: typeof v._count?.products === "number" ? v._count.products : null,
    }));

    const campaignsRaw = campaignsQuery.data ?? [];
    const sortedCampaigns = [...campaignsRaw].sort((a, b) => {
      if (a.status === "PUBLISHED" && b.status !== "PUBLISHED") return -1;
      if (b.status === "PUBLISHED" && a.status !== "PUBLISHED") return 1;
      return 0;
    });
    const campaigns: SmartLinkDestination[] = sortedCampaigns.map((c) => ({
      id: `camp:${c.id}`,
      group: "campaigns",
      kind: "page",
      label: c.heroTitle?.trim() || c.title,
      href: `/campaign/${c.slug}`,
      meta: c.status === "PUBLISHED" ? "Published campaign" : `Campaign (${c.status.toLowerCase()})`,
      productCount: null,
    }));

    return [...categories, ...products, ...stores, ...campaigns, ...brands, ...pages];
  }, [
    categoryParents,
    navQuery.data,
    productsListQuery.data,
    productSearchQuery.data,
    vendorsQuery.data,
    campaignsQuery.data,
    trimmed.length,
  ]);

  // Contextual quick picks derived from the active target label/href (if selected)
  const contextualPicks = useMemo(() => {
    if (!activeTarget?.currentLabel) return [];
    const tokens = activeTarget.currentLabel
      .toLowerCase()
      .split(/[\s/&,-]+/)
      .filter((t) => t.length >= 3);
    if (!tokens.length) return [];
    return allDestinations
      .filter((d) => {
        const hay = `${d.label} ${d.href}`.toLowerCase();
        return tokens.some((tok) => hay.includes(tok));
      })
      .slice(0, 3);
  }, [activeTarget, allDestinations]);

  const filteredItems = useMemo(() => {
    return allDestinations.filter((item) => {
      if (group !== "all" && group !== "custom" && item.group !== group) return false;
      if (
        group === "categories" &&
        selectedParentCat !== "all" &&
        item.parentId !== selectedParentCat
      ) {
        return false;
      }
      if (!needle) return true;
      return (
        item.label.toLowerCase().includes(needle) ||
        item.href.toLowerCase().includes(needle) ||
        (item.meta?.toLowerCase().includes(needle) ?? false)
      );
    });
  }, [allDestinations, group, needle, selectedParentCat]);

  const pickedList = Object.values(pickedForAdd);
  const budgetWarnings = useMemo(() => analyzeNavBudget(pickedList.map((s) => s.label)), [pickedList]);

  const customValidation = useMemo(
    () => (customHref.trim() ? validateSmartLinkHref(customHref) : null),
    [customHref],
  );

  const isTargetApplyMode = Boolean(activeTarget && onApplyToTarget);
  const showOfferRouteHint = needle.includes("offer") || needle.includes("deal") || group === "pages";

  const copyHref = async (href: string) => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(href);
        setCopiedHref(href);
        toast.success(`Copied ${href}`);
        setTimeout(() => setCopiedHref((cur) => (cur === href ? null : cur)), 1800);
      }
    } catch {
      toast.error("Could not copy URL to clipboard.");
    }
  };

  const applyDestination = (dest: { label: string; href: string; kind: NavItem["kind"] }) => {
    if (isTargetApplyMode && onApplyToTarget) {
      onApplyToTarget(dest);
      toast.success(`Linked to "${activeTarget?.label}"`);
      return;
    }
    if (onAddNavItems) {
      const idSlug = dest.href.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "link";
      onAddNavItems([
        {
          id: `smart-${idSlug}`,
          kind: dest.kind === "brand" ? "brand" : dest.kind === "category" ? "category" : "page",
          label: dest.label,
          href: dest.href,
          productCount: null,
          meta: null,
        },
      ]);
      toast.success(`Added "${dest.label}" to navigation.`);
    }
  };

  const toggleMultiPick = (item: SmartLinkDestination) => {
    setPickedForAdd((prev) => {
      const next = { ...prev };
      if (next[item.id]) delete next[item.id];
      else {
        next[item.id] = {
          id: item.id,
          kind: item.kind === "brand" ? "brand" : item.kind === "category" ? "category" : "page",
          label: item.label,
          href: item.href,
          productCount: item.productCount,
          meta: item.meta,
        };
      }
      return next;
    });
  };

  const addSelectedToNav = () => {
    if (!pickedList.length || !onAddNavItems) return;
    onAddNavItems(pickedList);
    setPickedForAdd({});
    toast.success(`${pickedList.length} destination${pickedList.length === 1 ? "" : "s"} added to navigation.`);
  };

  const loadingAny =
    navQuery.isLoading || catQuery.isLoading || productsListQuery.isLoading || productSearchQuery.isFetching;

  return (
    <section
      className={`${CARD} overflow-hidden`}
      aria-label="Smart linking panel"
      data-testid="smart-linking-panel"
    >
      {/* Header */}
      <header className="border-b border-slate-200 bg-slate-50/70 px-3.5 py-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="flex items-center gap-1.5 text-[13px] font-semibold text-slate-900">
              <Link2 className="h-4 w-4 text-primary" aria-hidden="true" />
              Smart Linking
            </h2>
            <p className="mt-0.5 text-[11px] leading-4 text-slate-500">
              {isTargetApplyMode
                ? "Pick any live storefront destination to apply directly to the selected link."
                : mode === "navigation"
                  ? "Browse live destinations to add directly to navigation, or select any link field on the left."
                  : "Pick a Trust Item below or copy any verified storefront route."}
            </p>
          </div>
          <span className="flex shrink-0 items-center gap-1.5">
            <span className="rounded-full border border-border-strong bg-primary-tint px-2 py-0.5 text-[10px] font-semibold text-primary">
              Live data
            </span>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close smart linking panel"
                title="Close"
                className="grid h-6 w-6 place-items-center rounded border border-slate-200 bg-white text-slate-500 transition-colors hover:border-slate-300 hover:text-slate-800"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </span>
        </div>

        {/* Active Target Selector */}
        {targets.length > 0 && (
          <div className="mt-2.5 rounded-lg border border-slate-200 bg-white p-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="smart-linking-target-select"
                className="text-[10px] font-semibold uppercase tracking-wide text-slate-500"
              >
                {activeTarget ? "Applying to field" : "Link destination target"}
              </label>
              {activeTarget && onSelectTarget && (
                <button
                  type="button"
                  onClick={() => onSelectTarget(null)}
                  className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-500 hover:text-slate-800"
                >
                  <X className="h-3 w-3" aria-hidden="true" /> Clear target
                </button>
              )}
            </div>
            <select
              id="smart-linking-target-select"
              value={activeTarget?.id ?? ""}
              onChange={(e) => onSelectTarget?.(e.target.value || null)}
              className="mt-1 h-8 w-full rounded border border-slate-200 bg-slate-50/70 px-2 text-[11px] font-medium text-slate-800 focus:border-primary focus:bg-white focus:outline-none"
            >
              <option value="">
                {mode === "navigation" ? "+ Add as new top-level navigation item" : "Choose a trust item to link…"}
              </option>
              {targets.map((target) => (
                <option key={target.id} value={target.id}>
                  {target.label}
                  {target.currentHref ? ` (${target.currentHref})` : " (no link)"}
                </option>
              ))}
            </select>
          </div>
        )}
      </header>

      <div className="space-y-3 p-3.5">
        {/* Contextual matches for the currently selected target */}
        {contextualPicks.length > 0 && (
          <div className="rounded-lg border border-border-strong bg-primary-tint/55 p-2.5">
            <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-primary-hover">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Suggested for “{activeTarget?.currentLabel}”
            </p>
            <div className="mt-1.5 space-y-1">
              {contextualPicks.map((item) => (
                <div
                  key={`ctx-${item.id}`}
                  className="flex items-center justify-between gap-2 rounded bg-white/95 px-2 py-1.5 text-[11px] ring-1 ring-border-strong"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-800">{item.label}</p>
                    <p className="truncate text-[10px] text-slate-400">{item.href}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => applyDestination(item)}
                    className="shrink-0 rounded bg-primary px-2 py-1 text-[10px] font-semibold text-white hover:bg-primary-hover"
                  >
                    Apply
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Search + Tabs */}
        <div className="space-y-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search category, product, store, campaign…"
              aria-label="Search storefront link destinations"
              className="h-8 w-full rounded-md border border-slate-300 bg-white pl-8 pr-2.5 text-[12px] text-slate-800 placeholder:text-slate-400 focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1" role="tablist" aria-label="Destination types">
            {TABS.map((tab) => {
              const active = group === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setGroup(tab.id)}
                  className={`rounded-md border px-2 py-1 text-[10.5px] font-semibold transition-colors ${
                    active
                      ? "border-primary bg-primary-tint text-primary"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Category Parent -> Subcategory Filter */}
        {group === "categories" && categoryParents.length > 0 && (
          <div className="flex items-center gap-1.5">
            <label htmlFor="smart-linking-cat-parent" className="text-[10px] font-semibold text-slate-500">
              Parent:
            </label>
            <select
              id="smart-linking-cat-parent"
              value={selectedParentCat}
              onChange={(e) => setSelectedParentCat(e.target.value)}
              className="h-7 flex-1 rounded border border-slate-200 bg-slate-50 px-2 text-[11px] text-slate-700"
            >
              <option value="all">All departments & subcategories</option>
              {categoryParents.map((parent) => (
                <option key={parent.id} value={parent.id}>
                  {parent.name}
                  {parent.children?.length ? ` (${parent.children.length} sub)` : ""}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Custom URL Builder */}
        {group === "custom" ? (
          <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-800">
              <Globe className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Custom URL or Path
            </p>
            <div>
              <label className="block text-[10px] font-medium text-slate-500">Link label (optional when updating existing target)</label>
              <input
                className={`${INPUT} mt-1`}
                value={customLabel}
                onChange={(e) => setCustomLabel(e.target.value)}
                placeholder="Summer Deals"
              />
            </div>
            <div>
              <label className="block text-[10px] font-medium text-slate-500">Destination path or URL</label>
              <input
                className={`${INPUT} mt-1`}
                value={customHref}
                onChange={(e) => setCustomHref(e.target.value)}
                placeholder="/products?availability=in_stock or https://..."
              />
              {customValidation && !customValidation.ok && (
                <p className="mt-1 text-[10px] font-medium text-rose-600">{customValidation.error}</p>
              )}
              {customValidation?.ok && (
                <p className="mt-1 text-[10px] font-medium text-[#12805A]">Valid destination format</p>
              )}
            </div>
            <button
              type="button"
              disabled={!customValidation?.ok || (!isTargetApplyMode && !customLabel.trim())}
              onClick={() => {
                if (!customValidation?.ok) return;
                applyDestination({
                  label: customLabel.trim() || activeTarget?.currentLabel || customValidation.href,
                  href: customValidation.href,
                  kind: "page",
                });
                setCustomHref("");
                setCustomLabel("");
              }}
              className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-[11px] font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {isTargetApplyMode ? "Apply custom link" : "Add custom navigation link"}
            </button>
          </div>
        ) : (
          <>
            {group === "brands" && (
              <p className="flex items-start gap-1.5 rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[10.5px] leading-4 text-slate-600">
                <Info className="mt-0.5 h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
                Brands link cleanly to filtered catalog URLs (<code>/products?brands=…</code>); only approved brands with active inventory appear.
              </p>
            )}

            {showOfferRouteHint && (
              <p className="flex items-start gap-1.5 rounded border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-[10.5px] leading-4 text-amber-800">
                <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                Storefront promotions use published Campaign pages (<code>/campaign/:slug</code>) or the catalog (<code>/products</code>); there is no standalone public <code>/offers</code> route.
              </p>
            )}

            {/* Results list */}
            <div className="max-h-[360px] divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 bg-white">
              {loadingAny && filteredItems.length === 0 ? (
                <div className="flex items-center gap-2 px-3 py-6 text-[11px] text-slate-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" aria-hidden="true" />
                  Loading live storefront destinations…
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="px-3 py-6 text-center text-[11px] text-slate-500">
                  {trimmed
                    ? `No live destinations match “${trimmed}”. Try Custom URL or another filter.`
                    : "No destinations available in this category right now."}
                </div>
              ) : (
                filteredItems.slice(0, 60).map((item) => {
                  const badge = GROUP_BADGE[item.group];
                  const Icon = badge.Icon;
                  const isChecked = Boolean(pickedForAdd[item.id]);
                  const showMultiCheckbox = !isTargetApplyMode && mode === "navigation" && Boolean(onAddNavItems);

                  return (
                    <div
                      key={item.id}
                      className="flex items-center gap-2 px-2.5 py-2 text-[11px] transition-colors hover:bg-slate-50"
                    >
                      {showMultiCheckbox && (
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleMultiPick(item)}
                          aria-label={`Select ${item.label}`}
                          className="h-3.5 w-3.5 shrink-0 rounded border-slate-300 accent-primary"
                        />
                      )}

                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded bg-slate-100 text-slate-500">
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate font-semibold text-slate-800">{item.label}</p>
                          <span className="shrink-0 rounded border border-slate-200 bg-slate-50 px-1 py-0.2 text-[9px] font-semibold text-slate-500">
                            {badge.label}
                          </span>
                        </div>
                        <p className="truncate text-[10px] text-slate-400">
                          {item.href}
                          {item.meta ? ` · ${item.meta}` : ""}
                          {item.productCount !== null ? ` · ${item.productCount} items` : ""}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => copyHref(item.href)}
                          title={`Copy ${item.href}`}
                          aria-label={`Copy ${item.href}`}
                          className="inline-flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-800"
                        >
                          {copiedHref === item.href ? (
                            <Check className="h-3 w-3 text-[#12805A]" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3 w-3" aria-hidden="true" />
                          )}
                        </button>

                        {(isTargetApplyMode || (mode === "navigation" && onAddNavItems)) && (
                          <button
                            type="button"
                            disabled={!isTargetApplyMode && addDisabled}
                            onClick={() => applyDestination(item)}
                            className="inline-flex h-6 items-center rounded border border-border-strong bg-primary-tint px-2 text-[10px] font-semibold text-primary transition-colors hover:bg-primary hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            {isTargetApplyMode ? "Apply" : "Add"}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Bulk Add footer for Header Navigation mode */}
            {!isTargetApplyMode && mode === "navigation" && pickedList.length > 0 && onAddNavItems && (
              <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                {budgetWarnings.some((b) => b.warnings.length > 0) && (
                  <p className="flex items-start gap-1 text-[10px] text-amber-700">
                    <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                    Selected labels may wrap on compact tablet widths — keep labels concise.
                  </p>
                )}
                <button
                  type="button"
                  disabled={addDisabled}
                  onClick={addSelectedToNav}
                  className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-[11px] font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add {pickedList.length} selected link{pickedList.length === 1 ? "" : "s"} to navigation
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
