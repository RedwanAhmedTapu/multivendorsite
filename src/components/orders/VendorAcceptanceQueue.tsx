"use client";

// src/components/orders/VendorAcceptanceQueue.tsx
//
// Admin vendor-order acceptance queue (P1-1) — embedded as the "Needs
// attention" section of the unified Order Management page
// (/admin-dashboard/order and /admin-dashboard/order-acceptance).
// Backend enforces requirePermission("orderManagement"); the sidebar entry
// only hides the link.
//
// GET /api/admin-orders/acceptance-queue — REJECTED/EXPIRED legs awaiting a
// decision, or PENDING legs (optionally only past deadline). Actions:
//   REINSTATE — back to PENDING with a fresh acceptance deadline (per-leg).
//   CANCEL    — delegates to the WHOLE-order cancel (all vendor legs); the UI
//               says so explicitly and requires a reason category.
//   REMINDER  — manual pre-expiry vendor reminder (cooldown-guarded).
// The acceptance-hours setting is editable inline (existing deadlines are
// immutable — the setting only affects new attempts).
// "View order" delegates to the host page's OrderDetailDrawer via onViewOrder
// so there is exactly one drawer instance per page.

import { useMemo, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Inbox,
  Loader2,
  BellRing,
  RefreshCw,
  Settings2,
  Store,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import {
  useGetAdminAcceptanceQueueQuery,
  useReviewAdminAcceptanceMutation,
  useSendAdminAcceptanceReminderMutation,
  useGetAdminAcceptanceSettingsQuery,
  useSetAdminAcceptanceSettingsMutation,
  type AcceptanceQueueRow,
} from "@/features/adminOrderApi";
import { formatDateTime, formatMoney } from "@/lib/orders/order-review";
import { Btn, Input, Modal, Select, Skeleton } from "./ui";
import { AcceptanceTimeline } from "./AcceptanceTimeline";

type QueueTab = "review" | "pending" | "expired-window";
const PAGE_SIZE = 20;
const CANCEL_CATEGORIES = ["VENDOR_UNABLE", "CUSTOMER_REQUEST", "FRAUD", "OUT_OF_STOCK", "OTHER"] as const;

function deadlineLabel(iso: string | null): { text: string; overdue: boolean } {
  if (!iso) return { text: "No deadline (legacy)", overdue: false };
  const ms = new Date(iso).getTime() - Date.now();
  if (Number.isNaN(ms)) return { text: "—", overdue: false };
  if (ms <= 0) return { text: `Expired ${formatDateTime(iso)}`, overdue: true };
  const h = Math.floor(ms / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  return { text: `Due in ${h > 0 ? `${h}h ${m}m` : `${m}m`} · ${formatDateTime(iso)}`, overdue: false };
}

function AcceptanceBadge({ row }: { row: AcceptanceQueueRow }) {
  const map: Record<string, { label: string; cls: string }> = {
    PENDING: { label: "Pending", cls: "border-amber-300 bg-amber-50 text-amber-700" },
    REJECTED: { label: "Rejected", cls: "border-red-300 bg-red-50 text-red-700" },
    EXPIRED: { label: "Expired", cls: "border-slate-300 bg-slate-100 text-slate-600" },
  };
  const b = map[row.acceptanceStatus] ?? map.PENDING;
  return <span className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${b.cls}`}>{b.label}</span>;
}

function reminderLabel(row: AcceptanceQueueRow): { text: string; failed: boolean } | null {
  const latest = row.reminderEvents?.[0];
  if (!latest) return null;
  const failed = latest.reason?.startsWith("failed:") ?? false;
  const label = latest.event === "REMINDER_MANUAL" ? "manual" : latest.event === "REMINDER_60M" ? "auto (1h)" : latest.event === "REMINDER_15M" ? "auto (15m)" : "auto";
  return { text: `Last reminder: ${label} · ${formatDateTime(latest.createdAt)}${failed ? " · delivery failed" : ""}`, failed };
}

function QueueCard({ row, onReview, onViewOrder, onRemind }: { row: AcceptanceQueueRow; onReview: (action: "REINSTATE" | "CANCEL") => void; onViewOrder: (orderId: string) => void; onRemind: (row: AcceptanceQueueRow) => void }) {
  const dl = deadlineLabel(row.acceptanceDeadlineAt);
  const flagged = row.acceptanceStatus === "REJECTED" || row.acceptanceStatus === "EXPIRED";
  // Send-reminder is only meaningful while the leg is still awaiting a
  // decision and the deadline hasn't passed.
  const canRemind = row.acceptanceStatus === "PENDING" && !!row.acceptanceDeadlineAt && !dl.overdue;
  // Latest recorded attempt (newest first) — explains EXPIRED legs and shows
  // the most recent rejection/system note without opening the order.
  const latestEvent = row.acceptanceEvents?.[0];
  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-bold text-slate-900">
              {row.order?.orderNumber ?? row.orderId.slice(-8).toUpperCase()}
            </span>
            <AcceptanceBadge row={row} />
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              {row.status}
            </span>
          </div>
          <p className="flex items-center gap-1.5 text-xs text-slate-500">
            <Store className="size-3.5" aria-hidden />
            {row.vendor?.storeName ?? row.vendorId}
            {" · "}
            {row.order?.user?.name ?? row.order?.user?.phone ?? "Guest"}
            {" · "}
            {formatMoney(row.order?.totalAmount)}
            {row.order?.paymentmethod ? ` · ${row.order.paymentmethod}` : ""}
          </p>
          <p className={`flex items-center gap-1.5 text-xs font-medium ${dl.overdue ? "text-red-600" : "text-slate-500"}`}>
            <Clock className="size-3.5" aria-hidden />
            {dl.text}
          </p>
          {row.rejectionReason && (
            <p className="rounded-md bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
              Vendor reason: {row.rejectionReason}
            </p>
          )}
          {row.acceptanceStatus === "EXPIRED" && !row.rejectionReason && latestEvent?.reason && (
            <p className="rounded-md bg-slate-100 px-2.5 py-1.5 text-xs text-slate-600">
              {latestEvent.event === "EXPIRED" ? "Expired: " : ""}{latestEvent.reason}
            </p>
          )}
          {(row.acceptanceEvents?.length ?? 0) > 1 && (
            <details className="text-xs text-slate-500">
              <summary className="cursor-pointer font-medium text-slate-500 hover:text-slate-700">
                Acceptance history ({row.acceptanceEvents!.length})
              </summary>
              <div className="mt-2">
                <AcceptanceTimeline events={[...row.acceptanceEvents!].reverse()} />
              </div>
            </details>
          )}
          {reminderLabel(row) && (
            <p className={`text-xs ${reminderLabel(row)!.failed ? "font-medium text-red-600" : "text-slate-500"}`}>
              <BellRing className="mr-1 inline size-3.5 align-[-2px]" aria-hidden />
              {reminderLabel(row)!.text}
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          <Btn type="button" variant="outline" size="auto" onClick={() => onViewOrder(row.orderId)} className="h-9">
            View order
          </Btn>
          {canRemind && (
            <Btn type="button" variant="outline" size="auto" onClick={() => onRemind(row)} className="h-9">
              <BellRing className="size-4" aria-hidden />
              Send reminder
            </Btn>
          )}
          {flagged && (
            <>
              <Btn type="button" size="auto" onClick={() => onReview("REINSTATE")} className="h-9">
                <CheckCircle2 className="size-4" aria-hidden />
                Reinstate
              </Btn>
              <Btn type="button" variant="outline" size="auto" onClick={() => onReview("CANCEL")} className="h-9 text-red-600">
                <XCircle className="size-4" aria-hidden />
                Cancel order
              </Btn>
            </>
          )}
        </div>
      </div>
    </li>
  );
}

function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data } = useGetAdminAcceptanceSettingsQuery(undefined, { skip: !open });
  const [setHours, { isLoading }] = useSetAdminAcceptanceSettingsMutation();
  const [hours, setHoursValue] = useState<string | null>(null);
  const current = data?.data?.hours;
  const value = hours ?? String(current ?? "");

  const save = async () => {
    const n = Number(value);
    if (!Number.isFinite(n) || n < 1 || n > 720) {
      toast.error("Hours must be between 1 and 720");
      return;
    }
    try {
      await setHours({ hours: n }).unwrap();
      toast.success(`Acceptance window set to ${n} hour(s). Existing deadlines are unchanged.`);
      onClose();
    } catch (e: any) {
      toast.error(e?.data?.message || "Couldn't update the setting");
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Acceptance window" description="Hours a vendor has to accept or reject a confirmed order. Applies to new attempts only.">
      <div className="space-y-3 p-4">
        <label className="block text-xs font-semibold text-slate-600">
          Hours (default 24)
          <Input className="mt-1" type="number" min={1} max={720} value={value} onChange={(e) => setHoursValue(e.target.value)} />
        </label>
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-100 p-4">
        <Btn type="button" variant="outline" size="auto" onClick={onClose}>Close</Btn>
        <Btn type="button" size="auto" onClick={save} disabled={isLoading || !value}>
          {isLoading ? <Loader2 className="size-4 animate-spin" /> : null}
          Save
        </Btn>
      </div>
    </Modal>
  );
}

function ReviewDialog({
  row,
  action,
  onClose,
}: {
  row: AcceptanceQueueRow | null;
  action: "REINSTATE" | "CANCEL" | null;
  onClose: () => void;
}) {
  const [review, { isLoading }] = useReviewAdminAcceptanceMutation();
  const [note, setNote] = useState("");
  const [category, setCategory] = useState<string>("OTHER");
  const isCancel = action === "CANCEL";

  const submit = async () => {
    if (!row || !action) return;
    try {
      await review({
        orderId: row.orderId,
        vendorOrderId: row.id,
        action,
        note: note.trim() || undefined,
        ...(isCancel ? { reasonCategory: category } : {}),
      }).unwrap();
      toast.success(isCancel ? "Order cancelled" : "Order reinstated for acceptance");
      onClose();
    } catch (e: any) {
      toast.error(e?.data?.message || "Action failed");
    }
  };

  return (
    <Modal
      open={!!row && !!action}
      onClose={onClose}
      title={isCancel ? "Cancel this order?" : "Reinstate for acceptance?"}
      description={
        isCancel
          ? "CANCEL affects the WHOLE order — every vendor's items are cancelled, stock is released and any payment is refunded through the normal flow. This cannot be undone per-leg."
          : "The vendor leg returns to Pending acceptance with a fresh deadline. The vendor will be able to accept or reject again."
      }
    >
      <div className="space-y-3 p-4">
        {isCancel && (
          <label className="block text-xs font-semibold text-slate-600">
            Reason category (required)
            <Select className="mt-1" value={category} onChange={(e) => setCategory(e.target.value)}>
              {CANCEL_CATEGORIES.map((c) => <option key={c} value={c}>{c.replace(/_/g, " ")}</option>)}
            </Select>
          </label>
        )}
        <label className="block text-xs font-semibold text-slate-600">
          Note {isCancel ? "(optional)" : "(optional)"}
          <textarea
            className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs outline-none focus:border-slate-500"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={isCancel ? "Why is the order being cancelled?" : "Note for the audit trail…"}
          />
        </label>
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-100 p-4">
        <Btn type="button" variant="outline" size="auto" onClick={onClose}>Back</Btn>
        <Btn
          type="button"
          variant={isCancel ? "danger" : "primary"}
          size="auto"
          onClick={submit}
          disabled={isLoading}
        >
          {isLoading ? <Loader2 className="size-4 animate-spin" /> : null}
          {isCancel ? "Cancel whole order" : "Reinstate"}
        </Btn>
      </div>
    </Modal>
  );
}

function ReminderDialog({ row, onClose }: { row: AcceptanceQueueRow | null; onClose: () => void }) {
  const [sendReminder, { isLoading }] = useSendAdminAcceptanceReminderMutation();
  const [sent, setSent] = useState(false);

  const submit = async () => {
    if (!row) return;
    try {
      await sendReminder({ orderId: row.orderId, vendorOrderId: row.id }).unwrap();
      setSent(true);
      toast.success("Reminder sent to the vendor");
    } catch (e: any) {
      toast.error(e?.data?.message || "Couldn't send the reminder");
    }
  };

  return (
    <Modal
      open={!!row}
      onClose={onClose}
      title="Send acceptance reminder?"
      description={
        sent
          ? "The vendor has been notified."
          : `Notify ${row?.vendor?.storeName ?? "the vendor"} that order ${row?.order?.orderNumber ?? ""} still needs an accept/reject decision before the deadline.`
      }
    >
      <div className="space-y-3 p-4">
        {!sent && (
          <p className="rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
            Reminders are rate-limited — a manual reminder can be sent once per cooldown window (default 60 minutes). Automatic 1-hour and 15-minute reminders may also fire.
          </p>
        )}
        <p className="text-xs text-slate-500">
          Deadline: {deadlineLabel(row?.acceptanceDeadlineAt ?? null).text}
        </p>
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-100 p-4">
        <Btn type="button" variant="outline" size="auto" onClick={onClose}>{sent ? "Close" : "Back"}</Btn>
        {!sent && (
          <Btn type="button" size="auto" onClick={submit} disabled={isLoading}>
            {isLoading ? <Loader2 className="size-4 animate-spin" /> : <BellRing className="size-4" aria-hidden />}
            Send reminder
          </Btn>
        )}
      </div>
    </Modal>
  );
}

/**
 * Embeddable acceptance queue — tabs, cards, dialogs. "View order" delegates
 * to the host page via onViewOrder so the unified page keeps a single
 * OrderDetailDrawer.
 */
export function AcceptanceQueuePanel({ onViewOrder }: { onViewOrder: (orderId: string) => void }) {
  const [tab, setTab] = useState<QueueTab>("review");
  const [page, setPage] = useState(1);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<{ row: AcceptanceQueueRow; action: "REINSTATE" | "CANCEL" } | null>(null);
  const [remindTarget, setRemindTarget] = useState<AcceptanceQueueRow | null>(null);

  const params = useMemo(() => {
    if (tab === "review") return { status: undefined as string | undefined, page, limit: PAGE_SIZE };
    if (tab === "pending") return { status: "PENDING", breachingOnly: true, page, limit: PAGE_SIZE };
    return { status: "PENDING", page, limit: PAGE_SIZE };
  }, [tab, page]);

  const { data, isLoading, isFetching, isError, refetch } = useGetAdminAcceptanceQueueQuery(params, { refetchOnMountOrArgChange: true });
  const payload = data?.data;
  const rows = payload?.rows ?? [];
  const total = payload?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const tabs: { key: QueueTab; label: string }[] = [
    { key: "review", label: "Needs review" },
    { key: "pending", label: "Past deadline" },
    { key: "expired-window", label: "All pending" },
  ];

  const submitTab = (t: QueueTab) => { setTab(t); setPage(1); };

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label="Queue">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => submitTab(t.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${tab === t.key ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <Btn type="button" variant="outline" size="auto" onClick={() => setSettingsOpen(true)} className="h-8">
            <Settings2 className="size-3.5" aria-hidden />
            Window
          </Btn>
          <Btn type="button" variant="outline" size="auto" onClick={() => refetch()} disabled={isFetching} className="h-8">
            <RefreshCw className={isFetching ? "animate-spin" : undefined} aria-hidden />
          </Btn>
        </div>
        <p className="text-xs text-slate-500">{total} leg{total === 1 ? "" : "s"}</p>
      </div>

      {isLoading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 w-full rounded-2xl" />)}
          </div>
        ) : isError ? (
          <div className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertTriangle className="size-5" aria-hidden />
            Couldn't load the acceptance queue.
            <Btn type="button" variant="outline" size="auto" onClick={() => refetch()}>Retry</Btn>
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <Inbox className="size-8 text-slate-300" aria-hidden />
            <p className="text-sm font-semibold text-slate-600">Nothing here</p>
            <p className="text-xs text-slate-400">No vendor legs match this view right now.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {rows.map((row) => (
              <QueueCard
                key={row.id}
                row={row}
                onReview={(action) => setReviewTarget({ row, action })}
                onViewOrder={onViewOrder}
                onRemind={setRemindTarget}
              />
            ))}
          </ul>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2">
            <Btn type="button" variant="outline" size="auto" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1 || isFetching} className="h-9">
              <ChevronLeft className="size-4" aria-hidden /> Prev
            </Btn>
            <span className="text-xs font-semibold text-slate-500">Page {page} of {totalPages}</span>
            <Btn type="button" variant="outline" size="auto" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages || isFetching} className="h-9">
              Next <ChevronRight className="size-4" aria-hidden />
            </Btn>
          </div>
        )}

      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <ReviewDialog
        key={reviewTarget ? `${reviewTarget.row.id}:${reviewTarget.action}` : "closed"}
        row={reviewTarget?.row ?? null}
        action={reviewTarget?.action ?? null}
        onClose={() => setReviewTarget(null)}
      />
      <ReminderDialog
        key={remindTarget ? remindTarget.id : "reminder-closed"}
        row={remindTarget}
        onClose={() => setRemindTarget(null)}
      />
    </div>
  );
}
