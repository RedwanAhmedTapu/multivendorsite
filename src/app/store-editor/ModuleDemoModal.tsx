"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/5 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Module preview"
      onClick={onClose}
    >
      <div
        className="bg-card rounded-2xl border border-border shadow-2xl w-full max-w-2xl m-4 overflow-hidden"
        style={{ marginLeft: `${sidebarWidth}px` }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <h3 className="text-lg font-semibold text-foreground">{module.name}</h3>
          <button
            onClick={onClose}
            className="p-1 hover:bg-muted rounded-lg text-muted-foreground"
            aria-label="Close preview"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-5 overflow-y-auto max-h-[60vh]">
          {renderDemo()}
        </div>
      </div>
    </div>
  );
};
