
import React from "react";
import { Star } from "lucide-react";
import { ComponentHandler } from "../ComponentHandler";
import { useAutoProducts, ProductSortBy } from "./useAutoProducts";

export interface RecommendationProductItem {
  name?: string;
  image?: string;
  price?: string;
  originalPrice?: string;
  rating?: number;
  reviews?: number;
  discount?: string;
}

export interface ProductRecommendationFormData {
  title?: string;
  products?: RecommendationProductItem[];
  isVisible?: boolean;
  showTitle?: boolean;
  showProductName?: boolean;
  productCount?: number;
  sortBy?: ProductSortBy;
}

interface ProductRecommendationProps {
  isActive?: boolean;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onCopy?: () => void;
  onDelete?: () => void;
  viewMode?: "mobile" | "desktop";
  formData?: ProductRecommendationFormData;
}

const DEFAULT_PRODUCTS: RecommendationProductItem[] = [
  { name: "Wireless Earbuds", price: "$24.00", originalPrice: "$32.00", rating: 4.5, reviews: 98, discount: "25%" },
  { name: "Digital Camera", price: "$89.00", originalPrice: "$120.00", rating: 4.3, reviews: 87, discount: "26%" },
  { name: "Running Shoes", price: "$45.00", originalPrice: "$65.00", rating: 4.8, reviews: 76, discount: "31%" },
  { name: "Tablet Pro", price: "$199.00", originalPrice: "$249.00", rating: 4.6, reviews: 92, discount: "20%" },
  { name: "Fashion Dress", price: "$35.00", originalPrice: "$50.00", rating: 4.7, reviews: 65, discount: "30%" },
  { name: "Casual Shirt", price: "$28.00", originalPrice: "$40.00", rating: 4.4, reviews: 71, discount: "30%" },
];

const ProductImage = ({ src }: { src?: string }) => (
  src ? (
    <img
      src={src}
      alt=""
      loading="lazy"
      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
    />
  ) : (
    <svg className="w-10 h-10 text-muted-foreground" fill="currentColor" viewBox="0 0 20 20">
      <path
        fillRule="evenodd"
        d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z"
        clipRule="evenodd"
      />
    </svg>
  )
);

export const ProductRecommendation = ({
  isActive = false,
  onDragOver,
  onDrop,
  onMoveUp,
  onMoveDown,
  onCopy,
  onDelete,
  viewMode = "mobile",
  formData = {},
}: ProductRecommendationProps) => {
  const title = formData.title ?? "Recommended For You";

  const hasManualProducts =
    !!formData.products && formData.products.length > 0;

  const productCount = Math.min(
    Math.max(formData.productCount ?? 8, 1),
    54
  );

  const { items: autoProducts } = useAutoProducts(
    formData.sortBy,
    productCount,
    !hasManualProducts
  );

  const products = hasManualProducts
    ? formData.products!
    : autoProducts.length > 0
      ? autoProducts.slice(0, productCount)
      : DEFAULT_PRODUCTS;

  const isMobile = viewMode === "mobile";

  const renderStars = (rating?: number) => (
    <div className="flex items-center gap-0.5 shrink-0">
      {Array.from({ length: 5 }).map((_, index) => (
        <Star
          key={index}
          size={isMobile ? 9 : 11}
          className={
            index < Math.floor(rating ?? 0)
              ? "text-warning fill-warning"
              : "text-muted-foreground/30 fill-muted"
          }
        />
      ))}
    </div>
  );

  const renderProductCard = (
    product: RecommendationProductItem,
    index: number
  ) => (
    <article
      key={index}
      className="group min-w-0 bg-card border border-border rounded-md overflow-hidden hover:border-primary/40 transition-colors duration-200"
    >
      {/* Product image */}
      <div
        className={`relative w-full bg-muted overflow-hidden flex items-center justify-center ${
          isMobile ? "aspect-square" : "aspect-[4/3]"
        }`}
      >
        <ProductImage src={product.image} />

        {product.discount && (
          <span className="absolute top-2 left-2 bg-destructive text-primary-foreground text-[10px] font-semibold px-2 py-1 rounded-sm">
            {product.discount}
          </span>
        )}
      </div>

      {/* Product details */}
      <div className={isMobile ? "p-2" : "p-3"}>
        {formData.showProductName !== false && (
          <h4
            className={`text-foreground font-medium line-clamp-2 leading-snug ${
              isMobile ? "text-xs min-h-8 mb-1.5" : "text-sm min-h-10 mb-2"
            }`}
          >
            {product.name}
          </h4>
        )}

        {/* Rating */}
        <div className="flex items-center gap-1 mb-2 min-w-0">
          {renderStars(product.rating)}
          <span className="text-[10px] text-muted-foreground truncate">
            ({product.reviews ?? 0})
          </span>
        </div>

        {/* Pricing */}
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          {product.price && (
            <span
              className={`font-bold text-primary ${
                isMobile ? "text-sm" : "text-base"
              }`}
            >
              {product.price}
            </span>
          )}

          {product.originalPrice && (
            <span className="text-[11px] text-muted-foreground line-through">
              {product.originalPrice}
            </span>
          )}
        </div>
      </div>
    </article>
  );

  if (formData.isVisible === false) return null;

  return (
    <section
      className={`relative w-full bg-card ${
        isMobile ? "p-3" : "p-5"
      } rounded-md ${
        isActive ? "ring-2 ring-ring ring-offset-2" : ""
      }`}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 mb-4">
        {formData.showTitle !== false && (
          <h3
            className={`font-bold text-foreground ${
              isMobile ? "text-base" : "text-lg"
            }`}
          >
            {title}
          </h3>
        )}

        <button
          type="button"
          className="shrink-0 text-primary text-xs font-semibold hover:text-primary-hover transition-colors"
        >
          View All →
        </button>
      </div>

      {/* Product grid */}
      <div
        className={`grid ${
          isMobile
            ? "grid-cols-2 sm:grid-cols-3"
            : "grid-cols-3 sm:grid-cols-4 lg:grid-cols-6"
        } gap-2 sm:gap-3`}
      >
        {products.map(renderProductCard)}
      </div>

      {/* Editor controls */}
      {isActive && (
        <ComponentHandler
          onMoveUp={onMoveUp}
          onMoveDown={onMoveDown}
          onCopy={onCopy}
          onDelete={onDelete}
        />
      )}
    </section>
  );
};
