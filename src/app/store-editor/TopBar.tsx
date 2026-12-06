import React from "react";
import { Smartphone, Monitor, Send, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface TopBarProps {
  currentView: "mobile" | "desktop";
  onViewChange: (view: "mobile" | "desktop") => void;
  onPublish: () => void;
  /** Disables the button and shows a spinner while the publish request is
   *  in flight — prevents double-clicks firing the mutation twice. */
  isPublishing?: boolean;
}

export const TopBar = ({ currentView, onViewChange, onPublish, isPublishing = false }: TopBarProps) => {
  const handleLogoClick = () => {
    window.location.href = "/";
  };

  const isActive = (view: "mobile" | "desktop") => currentView === view;

  return (
    /* h-16 = 64px — matches the pt-16 / top-16 / h-[calc(100vh-64px)]
       contract used by the sidebars and canvas (reference §6) */
    <div className="w-full h-16 bg-card border-b border-border px-4 flex items-center justify-between">
      {/* Logo */}
      <button
        type="button"
        onClick={handleLogoClick}
        aria-label="Go to home"
        className="flex items-center gap-2.5 group cursor-pointer"
      >
        <div className="w-8 h-8 bg-primary group-hover:bg-primary-hover rounded-lg flex items-center justify-center transition-colors">
          <span className="text-primary-foreground font-extrabold text-sm">F</span>
        </div>
        <span className="text-sm font-bold text-foreground tracking-[-0.2px] group-hover:text-primary transition-colors">
          Finixmart
        </span>
      </button>

      {/* View toggle — segmented control, no shadows, bg contrast only */}
      <div
        role="group"
        aria-label="Preview view mode"
        className="flex items-center bg-muted rounded-lg p-0.5"
      >
        <button
          type="button"
          onClick={() => onViewChange("mobile")}
          aria-pressed={isActive("mobile")}
          className={cn(
            "flex items-center gap-1.5 px-3 h-8 rounded-md text-xs font-semibold transition-colors",
            isActive("mobile")
              ? "bg-card text-primary"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Smartphone size={15} />
          Mobile
        </button>

        <button
          type="button"
          onClick={() => onViewChange("desktop")}
          aria-pressed={isActive("desktop")}
          className={cn(
            "flex items-center gap-1.5 px-3 h-8 rounded-md text-xs font-semibold transition-colors",
            isActive("desktop")
              ? "bg-card text-primary"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Monitor size={15} />
          Desktop
        </button>
      </div>

      {/* Publish — shared Button primitive (reference §9) */}
      <Button onClick={onPublish} disabled={isPublishing} size="sm" className="gap-1.5 font-bold">
        {isPublishing ? (
          <Loader2 size={14} className="animate-spin" />
        ) : (
          <Send size={14} />
        )}
        {isPublishing ? "Publishing…" : "Publish"}
      </Button>
    </div>
  );
};