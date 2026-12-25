"use client";

// Shared P1-1 acceptance audit timeline — used by the admin order drawer
// (full events incl. actorId) and the vendor order drawer (vendor-safe
// projection without actorId). Renders recorded events only; nothing is
// inferred when history is absent.

import { CheckCircle2, XCircle, Clock, Undo2, Ban, CircleDot } from "lucide-react";

export interface AcceptanceTimelineEvent {
  id: string;
  /** PENDING | ACCEPTED | REJECTED | EXPIRED | REINSTATED | CANCELLED */
  event: string;
  /** VENDOR | ADMIN | SYSTEM | CUSTOMER */
  actorType: string;
  actorId?: string | null;
  reason?: string | null;
  deadlineAt?: string | null;
  createdAt: string;
}

const EVENT_META: Record<string, { label: string; icon: typeof CheckCircle2; cls: string }> = {
  PENDING: { label: "Awaiting vendor response", icon: CircleDot, cls: "text-amber-600" },
  ACCEPTED: { label: "Accepted", icon: CheckCircle2, cls: "text-emerald-600" },
  REJECTED: { label: "Rejected by vendor", icon: XCircle, cls: "text-red-600" },
  EXPIRED: { label: "Acceptance window expired", icon: Clock, cls: "text-slate-500" },
  REINSTATED: { label: "Reinstated by admin", icon: Undo2, cls: "text-sky-600" },
  CANCELLED: { label: "Cancelled", icon: Ban, cls: "text-rose-600" },
};

const ACTOR_LABEL: Record<string, string> = {
  VENDOR: "Vendor",
  ADMIN: "Admin",
  SYSTEM: "System",
  CUSTOMER: "Customer",
};

function fmt(iso: string) {
  return new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}

export function AcceptanceTimeline({ events, showActorId = false }: { events: AcceptanceTimelineEvent[]; showActorId?: boolean }) {
  if (!events || events.length === 0) {
    return <p className="py-4 text-center text-[11px] text-slate-400">No acceptance events recorded for this order leg.</p>;
  }
  return (
    <ol className="space-y-2">
      {events.map((ev) => {
        const meta = EVENT_META[ev.event] ?? { label: ev.event, icon: CircleDot, cls: "text-slate-500" };
        const Icon = meta.icon;
        return (
          <li key={ev.id} className="flex items-start gap-2.5 rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2">
            <Icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${meta.cls}`} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-medium text-slate-700">
                {meta.label}
                <span className="ml-1.5 text-[10px] font-normal text-slate-400">
                  {ACTOR_LABEL[ev.actorType] ?? ev.actorType}
                  {showActorId && ev.actorId ? ` · ${ev.actorId.slice(-8)}` : ""}
                  {" · "}{fmt(ev.createdAt)}
                </span>
              </p>
              {ev.reason && <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">{ev.reason}</p>}
              {ev.deadlineAt && (ev.event === "PENDING" || ev.event === "EXPIRED" || ev.event === "REINSTATED") && (
                <p className="mt-0.5 text-[10px] text-slate-400">Deadline was {fmt(ev.deadlineAt)}</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
