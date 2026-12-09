"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, CalendarDays, Download, Eye, Printer, Scale } from "lucide-react";
import type { DateRange } from "react-day-picker";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { LedgerEntry, TrialBalanceItem } from "@/features/accountingApi";
import {
  useGetChartOfAccountsQuery,
  useGetLedgerQuery,
  useGetTrialBalanceQuery,
} from "@/features/accountingApi";
import { Badge, Button, Card, EmptyState, ErrorNotice, Field, Skeleton, cx, fmtDate, inputCls, money, selectCls, tableCls, tdCls, thCls } from "./ui";
import { PrintTable, type PrintRow } from "./print/PrintTable";
import type { AccountingEntity } from "./types";
import { exportStyledWorkbook, type ExportRow } from "@/utils/accountingExport";

const CLASSES = ["ASSET", "LIABILITY", "EQUITY", "INCOME", "EXPENSE"] as const;

function classOf(item: TrialBalanceItem): string {
  if (item.accountType.includes("LIABILITY")) return "LIABILITY";
  if (item.accountType.includes("EXPENSE") || item.accountCode.startsWith("Ex")) return "EXPENSE";
  if (item.accountType.includes("INCOME") || item.accountCode.startsWith("In")) return "INCOME";
  if (item.accountType.includes("EQUITY") || item.accountCode.startsWith("Eq")) return "EQUITY";
  return "ASSET";
}

// ============================================
// TRIAL BALANCE
// ============================================

export function TrialBalanceReport({ entity }: { entity: AccountingEntity }) {
  const [asOf, setAsOf] = useState(new Date().toISOString().split("T")[0]);
  const { data, isLoading, isFetching, isError, error, refetch } = useGetTrialBalanceQuery({
    entityType: entity.entityType,
    entityId: entity.entityId,
    asOf,
  });

  const items = data?.data?.trialBalance ?? [];
  const totals = data?.data?.totals;

  const grouped = useMemo(() => {
    const groups: Record<string, TrialBalanceItem[]> = { ASSET: [], LIABILITY: [], EQUITY: [], INCOME: [], EXPENSE: [] };
    items.forEach((i) => groups[classOf(i)].push(i));
    return groups;
  }, [items]);

  const balanced = !!totals && Number(totals.difference) === 0;

  // ---- print rows: group header + accounts + subtotal per class ----
  const printRows = useMemo<PrintRow[]>(() => {
    const rows: PrintRow[] = [];
    CLASSES.forEach((cls) => {
      const group = grouped[cls];
      if (!group.length) return;
      const dSum = group.reduce((s, r) => s + Number(r.totalDebit || 0), 0);
      const cSum = group.reduce((s, r) => s + Number(r.totalCredit || 0), 0);
      rows.push({
        key: `g-${cls}`,
        node: (
          <tr className="acc-print-tr acc-print-group">
            <td colSpan={4}>{cls.charAt(0) + cls.slice(1).toLowerCase()}</td>
          </tr>
        ),
      });
      group.forEach((r) => {
        rows.push({
          key: `a-${cls}-${r.accountCode}`,
          node: (
            <tr className="acc-print-tr">
              <td style={{ fontFamily: "monospace", fontSize: "8pt" }}>{r.accountCode}</td>
              <td>{r.accountName}</td>
              <td className="acc-print-num">{money(r.totalDebit)}</td>
              <td className="acc-print-num">{money(r.totalCredit)}</td>
            </tr>
          ),
        });
      });
      rows.push({
        key: `s-${cls}`,
        node: (
          <tr className="acc-print-tr acc-print-subtotal">
            <td colSpan={2} style={{ textAlign: "right" }}>Subtotal — {cls.toLowerCase()}</td>
            <td className="acc-print-num">{money(dSum)}</td>
            <td className="acc-print-num">{money(cSum)}</td>
          </tr>
        ),
      });
    });
    return rows;
  }, [grouped]);

  const printFoot = (
    <tr className="acc-print-total">
      <td colSpan={2} style={{ textAlign: "right" }}>Grand total</td>
      <td className="acc-print-num">{money(totals?.totalDebit)}</td>
      <td className="acc-print-num">{money(totals?.totalCredit)}</td>
    </tr>
  );

  const printSummary = totals
    ? `Total Debit: ${money(totals.totalDebit)} · Total Credit: ${money(totals.totalCredit)} · Difference: ${money(totals.difference)}${balanced ? " (balanced)" : " (OUT OF BALANCE)"}`
    : undefined;

  const exportXlsx = async () => {
    const rows: ExportRow[] = [];
    CLASSES.forEach((cls) => {
      const group = grouped[cls];
      if (!group.length) return;
      rows.push({ cells: ["", cls.charAt(0) + cls.slice(1).toLowerCase(), "", "", ""], kind: "group" });
      group.forEach((r) =>
        rows.push({
          cells: [r.accountCode, r.accountName, cls, Number(r.totalDebit || 0), Number(r.totalCredit || 0)],
        }),
      );
      rows.push({
        cells: [
          "",
          `Subtotal — ${cls.toLowerCase()}`,
          "",
          group.reduce((s, r) => s + Number(r.totalDebit || 0), 0),
          group.reduce((s, r) => s + Number(r.totalCredit || 0), 0),
        ],
        kind: "subtotal",
      });
    });
    if (totals) {
      rows.push({
        cells: ["", "Grand total", "", Number(totals.totalDebit || 0), Number(totals.totalCredit || 0)],
        kind: "total",
      });
    }
    await exportStyledWorkbook({
      filename: `trial-balance-${asOf}.xlsx`,
      sheets: [
        {
          name: "Trial Balance",
          title: "Trial Balance",
          subtitle: `As of: ${fmtDate(asOf)} · ${items.length} accounts`,
          meta: totals
            ? [`Total Debit: ${money(totals.totalDebit)} · Total Credit: ${money(totals.totalCredit)} · Difference: ${money(totals.difference)}${balanced ? " (balanced)" : " (OUT OF BALANCE)"}`]
            : undefined,
          columns: [
            { header: "Code", width: 12 },
            { header: "Account", width: 42 },
            { header: "Class", width: 12 },
            { header: "Debit", width: 16, align: "right" },
            { header: "Credit", width: 16, align: "right" },
          ],
          rows,
          footerNote: `Generated: ${new Date().toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })} (Asia/Dhaka)`,
        },
      ],
    });
  };

  return (
    <div className="space-y-3">
      {items.length > 0 && (
        <PrintTable
          title="Trial Balance"
          meta={`As of: ${fmtDate(asOf)}`}
          head={
            <tr>
              <th>Code</th>
              <th>Account</th>
              <th className="acc-print-num">Debit</th>
              <th className="acc-print-num">Credit</th>
            </tr>
          }
          rows={printRows}
          foot={printFoot}
          footerSummary={printSummary}
        />
      )}
      <Card
        title="Trial balance"
        subtitle="Debit and credit balances for every account"
        action={
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" onClick={exportXlsx} disabled={!items.length}>
              <Download className="h-3.5 w-3.5" /> Export
            </Button>
            <Button size="sm" variant="secondary" onClick={() => window.print()} disabled={!items.length}>
              <Printer className="h-3.5 w-3.5" /> Print
            </Button>
          </div>
        }
        flush
      >
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-slate-100 p-3">
          <div className="w-full sm:w-52">
            <Field label="As of date">
              <input type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} className={inputCls} />
            </Field>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone={balanced ? "green" : "red"}>
              <Scale className="h-3 w-3" /> {balanced ? "Balanced" : "Out of balance"}
            </Badge>
            {isFetching && <span className="text-[11px] text-slate-400">Refreshing…</span>}
          </div>
        </div>

        {isError && <div className="border-b border-slate-100 p-3"><ErrorNotice error={error} onRetry={refetch} /></div>}

        {isLoading ? (
          <div className="p-4"><Skeleton rows={8} /></div>
        ) : items.length === 0 ? (
          <div className="p-4">
            <EmptyState icon={<Scale />} title="No balances as of this date" body="Pick a later date or post some vouchers first." />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className={tableCls}>
                <thead>
                  <tr>
                    <th className={thCls}>Code</th>
                    <th className={thCls}>Account</th>
                    <th className={cx(thCls, "text-right")}>Debit</th>
                    <th className={cx(thCls, "text-right")}>Credit</th>
                  </tr>
                </thead>
                {CLASSES.map((cls) => {
                  const rows = grouped[cls];
                  if (!rows.length) return null;
                  const dSum = rows.reduce((s, r) => s + Number(r.totalDebit || 0), 0);
                  const cSum = rows.reduce((s, r) => s + Number(r.totalCredit || 0), 0);
                  return (
                    <tbody key={cls}>
                      <tr className="bg-slate-50">
                        <td colSpan={4} className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.09em] text-slate-500">{cls}</td>
                      </tr>
                      {rows.map((r) => (
                        <tr key={r.accountCode} className="transition hover:bg-slate-50/70">
                          <td className={cx(tdCls, "font-mono text-[12px] text-primary")}>{r.accountCode}</td>
                          <td className={tdCls}>{r.accountName}</td>
                          <td className={cx(tdCls, "text-right tabular-nums")}>{money(r.totalDebit)}</td>
                          <td className={cx(tdCls, "text-right tabular-nums")}>{money(r.totalCredit)}</td>
                        </tr>
                      ))}
                      <tr className="bg-slate-50/60">
                        <td colSpan={2} className="px-3 py-1.5 text-right text-[11px] font-semibold text-slate-600">Subtotal — {cls.toLowerCase()}</td>
                        <td className="px-3 py-1.5 text-right text-[12px] font-bold tabular-nums text-slate-800">{money(dSum)}</td>
                        <td className="px-3 py-1.5 text-right text-[12px] font-bold tabular-nums text-slate-800">{money(cSum)}</td>
                      </tr>
                    </tbody>
                  );
                })}
                <tfoot>
                  <tr className="border-t-2 border-slate-200 bg-slate-100">
                    <td colSpan={2} className="px-3 py-2 text-right text-[11px] font-bold uppercase tracking-wide text-slate-600">Grand total</td>
                    <td className="px-3 py-2 text-right text-[13px] font-bold tabular-nums text-[#12805A]">{money(totals?.totalDebit)}</td>
                    <td className="px-3 py-2 text-right text-[13px] font-bold tabular-nums text-rose-700">{money(totals?.totalCredit)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            {!balanced && (
              <div className="border-t border-rose-200 bg-rose-50 px-4 py-2 text-[11px] font-semibold text-rose-700">
                Difference: {money(totals?.difference)} — debits and credits do not match.
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}

// ============================================
// LEDGER
// ============================================

const LEDGER_PAGE_SIZE = 50;

const toISODate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const fromISODate = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

interface LedgerView {
  accountId: string;
  startDate: string;
  endDate: string;
}

export function LedgerReport({ entity }: { entity: AccountingEntity }) {
  const [accountId, setAccountId] = useState("");
  // "View ledger" links from Chart of Accounts arrive as ?account=<id>.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("account");
    if (id) setAccountId(id);
  }, []);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [view, setView] = useState<LedgerView | null>(null);
  const [page, setPage] = useState(1);
  const [rangeOpen, setRangeOpen] = useState(false);
  // react-day-picker reports {from: d, to: d} on the FIRST click of an empty
  // selection; this ref marks "start picked, waiting for end" so the popover
  // only closes on a real two-date range (or deliberate same-day re-click).
  const rangeStarted = useRef(false);

  const { data: coa, isError: coaError, error: coaErr, refetch: refetchCoa } = useGetChartOfAccountsQuery({
    entityType: entity.entityType,
    entityId: entity.entityId,
  });
  const accounts = coa?.data ?? [];

  const datesValid = !startDate || !endDate || startDate <= endDate;
  const canView = !!accountId && datesValid;

  // The ledger loads ONLY after View is clicked; the request carries a large
  // limit so print/export/screen all share the same complete row set.
  const { data, isLoading, isFetching, isError, error, refetch } = useGetLedgerQuery(
    {
      accountId: view?.accountId,
      entityType: entity.entityType,
      entityId: entity.entityId,
      startDate: view?.startDate || undefined,
      endDate: view?.endDate || undefined,
      page: 1,
      limit: 10000,
    },
    { skip: !view },
  );

  const allEntries: LedgerEntry[] = data?.data ?? [];
  const total = data?.pagination?.total ?? allEntries.length;
  const pages = Math.max(1, Math.ceil(allEntries.length / LEDGER_PAGE_SIZE));
  const entries = useMemo(
    () => allEntries.slice((page - 1) * LEDGER_PAGE_SIZE, page * LEDGER_PAGE_SIZE),
    [allEntries, page],
  );

  const first = allEntries[0];
  const last = allEntries[allEntries.length - 1];
  const opening = last ? Number(last.runningBalance ?? 0) - Number(last.debitAmount ?? 0) + Number(last.creditAmount ?? 0) : 0;
  const closing = first ? Number(first.runningBalance ?? 0) : 0;
  const totalDebit = allEntries.reduce((s, e) => s + Number(e.debitAmount || 0), 0);
  const totalCredit = allEntries.reduce((s, e) => s + Number(e.creditAmount || 0), 0);
  const selected = accounts.find((a) => a.id === (view?.accountId ?? accountId));

  const markDirty = () => {
    setView(null);
    setPage(1);
  };

  const range: DateRange = useMemo(
    () => ({
      from: startDate ? fromISODate(startDate) : undefined,
      to: endDate ? fromISODate(endDate) : undefined,
    }),
    [startDate, endDate],
  );

  const rangeLabel = !range.from
    ? ""
    : range.to
      ? `${fmtDate(toISODate(range.from))} — ${fmtDate(toISODate(range.to))}`
      : `${fmtDate(toISODate(range.from))} — …`;

  const onRangeSelect = (r: DateRange | undefined) => {
    if (!r?.from) {
      setStartDate("");
      setEndDate("");
      rangeStarted.current = false;
      markDirty();
      return;
    }
    const fromKey = toISODate(r.from);
    const toKey = r.to ? toISODate(r.to) : "";
    const sameDay = !!r.to && fromKey === toKey;
    setStartDate(fromKey);
    setEndDate(r.to && !sameDay ? toKey : sameDay && rangeStarted.current ? toKey : "");
    markDirty();
    if ((r.to && !sameDay) || (sameDay && rangeStarted.current)) {
      rangeStarted.current = false;
      setRangeOpen(false);
    } else {
      rangeStarted.current = true;
    }
  };

  const clearRange = () => {
    setStartDate("");
    setEndDate("");
    rangeStarted.current = false;
    markDirty();
  };

  const doView = () => {
    if (!canView) return;
    setView({ accountId, startDate, endDate });
    setPage(1);
  };

  // ---- print rows (ALL entries, landscape) ----
  const printRows = useMemo<PrintRow[]>(
    () =>
      allEntries.map((e) => ({
        key: e.id,
        node: (
          <tr className="acc-print-tr">
            <td style={{ whiteSpace: "nowrap" }}>{fmtDate(e.entryDate)}</td>
            <td style={{ fontFamily: "monospace", fontSize: "8pt" }}>{e.voucher?.voucherNumber ?? "—"}</td>
            <td>{e.voucher?.voucherType ?? "—"}</td>
            <td>{e.description || e.voucher?.narration || "—"}</td>
            <td className="acc-print-num">{Number(e.debitAmount) > 0 ? money(e.debitAmount) : ""}</td>
            <td className="acc-print-num">{Number(e.creditAmount) > 0 ? money(e.creditAmount) : ""}</td>
            <td className="acc-print-num" style={{ fontWeight: 600 }}>{money(e.runningBalance)}</td>
          </tr>
        ),
      })),
    [allEntries],
  );

  const ledgerMeta = view && selected ? (
    <>
      Account: [{selected.code}] {selected.name}
      <br />
      Period: {view.startDate ? fmtDate(view.startDate) : "Beginning"} — {view.endDate ? fmtDate(view.endDate) : "Present"}
    </>
  ) : undefined;

  const ledgerSummary = view
    ? `Opening: ${money(opening)} · Total Debit: ${money(totalDebit)} · Total Credit: ${money(totalCredit)} · Closing: ${money(closing)}`
    : undefined;

  const exportXlsx = async () => {
    if (!view) return;
    const rows: ExportRow[] = allEntries.map((e) => ({
      cells: [
        fmtDate(e.entryDate),
        e.voucher?.voucherNumber ?? "",
        e.voucher?.voucherType ?? "",
        e.description || e.voucher?.narration || "",
        Number(e.debitAmount) > 0 ? Number(e.debitAmount) : "",
        Number(e.creditAmount) > 0 ? Number(e.creditAmount) : "",
        Number(e.runningBalance ?? 0),
      ],
    }));
    rows.push(
      { cells: ["", "", "", "Opening balance", "", "", opening], kind: "subtotal" },
      { cells: ["", "", "", "Totals", totalDebit, totalCredit, ""], kind: "subtotal" },
      { cells: ["", "", "", "Closing balance", "", "", closing], kind: "total" },
    );
    await exportStyledWorkbook({
      filename: `ledger-${selected?.code ?? "account"}-${view.startDate || "all"}-to-${view.endDate || "all"}.xlsx`,
      sheets: [
        {
          name: "Ledger",
          title: "Ledger Statement",
          subtitle: `Account: [${selected?.code ?? ""}] ${selected?.name ?? ""} · Period: ${view.startDate ? fmtDate(view.startDate) : "Beginning"} — ${view.endDate ? fmtDate(view.endDate) : "Present"}`,
          meta: [`Total postings: ${total} · Exported: ${new Date().toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })} (Asia/Dhaka)`],
          columns: [
            { header: "Date", width: 12 },
            { header: "Voucher", width: 16 },
            { header: "Type", width: 14 },
            { header: "Description", width: 42 },
            { header: "Debit", width: 14, align: "right" },
            { header: "Credit", width: 14, align: "right" },
            { header: "Balance", width: 16, align: "right" },
          ],
          rows,
          footerNote: `Opening ${money(opening)} · Debit ${money(totalDebit)} · Credit ${money(totalCredit)} · Closing ${money(closing)}`,
        },
      ],
    });
  };

  const shown = !!view;

  return (
    <div className="space-y-3">
      {shown && allEntries.length > 0 && (
        <PrintTable
          title="Ledger Statement"
          orientation="landscape"
          meta={ledgerMeta}
          head={
            <tr>
              <th>Date</th>
              <th>Voucher</th>
              <th>Type</th>
              <th>Description</th>
              <th className="acc-print-num">Debit</th>
              <th className="acc-print-num">Credit</th>
              <th className="acc-print-num">Balance</th>
            </tr>
          }
          rows={printRows}
          footerSummary={ledgerSummary}
        />
      )}
      <Card
        title="Ledger statements"
        subtitle="Every posting for a single account, with a running balance"
        action={
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" onClick={exportXlsx} disabled={!shown || !allEntries.length}>
              <Download className="h-3.5 w-3.5" /> Export
            </Button>
            <Button size="sm" variant="secondary" onClick={() => window.print()} disabled={!shown || !allEntries.length}>
              <Printer className="h-3.5 w-3.5" /> Print
            </Button>
          </div>
        }
        flush
      >
        <div className="grid gap-2 border-b border-slate-100 p-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_auto]">
          <Field label="Account">
            <select
              value={accountId}
              onChange={(e) => { setAccountId(e.target.value); markDirty(); }}
              className={selectCls}
            >
              <option value="">Select an account</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>[{a.code}] {a.name}</option>)}
            </select>
          </Field>
          <Field label="Date range (optional)">
            <Popover open={rangeOpen} onOpenChange={setRangeOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className={cx(inputCls, "flex w-full items-center justify-between gap-2 text-left")}
                >
                  <span className={cx("truncate", !rangeLabel && "text-slate-400")}>
                    {rangeLabel || "Pick a start and end date"}
                  </span>
                  <CalendarDays className="h-3.5 w-3.5 flex-none text-slate-400" />
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="range"
                  numberOfMonths={2}
                  selected={range}
                  onSelect={onRangeSelect}
                  defaultMonth={range.from}
                />
                {(startDate || endDate) && (
                  <div className="flex items-center justify-between border-t border-slate-100 px-3 py-2">
                    <span className="text-[11px] text-slate-500">
                      {startDate ? fmtDate(startDate) : "—"} → {endDate ? fmtDate(endDate) : "—"}
                    </span>
                    <button
                      type="button"
                      onClick={clearRange}
                      className="text-[11px] font-semibold text-primary hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                )}
              </PopoverContent>
            </Popover>
          </Field>
          <div className="flex items-end">
            <Button size="sm" onClick={doView} disabled={!canView} className="w-full">
              <Eye className="h-3.5 w-3.5" /> View
            </Button>
          </div>
        </div>

        {!datesValid && (
          <div className="border-b border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800">
            Start date is after end date — fix the range to enable View.
          </div>
        )}
        {coaError && <div className="border-b border-slate-100 p-3"><ErrorNotice error={coaErr} onRetry={refetchCoa} /></div>}
        {isError && view && <div className="border-b border-slate-100 p-3"><ErrorNotice error={error} onRetry={refetch} /></div>}

        {!view ? (
          <div className="p-4">
            <EmptyState
              icon={<BookOpen />}
              title="Select an account"
              body="Choose an account (and optionally a date range), then click View to load its ledger."
            />
          </div>
        ) : isLoading || isFetching ? (
          <div className="p-4"><Skeleton rows={8} /></div>
        ) : allEntries.length === 0 ? (
          <div className="p-4"><EmptyState icon={<BookOpen />} title="No transactions" body="This account has no ledger entries for the selected range." /></div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2 border-b border-slate-100 p-3 lg:grid-cols-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-2">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Opening</p>
                <p className="mt-0.5 text-[13px] font-semibold tabular-nums text-slate-800">{money(opening)}</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-2">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Total debit</p>
                <p className="mt-0.5 text-[13px] font-semibold tabular-nums text-[#12805A]">{money(totalDebit)}</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-2">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Total credit</p>
                <p className="mt-0.5 text-[13px] font-semibold tabular-nums text-rose-700">{money(totalCredit)}</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-2">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Closing</p>
                <p className="mt-0.5 text-[13px] font-semibold tabular-nums text-slate-800">{money(closing)}</p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-[12px]">
                <thead>
                  <tr>
                    <th className={thCls}>Date</th>
                    <th className={thCls}>Voucher</th>
                    <th className={thCls}>Type</th>
                    <th className={thCls}>Description</th>
                    <th className={cx(thCls, "text-right")}>Debit</th>
                    <th className={cx(thCls, "text-right")}>Credit</th>
                    <th className={cx(thCls, "text-right")}>Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((e) => (
                    <tr key={e.id} className="transition hover:bg-slate-50/70">
                      <td className={cx(tdCls, "whitespace-nowrap text-slate-600")}>{fmtDate(e.entryDate)}</td>
                      <td className={cx(tdCls, "font-mono text-[11px] font-semibold text-primary")}>{e.voucher?.voucherNumber ?? "—"}</td>
                      <td className={tdCls}>
                        {e.voucher?.voucherType ? <Badge tone="slate">{e.voucher.voucherType.slice(0, 6)}</Badge> : "—"}
                      </td>
                      <td className={cx(tdCls, "max-w-[260px] truncate text-slate-600")}>{e.description || e.voucher?.narration || "—"}</td>
                      <td className={cx(tdCls, "text-right tabular-nums text-[#12805A]")}>{Number(e.debitAmount) > 0 ? money(e.debitAmount) : "—"}</td>
                      <td className={cx(tdCls, "text-right tabular-nums text-rose-700")}>{Number(e.creditAmount) > 0 ? money(e.creditAmount) : "—"}</td>
                      <td className={cx(tdCls, "text-right font-semibold tabular-nums text-slate-800")}>{money(e.runningBalance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-3 py-2.5">
              <p className="text-[11px] text-slate-500">
                {selected ? `[${selected.code}] ${selected.name}` : "Ledger"} · {total} postings{allEntries.length >= 10000 ? " (first 10,000 shown)" : ""}
              </p>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-500">Page {page} of {pages}</span>
                <Button size="sm" variant="secondary" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>Previous</Button>
                <Button size="sm" variant="secondary" onClick={() => setPage((p) => Math.min(pages, p + 1))} disabled={page >= pages}>Next</Button>
              </div>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
