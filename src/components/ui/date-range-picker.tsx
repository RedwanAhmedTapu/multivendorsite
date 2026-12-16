"use client";

// Shared date-range picker — extracted from the Admin Ledger report
// (src/components/accounting/ReportSections.tsx) so every module gets the
// identical calendar popover: two-month range calendar, two-click selection,
// start → end footer with Clear.
//
// Values are ISO `yyyy-mm-dd` strings (same convention the Ledger and the
// vendor-orders filters already use). Local-timezone safe: dates are built
// with `new Date(y, m-1, d)` and serialized without UTC shifting.

import { useRef, useState } from "react";
import { CalendarDays } from "lucide-react";
import type { DateRange } from "react-day-picker";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export interface IsoDateRange {
  /** ISO yyyy-mm-dd, "" or undefined = open-ended. */
  from?: string;
  to?: string;
}

const toISODate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const fromISODate = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

const fmtISODate = (s: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(fromISODate(s));

export function DateRangePicker({
  value,
  onChange,
  placeholder = "Pick a start and end date",
  disabled = false,
  align = "start",
  months = 2,
  triggerClassName,
}: {
  value: IsoDateRange;
  onChange: (next: Required<IsoDateRange>) => void;
  placeholder?: string;
  disabled?: boolean;
  align?: "start" | "center" | "end";
  months?: number;
  /** Extra classes merged onto the trigger button (e.g. compact h-8 sizing). */
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  // react-day-picker reports {from: d, to: d} on the FIRST click of an empty
  // selection; this ref marks "start picked, waiting for end" so the popover
  // only closes on a real two-date range (or deliberate same-day re-click).
  const rangeStarted = useRef(false);

  const from = value.from || "";
  const to = value.to || "";

  const range: DateRange = {
    from: from ? fromISODate(from) : undefined,
    to: to ? fromISODate(to) : undefined,
  };

  const rangeLabel = !range.from
    ? ""
    : range.to
      ? `${fmtISODate(from)} — ${fmtISODate(to)}`
      : `${fmtISODate(from)} — …`;

  const emit = (nextFrom: string, nextTo: string) => onChange({ from: nextFrom, to: nextTo });

  const onSelect = (r: DateRange | undefined) => {
    if (!r?.from) {
      rangeStarted.current = false;
      emit("", "");
      return;
    }
    const fromKey = toISODate(r.from);
    const toKey = r.to ? toISODate(r.to) : "";
    const sameDay = !!r.to && fromKey === toKey;
    const nextFrom = fromKey;
    const nextTo = r.to && !sameDay ? toKey : sameDay && rangeStarted.current ? toKey : "";
    emit(nextFrom, nextTo);
    if ((r.to && !sameDay) || (sameDay && rangeStarted.current)) {
      rangeStarted.current = false;
      setOpen(false);
    } else {
      rangeStarted.current = true;
    }
  };

  const clear = () => {
    rangeStarted.current = false;
    emit("", "");
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          className={cn(
            "flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 text-left text-xs text-slate-800 outline-none transition",
            "placeholder:text-slate-400 focus:border-[#4FA9EC] focus:ring-2 focus:ring-primary/15 disabled:bg-slate-50 disabled:text-slate-400",
            triggerClassName,
          )}
        >
          <span className={cn("truncate", !rangeLabel && "text-slate-400")}>
            {rangeLabel || placeholder}
          </span>
          <CalendarDays className="h-3.5 w-3.5 flex-none text-slate-400" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align={align}>
        <Calendar
          mode="range"
          numberOfMonths={months}
          selected={range}
          onSelect={onSelect}
          defaultMonth={range.from}
        />
        {(from || to) && (
          <div className="flex items-center justify-between border-t border-slate-100 px-3 py-2">
            <span className="text-[11px] text-slate-500">
              {from ? fmtISODate(from) : "—"} → {to ? fmtISODate(to) : "—"}
            </span>
            <button
              type="button"
              onClick={clear}
              className="text-[11px] font-semibold text-primary hover:underline"
            >
              Clear
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
