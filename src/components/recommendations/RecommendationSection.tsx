"use client";

// components/recommendations/RecommendationSection.tsx
//
// Storefront recommendation strip driven entirely by the admin configuration
// (Product → Product Recommendations). One call to
// GET /products/recommendations returns the heading plus the priority-merged,
// deduplicated product list — the backend already applied source order,
// exclusions (cart contents / viewed product) and the max-items cap.
//
// Renders nothing when the section is disabled, the request fails, or no
// eligible products remain.

import { SharedProductCard } from "@/components/product/card/SharedProductCard";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetRecommendationsQuery } from "@/features/productapi/commonProductApi";

export function RecommendationSection({
  page,
  productId,
  excludeIds,
}: {
  page: "product" | "cart" | "checkout";
  /** Single-product context — enables related/similar sources. */
  productId?: string;
  /** Product ids to hide (cart contents). Joined into the `exclude` param. */
  excludeIds?: string[];
}) {
  const exclude = excludeIds && excludeIds.length > 0 ? excludeIds.join(",") : undefined;
  const { data, isLoading, isError } = useGetRecommendationsQuery({
    page,
    ...(productId ? { productId } : {}),
    ...(exclude ? { exclude } : {}),
  });

  if (isLoading) {
    return (
      <section aria-label="Loading recommendations" className="mt-8">
        <Skeleton className="mb-4 h-6 w-48" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="aspect-[3/4] w-full rounded-lg" />
          ))}
        </div>
      </section>
    );
  }

  if (isError || !data?.enabled || !data.items?.length) return null;

  return (
    <section aria-label={data.heading ?? "Recommended products"} className="mt-8">
      <h3 className="mb-4 text-lg font-semibold text-primary-hover">{data.heading ?? "You may also like"}</h3>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {data.items.map((product: any) => (
          <SharedProductCard
            key={product.id}
            product={product}
            imageSizes="(max-width: 639px) 50vw, (max-width: 767px) 33vw, (max-width: 1023px) 25vw, 20vw"
          />
        ))}
      </div>
    </section>
  );
}
