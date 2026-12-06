"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  ChevronDown,
  ChevronUp,
  Compass,
  Grid2x2,
  Package,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
} from "lucide-react";
import { Container } from "../Container";
import HeroSlider from "./HomeSection";
import { useGetProductsQuery } from "@/features/productApi";
import { useGetSlidersQuery } from "@/features/sliderApi";
import type { ContainerWidth } from "@/lib/storefront-theme/model";
import type { Product as ProductType } from "@/types/product";

interface Category {
  id: string;
  name: string;
  slug?: string;
  image?: string;
  productCount?: number;
  children?: Category[];
}

interface Props {
  categories: Category[];
  onSelectCategory?: (categoryId: string) => void;
  selectedCategory?: string;
  heroNode?: React.ReactNode;
  containerWidth?: ContainerWidth;
}

interface ExtractedStore {
  id: string;
  storeName: string;
  avatar?: string | null;
  verified: boolean;
  productSamples: { id: string; name: string; image: string | null }[];
}

function categoryHref(cat: Pick<Category, "id" | "slug">): string {
  return `/category/${cat.slug || cat.id}`;
}

function firstProductImage(product: ProductType): string | null {
  const img = product.images?.[0] as { url?: string; imageUrl?: string } | undefined;
  if (img?.url) return img.url;
  if (img?.imageUrl) return img.imageUrl;
  const variantImg = product.variants?.[0]?.images?.[0] as { url?: string; imageUrl?: string } | undefined;
  return variantImg?.url ?? variantImg?.imageUrl ?? null;
}

export default function CategoryLayout3({
  categories = [],
  onSelectCategory,
  heroNode,
  containerWidth,
}: Props) {
  const [showAllDepts, setShowAllDepts] = useState(false);

  const { data: productsRes } = useGetProductsQuery({ page: 1, limit: 24 });
  const { data: sliders = [] } = useGetSlidersQuery({ type: "HOMEPAGE" });

  const products = useMemo(
    () => (Array.isArray(productsRes?.data) ? productsRes.data : []),
    [productsRes],
  );

  // Extract unique real vendor stores from live storefront products and sliders.
  // Never fabricates stores when the catalog/slider response contains none.
  const featuredStores = useMemo<ExtractedStore[]>(() => {
    const map = new Map<string, ExtractedStore>();

    for (const product of products) {
      const vendor = product.vendor;
      const vendorId = vendor?.id || product.vendorId;
      if (!vendorId || !vendor?.storeName) continue;

      const existing = map.get(vendorId) ?? {
        id: vendorId,
        storeName: vendor.storeName,
        avatar: (vendor as { avatar?: string | null }).avatar ?? null,
        verified: (vendor as { verificationStatus?: string }).verificationStatus === "VERIFIED",
        productSamples: [],
      };

      if (existing.productSamples.length < 3) {
        existing.productSamples.push({
          id: product.id,
          name: product.name,
          image: firstProductImage(product),
        });
      }

      map.set(vendorId, existing);
    }

    for (const slide of sliders) {
      if (!slide.vendor?.id || !slide.vendor?.storeName) continue;
      if (!map.has(slide.vendor.id)) {
        map.set(slide.vendor.id, {
          id: slide.vendor.id,
          storeName: slide.vendor.storeName,
          avatar: slide.vendor.avatar ?? null,
          verified: true,
          productSamples: [],
        });
      }
    }

    return Array.from(map.values()).slice(0, 4);
  }, [products, sliders]);

  // Real discounted / promotional deal products extracted from live catalog slice.
  const dealHighlights = useMemo(() => {
    return products
      .filter((product) => {
        const variant = product.variants?.[0];
        if (!variant) return false;
        return (
          (typeof variant.specialPrice === "number" && variant.specialPrice > 0 && variant.specialPrice < variant.price) ||
          (typeof variant.discount === "number" && variant.discount > 0) ||
          (Array.isArray(product.offerProducts) && product.offerProducts.length > 0)
        );
      })
      .slice(0, 3);
  }, [products]);

  const activeCategories = useMemo(
    () => categories.filter((c) => Boolean(c?.id && c?.name)),
    [categories],
  );

  const visibleDepartments = showAllDepts ? activeCategories : activeCategories.slice(0, 6);
  const effectiveWidth = containerWidth ?? "standard";

  return (
    <div className="w-full space-y-6 py-3 md:space-y-8 md:py-5" data-fm-layout3="marketplace-explorer">
      {/* 1. Marketplace Context Strip + Editorial Hero Stage */}
      <section aria-label="Marketplace spotlight" className="space-y-3">
        <Container bare width={effectiveWidth}>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 shadow-xs">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-tint px-2.5 py-1 text-[11px] font-semibold text-primary">
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                Marketplace Explorer
              </span>
              <span className="text-muted-foreground">
                Curated departments, verified sellers, and live collections
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
              {activeCategories.length > 0 && (
                <a
                  href="#marketplace-departments"
                  className="inline-flex items-center gap-1 text-foreground transition-colors hover:text-primary"
                >
                  <Grid2x2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  {activeCategories.length} Departments
                </a>
              )}
              {featuredStores.length > 0 && (
                <a
                  href="#marketplace-stores"
                  className="inline-flex items-center gap-1 text-foreground transition-colors hover:text-primary"
                >
                  <Store className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  {featuredStores.length}+ Active Stores
                </a>
              )}
              <Link
                href="/products"
                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
              >
                All Products
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </Container>

        {/* Hero banner container — responsive across 360px to 1440px */}
        <Container bare width={effectiveWidth}>
          <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
            {heroNode ?? <HeroSlider />}
          </div>
        </Container>

        {/* Secondary Marketplace Quick-Entry Strip (Real Catalog / Seller Routes & Live Deals) */}
        <Container bare width={effectiveWidth}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Link
              href="/products"
              className="group flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5 transition-all hover:border-primary/60 hover:shadow-sm"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary-tint text-primary">
                  <ShoppingBag className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground group-hover:text-primary">
                    Explore Marketplace Catalog
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {products.length > 0 ? `${products.length}+ curated items ready to ship` : "Browse multi-vendor inventory"}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
            </Link>

            <Link
              href={dealHighlights[0] ? `/products/${dealHighlights[0].slug || dealHighlights[0].id}` : "/products"}
              className="group flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5 transition-all hover:border-primary/60 hover:shadow-sm"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary-tint text-primary">
                  <Tag className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground group-hover:text-primary">
                    {dealHighlights.length > 0 ? "Featured Deal Pick" : "Special Value Finds"}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {dealHighlights[0]?.name ?? "Save across multi-seller markdowns"}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
            </Link>

            <Link
              href={featuredStores[0] ? `/store/${featuredStores[0].id}` : "/vendor-register"}
              className="group flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5 transition-all hover:border-primary/60 hover:shadow-sm sm:col-span-2 lg:col-span-1"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary-tint text-primary">
                  <Building2 className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground group-hover:text-primary">
                    {featuredStores[0] ? featuredStores[0].storeName : "Open a Seller Store"}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {featuredStores[0] ? "Visit featured verified storefront" : "Join verified multi-vendor sellers"}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
            </Link>
          </div>
        </Container>
      </section>

      {/* 2. Structured Department Bento Directory (Replaces old sidebar & mobile pill carousel) */}
      {activeCategories.length > 0 && (
        <section id="marketplace-departments" aria-label="Marketplace departments">
          <Container bare width={effectiveWidth}>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Departments
                </div>
                <h2 className="mt-0.5 text-lg font-bold tracking-tight text-foreground md:text-xl">
                  Shop by Department
                </h2>
              </div>
              {activeCategories.length > 6 && (
                <button
                  type="button"
                  onClick={() => setShowAllDepts((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary hover:text-primary"
                >
                  {showAllDepts ? (
                    <>
                      Show fewer
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      All {activeCategories.length} departments
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {visibleDepartments.map((dept) => {
                const subCategories = (dept.children ?? []).slice(0, 4);
                return (
                  <div
                    key={dept.id}
                    className="group flex flex-col justify-between rounded-xl border border-border bg-card p-4 transition-all hover:border-primary/50 hover:shadow-sm"
                  >
                    <div>
                      <div className="flex items-start gap-3">
                        <Link
                          href={categoryHref(dept)}
                          className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-border/70 bg-muted"
                        >
                          {dept.image ? (
                            <Image
                              src={dept.image}
                              alt={dept.name}
                              fill
                              unoptimized
                              className="object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          ) : (
                            <span className="flex h-full w-full items-center justify-center text-muted-foreground">
                              <Package className="h-6 w-6" aria-hidden="true" />
                            </span>
                          )}
                        </Link>

                        <div className="min-w-0 flex-1">
                          <Link
                            href={categoryHref(dept)}
                            onClick={() => onSelectCategory?.(dept.id)}
                            className="block truncate text-sm font-bold text-foreground transition-colors hover:text-primary md:text-base"
                          >
                            {dept.name}
                          </Link>
                          {typeof dept.productCount === "number" ? (
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {dept.productCount} {dept.productCount === 1 ? "product" : "products"}
                            </p>
                          ) : (
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {subCategories.length > 0
                                ? `${dept.children?.length ?? subCategories.length} subcategories`
                                : "Explore collection"}
                            </p>
                          )}
                        </div>
                      </div>

                      {subCategories.length > 0 && (
                        <ul className="mt-3.5 grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-border/70 pt-3">
                          {subCategories.map((sub) => (
                            <li key={sub.id} className="min-w-0">
                              <Link
                                href={categoryHref(sub)}
                                onClick={() => onSelectCategory?.(sub.id)}
                                className="block truncate text-xs text-muted-foreground transition-colors hover:text-primary"
                              >
                                {sub.name}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="mt-4 border-t border-border/60 pt-2.5">
                      <Link
                        href={categoryHref(dept)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                      >
                        Browse {dept.name}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </Container>
        </section>
      )}

      {/* 3. Featured Verified Vendor Stores (Real Live Catalog & Slider Vendors Only) */}
      {featuredStores.length > 0 && (
        <section id="marketplace-stores" aria-label="Featured vendor stores">
          <Container bare width={effectiveWidth}>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
                  <Store className="h-3.5 w-3.5" aria-hidden="true" />
                  Sellers
                </div>
                <h2 className="mt-0.5 text-lg font-bold tracking-tight text-foreground md:text-xl">
                  Popular Marketplace Stores
                </h2>
              </div>
              <Link
                href="/products"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline md:text-sm"
              >
                Explore store products
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {featuredStores.map((store) => (
                <Link
                  key={store.id}
                  href={`/store/${store.id}`}
                  className="group flex flex-col justify-between rounded-xl border border-border bg-card p-3.5 transition-all hover:border-primary/60 hover:shadow-sm"
                >
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted text-primary">
                        {store.avatar ? (
                          <Image
                            src={store.avatar}
                            alt={store.storeName}
                            fill
                            unoptimized
                            className="object-cover"
                          />
                        ) : (
                          <Store className="h-4 w-4" aria-hidden="true" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <h3 className="truncate text-sm font-bold text-foreground group-hover:text-primary">
                            {store.storeName}
                          </h3>
                          {store.verified && (
                            <BadgeCheck className="h-4 w-4 shrink-0 text-primary" aria-label="Verified store" />
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          {store.productSamples.length > 0
                            ? `${store.productSamples.length}+ featured items`
                            : "Official storefront"}
                        </p>
                      </div>
                    </div>

                    {store.productSamples.length > 0 && (
                      <div className="mt-3 grid grid-cols-3 gap-1.5">
                        {store.productSamples.map((sample) => (
                          <div
                            key={sample.id}
                            className="relative aspect-square overflow-hidden rounded-md border border-border/70 bg-muted"
                          >
                            {sample.image ? (
                              <Image
                                src={sample.image}
                                alt={sample.name}
                                fill
                                unoptimized
                                className="object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                            ) : (
                              <span className="flex h-full w-full items-center justify-center text-muted-foreground">
                                <Package className="h-4 w-4" aria-hidden="true" />
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary group-hover:underline">
                    Visit store
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          </Container>
        </section>
      )}
    </div>
  );
}
