import { ArrowDown, ArrowUp, Trash2, Copy, Lock } from "lucide-react";
import { cn } from "@/lib/utils";

interface ComponentHandlerProps {
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onCopy?: () => void;
  onDelete?: () => void;
  /** When true the header is locked — all actions are hidden and a lock badge shown */
  isLocked?: boolean;
}

const RailButton = ({
  onClick,
  title,
  disabled,
  danger,
  children,
  className,
}: {
  onClick?: () => void;
  title: string;
  disabled?: boolean;
  danger?: boolean;
  children: React.ReactNode;
  className?: string;
}) => (
  <button
    type="button"
    onClick={(e) => { e.stopPropagation(); if (!disabled) onClick?.(); }}
    disabled={disabled}
    title={title}
    aria-label={title}
    className={cn(
      "w-8 h-8 flex items-center justify-center transition-colors",
      disabled
        ? "opacity-30 cursor-not-allowed"
        : danger
          ? "hover:bg-destructive/10 text-destructive"
          : "hover:bg-muted text-muted-foreground hover:text-foreground",
      className
    )}
  >
    {children}
  </button>
);

export const ComponentHandler = ({
  onMoveUp,
  onMoveDown,
  onCopy,
  onDelete,
  isLocked = false,
}: ComponentHandlerProps) => {

  // ── Locked header — show only a static lock indicator ─────────────────────
  if (isLocked) {
    return (
      <div className="absolute -right-9 top-1/2 -translate-y-1/2 z-50">
        <div
          className="w-8 h-8 bg-card border border-border rounded-lg shadow-[0_1px_2px_rgba(15,23,42,0.08)] flex items-center justify-center"
          title="Store Header is pinned and cannot be moved or deleted"
        >
          <Lock size={13} className="text-muted-foreground" />
        </div>
      </div>
    );
  }

  // ── Normal module actions ──────────────────────────────────────────────────
  return (
    <div
      role="toolbar"
      aria-label="Module actions"
      className="absolute -right-10 top-1/2 -translate-y-1/2 bg-card border border-border rounded-lg shadow-[0_4px_14px_-4px_rgba(15,23,42,0.15)] flex flex-col z-50 overflow-hidden"
    >
      <RailButton onClick={onMoveUp} title="Move up" disabled={!onMoveUp} className="first:rounded-t-lg">
        <ArrowUp size={15} />
      </RailButton>
      <div className="border-t border-border" />
      <RailButton onClick={onMoveDown} title="Move down" disabled={!onMoveDown}>
        <ArrowDown size={15} />
      </RailButton>
      <div className="border-t border-border" />
      <RailButton onClick={onCopy} title="Duplicate" disabled={!onCopy}>
        <Copy size={15} />
      </RailButton>
      <div className="border-t border-border" />
      <RailButton onClick={onDelete} title="Delete" disabled={!onDelete} danger className="last:rounded-b-lg">
        <Trash2 size={15} />
      </RailButton>
    </div>
  );
};
