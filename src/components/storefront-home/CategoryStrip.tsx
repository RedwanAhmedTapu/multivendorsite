// components/storefront-home/CategoryStrip.tsx
//
// Config-driven homepage category strip (Phase 2, Step C). Server component:
// categories come from the public API, no client JS. Four registry variants:
//   circles        — today's round image row
//   tiles          — square image tiles with names (and counts)
//   horizontal-nav — compact pill links
//   mosaic         — first category as a large card, the rest smaller
//
// Source: the category tree (already fetched by the page) or the live
// `featured` tag fetched here. Creating the strip with either source costs no
// extra client requests; product counts appear only when the API provides the
// additive `productCount` field.

import Image from "next/image";
import Link from "next/link";
import { Container } from "@/components/Container";
import { getFeaturedCategoriesServer } from "@/lib/api-utils";
import { sectionSpacingClass } from "@/lib/storefront-home/layout";
import {
  selectCategories,
  type ConfiguredCategoryStrip,
  type StorefrontCategory,
} from "@/lib/storefront-home/categories";
import { visibilityClass } from "@/lib/storefront-home/visibility";
import type { ContainerWidth, SectionSpacing } from "@/lib/storefront-theme/model";

function categoryHref(category: StorefrontCategory): string {
  return `/category/${category.slug || category.id}`;
}

function categoryImage(category: StorefrontCategory): string {
  return category.image || "/placeholder.png";
}

function CountLabel({ category, show }: { category: StorefrontCategory; show: boolean }) {
  if (!show || typeof category.productCount !== "number") return null;
  return (
    <span className="text-[10px] text-muted-foreground md:text-[11px]">
      {category.productCount} {category.productCount === 1 ? "item" : "items"}
    </span>
  );
}

function Header({ strip }: { strip: ConfiguredCategoryStrip }) {
  const title = strip.title?.trim();
  const subtitle = strip.subtitle?.trim();
  if (!title && !subtitle) return null;
  return (
    <div className="px-2 pb-1 pt-3 text-center">
      {title ? <h2 className="text-base font-semibold text-foreground md:text-lg">{title}</h2> : null}
      {subtitle ? <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p> : null}
    </div>
  );
}

function CirclesBody({ strip, items }: { strip: ConfiguredCategoryStrip; items: StorefrontCategory[] }) {
  return (
    <div className="overflow-x-auto overflow-y-hidden scrollbar-hide">
      {/* justify-between: when the items fit, they spread evenly across the
          full container width; when they overflow, there is no free space so
          they keep their natural widths (min-w-max) and the row scrolls
          horizontally with the scrollbar hidden. */}
      <div className="flex min-w-full items-start justify-between gap-5 px-2 py-2">
        {items.map((category) => (
          <Link
            key={category.id}
            href={categoryHref(category)}
            className="group flex min-w-max flex-col items-center text-center"
          >
            <span className="relative block h-16 w-16 overflow-hidden rounded-full border-2 border-transparent bg-muted transition-all duration-300 group-hover:-translate-y-1 group-hover:border-primary group-hover:shadow-lg group-hover:shadow-primary/20 md:h-20 md:w-20">
              <Image
                src={categoryImage(category)}
                alt={category.name}
                width={80}
                height={80}
                className="h-full w-full object-cover"
              />
            </span>
            <span className="mt-2 line-clamp-2 min-h-[2.5rem] max-w-[5.5rem] text-xs text-foreground transition-colors group-hover:text-primary md:text-sm">
              {category.name}
            </span>
            <CountLabel category={category} show={strip.showProductCount} />
          </Link>
        ))}
      </div>
    </div>
  );
}

function TilesBody({ strip, items }: { strip: ConfiguredCategoryStrip; items: StorefrontCategory[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 px-2 py-3 sm:grid-cols-3 md:grid-cols-4">
      {items.map((category) => (
        <Link
          key={category.id}
          href={categoryHref(category)}
          className="group rounded-lg border border-slate-200 bg-white p-2.5 text-center transition-colors hover:border-primary/40 hover:shadow-sm"
        >
          <span className="relative mx-auto block aspect-square w-full overflow-hidden rounded-md bg-muted">
            <Image
              src={categoryImage(category)}
              alt={category.name}
              fill
              sizes="(max-width: 640px) 40vw, (max-width: 1024px) 25vw, 15vw"
              className="object-cover transition-transform duration-300 group-hover:scale-105"
            />
          </span>
          <span className="mt-2 block truncate text-xs font-medium text-foreground group-hover:text-primary md:text-sm">
            {category.name}
          </span>
          <CountLabel category={category} show={strip.showProductCount} />
        </Link>
      ))}
    </div>
  );
}

function HorizontalNavBody({ strip, items }: { strip: ConfiguredCategoryStrip; items: StorefrontCategory[] }) {
  return (
    <div className="flex flex-wrap items-center gap-2 px-2 py-3">
      {items.map((category) => (
        <Link
          key={category.id}
          href={categoryHref(category)}
          className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-foreground transition-colors hover:border-primary hover:text-primary md:text-sm"
        >
          <span className="relative block h-6 w-6 overflow-hidden rounded-full bg-muted">
            <Image src={categoryImage(category)} alt="" width={24} height={24} className="h-full w-full object-cover" />
          </span>
          <span className="truncate">{category.name}</span>
          <CountLabel category={category} show={strip.showProductCount} />
        </Link>
      ))}
    </div>
  );
}

function MosaicBody({ strip, items }: { strip: ConfiguredCategoryStrip; items: StorefrontCategory[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 px-2 py-3 md:grid-cols-4">
      {items.map((category, index) => (
        <Link
          key={category.id}
          href={categoryHref(category)}
          className={`group relative block overflow-hidden rounded-lg bg-muted ${
            index === 0 ? "col-span-2 row-span-2" : ""
          }`}
        >
          <span className={`relative block w-full ${index === 0 ? "aspect-square" : "aspect-[4/3]"}`}>
            <Image
              src={categoryImage(category)}
              alt={category.name}
              fill
              sizes={index === 0 ? "(max-width: 768px) 100vw, 50vw" : "(max-width: 768px) 50vw, 25vw"}
              className="object-cover transition-transform duration-300 group-hover:scale-105"
            />
          </span>
          <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-foreground/60 to-transparent p-2">
            <span className="block truncate text-xs font-medium text-white md:text-sm">{category.name}</span>
            {strip.showProductCount && typeof category.productCount === "number" ? (
              <span className="block text-[10px] text-white/80">
                {category.productCount} {category.productCount === 1 ? "item" : "items"}
              </span>
            ) : null}
          </span>
        </Link>
      ))}
    </div>
  );
}

/** Pure view: categories are already resolved (server page or preview data). */
export function CategoryStripView({
  strip,
  categories,
  containerWidth,
  spacing,
}: {
  strip: ConfiguredCategoryStrip;
  categories: StorefrontCategory[] | null | undefined;
  /** Published-theme width; omitted keeps the legacy container. */
  containerWidth?: ContainerWidth;
  /** Published-theme vertical rhythm; omitted keeps today's padding. */
  spacing?: SectionSpacing;
}) {
  const items = selectCategories(categories, strip);
  const wrapper = visibilityClass(strip.visibility, "block");
  const containerClass = containerWidth ? "rounded-sm" : "rounded-sm px-3 py-1 sm:px-0";

  if (items.length === 0) {
    return (
      <section aria-label="Shop by category" data-fm-category-strip={strip.variant} className={wrapper || undefined}>
        <Container width={containerWidth} className={containerWidth ? undefined : "px-3 py-3 sm:px-0"}>
          <p className="text-sm text-muted-foreground">No categories available.</p>
        </Container>
      </section>
    );
  }

  const body = (
    <>
      <Header strip={strip} />
      {strip.variant === "tiles" ? (
        <TilesBody strip={strip} items={items} />
      ) : strip.variant === "horizontal-nav" ? (
        <HorizontalNavBody strip={strip} items={items} />
      ) : strip.variant === "mosaic" ? (
        <MosaicBody strip={strip} items={items} />
      ) : (
        <CirclesBody strip={strip} items={items} />
      )}
    </>
  );

  return (
    <section aria-label="Shop by category" data-fm-category-strip={strip.variant} className={wrapper || undefined}>
      <Container width={containerWidth} className={containerClass}>
        {spacing ? <div className={sectionSpacingClass(spacing)}>{body}</div> : body}
      </Container>
    </section>
  );
}

export default async function ConfiguredCategoryStrip({
  strip,
  categories,
  containerWidth,
  spacing,
}: {
  strip: ConfiguredCategoryStrip;
  categories: StorefrontCategory[];
  containerWidth?: ContainerWidth;
  spacing?: SectionSpacing;
}) {
  const source = strip.source === "featured" ? await getFeaturedCategoriesServer() : categories;
  return <CategoryStripView strip={strip} categories={source} containerWidth={containerWidth} spacing={spacing} />;
}
