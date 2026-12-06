import React, { useState, useRef } from 'react';
import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { ComponentHandler } from "../ComponentHandler";
import { useAutoProducts, ProductSortBy } from "./useAutoProducts";

export interface SliderProductItem {
  name?: string;
  image?: string;
  price?: string;
  originalPrice?: string;
  discount?: string;
  rating?: number;
  reviews?: number;
}

export interface SliderProductFormData {
  title?: string;
  products?: SliderProductItem[];
  isVisible?: boolean;
  showTitle?: boolean;
  showProductName?: boolean;
  productCount?: number;
  sortBy?: ProductSortBy;
}

interface SliderProductProps {
  isActive?: boolean;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onCopy?: () => void;
  onDelete?: () => void;
  viewMode?: 'mobile' | 'desktop';
  formData?: SliderProductFormData;
}

const DEFAULT_PRODUCTS: SliderProductItem[] = [
  { name: "Lancome Advanced Genifique Youth Activating Serum", price: "৳11,520", originalPrice: "৳14,400", discount: "-20%", rating: 4.5, reviews: 2 },
  { name: "Estee Lauder Advanced Night Repair Serum", price: "৳8,640", originalPrice: "৳10,800", discount: "-20%", rating: 4.8, reviews: 15 },
  { name: "L'Oreal Paris Revitalift Hyaluronic Acid Serum", price: "৳2,880", originalPrice: "৳3,600", discount: "-20%", rating: 4.3, reviews: 8 },
  { name: "Olay Regenerist Micro-Sculpting Cream", price: "৳4,320", originalPrice: "৳5,400", discount: "-20%", rating: 4.6, reviews: 12 },
  { name: "Skincare Set Premium", price: "৳6,500", originalPrice: "৳8,000", discount: "-19%", rating: 4.7, reviews: 23 },
  { name: "Anti-Aging Cream", price: "৳3,200", originalPrice: "৳4,000", discount: "-20%", rating: 4.4, reviews: 7 },
  { name: "Vitamin C Brightening Serum", price: "৳5,800", originalPrice: "৳7,200", discount: "-19%", rating: 4.6, reviews: 18 },
  { name: "Hydrating Face Moisturizer", price: "৳3,600", originalPrice: "৳4,500", discount: "-20%", rating: 4.3, reviews: 11 },
];

const ProductImage = ({ src, iconClass }: { src?: string; iconClass: string }) =>
  src ? (
    <img src={src} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
  ) : (
    <svg className={iconClass} fill="currentColor" viewBox="0 0 20 20">
      <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
    </svg>
  );

const renderStars = (rating?: number, sizeClass: string = "w-2 h-2") => (
  <div className="flex">
    {[...Array(5)].map((_, i) => (
      <Star
        key={i}
        className={`${sizeClass} ${
          i < Math.floor(rating ?? 0)
            ? 'fill-warning text-warning'
            : 'fill-muted text-muted-foreground/30'
        }`}
      />
    ))}
  </div>
);

export const SliderProduct = ({
  isActive = false,
  onDragOver,
  onDrop,
  onMoveUp,
  onMoveDown,
  onCopy,
  onDelete,
  viewMode = 'mobile',
  formData = {},
}: SliderProductProps) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const title = formData.title ?? 'Drag Module';

  const hasManualProducts = !!formData.products && formData.products.length > 0;
  const productCount = Math.min(Math.max(formData.productCount ?? 8, 1), 54);
  const { items: autoProducts } = useAutoProducts(formData.sortBy, productCount, !hasManualProducts);
  const products = hasManualProducts
    ? formData.products!
    : autoProducts.length > 0
      ? autoProducts.slice(0, productCount)
      : DEFAULT_PRODUCTS;

  const itemsPerView = 4;
  const totalSlides = Math.ceil(products.length / itemsPerView);

  const scrollToIndex = (index: number) => {
    if (scrollContainerRef.current) {
      const container = scrollContainerRef.current;
      const scrollWidth = container.scrollWidth;
      const scrollPosition = (scrollWidth / totalSlides) * index;

      container.scrollTo({ left: scrollPosition, behavior: 'smooth' });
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

  // Mobile View — 2 products per slide
  const renderMobileView = () => {
    const mobileItemsPerView = 2;
    const mobileTotalSlides = Math.ceil(products.length / mobileItemsPerView);

    return (
      <div className="w-full bg-card p-3">
        <div className="mb-3">
          {formData.showTitle !== false && (
            <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          )}
        </div>

        <div className="relative bg-card border border-border rounded-md overflow-hidden">
          {/* Left Button */}
          <button
            onClick={prevSlide}
            aria-label="Previous products"
            className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-8 h-8 bg-card border border-border rounded-full flex items-center justify-center transition-colors hover:text-primary text-muted-foreground"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {/* Products Scroll Section */}
          <div
            ref={scrollContainerRef}
            onScroll={handleScroll}
            className="flex gap-3 overflow-x-auto scrollbar-hide px-10 py-3 snap-x snap-mandatory"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          >
            {Array.from({ length: mobileTotalSlides }).map((_, slideIndex) => (
              <div key={slideIndex} className="flex-shrink-0 w-full snap-start">
                <div className="grid grid-cols-2 gap-3 px-1">
                  {products.slice(slideIndex * mobileItemsPerView, slideIndex * mobileItemsPerView + mobileItemsPerView).map((product, productIndex) => (
                    <div key={productIndex} className="group bg-card border border-border rounded-md overflow-hidden hover:border-border-strong transition-colors">
                      {/* Product Image */}
                      <div className="relative bg-muted p-2">
                        <div className="w-full h-20 flex items-center justify-center">
                          <ProductImage src={product.image} iconClass="w-12 h-12 text-muted-foreground" />
                        </div>
                        {product.discount && (
                          <div className="absolute top-1 left-1 bg-primary-tint text-primary-hover border border-border-strong text-[8px] font-bold px-1 py-0.5 rounded">
                            {product.discount}
                          </div>
                        )}
                      </div>

                      {/* Product Info */}
                      <div className="p-2">
                        {formData.showProductName !== false && (
                          <h4 className="text-[10px] text-foreground mb-1 line-clamp-2 leading-tight h-8">
                            {product.name}
                          </h4>
                        )}

                        {/* Rating */}
                        <div className="flex items-center gap-0.5 mb-1">
                          {renderStars(product.rating)}
                          <span className="text-[8px] text-muted-foreground">({product.reviews ?? 0})</span>
                        </div>

                        {/* Prices */}
                        <div className="space-y-0.5">
                          <div className="text-primary-hover font-bold text-xs">
                            {product.price}
                          </div>
                          <span className="text-[8px] text-muted-foreground line-through">
                            {product.originalPrice}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Right Button */}
          <button
            onClick={nextSlide}
            aria-label="Next products"
            className="absolute right-2 top-1/2 -translate-y-1/2 z-10 w-8 h-8 bg-card border border-border rounded-full flex items-center justify-center transition-colors hover:text-primary text-muted-foreground"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {/* Navigation Dots */}
          <div className="absolute bottom-2 left-1/2 transform -translate-x-1/2 flex gap-1">
            {Array.from({ length: mobileTotalSlides }).map((_, index) => (
              <button
                key={index}
                onClick={() => scrollToIndex(index)}
                aria-label={`Go to slide ${index + 1}`}
                className={`w-1.5 h-1.5 rounded-full transition-colors ${
                  index === currentIndex ? 'bg-primary' : 'bg-muted-foreground/30'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    );
  };

  // Desktop View — 4 products per slide
  const renderDesktopView = () => {
    return (
      <div className="w-full bg-card p-6">
        <div className="relative bg-card border border-border rounded-lg overflow-hidden">
          {/* Left Button */}
          <button
            onClick={prevSlide}
            aria-label="Previous products"
            className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-10 h-10 bg-card border border-border rounded-full flex items-center justify-center transition-colors hover:text-primary text-muted-foreground"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          {/* Products Scroll Section */}
          <div
            ref={scrollContainerRef}
            onScroll={handleScroll}
            className="flex gap-4 overflow-x-auto scrollbar-hide px-12 py-4 snap-x snap-mandatory"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          >
            {Array.from({ length: totalSlides }).map((_, slideIndex) => (
              <div key={slideIndex} className="flex-shrink-0 w-full snap-start">
                <div className="grid grid-cols-4 gap-4 px-2">
                  {products.slice(slideIndex * itemsPerView, slideIndex * itemsPerView + itemsPerView).map((product, productIndex) => (
                    <div key={productIndex} className="group bg-card border border-border rounded-lg overflow-hidden hover:border-border-strong transition-colors h-full">
                      {/* Product Image */}
                      <div className="relative bg-muted p-4">
                        <div className="w-full h-32 flex items-center justify-center">
                          <ProductImage src={product.image} iconClass="w-16 h-16 text-muted-foreground" />
                        </div>
                        {product.discount && (
                          <div className="absolute top-2 left-2 bg-primary-tint text-primary-hover border border-border-strong text-xs font-bold px-2 py-1 rounded">
                            {product.discount}
                          </div>
                        )}
                      </div>

                      {/* Product Info */}
                      <div className="p-3 border-t border-border">
                        {formData.showProductName !== false && (
                          <h4 className="text-sm text-foreground mb-2 line-clamp-2 leading-tight h-12">
                            {product.name}
                          </h4>
                        )}

                        {/* Rating */}
                        <div className="flex items-center gap-1 mb-2">
                          {renderStars(product.rating, "w-3 h-3")}
                          <span className="text-xs text-muted-foreground">({product.reviews ?? 0})</span>
                        </div>

                        {/* Prices */}
                        <div className="space-y-1">
                          <div className="text-primary-hover font-bold text-sm">
                            {product.price}
                          </div>
                          <span className="text-xs text-muted-foreground line-through">
                            {product.originalPrice}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Right Button */}
          <button
            onClick={nextSlide}
            aria-label="Next products"
            className="absolute right-2 top-1/2 -translate-y-1/2 z-10 w-10 h-10 bg-card border border-border rounded-full flex items-center justify-center transition-colors hover:text-primary text-muted-foreground"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          {/* Navigation Dots */}
          {totalSlides > 1 && (
            <div className="absolute bottom-3 left-1/2 transform -translate-x-1/2 flex gap-2">
              {Array.from({ length: totalSlides }).map((_, index) => (
                <button
                  key={index}
                  onClick={() => scrollToIndex(index)}
                  aria-label={`Go to slide ${index + 1}`}
                  className={`w-2 h-2 rounded-full transition-colors ${
                    index === currentIndex ? 'bg-primary' : 'bg-muted-foreground/30'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  if (formData.isVisible === false) return null;

  return (
    <div
      className={`relative ${
        isActive ? "ring-2 ring-ring ring-offset-2" : ""
      } rounded-md transition-all duration-200`}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      {viewMode === 'mobile' ? renderMobileView() : renderDesktopView()}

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

// Add this CSS to hide scrollbars
const styles = `
  .scrollbar-hide {
    -ms-overflow-style: none;
    scrollbar-width: none;
  }
  .scrollbar-hide::-webkit-scrollbar {
    display: none;
  }
`;

// Inject styles
if (typeof document !== 'undefined') {
  const styleSheet = document.createElement('style');
  styleSheet.innerText = styles;
  document.head.appendChild(styleSheet);
}