"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { CalendarDays, Check, Download, Eye, Lock, Plus, Printer, Receipt, RotateCcw, Search, XCircle } from "lucide-react";
import type { DateRange } from "react-day-picker";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Voucher } from "@/features/accountingApi";
import {
  useCancelVoucherMutation,
  useGetVouchersQuery,
  useLazyGetVouchersQuery,
  useLockVoucherMutation,
  usePostVoucherMutation,
  useReverseVoucherMutation,
} from "@/features/accountingApi";
import { Badge, Button, Card, EmptyState, ErrorNotice, Field, Modal, Skeleton, cx, fmtDate, inputCls, money, selectCls, tableCls, tdCls, textareaCls, thCls, type Tone } from "./ui";
import { PrintTable, type PrintRow } from "./print/PrintTable";
import type { AccountingEntity } from "./types";
import { exportStyledWorkbook, type ExportRow } from "@/utils/accountingExport";

const STATUS_TONE: Record<string, Tone> = { DRAFT: "amber", POSTED: "green", REVERSED: "red", CANCELLED: "slate" };
const STATUS_LABEL: Record<string, string> = { DRAFT: "Draft", POSTED: "Posted", REVERSED: "Reversed", CANCELLED: "Cancelled" };
const TYPE_TONE: Record<string, Tone> = {
  RECEIPT: "green",
  PAYMENT: "red",
  JOURNAL: "slate",
  SALES: "violet",
  PURCHASE: "amber",
  EXPENSE: "red",
  DELIVERY: "sky",
  COMMISSION: "indigo",
  SETTLEMENT: "sky",
  REFUND: "red",
  PAYOUT: "violet",
  OPENING: "green",
  CLOSING: "slate",
};
const PAGE_SIZES = [10, 20, 50, 100];

const toISODate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const fromISODate = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

export default function VouchersSection({ entity, onCreate }: { entity: AccountingEntity; onCreate: () => void }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [type, setType] = useState("all");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [detail, setDetail] = useState<Voucher | null>(null);
  const [printFrom, setPrintFrom] = useState("");
  const [printTo, setPrintTo] = useState("");
  const [printDocs, setPrintDocs] = useState<Voucher[] | null>(null);
  const [printLoading, setPrintLoading] = useState(false);
  const [rangeOpen, setRangeOpen] = useState(false);
  // react-day-picker reports {from: d, to: d} on the FIRST click of an empty
  // selection, so a bare from+to check would close the picker instantly. This
  // ref marks "start date picked, waiting for the end date" — the picker only
  // closes once a real two-date range (or a deliberate same-day second click)
  // is selected.
  const rangeStarted = useRef(false);
  const [action, setAction] = useState<"lock" | "reverse" | "cancel" | null>(null);
  const [target, setTarget] = useState<Voucher | null>(null);
  const [reason, setReason] = useState("");

  const { data, isLoading, isError, error, refetch } = useGetVouchersQuery({
    entityType: entity.entityType,
    entityId: entity.entityId,
    page,
    limit,
    status: status !== "all" ? status : undefined,
    voucherType: type !== "all" ? type : undefined,
  });
  const [postVoucher, { isLoading: isPosting }] = usePostVoucherMutation();
  const [lockVoucher, { isLoading: isLocking }] = useLockVoucherMutation();
  const [reverseVoucher, { isLoading: isReversing }] = useReverseVoucherMutation();
  const [cancelVoucher, { isLoading: isCancelling }] = useCancelVoucherMutation();
  const [fetchAllVouchers, { isFetching: isExporting }] = useLazyGetVouchersQuery();

  const rows = useMemo(() => {
    const list = data?.data ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((v) => v.voucherNumber.toLowerCase().includes(q) || (v.narration ?? "").toLowerCase().includes(q));
  }, [data, search]);

  const total = data?.pagination?.total ?? 0;
  const pages = data?.pagination?.pages ?? 1;
  const start = total === 0 ? 0 : (page - 1) * limit + 1;
  const end = total === 0 ? 0 : Math.min(page * limit, total);

  const resetPage = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v);
    setPage(1);
  };

  const exportXlsx = async () => {
    try {
      const res = await fetchAllVouchers({
        entityType: entity.entityType,
        entityId: entity.entityId,
        page: 1,
        limit: 10000,
        status: status !== "all" ? status : undefined,
        voucherType: type !== "all" ? type : undefined,
      }).unwrap();
      const list = res?.data ?? [];
      const rows: ExportRow[] = list.map((v) => ({
        cells: [
          v.voucherNumber,
          fmtDate(v.voucherDate),
          v.voucherType,
          STATUS_LABEL[v.status] ?? v.status,
          Number(v.totalDebit || 0),
          Number(v.totalCredit || 0),
          v.narration || "",
        ],
      }));
      const sumDebit = list.reduce((s, v) => s + Number(v.totalDebit || 0), 0);
      const sumCredit = list.reduce((s, v) => s + Number(v.totalCredit || 0), 0);
      rows.push({
        cells: ["", "", "", "Totals", sumDebit, sumCredit, `${list.length} vouchers`],
        kind: "total",
      });
      await exportStyledWorkbook({
        filename: `vouchers-${entity.entityType.toLowerCase()}.xlsx`,
        sheets: [
          {
            name: "Vouchers",
            title: "Voucher Register",
            subtitle: `Entity: ${entity.entityType}${entity.entityId ? ` (${entity.entityId})` : ""} · Status: ${status} · Type: ${type}`,
            meta: [`${list.length} vouchers · Exported: ${new Date().toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })} (Asia/Dhaka)`],
            columns: [
              { header: "Number", width: 16 },
              { header: "Date", width: 12 },
              { header: "Type", width: 12 },
              { header: "Status", width: 11 },
              { header: "Debit", width: 15, align: "right" },
              { header: "Credit", width: 15, align: "right" },
              { header: "Narration", width: 48 },
            ],
            rows,
          },
        ],
      });
    } catch {
      toast.error("Export failed");
    }
  };

  // Same range-picker behavior as the ledger report: picking the second date
  // (from + to both set) closes the popover automatically.
  const printRangeDates: DateRange = useMemo(
    () => ({
      from: printFrom ? fromISODate(printFrom) : undefined,
      to: printTo ? fromISODate(printTo) : undefined,
    }),
    [printFrom, printTo],
  );

  const onPrintRangeSelect = (r: DateRange | undefined) => {
    if (!r?.from) {
      setPrintFrom("");
      setPrintTo("");
      rangeStarted.current = false;
      return;
    }
    const fromKey = toISODate(r.from);
    const toKey = r.to ? toISODate(r.to) : "";
    const sameDay = !!r.to && fromKey === toKey;
    if ((r.to && !sameDay) || (sameDay && rangeStarted.current)) {
      setPrintFrom(fromKey);
      setPrintTo(toKey);
      rangeStarted.current = false;
      setRangeOpen(false);
      return;
    }
    // First click (or still picking): keep only the start date, stay open.
    setPrintFrom(fromKey);
    setPrintTo("");
    rangeStarted.current = true;
  };

  const clearPrintRange = () => {
    setPrintFrom("");
    setPrintTo("");
    rangeStarted.current = false;
  };

  const printRangeLabel = !printRangeDates.from
    ? ""
    : printRangeDates.to
      ? `${fmtDate(printFrom)} — ${fmtDate(printTo)}`
      : `${fmtDate(printFrom)} — …`;

  // Date-range printing: fetch every voucher in the range (same filters as the
  // list), order chronologically, and render each through the standard
  // VoucherPrint document — one print operation, page break per voucher.
  const printRange = async () => {
    if (printFrom && printTo && printFrom > printTo) return toast.error("From date must be on or before To date");
    setPrintLoading(true);
    try {
      // Backend filters voucherDate <= endDate at midnight, so send To+1 day
      // to include every voucher dated on the To day itself.
      const endExclusive = printTo
        ? new Date(new Date(`${printTo}T00:00:00`).getTime() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
        : undefined;
      const res = await fetchAllVouchers({
        entityType: entity.entityType,
        entityId: entity.entityId,
        page: 1,
        limit: 10000,
        startDate: printFrom || undefined,
        endDate: endExclusive,
        status: status !== "all" ? status : undefined,
        voucherType: type !== "all" ? type : undefined,
      }).unwrap();
      const list = [...(res?.data ?? [])].sort(
        (a, b) =>
          new Date(a.voucherDate).getTime() - new Date(b.voucherDate).getTime() ||
          a.voucherNumber.localeCompare(b.voucherNumber, undefined, { numeric: true }),
      );
      if (!list.length) {
        toast.info("No vouchers found in the selected date range");
        return;
      }
      setPrintDocs(list);
    } catch {
      toast.error("Failed to load vouchers for printing");
    } finally {
      setPrintLoading(false);
    }
  };

  const handlePost = async (v: Voucher) => {
    try {
      await postVoucher(v.id).unwrap();
      toast.success(`Voucher ${v.voucherNumber} posted`);
      refetch();
    } catch (e: any) {
      toast.error(e?.data?.message || "Failed to post voucher");
    }
  };

  const openAction = (kind: "lock" | "reverse" | "cancel", v: Voucher) => {
    setTarget(v);
    setReason("");
    setAction(kind);
  };

  const closeAction = () => {
    setAction(null);
    setTarget(null);
    setReason("");
  };

  const submitAction = async () => {
    if (!target || !action) return;
    try {
      if (action === "lock") {
        await lockVoucher(target.id).unwrap();
        toast.success(`Voucher ${target.voucherNumber} locked`);
      } else if (action === "reverse") {
        if (!reason.trim()) return toast.error("Please provide a reason for reversal");
        await reverseVoucher({ id: target.id, data: { reason: reason.trim() } }).unwrap();
        toast.success(`Voucher ${target.voucherNumber} reversed`);
      } else {
        if (!reason.trim()) return toast.error("Please provide a reason for cancellation");
        await cancelVoucher({ id: target.id, data: { reason: reason.trim() } }).unwrap();
        toast.success(`Voucher ${target.voucherNumber} cancelled`);
      }
      closeAction();
      refetch();
    } catch (e: any) {
      toast.error(e?.data?.message || `Failed to ${action} voucher`);
    }
  };

  const busy = isPosting || isLocking || isReversing || isCancelling;
  // Locking and reversing are platform-admin controls — vendors can post and
  // cancel their own entity's vouchers but never lock or reverse them.
  const isAdminEntity = entity.entityType === "ADMIN";

  const rowActions = (v: Voucher) => {
    const canPost = v.status === "DRAFT" && !v.isLocked;
    const canCancel = v.status === "DRAFT" && !v.isAuto;
    const canLock = isAdminEntity && v.status === "POSTED" && !v.isLocked && !v.isReversed;
    return (
      <div className="flex items-center justify-end gap-0.5">
        <button
          type="button"
          title="View details"
          onClick={() => setDetail(v)}
          className="rounded-md p-1.5 text-slate-400 transition hover:bg-primary-tint hover:text-primary"
        >
          <Eye className="h-3.5 w-3.5" />
        </button>
        {canPost && (
          <button
            type="button"
            title="Post voucher"
            disabled={isPosting}
            onClick={() => handlePost(v)}
            className="rounded-md p-1.5 text-slate-400 transition hover:bg-[#E9F8F0] hover:text-[#12805A] disabled:opacity-40"
          >
            <Check className="h-3.5 w-3.5" />
          </button>
        )}
        {canCancel && (
          <button
            type="button"
            title="Cancel voucher"
            onClick={() => openAction("cancel", v)}
            className="rounded-md p-1.5 text-slate-400 transition hover:bg-amber-50 hover:text-amber-600"
          >
            <XCircle className="h-3.5 w-3.5" />
          </button>
        )}
        {canLock && (
          <button
            type="button"
            title="Lock voucher"
            onClick={() => openAction("lock", v)}
            className="rounded-md p-1.5 text-slate-400 transition hover:bg-sky-50 hover:text-sky-600"
          >
            <Lock className="h-3.5 w-3.5" />
          </button>
        )}
        {canLock && (
          <button
            type="button"
            title="Reverse voucher"
            onClick={() => openAction("reverse", v)}
            className="rounded-md p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-3">
      <Card
        title="Vouchers"
        subtitle={`${total} ${total === 1 ? "voucher" : "vouchers"} in the ledger`}
        action={
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={exportXlsx} loading={isExporting} disabled={total === 0}>
              <Download className="h-3.5 w-3.5" /> Export
            </Button>
            <Button size="sm" onClick={onCreate}>
              <Plus className="h-3.5 w-3.5" /> New voucher
            </Button>
          </div>
        }
        flush
      >
        <div className="border-b border-slate-100 p-3">
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_150px_150px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search voucher number or narration…"
                className={cx(inputCls, "pl-8")}
              />
            </div>
            <select value={status} onChange={(e) => resetPage(setStatus)(e.target.value)} className={selectCls} aria-label="Filter by status">
              <option value="all">All statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="POSTED">Posted</option>
              <option value="REVERSED">Reversed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
            <select value={type} onChange={(e) => resetPage(setType)(e.target.value)} className={selectCls} aria-label="Filter by voucher type">
              <option value="all">All types</option>
              {Object.keys(TYPE_TONE).map((t) => (
                <option key={t} value={t}>{t[0] + t.slice(1).toLowerCase()}</option>
              ))}
            </select>
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,280px)_auto] sm:items-end">
            <Field label="Print date range">
              <Popover open={rangeOpen} onOpenChange={setRangeOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className={cx(inputCls, "flex w-full items-center justify-between gap-2 text-left")}
                  >
                    <span className={cx("truncate", !printRangeLabel && "text-slate-400")}>
                      {printRangeLabel || "Pick a start and end date"}
                    </span>
                    <CalendarDays className="h-3.5 w-3.5 flex-none text-slate-400" />
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="range"
                    numberOfMonths={2}
                    selected={printRangeDates}
                    onSelect={onPrintRangeSelect}
                    defaultMonth={printRangeDates.from}
                  />
                  {(printFrom || printTo) && (
                    <div className="flex items-center justify-between border-t border-slate-100 px-3 py-2">
                      <span className="text-[11px] text-slate-500">
                        {printFrom ? fmtDate(printFrom) : "—"} → {printTo ? fmtDate(printTo) : "—"}
                      </span>
                      <button
                        type="button"
                        onClick={clearPrintRange}
                        className="text-[11px] font-semibold text-primary hover:underline"
                      >
                        Clear
                      </button>
                    </div>
                  )}
                </PopoverContent>
              </Popover>
            </Field>
            <Button variant="secondary" size="sm" onClick={printRange} loading={printLoading} disabled={!printFrom && !printTo}>
              <Printer className="h-3.5 w-3.5" /> Print vouchers in range
            </Button>
          </div>
        </div>

        {isError && <div className="border-b border-slate-100 p-3"><ErrorNotice error={error} onRetry={refetch} /></div>}

        {isLoading ? (
          <div className="p-4"><Skeleton rows={6} /></div>
        ) : rows.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={<Receipt />}
              title="No vouchers found"
              body={search || status !== "all" || type !== "all" ? "Try adjusting the filters above." : "Create your first voucher to get started."}
            />
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className={tableCls}>
                <thead>
                  <tr>
                    <th className={thCls}>Voucher #</th>
                    <th className={thCls}>Date</th>
                    <th className={thCls}>Type</th>
                    <th className={thCls}>Narration</th>
                    <th className={cx(thCls, "text-right")}>Amount</th>
                    <th className={thCls}>Status</th>
                    <th className={cx(thCls, "text-right")}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((v) => (
                    <tr key={v.id} className="transition hover:bg-slate-50/70">
                      <td className={cx(tdCls, "font-mono text-[12px] font-semibold text-primary")}>{v.voucherNumber}</td>
                      <td className={cx(tdCls, "whitespace-nowrap text-slate-600")}>{fmtDate(v.voucherDate)}</td>
                      <td className={tdCls}>
                        <Badge tone={TYPE_TONE[v.voucherType] ?? "slate"}>{v.voucherType}</Badge>
                      </td>
                      <td className={cx(tdCls, "max-w-[280px] truncate text-slate-600")}>{v.narration || "—"}</td>
                      <td className={cx(tdCls, "text-right font-semibold tabular-nums text-slate-800")}>{money(v.totalDebit)}</td>
                      <td className={tdCls}>
                        <Badge tone={STATUS_TONE[v.status] ?? "slate"}>{STATUS_LABEL[v.status] ?? v.status}</Badge>
                      </td>
                      <td className={tdCls}>{rowActions(v)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-2 p-3 md:hidden">
              {rows.map((v) => (
                <div key={v.id} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-mono text-[12px] font-semibold text-primary">{v.voucherNumber}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">{fmtDate(v.voucherDate)}</p>
                    </div>
                    {rowActions(v)}
                  </div>
                  <p className="mt-2 line-clamp-2 text-[12px] text-slate-600">{v.narration || "—"}</p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={TYPE_TONE[v.voucherType] ?? "slate"}>{v.voucherType}</Badge>
                      <Badge tone={STATUS_TONE[v.status] ?? "slate"}>{STATUS_LABEL[v.status] ?? v.status}</Badge>
                    </div>
                    <span className="text-[13px] font-semibold tabular-nums text-slate-800">{money(v.totalDebit)}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-2 border-t border-slate-100 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <span>Rows</span>
                <select value={String(limit)} onChange={(e) => resetPage(setLimit)(Number(e.target.value))} className={cx(selectCls, "h-7 w-16")} aria-label="Rows per page">
                  {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
                <span>{total === 0 ? "0 results" : `${start}–${end} of ${total}`}</span>
              </div>
              <div className="flex items-center justify-between gap-2 sm:justify-end">
                <span className="text-[11px] text-slate-500">Page {page} of {pages}</span>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="secondary" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>Previous</Button>
                  <Button size="sm" variant="secondary" onClick={() => setPage((p) => Math.min(pages, p + 1))} disabled={page >= pages}>Next</Button>
                </div>
              </div>
            </div>
          </>
        )}
      </Card>

      <Modal
        open={!!detail}
        title={`Voucher ${detail?.voucherNumber ?? ""}`}
        wide
        onClose={() => setDetail(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDetail(null)}>Close</Button>
            <Button onClick={() => window.print()} disabled={!detail?.ledgerEntries?.length}>
              <Printer className="h-3.5 w-3.5" /> Print
            </Button>
          </>
        }
      >
        {detail && (
          <>
          <VoucherPrint detail={detail} />
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 lg:grid-cols-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Voucher</p>
                <p className="mt-0.5 font-mono text-[13px] font-bold text-primary">{detail.voucherNumber}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Date</p>
                <p className="mt-0.5 text-[13px] text-slate-700">{fmtDate(detail.voucherDate)}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Type</p>
                <p className="mt-0.5"><Badge tone={TYPE_TONE[detail.voucherType] ?? "slate"}>{detail.voucherType}</Badge></p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Status</p>
                <p className="mt-0.5"><Badge tone={STATUS_TONE[detail.status] ?? "slate"}>{STATUS_LABEL[detail.status] ?? detail.status}</Badge></p>
              </div>
            </div>

            <div>
              <p className="mb-1 text-[11px] font-semibold text-slate-600">Narration</p>
              <p className="rounded-lg border border-slate-200 bg-white p-2.5 text-[12px] leading-5 text-slate-700">{detail.narration || "—"}</p>
            </div>

            <div>
              <p className="mb-1 text-[11px] font-semibold text-slate-600">Ledger entries</p>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full min-w-[520px] border-collapse text-left text-[12px]">
                  <thead>
                    <tr>
                      <th className={thCls}>Code</th>
                      <th className={thCls}>Account</th>
                      <th className={cx(thCls, "text-right")}>Debit</th>
                      <th className={cx(thCls, "text-right")}>Credit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(detail.ledgerEntries ?? []).map((e) => (
                      <tr key={e.id}>
                        <td className={cx(tdCls, "font-mono text-[11px] text-primary")}>{e.account?.code ?? "—"}</td>
                        <td className={tdCls}>{e.account?.name ?? "—"}</td>
                        <td className={cx(tdCls, "text-right tabular-nums text-[#12805A]")}>{Number(e.debitAmount) > 0 ? money(e.debitAmount) : "—"}</td>
                        <td className={cx(tdCls, "text-right tabular-nums text-rose-700")}>{Number(e.creditAmount) > 0 ? money(e.creditAmount) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-50">
                    <tr>
                      <td colSpan={2} className="px-3 py-2 text-right text-[11px] font-semibold text-slate-600">Totals</td>
                      <td className="px-3 py-2 text-right text-[12px] font-bold tabular-nums text-[#12805A]">{money(detail.totalDebit)}</td>
                      <td className="px-3 py-2 text-right text-[12px] font-bold tabular-nums text-rose-700">{money(detail.totalCredit)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {detail.internalNotes && (
              <div>
                <p className="mb-1 text-[11px] font-semibold text-slate-600">Internal notes</p>
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[12px] leading-5 text-amber-800">{detail.internalNotes}</p>
              </div>
            )}
          </div>
          </>
        )}
      </Modal>

      {printDocs && <VoucherRangePrint vouchers={printDocs} onClose={() => setPrintDocs(null)} />}

      <Modal
        open={action !== null}
        title={action === "lock" ? "Lock voucher" : action === "reverse" ? "Reverse voucher" : "Cancel voucher"}
        onClose={closeAction}
        footer={
          <>
            <Button variant="secondary" onClick={closeAction} disabled={busy}>Cancel</Button>
            <Button
              variant={action === "lock" ? "primary" : "danger"}
              onClick={submitAction}
              loading={busy}
              disabled={action !== "lock" && !reason.trim()}
            >
              {action === "lock" ? "Lock voucher" : action === "reverse" ? "Reverse voucher" : "Cancel voucher"}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-[12px] leading-5 text-slate-600">
            {action === "lock" && (
              <>Locking <strong className="text-slate-900">{target?.voucherNumber}</strong> prevents any further changes or reversals. This is typically used for audited or finalized vouchers.</>
            )}
            {action === "reverse" && (
              <>Reversing <strong className="text-slate-900">{target?.voucherNumber}</strong> creates a reversing entry and cannot be undone.</>
            )}
            {action === "cancel" && (
              <>Cancelling <strong className="text-slate-900">{target?.voucherNumber}</strong> marks it as cancelled so it can never be posted.</>
            )}
          </p>
          {action !== "lock" && (
            <Field label={action === "reverse" ? "Reason for reversal" : "Reason for cancellation"}>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={4}
                className={textareaCls}
                placeholder={action === "reverse" ? "Why is this voucher being reversed?" : "Why is this voucher being cancelled?"}
              />
            </Field>
          )}
        </div>
      </Modal>
    </div>
  );
}

// ============================================
// PRINTABLE VOUCHER (portal document, paginated)
// ============================================

/** Renders every voucher in a date range as its own print document, in
 *  chronological order, each starting on a fresh page. Auto-opens the print
 *  dialog once mounted; "Done" unmounts the documents. */
function VoucherRangePrint({ vouchers, onClose }: { vouchers: Voucher[]; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(() => window.print(), 60);
    return () => clearTimeout(t);
  }, []);

  return (
    <>
      {vouchers.map((v) => (
        <VoucherPrint key={v.id} detail={v} />
      ))}
      <button
        type="button"
        onClick={onClose}
        className="fixed bottom-4 right-4 z-[9999] rounded-full bg-slate-900 px-4 py-2 text-[12px] font-semibold text-white shadow-lg"
      >
        Done printing ({vouchers.length})
      </button>
    </>
  );
}

function VoucherPrint({ detail }: { detail: Voucher }) {
  const entries = detail.ledgerEntries ?? [];

  const rows = useMemo<PrintRow[]>(
    () =>
      entries.map((e) => ({
        key: e.id,
        node: (
          <tr className="acc-print-tr">
            <td style={{ fontFamily: "monospace", fontSize: "8pt" }}>{e.account?.code ?? "—"}</td>
            <td>{e.account?.name ?? "—"}</td>
            <td className="acc-print-num">{Number(e.debitAmount) > 0 ? money(e.debitAmount) : ""}</td>
            <td className="acc-print-num">{Number(e.creditAmount) > 0 ? money(e.creditAmount) : ""}</td>
          </tr>
        ),
      })),
    [entries],
  );

  const diff = Number(detail.totalDebit || 0) - Number(detail.totalCredit || 0);

  return (
    <PrintTable
      title={`Voucher ${detail.voucherNumber}`}
      meta={
        <>
          Type: {detail.voucherType} · Date: {fmtDate(detail.voucherDate)} · Status:{" "}
          {STATUS_LABEL[detail.status] ?? detail.status}
          <br />
          Narration: {detail.narration || "—"}
          {detail.isReversed ? <span style={{ color: "#b91c1c" }}> · REVERSED</span> : null}
        </>
      }
      head={
        <tr>
          <th>Code</th>
          <th>Account</th>
          <th className="acc-print-num">Debit</th>
          <th className="acc-print-num">Credit</th>
        </tr>
      }
      rows={rows}
      foot={
        <tr className="acc-print-total">
          <td colSpan={2} style={{ textAlign: "right" }}>Totals</td>
          <td className="acc-print-num">{money(detail.totalDebit)}</td>
          <td className="acc-print-num">{money(detail.totalCredit)}</td>
        </tr>
      }
      footerSummary={`Total Debit: ${money(detail.totalDebit)} · Total Credit: ${money(detail.totalCredit)} · Difference: ${money(Math.abs(diff))}${diff === 0 ? " (balanced)" : " (OUT OF BALANCE)"}`}
    />
  );
}
