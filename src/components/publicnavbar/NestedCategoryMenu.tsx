"use client";

import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface Category {
  id: string;
  name: string;
  slug: string;
  image?: string | null;
  parentId?: string | null;
  children?: Category[];
}

interface NestedCategoryMenuProps {
  categories: Category[];
  onCategorySelect?: (slug: string) => void;
  onClose?: () => void;
}

export default function NestedCategoryMenu({ 
  categories, 
  onCategorySelect,
  onClose 
}: NestedCategoryMenuProps) {
  const router = useRouter();
  const [hoveredLevel1, setHoveredLevel1] = useState<Category | null>(null);
  const [hoveredLevel2, setHoveredLevel2] = useState<Category | null>(null);

  const rootCategories = categories.filter(cat => !cat.parentId);

  const handleCategoryClick = (slug: string, event: React.MouseEvent, isRootCategory: boolean = false) => {
    event.stopPropagation();
    if (!isRootCategory) {
      if (onCategorySelect) {
        onCategorySelect(slug);
      } else {
        router.push(`/products?category=${slug}`);
      }
      if (onClose) {
        onClose();
      }
    }
  };

  const handleLevel1MouseEnter = (category: Category) => {
    setHoveredLevel1(category);
    setHoveredLevel2(null);
  };

  const handleLevel2MouseEnter = (category: Category) => {
    setHoveredLevel2(category);
  };

  // --fm-* accent vars carry today's exact colors as fallbacks; the homepage's
  // palette injection overrides them for "/" only (other routes unchanged).
  return (
    <div className="flex gap-0 overflow-hidden rounded-xl border border-border bg-white shadow-[0_18px_48px_-24px_rgba(23,43,69,0.35)]">
      {/* Level 1: Root Categories */}
      <div className="w-64 border-r border-gray-200 bg-white">
        <div className="p-3 bg-gradient-to-r from-[var(--fm-accent,#2495E8)] to-[var(--fm-accent-hover,#1677C8)] text-white font-semibold text-sm">
          All Categories
        </div>
        <div className="max-h-[500px] overflow-y-auto">
          {rootCategories.length > 0 ? (
            rootCategories.map((category) => (
              <div key={category.id}>
                <div
                  className={`flex items-center justify-between px-4 py-2.5 cursor-pointer text-gray-700 hover:bg-gray-50 hover:text-[var(--fm-accent-light,#2495E8)] ${
                    hoveredLevel1?.id === category.id ? 'bg-[var(--fm-accent-tint,#E9F2FC)] text-[var(--fm-accent-light,#2495E8)]' : ''
                  }`}
                  onMouseEnter={() => handleLevel1MouseEnter(category)}
                  onClick={(e) => handleCategoryClick(category.slug, e, true)}
                >
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <span className={`text-sm truncate ${
                      hoveredLevel1?.id === category.id ? 'font-semibold' : 'font-medium'
                    }`}>
                      {category.name}
                    </span>
                  </div>
                  {category.children && category.children.length > 0 && (
                    <ChevronRight className="w-4 h-4 text-gray-400 flex-shrink-0 ml-2" />
                  )}
                </div>
                <div className="border-b border-gray-200"></div>
              </div>
            ))
          ) : (
            <div className="px-4 py-8 text-center text-gray-500 text-sm">
              No categories available
            </div>
          )}
        </div>
      </div>

      {/* Level 2: Child Categories — no animation */}
      {hoveredLevel1 && hoveredLevel1.children && hoveredLevel1.children.length > 0 && (
        <div className="w-64 border-r border-gray-200 bg-white">
          <div className="p-3 bg-gray-100 font-semibold text-gray-600 border-b border-gray-200 text-sm truncate">
            {hoveredLevel1.name}
          </div>
          <div className="max-h-[500px] overflow-y-auto">
            {hoveredLevel1.children.map((child) => (
              <div key={child.id}>
                <div
                  className={`flex items-center justify-between px-4 py-2.5 cursor-pointer text-gray-600 hover:bg-gray-50 hover:text-[var(--fm-accent-light,#2495E8)] ${
                    hoveredLevel2?.id === child.id ? 'bg-[var(--fm-accent-tint,#E9F2FC)] text-[var(--fm-accent-light,#2495E8)]' : ''
                  }`}
                  onMouseEnter={() => handleLevel2MouseEnter(child)}
                  onClick={(e) => handleCategoryClick(child.slug, e, false)}
                >
                  <span className={`text-sm flex-1 truncate ${
                    hoveredLevel2?.id === child.id ? 'font-semibold' : 'font-medium'
                  }`}>
                    {child.name}
                  </span>
                  {child.children && child.children.length > 0 && (
                    <ChevronRight className="w-4 h-4 text-gray-400 flex-shrink-0 ml-2" />
                  )}
                </div>
                <div className="border-b border-gray-200"></div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Level 3: Grandchild Categories — no animation */}
      {hoveredLevel2 && hoveredLevel2.children && hoveredLevel2.children.length > 0 && (
        <div className="w-64 bg-white">
          <div className="p-3 bg-gray-100 font-semibold text-gray-900 border-b border-gray-200 text-sm truncate">
            {hoveredLevel2.name}
          </div>
          <div className="max-h-[500px] overflow-y-auto">
            {hoveredLevel2.children.map((grandChild) => (
              <div key={grandChild.id}>
                <div
                  className="px-4 py-2.5 cursor-pointer text-gray-900 hover:bg-[var(--fm-accent-tint,#E9F2FC)] hover:text-[var(--fm-accent-light,#2495E8)]"
                  onClick={(e) => handleCategoryClick(grandChild.slug, e, false)}
                >
                  <span className="text-sm font-medium truncate block">
                    {grandChild.name}
                  </span>
                </div>
                <div className="border-b border-gray-200"></div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
