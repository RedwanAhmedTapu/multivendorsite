import React from "react";
import { Smartphone, Monitor, Send, Loader2, LayoutGrid } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface TopBarProps {
  currentView: "mobile" | "desktop";
  onViewChange: (view: "mobile" | "desktop") => void;
  onPublish: () => void;
  /** Disables the button and shows a spinner while the publish request is
   *  in flight — prevents double-clicks firing the mutation twice. */
  isPublishing?: boolean;
  /** Mobile/tablet only: opens the module palette sheet (hidden ≥md where the
   *  palette is a fixed column). */
  onOpenModules?: () => void;
}

export const TopBar = ({ currentView, onViewChange, onPublish, isPublishing = false, onOpenModules }: TopBarProps) => {
  const handleLogoClick = () => {
    window.location.href = "/";
  };

  const isActive = (view: "mobile" | "desktop") => currentView === view;

  return (
    /* h-16 = 64px — matches the pt-16 / top-16 / h-[calc(100vh-64px)]
       contract used by the sidebars and canvas (reference §6) */
    <div className="w-full h-16 bg-card border-b border-border px-3 sm:px-4 flex items-center justify-between gap-2">
      {/* Logo + workspace label */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={handleLogoClick}
          aria-label="Go to home"
          className="flex items-center gap-2.5 group cursor-pointer shrink-0"
        >
          <div className="w-8 h-8 bg-primary group-hover:bg-primary-hover rounded-lg flex items-center justify-center transition-colors">
            <span className="text-primary-foreground font-extrabold text-sm">F</span>
          </div>
          <span className="hidden sm:block text-sm font-bold text-foreground tracking-[-0.2px] group-hover:text-primary transition-colors">
            Finixmart
          </span>
        </button>
        <span className="hidden md:inline-flex items-center h-5 px-2 rounded-md bg-muted text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          Store Editor
        </span>
      </div>

      {/* Center: view toggle + mobile palette access */}
      <div className="flex items-center gap-2">
        {/* Mobile/tablet: open the module palette sheet */}
        {onOpenModules && (
          <button
            type="button"
            onClick={onOpenModules}
            className="md:hidden flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-border bg-card text-muted-foreground hover:text-foreground hover:border-border-strong text-xs font-semibold transition-colors"
            aria-label="Open module palette"
          >
            <LayoutGrid size={14} />
            <span className="hidden min-[420px]:inline">Modules</span>
          </button>
        )}

        {/* View toggle — segmented control */}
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
              "flex items-center gap-1.5 px-2.5 sm:px-3 h-8 rounded-md text-xs font-semibold transition-colors",
              isActive("mobile")
                ? "bg-card text-primary"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Smartphone size={15} />
            <span className="hidden sm:inline">Mobile</span>
          </button>

          <button
            type="button"
            onClick={() => onViewChange("desktop")}
            aria-pressed={isActive("desktop")}
            className={cn(
              "flex items-center gap-1.5 px-2.5 sm:px-3 h-8 rounded-md text-xs font-semibold transition-colors",
              isActive("desktop")
                ? "bg-card text-primary"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Monitor size={15} />
            <span className="hidden sm:inline">Desktop</span>
          </button>
        </div>
      </div>

      {/* Publish — shared Button primitive (reference §9) */}
      <Button onClick={onPublish} disabled={isPublishing} size="sm" className="gap-1.5 font-bold shrink-0">
        {isPublishing ? (
          <Loader2 size={14} className="animate-spin" />
        ) : (
          <Send size={14} />
        )}
        <span className="hidden min-[420px]:inline">{isPublishing ? "Publishing…" : "Publish"}</span>
        {isPublishing && <span className="min-[420px]:hidden">…</span>}
      </Button>
    </div>
  );
};
