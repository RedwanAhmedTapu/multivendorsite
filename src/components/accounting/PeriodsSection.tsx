"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CalendarDays, Landmark, Lock, LockOpen, Plus, X } from "lucide-react";
import type { AccountingPeriod } from "@/features/accountingApi";
import {
  useCloseAccountingPeriodMutation,
  useCreateAccountingPeriodMutation,
  useGetAccountingPeriodsQuery,
} from "@/features/accountingApi";
import { Badge, Button, Card, EmptyState, ErrorNotice, Field, Modal, Skeleton, cx, fmtDate, inputCls, selectCls, tdCls, thCls } from "./ui";
import type { AccountingEntity } from "./types";

const PERIOD_TYPES = [
  { value: "MONTHLY", label: "Monthly" },
  { value: "QUARTERLY", label: "Quarterly" },
  { value: "YEARLY", label: "Yearly" },
  { value: "CUSTOM", label: "Custom" },
];

const daysBetween = (start: string, end: string) => {
  const a = new Date(start).getTime();
  const b = new Date(end).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.max(0, Math.round((b - a) / 86_400_000)) + 1;
};

export default function PeriodsSection({ entity }: { entity: AccountingEntity }) {
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ periodName: "", periodType: "", startDate: "", endDate: "" });
  const [touched, setTouched] = useState(false);
  const [toClose, setToClose] = useState<AccountingPeriod | null>(null);

  const { data, isLoading, isError, error, refetch } = useGetAccountingPeriodsQuery({
    entityType: entity.entityType,
    entityId: entity.entityId,
  });
  const [createPeriod, { isLoading: saving }] = useCreateAccountingPeriodMutation();
  const [closePeriod, { isLoading: closing }] = useCloseAccountingPeriodMutation();

  const periods = [...(data?.data ?? [])].sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime());

  const resetForm = () => {
    setForm({ periodName: "", periodType: "", startDate: "", endDate: "" });
    setTouched(false);
    setCreating(false);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!form.periodName.trim() || !form.periodType || !form.startDate || !form.endDate) {
      return toast.error("Fill in all required fields");
    }
    if (new Date(form.startDate) >= new Date(form.endDate)) return toast.error("End date must be after start date");

    try {
      await createPeriod({
        periodName: form.periodName.trim(),
        periodType: form.periodType,
        startDate: form.startDate,
        endDate: form.endDate,
        entityType: entity.entityType,
        entityId: entity.entityId,
      }).unwrap();
      toast.success("Accounting period created");
      resetForm();
      refetch();
    } catch (err: any) {
      toast.error(err?.data?.message || "Failed to create period");
    }
  };

  const confirmClose = async () => {
    if (!toClose) return;
    try {
      await closePeriod(toClose.id).unwrap();
      toast.success(`Period ${toClose.periodName} closed`);
      setToClose(null);
      refetch();
    } catch (err: any) {
      toast.error(err?.data?.message || "Failed to close period");
    }
  };

  const err = (k: keyof typeof form) => touched && !form[k];

  return (
    <div className="space-y-3">
      <Card
        title="Accounting periods"
        subtitle={`${periods.filter((p) => !p.isClosed).length} open · ${periods.filter((p) => p.isClosed).length} closed`}
        action={
          !creating && (
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus className="h-3.5 w-3.5" /> New period
            </Button>
          )
        }
        flush
      >
        {creating && (
          <form onSubmit={submit} className="border-b border-slate-100 bg-slate-50/60 p-3">
            <div className="mb-2.5 flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">New accounting period</p>
              <button type="button" onClick={resetForm} className="rounded-md p-1 text-slate-400 hover:bg-white hover:text-slate-700" title="Close">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Period name">
                <input
                  value={form.periodName}
                  onChange={(e) => setForm({ ...form, periodName: e.target.value })}
                  placeholder="e.g. FY 2026 — November"
                  className={cx(inputCls, err("periodName") && "border-rose-400")}
                />
              </Field>
              <Field label="Period type">
                <select
                  value={form.periodType}
                  onChange={(e) => setForm({ ...form, periodType: e.target.value })}
                  className={cx(selectCls, err("periodType") && "border-rose-400")}
                >
                  <option value="">Select type</option>
                  {PERIOD_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </Field>
              <Field label="Start date">
                <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className={cx(inputCls, err("startDate") && "border-rose-400")} />
              </Field>
              <Field label="End date">
                <input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className={cx(inputCls, err("endDate") && "border-rose-400")} />
              </Field>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              {form.startDate && form.endDate && new Date(form.startDate) < new Date(form.endDate) ? (
                <p className="text-[11px] text-slate-500">Duration: <span className="font-semibold text-slate-700">{daysBetween(form.startDate, form.endDate)} days</span></p>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={resetForm}>Cancel</Button>
                <Button type="submit" size="sm" loading={saving}>Create period</Button>
              </div>
            </div>
          </form>
        )}

        {isError && <div className="border-b border-slate-100 p-3"><ErrorNotice error={error} onRetry={refetch} /></div>}

        {isLoading ? (
          <div className="p-4"><Skeleton rows={5} /></div>
        ) : periods.length === 0 ? (
          <div className="p-4">
            <EmptyState icon={<CalendarDays />} title="No accounting periods" body="Create a period to start closing the books." />
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[680px] border-collapse text-left text-[13px]">
                <thead>
                  <tr>
                    <th className={thCls}>Period</th>
                    <th className={thCls}>Type</th>
                    <th className={thCls}>Start</th>
                    <th className={thCls}>End</th>
                    <th className={thCls}>Duration</th>
                    <th className={thCls}>Status</th>
                    <th className={cx(thCls, "text-right")}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {periods.map((p) => (
                    <tr key={p.id} className="transition hover:bg-slate-50/70">
                      <td className={cx(tdCls, "font-medium text-slate-800")}>{p.periodName}</td>
                      <td className={tdCls}><Badge tone="slate">{p.periodType}</Badge></td>
                      <td className={cx(tdCls, "whitespace-nowrap text-slate-600")}>{fmtDate(p.startDate)}</td>
                      <td className={cx(tdCls, "whitespace-nowrap text-slate-600")}>{fmtDate(p.endDate)}</td>
                      <td className={cx(tdCls, "tabular-nums text-slate-600")}>{daysBetween(p.startDate, p.endDate)} days</td>
                      <td className={tdCls}>
                        {p.isClosed ? (
                          <Badge tone="slate"><Lock className="h-3 w-3" /> Closed</Badge>
                        ) : p.isActive ? (
                          <Badge tone="green"><LockOpen className="h-3 w-3" /> Open</Badge>
                        ) : (
                          <Badge tone="amber">Upcoming</Badge>
                        )}
                      </td>
                      <td className={cx(tdCls, "text-right")}>
                        {!p.isClosed && (
                          <button
                            type="button"
                            title="Close period"
                            onClick={() => setToClose(p)}
                            className="rounded-md p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Lock className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-2 p-3 md:hidden">
              {periods.map((p) => (
                <div key={p.id} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-slate-800">{p.periodName}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">{fmtDate(p.startDate)} – {fmtDate(p.endDate)} · {daysBetween(p.startDate, p.endDate)} days</p>
                    </div>
                    {!p.isClosed && (
                      <button
                        type="button"
                        title="Close period"
                        onClick={() => setToClose(p)}
                        className="rounded-md p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Lock className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="mt-2 flex items-center gap-1.5">
                    <Badge tone="slate">{p.periodType}</Badge>
                    {p.isClosed ? <Badge tone="slate">Closed</Badge> : p.isActive ? <Badge tone="green">Open</Badge> : <Badge tone="amber">Upcoming</Badge>}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </Card>

      <Modal
        open={!!toClose}
        title="Close accounting period"
        onClose={() => setToClose(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setToClose(null)} disabled={closing}>Cancel</Button>
            <Button variant="danger" onClick={confirmClose} loading={closing}>Close period</Button>
          </>
        }
      >
        <div className="space-y-2.5">
          <p className="text-[12px] leading-5 text-slate-600">
            Close <strong className="text-slate-900">{toClose?.periodName}</strong> ({fmtDate(toClose?.startDate)} – {fmtDate(toClose?.endDate)})?
            Once closed, vouchers dated inside this period can no longer be posted or edited.
          </p>
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] leading-4 text-amber-800">
            <Landmark className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Closing is meant for periods that have been fully reconciled and audited.
          </div>
        </div>
      </Modal>
    </div>
  );
}
