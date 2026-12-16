// components/offers/shared/offer-form-fields.tsx
//
// Small form building blocks for the offer dialogs: a labelled field with an
// inline error, a grouped section, and a date picker that keeps ISO strings.

"use client";

import * as React from "react";
import { CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export function OfferField({
  id,
  label,
  hint,
  error,
  required,
  children,
  className,
}: {
  id?: string;
  label: string;
  hint?: React.ReactNode;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id} className="text-xs font-semibold text-slate-600">
        {label}
        {required && <span className="ml-0.5 text-rose-500" aria-hidden>*</span>}
      </Label>
      {children}
      {error ? (
        <p id={id ? `${id}-error` : undefined} role="alert" className="text-xs font-medium text-[#E05252]">{error}</p>
      ) : hint ? (
        <p className="text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

export function OfferFormSection({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-3 rounded-xl border border-slate-200/90 bg-slate-50/50 p-3.5">
      <legend className="sr-only">{title}</legend>
      <div aria-hidden>
        <p className="text-[13px] font-semibold text-slate-900">{title}</p>
        {description && <p className="text-xs text-slate-500">{description}</p>}
      </div>
      {children}
    </fieldset>
  );
}

export const offerInputClass = "h-9 rounded-md border-slate-300 bg-white text-[13px] focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20";

export function OfferDateField({
  value,
  onChange,
  placeholder = "Pick a date",
  clearable,
  invalid,
  id,
  disabledBefore,
}: {
  value?: string | Date | null;
  onChange: (iso: string | undefined) => void;
  placeholder?: string;
  clearable?: boolean;
  invalid?: boolean;
  id?: string;
  disabledBefore?: Date;
}) {
  const [open, setOpen] = React.useState(false);
  const date = value ? new Date(value) : undefined;
  const valid = date && Number.isFinite(date.getTime());
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          aria-invalid={invalid || undefined}
          className={cn("h-9 w-full justify-start rounded-md border-slate-300 bg-white text-left text-[13px] font-normal", !valid && "text-slate-400", invalid && "border-rose-300")}
        >
          <CalendarIcon className="mr-2 h-4 w-4 text-slate-400" />
          {valid ? format(date, "dd MMM yyyy") : placeholder}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto rounded-lg p-0" align="start">
        <Calendar
          mode="single"
          selected={valid ? date : undefined}
          onSelect={(d) => { onChange(d ? d.toISOString() : undefined); setOpen(false); }}
          disabled={disabledBefore ? { before: disabledBefore } : undefined}
          initialFocus
        />
        {clearable && valid && (
          <div className="border-t border-slate-200/80 p-2">
            <Button type="button" variant="ghost" size="sm" className="w-full text-slate-600" onClick={() => { onChange(undefined); setOpen(false); }}>
              Clear date
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

/** Number input value → number | undefined (never NaN). */
export function parseNumberInput(raw: string): number | undefined {
  if (raw.trim() === "") return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
}
