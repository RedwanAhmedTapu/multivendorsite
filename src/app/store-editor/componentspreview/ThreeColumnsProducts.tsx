import React from 'react';
import { Star, Heart, ShoppingCart } from "lucide-react";
import { ComponentHandler } from "../ComponentHandler";
import { useAutoProducts, ProductSortBy } from "./useAutoProducts";

export interface ThreeColumnProductItem {
  name?: string;
  image?: string;
  price?: string;
  rating?: number;
}

export interface ThreeColumnsProductsFormData {
  title?: string;
  products?: ThreeColumnProductItem[];
  isVisible?: boolean;
  showTitle?: boolean;
  showProductName?: boolean;
  productCount?: number;
  sortBy?: ProductSortBy;
}

interface ThreeColumnsProductsProps {
  isActive?: boolean;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onCopy?: () => void;
  onDelete?: () => void;
  viewMode?: 'mobile' | 'desktop';
  formData?: ThreeColumnsProductsFormData;
}

const DEFAULT_PRODUCTS: ThreeColumnProductItem[] = [
  { name: "Wireless Earbuds", price: "$79.99",  rating: 4.8 },
  { name: "Smart Watch",      price: "$199.99", rating: 4.6 },
  { name: "Phone Case",       price: "$24.99",  rating: 4.4 },
  { name: "Tablet Stand",     price: "$34.99",  rating: 4.7 },
  { name: "Camera Lens",      price: "$149.99", rating: 4.9 },
  { name: "USB Cable",        price: "$14.99",  rating: 4.3 },
];

const ProductImage = ({ src, iconClass }: { src?: string; iconClass: string }) =>
  src ? (
    <img src={src} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
  ) : (
    <svg className={iconClass} fill="currentColor" viewBox="0 0 20 20">
      <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
    </svg>
  );

export const ThreeColumnsProducts = ({
  isActive = false,
  onDragOver,
  onDrop,
  onMoveUp,
  onMoveDown,
  onCopy,
  onDelete,
  viewMode = 'mobile',
  formData = {},
}: ThreeColumnsProductsProps) => {
  const title = formData.title ?? 'Best Sellers';

  const hasManualProducts = !!formData.products && formData.products.length > 0;
  const productCount = Math.min(Math.max(formData.productCount ?? 8, 1), 54);
  const { items: autoProducts } = useAutoProducts(formData.sortBy, productCount, !hasManualProducts);
  const products = hasManualProducts
    ? formData.products!
    : autoProducts.length > 0
      ? autoProducts.slice(0, productCount)
      : DEFAULT_PRODUCTS;

  // Mobile View — 2 columns
  const renderMobileView = () => (
    <div className="w-full bg-card border border-border rounded-md p-3">
      <div className="flex items-center justify-between mb-3">
        {formData.showTitle !== false && (
          <h3 className="font-bold text-sm text-foreground">{title}</h3>
        )}
        <button className="text-primary text-xs font-semibold hover:text-primary-hover transition-colors">
          See All →
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {products.map((product, index) => (
          <div key={index} className="group relative bg-card border border-border rounded-md overflow-hidden hover:border-border-strong transition-colors">
            {/* Wishlist Button */}
            <button
              aria-label="Add to wishlist"
              className="absolute top-1.5 right-1.5 w-7 h-7 bg-card border border-border rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10"
            >
              <Heart size={14} className="text-muted-foreground hover:text-destructive transition-colors" />
            </button>

            {/* Product Image */}
            <div className="w-full h-32 overflow-hidden bg-muted flex items-center justify-center">
              <ProductImage src={product.image} iconClass="w-12 h-12 text-muted-foreground" />
            </div>

            {/* Product Info */}
            <div className="p-2">
              {formData.showProductName !== false && (
                <h4 className="font-semibold text-xs text-foreground mb-1.5 line-clamp-2 leading-tight h-8 group-hover:text-primary-hover transition-colors">
                  {product.name}
                </h4>
              )}

              {/* Rating */}
              <div className="flex items-center gap-1 mb-1.5">
                <Star size={12} className="text-warning fill-warning" />
                <span className="text-xs text-muted-foreground font-medium">{product.rating}</span>
              </div>

              {/* Price & Cart */}
              <div className="flex items-center justify-between">
                <span className="text-primary-hover font-bold text-sm">{product.price}</span>
                <button
                  aria-label="Add to cart"
                  className="w-7 h-7 bg-primary hover:bg-primary-hover rounded-md flex items-center justify-center transition-colors"
                >
                  <ShoppingCart size={12} className="text-primary-foreground" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  // Desktop View — 3 columns
  const renderDesktopView = () => (
    <div className="w-full bg-card border border-border rounded-lg p-6">
      <div className="flex items-center justify-between mb-6">
        {formData.showTitle !== false && (
          <h3 className="font-bold text-xl text-foreground">{title}</h3>
        )}
        <button className="text-primary text-sm font-semibold hover:text-primary-hover transition-colors">
          See All →
        </button>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {products.map((product, index) => (
          <div key={index} className="group relative bg-card border border-border rounded-lg overflow-hidden hover:border-border-strong transition-colors">
            {/* Wishlist Button */}
            <button
              aria-label="Add to wishlist"
              className="absolute top-3 right-3 w-9 h-9 bg-card border border-border rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10"
            >
              <Heart size={18} className="text-muted-foreground hover:text-destructive transition-colors" />
            </button>

            {/* Product Image */}
            <div className="w-full h-56 overflow-hidden bg-muted flex items-center justify-center">
              <ProductImage src={product.image} iconClass="w-16 h-16 text-muted-foreground" />
            </div>

            {/* Product Info */}
            <div className="p-4">
              {formData.showProductName !== false && (
                <h4 className="font-semibold text-base text-foreground mb-3 line-clamp-2 leading-tight h-12 group-hover:text-primary-hover transition-colors">
                  {product.name}
                </h4>
              )}

              {/* Rating */}
              <div className="flex items-center gap-1 mb-3">
                <Star size={16} className="text-warning fill-warning" />
                <span className="text-sm text-muted-foreground font-medium">{product.rating}</span>
              </div>

              {/* Price & Cart */}
              <div className="flex items-center justify-between">
                <span className="text-primary-hover font-bold text-lg">{product.price}</span>
                <button
                  aria-label="Add to cart"
                  className="w-10 h-10 bg-primary hover:bg-primary-hover rounded-md flex items-center justify-center transition-colors"
                >
                  <ShoppingCart size={16} className="text-primary-foreground" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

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