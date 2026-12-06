"use client";

// Stage 2 payout design surface. It does not introduce a new visual language:
// the Professional Blue kit already used across the admin consoles is
// re-exported here so every rebuilt payout screen imports from one place.
// Only formatters and the "Unavailable" affordance are new.

import type { ReactNode } from "react";

export {
  cx,
  INDIGO,
  PLUM,
  inputCls,
  textareaCls,
  tableCls,
  thCls,
  tdCls,
  moneyCls,
  codeCls,
  PayoutShell,
  Breadcrumb,
  PageTabs,
  PageHeader,
  Card,
  StatCard,
  Badge,
  StatusChip,
  Button,
  Field,
  Toggle,
  Notice,
  EmptyState,
  Skeleton,
  Modal,
  Drawer,
  ReasonDialog,
  PillTabs,
  FilterBar,
  SearchBox,
  Pager,
  Avatar,
  MethodIcon,
  Progress,
  KeyValue,
  MonthlyBars,
  Dot,
} from "@/components/payouts/ui";

export { statusMeta, prettyStatus, INSTRUMENT_LABEL } from "@/components/payouts/status";
export type { ChipTone, PayoutStatusKind } from "@/components/payouts/status";

export {
  taka,
  taka as money,
  takaShort,
  dateText,
  dateTimeText,
  monthLabel,
  CYCLE_LABEL,
  WEEKDAYS,
} from "@/lib/billing/format";

export const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "V";

export const shortId = (id: string | null | undefined, len = 8) =>
  id ? `${id.slice(0, len).toUpperCase()}` : "—";

export const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

export const daysUntil = (iso?: string | null) => {
  if (!iso) return null;
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return null;
  return Math.max(0, Math.ceil((d.getTime() - Date.now()) / 86_400_000));
};

/**
 * Rendered wherever the backend does not track a value the design calls for.
 * Deliberately never renders a zero — a zero is a real figure, "not tracked"
 * is the absence of one.
 */
export function Unavailable({
  label = "Not tracked",
  hint,
  block,
}: {
  label?: string;
  hint?: string;
  block?: boolean;
}) {
  return (
    <span
      title={hint ?? "This figure is not tracked by the payout ledger."}
      className={
        block
          ? "inline-flex w-full items-center justify-center gap-1 rounded-md border border-dashed border-[#C9D6E2] bg-[#F6F9FC] px-2 py-1 text-[11px] font-medium text-[#8AA0B2]"
          : "inline-flex items-center gap-1 rounded-md border border-dashed border-[#C9D6E2] bg-[#F6F9FC] px-1.5 py-0.5 text-[10px] font-medium text-[#8AA0B2]"
      }
    >
      <span aria-hidden>—</span>
      {label}
    </span>
  );
}

/** Section sub-heading used inside cards when a full Card header is too heavy. */
export function SubHead({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2 flex items-center justify-between gap-2">
      <h3 className="text-[12px] font-semibold text-[#172B3A]">{children}</h3>
      {right}
    </div>
  );
}

/** Compact "label / value" stack for dense drawers. */
export function MiniStat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="rounded-lg border border-[#EFF4F9] bg-[#F6F9FC] p-2.5">
      <div className="text-[10px] font-medium uppercase tracking-[0.06em] text-[#647789]">{label}</div>
      <div className="mt-0.5 text-[15px] font-bold tabular-nums text-[#172B3A]">{value}</div>
      {hint ? <div className="mt-0.5 text-[11px] text-[#8AA0B2]">{hint}</div> : null}
    </div>
  );
}
