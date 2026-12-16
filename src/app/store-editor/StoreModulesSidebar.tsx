"use client";
import React from "react";
import { ChevronLeft, Search, X, LayoutGrid } from "lucide-react";
import { ModuleItemCard } from "./ModuleItemCard";
import { Input } from "@/components/ui/input";

export interface ModuleItem {
  id: string;
  name: string;
  icon: string;
  count: number;
  disabled?: boolean;
  hot?: boolean;
}

export interface ModuleCategory {
  name: string;
  items: ModuleItem[];
}

interface StoreModulesSidebarProps {
  showStoreModules: boolean;
  setShowStoreModules: (show: boolean) => void;
  moduleCategories: ModuleCategory[];
  onModuleClick: (module: ModuleItem) => void;
  selectedModuleId: string | null;
}

export const StoreModulesSidebar = ({
  showStoreModules,
  setShowStoreModules,
  moduleCategories,
  onModuleClick,
  selectedModuleId
}: StoreModulesSidebarProps) => {
  const [searchQuery, setSearchQuery] = React.useState("");

  const filteredCategories = moduleCategories.map(category => ({
    ...category,
    items: category.items.filter(item =>
      item.name.toLowerCase().includes(searchQuery.toLowerCase())
    )
  })).filter(category => category.items.length > 0);

  const totalModules = moduleCategories.reduce((n, c) => n + c.items.length, 0);

  return (
    <div className="w-full bg-card h-full overflow-y-auto">
      {/* Header */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-primary-tint text-primary flex items-center justify-center shrink-0">
              <LayoutGrid size={14} />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-foreground leading-tight">Store Modules</h2>
              <p className="text-[10.5px] text-muted-foreground leading-tight">
                {totalModules} components · drag to canvas
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowStoreModules(!showStoreModules)}
            className="p-1.5 hover:bg-muted rounded-md text-muted-foreground hover:text-foreground transition-colors"
            aria-label={showStoreModules ? "Collapse modules" : "Expand modules"}
            title={showStoreModules ? "Collapse" : "Expand"}
          >
            <ChevronLeft size={16} className={`transition-transform ${showStoreModules ? "" : "rotate-180"}`} />
          </button>
        </div>

        {/* Search — previously the query state existed but no input was
            rendered, so filtering was unreachable (audit L1). */}
        <div className="relative mt-3">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search modules…"
            className="h-8 pl-8 pr-8 text-xs"
            aria-label="Search modules"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
            >
              <X size={12} />
            </button>
          )}
        </div>
      </div>

      {/* Modules List */}
      <div className="p-3 space-y-4">
        {filteredCategories.map((category) => (
          <div key={category.name}>
            <h3 className="text-[10.5px] font-bold text-muted-foreground uppercase tracking-wider px-1 mb-2">
              {category.name}
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {category.items.map((item) => (
                <ModuleItemCard
                  key={item.id}
                  item={item}
                  onClick={() => onModuleClick(item)}
                  isSelected={selectedModuleId === item.id}
                />
              ))}
            </div>
          </div>
        ))}

        {filteredCategories.length === 0 && (
          <div className="text-center py-10">
            <Search size={28} className="mx-auto text-muted-foreground/50 mb-2" />
            <p className="text-sm font-medium text-foreground">No modules found</p>
            <p className="text-xs text-muted-foreground mt-0.5">Nothing matches &ldquo;{searchQuery}&rdquo;</p>
          </div>
        )}
      </div>
    </div>
  );
};
