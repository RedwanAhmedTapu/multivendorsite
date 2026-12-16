import React from "react";
import { Plus } from "lucide-react";

export const DropZone = ({
  onDrop,
  onDragOver,
  onDragLeave,
  isVisible,
  position,
}: {
  onDrop: (e: React.DragEvent) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  isVisible: boolean;
  /**
   * The slot index this drop zone represents.
   * position === 0 means "before the header" — never rendered.
   */
  position: number;
}) => {
  // Slot 0 is before the locked header — never allow drops there
  if (position === 0) return null;

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    onDragOver(e);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    const relatedTarget = e.relatedTarget as Node;
    const currentTarget = e.currentTarget as Node;
    if (!currentTarget.contains(relatedTarget)) onDragLeave();
  };

  return (
    <div
      className={`h-14 border-2 border-dashed rounded-lg transition-all duration-200 flex items-center justify-center gap-2 ${
        isVisible
          ? "border-primary bg-primary-tint/60 opacity-100"
          : "border-transparent bg-transparent opacity-0"
      }`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={(e) => { e.preventDefault(); onDrop(e); }}
      aria-hidden={!isVisible}
    >
      <Plus size={14} className="text-primary" />
      <span className="text-primary text-xs font-semibold">Drop here to add module</span>
    </div>
  );
};
