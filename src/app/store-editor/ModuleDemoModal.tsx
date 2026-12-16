"use client";

import { useEffect } from "react";
import { X, LayoutGrid } from "lucide-react";
import { ModuleItem } from "./page";
import { CountdownDemo } from "./demo-components/CountdownDemo";
import { BannerCarouselDemo } from "./demo-components/BannerCarouselDemo";
import { ThreeBannersDemo } from "./demo-components/ThreeBannersDemo";
import { ProductsCarouselDemo } from "./demo-components/ProductsCarouselDemo";
import { ProductRecommendationDemo } from "./demo-components/ProductRecommendationDemo";
import { VoucherDemo } from "./demo-components/VoucherDemo";
import { CategoryListDemo } from "./demo-components/CategoryListDemo";
import { SingleBannerDemo } from "./demo-components/SingleBannerDemo";
import { FourBannersDemo } from "./demo-components/FourBannersDemo";
import { ThreeColumnsProductsDemo } from "./demo-components/ThreeColumnsProductsDemo";
import { DefaultDemo } from "./demo-components/DefaultDemo";
import { FiveBannersDemo } from "./demo-components/FiveBannerDemo";
import { MultipleBannersDemo } from "./demo-components/MultipleBannerDemo";
import { SmartCategoryDemo } from "./demo-components/SmartCategoryDemo";
import { ProductSlider } from "./demo-components/ProductSlider";
import ProductHighlight from "./demo-components/ProductHighlightsDemo";

interface ModuleDemoModalProps {
  isOpen: boolean;
  onClose: () => void;
  module: ModuleItem | null;
  sidebarWidth?: number;
}

export const ModuleDemoModal = ({ isOpen, onClose, module, sidebarWidth = 280 }: ModuleDemoModalProps) => {
  useEffect(() => {
    if (!isOpen) return;
    const onEsc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onEsc);
    return () => document.removeEventListener("keydown", onEsc);
  }, [isOpen, onClose]);

  if (!isOpen || !module) return null;

  const renderDemo = () => {
    switch (module.id) {
      case "countdownProduct":
        return <CountdownDemo />;
      case "graphicCarousel":
        return <BannerCarouselDemo />;
      case "graphicThreeImages":
        return <ThreeBannersDemo />;
      case "carouselProductRecommend":
        return <ProductsCarouselDemo />;
      case "productRecommendation":
        return <ProductRecommendationDemo />;
      case "sliderRecommend":
        return <ProductSlider />;
      case "productPromotion":
        return <ProductHighlight />;
      case "voucher":
        return <VoucherDemo />;
      case "brandList":
        return <CategoryListDemo />;
      case "categoryAuto":
        return <SmartCategoryDemo />;
      case "graphicOneImage":
        return <SingleBannerDemo />;
      case "fourBannersA":
        return <FourBannersDemo />;
      case "fiveBannersA":
        return <FiveBannersDemo />;
      case "graphicMultiImages":
        return <MultipleBannersDemo />;
      case "threeColumnProducts":
        return <ThreeColumnsProductsDemo />;
      default:
        return <DefaultDemo module={module} />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/50 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Module preview"
      onClick={onClose}
    >
      <div
        className="bg-card rounded-2xl border border-border shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden"
        style={{ marginLeft: `${sidebarWidth}px` }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-border flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-primary-tint text-primary flex items-center justify-center shrink-0">
              <LayoutGrid size={15} />
            </div>
            <h3 className="text-base font-semibold text-foreground truncate">{module.name}</h3>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            aria-label="Close preview"
          >
            <X size={16} />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">
          {renderDemo()}
        </div>
        <div className="px-5 py-3 border-t border-border flex items-center justify-between flex-shrink-0">
          <p className="text-[11px] text-muted-foreground">Preview only — drag the module onto the canvas to add it.</p>
          <button
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
