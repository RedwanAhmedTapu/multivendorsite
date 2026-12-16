import { ChevronRight } from "lucide-react";
import { ModuleCategory, ModuleItem } from "./page";
import { useState } from "react";
import { ModuleItemCard } from "./ModuleItemCard";
import { cn } from "@/lib/utils";

export const ModuleCategorySection = ({
  category,
  onModuleClick
}: {
  category: ModuleCategory;
  onModuleClick: (module: ModuleItem) => void;
}) => {
  const [isOpen, setIsOpen] = useState(true);

  return (
    <div className="border-b border-border last:border-b-0 pb-3">
      <button
        type="button"
        className="w-full cursor-pointer flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-muted transition-colors"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
      >
        <span className="text-[10.5px] font-bold text-muted-foreground uppercase tracking-wider">{category.name}</span>
        <ChevronRight
          size={14}
          className={cn("text-muted-foreground transition-transform", isOpen && "rotate-90")}
        />
      </button>
      {isOpen && (
        <div className="grid grid-cols-2 gap-2 mt-2 px-1">
          {category.items.map((item) => (
            <ModuleItemCard
              key={item.id}
              item={{ ...item, count: typeof item.count === "string" ? Number(item.count) : item.count }}
              onClick={() => onModuleClick(item)}
            />
          ))}
        </div>
      )}
    </div>
  );
};
