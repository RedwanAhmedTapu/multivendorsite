import React from 'react';
import { cn } from "@/lib/utils";

interface ModuleItem {
  id: string;
  name: string;
  icon: string;
  count: number;
  disabled?: boolean;
  hot?: boolean;
}

export const ModuleItemCard = ({
  item,
  onClick,
  isSelected = false
}: {
item: ModuleItem;
  onClick: () => void;
  isSelected?: boolean;
}) => {
  const handleDragStart = (e: React.DragEvent) => {
    if (!item.disabled) {
      e.dataTransfer.setData('moduleId', item.id);
    }
  };

  return (
    <div
      draggable={!item.disabled}
      onDragStart={handleDragStart}
      onClick={onClick}
      role="button"
      tabIndex={item.disabled ? -1 : 0}
      onKeyDown={(e) => { if (!item.disabled && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onClick(); } }}
      aria-pressed={isSelected}
      title={item.disabled ? `${item.name} — coming soon` : `Drag or click to preview ${item.name}`}
      className={cn(
        "relative border rounded-md p-2 text-center transition-all select-none",
        item.disabled
          ? "bg-muted/50 opacity-60 cursor-not-allowed border-border"
          : isSelected
            ? "bg-primary-tint border-border-strong shadow-sm cursor-pointer"
            : "bg-card border-border hover:border-border-strong hover:shadow-sm cursor-pointer hover:-translate-y-px"
      )}
    >
      {item.hot && !item.disabled && (
        <span className="absolute -top-1.5 -right-1.5 z-10 rounded-full bg-destructive px-1 py-px text-[7px] font-bold uppercase tracking-wide text-destructive-foreground shadow-sm">
          Hot
        </span>
      )}

      <img src={item.icon} alt="" aria-hidden="true" className="w-5 h-5 mx-auto mb-1" />
      <div className={cn(
        "text-[10px] font-semibold leading-tight mb-0.5 line-clamp-2",
        isSelected ? "text-primary-hover" : "text-foreground"
      )}>
        {item.name}
      </div>
      <div className="text-[9px] font-medium text-muted-foreground">
        {item.count} {item.count === 1 ? "layout" : "layouts"}
      </div>
    </div>
  );
};
