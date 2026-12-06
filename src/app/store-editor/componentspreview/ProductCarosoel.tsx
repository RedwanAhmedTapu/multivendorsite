import React, { useState, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ComponentHandler } from "../ComponentHandler";
import { useAutoProducts, ProductSortBy } from "./useAutoProducts";
import { SharedProductCard } from "@/components/product/card/SharedProductCard";

export interface CarouselProductItem {
  name?: string;
  image?: string;
  price?: string;
  originalPrice?: string;
  discount?: string;
  rating?: number;
  reviews?: number;
}

export interface ProductsCarouselFormData {
  title?: string;
  products?: CarouselProductItem[];
  isVisible?: boolean;
  showTitle?: boolean;
  showProductName?: boolean;
  productCount?: number;
  sortBy?: ProductSortBy;
  sideImage?: string;
}

const DEFAULT_PRODUCTS: CarouselProductItem[] = [
  { name: "Lancome Advanced Genifique Youth Activating Serum", price: "৳11,520", originalPrice: "৳14,400", discount: "-20%", rating: 4.5, reviews: 2 },
  { name: "Estee Lauder Advanced Night Repair Serum", price: "৳8,640", originalPrice: "৳10,800", discount: "-20%", rating: 4.8, reviews: 15 },
  { name: "L'Oreal Paris Revitalift Hyaluronic Acid Serum", price: "৳2,880", originalPrice: "৳3,600", discount: "-20%", rating: 4.3, reviews: 8 },
  { name: "Olay Regenerist Micro-Sculpting Cream", price: "৳4,320", originalPrice: "৳5,400", discount: "-20%", rating: 4.6, reviews: 12 },
  { name: "Skincare Set Premium", price: "৳6,500", originalPrice: "৳8,000", discount: "-19%", rating: 4.7, reviews: 23 },
  { name: "Anti-Aging Cream", price: "৳3,200", originalPrice: "৳4,000", discount: "-20%", rating: 4.4, reviews: 7 },
];

const ProductImage = ({ src, iconClass }: { src?: string; iconClass: string }) =>
  src ? (
    <img src={src} alt="" className="w-full h-full object-cover" />
  ) : (
    <svg className={iconClass} fill="currentColor" viewBox="0 0 20 20">
      <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
    </svg>
  );

export const ProductsCarousel = ({
  isActive = false,
  onDragOver,
  onDrop,
  onMoveUp,
  onMoveDown,
  onCopy,
  onDelete,
  viewMode = "mobile",
  formData = {},
}: {
  isActive?: boolean;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onCopy?: () => void;
  onDelete?: () => void;
  viewMode?: "mobile" | "desktop";
  formData?: ProductsCarouselFormData;
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const title = formData.title ?? "Drag Module";

  const hasManualProducts = !!formData.products && formData.products.length > 0;
  const productCount = Math.min(Math.max(formData.productCount ?? 8, 1), 54);
  const { items: autoProducts } = useAutoProducts(formData.sortBy, productCount, !hasManualProducts);
  const products = hasManualProducts
    ? formData.products!
    : autoProducts.length > 0
      ? autoProducts.slice(0, productCount)
      : DEFAULT_PRODUCTS;

  const itemsPerView = viewMode === "mobile" ? 2 : 4;
  const totalSlides = Math.ceil(products.length / itemsPerView);

  const scrollToIndex = (index: number) => {
    if (scrollContainerRef.current) {
      const container = scrollContainerRef.current;
      const scrollWidth = container.scrollWidth;
      const scrollPosition = (scrollWidth / totalSlides) * index;

      container.scrollTo({ left: scrollPosition, behavior: "smooth" });
      setCurrentIndex(index);
    }
  };

  const nextSlide = () => {
    const nextIndex = (currentIndex + 1) % totalSlides;
    scrollToIndex(nextIndex);
  };

  const prevSlide = () => {
    const prevIndex = (currentIndex - 1 + totalSlides) % totalSlides;
    scrollToIndex(prevIndex);
  };

  const handleScroll = () => {
    if (scrollContainerRef.current) {
      const container = scrollContainerRef.current;
      const scrollPos = container.scrollLeft;
      const scrollWidth = container.scrollWidth;
      const newIndex = Math.round((scrollPos / scrollWidth) * totalSlides);
      setCurrentIndex(Math.min(newIndex, totalSlides - 1));
    }
  };

  const arrowClass = (extra: string) =>
    `absolute top-1/2 -translate-y-1/2 z-10 bg-card border border-border rounded-full flex items-center justify-center transition-colors hover:text-primary text-muted-foreground ${extra}`;

  const renderProductCard = (product: CarouselProductItem) => (
    <SharedProductCard
      product={{
        id: product.name || "",
        slug: "",
        name: product.name,
        images: product.image ? [{ url: product.image, altText: product.name }] : [],
        variants: [{ price: product.price ? Number(product.price.replace(/[^0-9.]/g, "")) : 0, specialPrice: product.originalPrice ? Number(product.originalPrice.replace(/[^0-9.]/g, "")) : undefined }],
        vendor: { storeName: "" },
        avgRating: product.rating ?? 0,
        reviewCount: product.reviews ?? 0,
      }}
      context="storefront"
      imageSizes="(max-width: 767px) 50vw, (max-width: 1023px) 20vw, 17vw"
      unoptimizedImage
      visibility={{
        showAddToCart: false,
        showRating: true,
        showStoreName: false,
        showVerifiedBadge: false,
        showDiscountBadge: !!product.discount,
        showWishlist: false,
        showOldPrice: !!product.originalPrice,
      }}
    />
  );

  const renderMobileView = () => {
    return (
      <div className="w-full bg-card p-3">
        <div className="mb-3">
          {formData.showTitle !== false && (
            <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          )}
        </div>

        <div className="flex border border-border rounded-md overflow-hidden">
          <div className="w-1/4 bg-muted flex items-center justify-center overflow-hidden">
            {formData.sideImage ? (
              <img src={formData.sideImage} alt="" className="w-full h-full object-cover" />
            ) : (
              <svg className="w-10 h-10 text-muted-foreground" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
              </svg>
            )}
          </div>

          <div className="relative w-3/4 bg-card">
            <button onClick={prevSlide} aria-label="Previous products" className={`${arrowClass("left-0 w-8 h-8 -translate-x-1/2")}`}>
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div
              ref={scrollContainerRef}
              onScroll={handleScroll}
              className="flex gap-2 overflow-x-auto scrollbar-hide px-10 py-2 snap-x snap-mandatory"
              style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
            >
              {Array.from({ length: totalSlides }).map((_, slideIndex) => (
                <div key={slideIndex} className="flex-shrink-0 w-full snap-start">
                  <div className="grid grid-cols-2 gap-2 px-1">
                    {products.slice(slideIndex * itemsPerView, slideIndex * itemsPerView + itemsPerView).map((product, productIndex) => (
                      <div key={productIndex} className="bg-card border border-border rounded-md overflow-hidden">
                        {renderProductCard(product)}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <button onClick={nextSlide} aria-label="Next products" className={`${arrowClass("-right-0 w-8 h-8")}`}>
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="absolute bottom-1 left-1/2 transform -translate-x-1/2 flex gap-1">
              {Array.from({ length: totalSlides }).map((_, index) => (
                <button
                  key={index}
                  onClick={() => scrollToIndex(index)}
                  aria-label={`Go to slide ${index + 1}`}
                  className={`w-1.5 h-1.5 rounded-full transition-colors ${index === currentIndex ? "bg-primary" : "bg-muted-foreground/30"}`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderDesktopView = () => {
    return (
      <div className="w-full bg-card p-6">
        <div className="flex border border-border rounded-lg overflow-hidden">
          <div className="w-1/4 bg-muted flex items-center justify-center overflow-hidden">
            {formData.sideImage ? (
              <img src={formData.sideImage} alt="" className="w-full h-full object-cover" />
            ) : (
              <svg className="w-20 h-20 text-muted-foreground" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
              </svg>
            )}
          </div>

          <div className="relative w-3/4 bg-card">
            <button onClick={prevSlide} aria-label="Previous products" className={`${arrowClass("left-0 w-10 h-10 -translate-x-1/2")}`}>
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div
              ref={scrollContainerRef}
              onScroll={handleScroll}
              className="flex gap-4 overflow-x-auto scrollbar-hide px-12 py-4 snap-x snap-mandatory"
              style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
            >
              {Array.from({ length: totalSlides }).map((_, slideIndex) => (
                <div key={slideIndex} className="flex-shrink-0 w-full snap-start">
                  <div className="grid grid-cols-4 gap-4 px-2">
                    {products.slice(slideIndex * itemsPerView, slideIndex * itemsPerView + itemsPerView).map((product, productIndex) => (
                      <div key={productIndex} className="bg-card border border-border rounded-lg overflow-hidden hover:border-border-strong transition-colors h-full">
                        {renderProductCard(product)}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <button onClick={nextSlide} aria-label="Next products" className={`${arrowClass("-right-0 w-10 h-10")}`}>
              <ChevronRight className="w-5 h-5" />
            </button>

            {totalSlides > 1 && (
              <div className="absolute bottom-2 left-1/2 transform -translate-x-1/2 flex gap-2">
                {Array.from({ length: totalSlides }).map((_, index) => (
                  <button
                    key={index}
                    onClick={() => scrollToIndex(index)}
                    aria-label={`Go to slide ${index + 1}`}
                    className={`w-2 h-2 rounded-full transition-colors ${index === currentIndex ? "bg-primary" : "bg-muted-foreground/30"}`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  if (formData.isVisible === false) return null;

  return (
    <div
      className={`relative ${isActive ? "ring-2 ring-ring ring-offset-2" : ""} rounded-md transition-all duration-200`}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      {viewMode === "mobile" ? renderMobileView() : renderDesktopView()}

      {isActive && (
        <ComponentHandler
          onMoveUp={onMoveUp}
          onMoveDown={onMoveDown}
          onCopy={onCopy}
          onDelete={onDelete}
        />
      )}
    </div>
  );
};