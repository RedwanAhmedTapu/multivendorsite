"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Plus, RotateCcw, Scale, Trash2 } from "lucide-react";
import { useCreateManualVoucherMutation, useCreateVendorVoucherMutation, useGetChartOfAccountsQuery } from "@/features/accountingApi";
import { Badge, Button, Card, ErrorNotice, Field, cx, inputCls, money, selectCls, tdCls, thCls, textareaCls } from "./ui";
import type { AccountingEntity } from "./types";

const VOUCHER_TYPES = [
  "JOURNAL", "PAYMENT", "RECEIPT", "EXPENSE", "SALES", "DELIVERY",
  "COMMISSION", "SETTLEMENT", "REFUND", "PAYOUT", "OPENING", "CLOSING",
] as const;

type DraftEntry = { key: string; drCr: "Dr" | "Cr"; accountId: string; accountName: string; accountCode: string; amount: string };

const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
const teens = ["Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];

function numberToWords(num: number): string {
  if (num === 0) return "Zero";
  if (num < 10) return ones[num];
  if (num < 20) return teens[num - 10];
  if (num < 100) return tens[Math.floor(num / 10)] + (num % 10 ? " " + ones[num % 10] : "");
  if (num < 1000) return ones[Math.floor(num / 100)] + " Hundred" + (num % 100 ? " " + numberToWords(num % 100) : "");
  if (num < 100000) {
    const rest = num % 1000;
    return numberToWords(Math.floor(num / 1000)) + " Thousand" + (rest ? " " + numberToWords(rest) : "");
  }
  if (num < 10000000) {
    const rest = num % 100000;
    return numberToWords(Math.floor(num / 100000)) + " Lakh" + (rest ? " " + numberToWords(rest) : "");
  }
  const rest = num % 10000000;
  return numberToWords(Math.floor(num / 10000000)) + " Crore" + (rest ? " " + numberToWords(rest) : "");
}

const today = () => new Date().toISOString().split("T")[0];

export default function CreateVoucherSection({ entity, onDone }: { entity: AccountingEntity; onDone: () => void }) {
  const [voucherType, setVoucherType] = useState<string>("JOURNAL");
  const [voucherDate, setVoucherDate] = useState(today());
  const [narration, setNarration] = useState("");
  const [entries, setEntries] = useState<DraftEntry[]>([]);
  const [draft, setDraft] = useState<{ drCr: "Dr" | "Cr"; accountId: string; amount: string }>({ drCr: "Dr", accountId: "", amount: "" });

  const { data: accountsData, isLoading: loadingAccounts, isError: accountsError, error: accountsErr, refetch: refetchAccounts } =
    useGetChartOfAccountsQuery({ entityType: entity.entityType, entityId: entity.entityId });
  const [createAdminVoucher, { isLoading: savingAdmin }] = useCreateManualVoucherMutation();
  const [createVendorVoucher, { isLoading: savingVendor }] = useCreateVendorVoucherMutation();
  const saving = savingAdmin || savingVendor;
  const createVoucher = entity.entityType === "VENDOR" ? createVendorVoucher : createAdminVoucher;
  const accounts = accountsData?.data ?? [];

  const totals = useMemo(() => {
    const debit = entries.filter((e) => e.drCr === "Dr").reduce((s, e) => s + Number(e.amount || 0), 0);
    const credit = entries.filter((e) => e.drCr === "Cr").reduce((s, e) => s + Number(e.amount || 0), 0);
    return { debit, credit, balanced: debit > 0 && Math.abs(debit - credit) < 0.005 };
  }, [entries]);

  const addEntry = () => {
    const account = accounts.find((a) => a.id === draft.accountId);
    if (!account) return toast.error("Select an account first");
    const amount = Number(draft.amount);
    if (!Number.isFinite(amount) || amount <= 0) return toast.error("Enter an amount greater than zero");

    setEntries((prev) => [
      ...prev,
      {
        key: `${Date.now()}-${prev.length}`,
        drCr: draft.drCr,
        accountId: account.id,
        accountName: account.name,
        accountCode: account.code,
        amount: String(amount),
      },
    ]);
    setDraft({ drCr: draft.drCr === "Dr" ? "Cr" : "Dr", accountId: "", amount: "" });
  };

  const resetForm = () => {
    setEntries([]);
    setNarration("");
    setVoucherType("JOURNAL");
    setVoucherDate(today());
    setDraft({ drCr: "Dr", accountId: "", amount: "" });
  };

  const save = async () => {
    if (!entries.length) return toast.error("Add at least one ledger entry");
    if (!totals.balanced) return toast.error("Voucher must balance — total debit must equal total credit");
    if (!narration.trim()) return toast.error("Enter a narration");

    try {
      const result = await createVoucher({
        voucherType,
        entityType: entity.entityType,
        entityId: entity.entityId,
        voucherDate: new Date(`${voucherDate}T00:00:00.000Z`).toISOString(),
        narration: narration.trim(),
        entries: entries.map((e) => ({
          accountId: e.accountId,
          debitAmount: e.drCr === "Dr" ? Number(e.amount).toFixed(2) : "0.00",
          creditAmount: e.drCr === "Cr" ? Number(e.amount).toFixed(2) : "0.00",
        })),
      }).unwrap();

      if (result.success) {
        toast.success(`Voucher ${result.data?.voucherNumber ?? ""} created`);
        resetForm();
        onDone();
      }
    } catch (e: any) {
      toast.error(e?.data?.message || "Failed to create voucher");
    }
  };

  return (
    <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="space-y-3">
        <Card title="Voucher information" subtitle="Type, date and narration for this entry">
          {accountsError && <div className="mb-3"><ErrorNotice error={accountsErr} onRetry={refetchAccounts} /></div>}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Voucher type">
              <select value={voucherType} onChange={(e) => setVoucherType(e.target.value)} className={selectCls}>
                {VOUCHER_TYPES.map((t) => (
                  <option key={t} value={t}>{t[0] + t.slice(1).toLowerCase()}</option>
                ))}
              </select>
            </Field>
            <Field label="Voucher date">
              <input type="date" value={voucherDate} onChange={(e) => setVoucherDate(e.target.value)} className={inputCls} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Narration" hint="Short description that appears on both the debit and credit lines.">
                <textarea
                  value={narration}
                  onChange={(e) => setNarration(e.target.value)}
                  rows={2}
                  className={textareaCls}
                  placeholder="e.g. Office supplies purchased on credit"
                />
              </Field>
            </div>
          </div>
        </Card>

        <Card title="Ledger entries" subtitle="Add at least one debit and one credit line">
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <div className="grid gap-2 sm:grid-cols-[92px_minmax(0,1fr)_130px_auto]">
              <Field label="Dr / Cr">
                <select value={draft.drCr} onChange={(e) => setDraft({ ...draft, drCr: e.target.value as "Dr" | "Cr" })} className={selectCls}>
                  <option value="Dr">Debit</option>
                  <option value="Cr">Credit</option>
                </select>
              </Field>
              <Field label="Account">
                <select
                  value={draft.accountId}
                  onChange={(e) => setDraft({ ...draft, accountId: e.target.value })}
                  className={selectCls}
                  disabled={loadingAccounts}
                >
                  <option value="">{loadingAccounts ? "Loading accounts…" : "Select account"}</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>[{a.code}] {a.name}</option>
                  ))}
                </select>
              </Field>
              <Field label="Amount (৳)">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={draft.amount}
                  onChange={(e) => setDraft({ ...draft, amount: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") { e.preventDefault(); addEntry(); }
                  }}
                  className={inputCls}
                  placeholder="0.00"
                />
              </Field>
              <div className="flex items-end">
                <Button onClick={addEntry} className="w-full sm:w-auto">
                  <Plus className="h-3.5 w-3.5" /> Add
                </Button>
              </div>
            </div>
          </div>

          {entries.length === 0 ? (
            <div className="mt-3 rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center">
              <p className="text-[12px] text-slate-500">No ledger entries yet — add a debit and a credit line.</p>
            </div>
          ) : (
            <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[560px] border-collapse text-left text-[12px]">
                <thead>
                  <tr>
                    <th className={thCls}>Side</th>
                    <th className={thCls}>Code</th>
                    <th className={thCls}>Account</th>
                    <th className={cx(thCls, "text-right")}>Debit</th>
                    <th className={cx(thCls, "text-right")}>Credit</th>
                    <th className={cx(thCls, "text-right")}></th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((e) => (
                    <tr key={e.key}>
                      <td className={tdCls}>
                        <Badge tone={e.drCr === "Dr" ? "red" : "green"}>{e.drCr === "Dr" ? "Debit" : "Credit"}</Badge>
                      </td>
                      <td className={cx(tdCls, "font-mono text-[11px] text-primary")}>{e.accountCode}</td>
                      <td className={tdCls}>{e.accountName}</td>
                      <td className={cx(tdCls, "text-right tabular-nums")}>{e.drCr === "Dr" ? money(e.amount) : "—"}</td>
                      <td className={cx(tdCls, "text-right tabular-nums")}>{e.drCr === "Cr" ? money(e.amount) : "—"}</td>
                      <td className={cx(tdCls, "text-right")}>
                        <button
                          type="button"
                          title="Remove entry"
                          onClick={() => setEntries((prev) => prev.filter((x) => x.key !== e.key))}
                          className="rounded-md p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-50">
                  <tr>
                    <td colSpan={3} className="px-3 py-2 text-right text-[11px] font-semibold text-slate-600">Totals</td>
                    <td className="px-3 py-2 text-right text-[12px] font-bold tabular-nums text-[#12805A]">{money(totals.debit)}</td>
                    <td className="px-3 py-2 text-right text-[12px] font-bold tabular-nums text-rose-700">{money(totals.credit)}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </Card>
      </div>

      <div className="space-y-3">
        <Card title="Balance check" subtitle="A voucher can only be saved when balanced">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-slate-600">Total debit</span>
              <span className="font-semibold tabular-nums text-[#12805A]">{money(totals.debit)}</span>
            </div>
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-slate-600">Total credit</span>
              <span className="font-semibold tabular-nums text-rose-700">{money(totals.credit)}</span>
            </div>
            <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-[12px]">
              <span className="text-slate-600">Difference</span>
              <span className="font-semibold tabular-nums text-slate-800">{money(Math.abs(totals.debit - totals.credit))}</span>
            </div>
            <div
              className={cx(
                "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-[11px] font-semibold",
                totals.balanced ? "border-[#A7E3C7] bg-[#E9F8F0] text-[#12805A]" : "border-amber-200 bg-amber-50 text-amber-700",
              )}
            >
              {totals.balanced ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Scale className="h-3.5 w-3.5" />}
              {totals.balanced ? "Balanced" : "Not balanced yet"}
            </div>
            {totals.balanced && (
              <p className="rounded-lg bg-slate-50 px-2.5 py-2 text-[11px] leading-4 text-slate-600">
                In words: <span className="font-medium text-slate-800">{numberToWords(Math.round(totals.debit))} taka</span>
              </p>
            )}
          </div>

          <div className="mt-3 flex flex-col gap-2">
            <Button onClick={save} loading={saving} disabled={!totals.balanced || entries.length === 0}>
              <CheckCircle2 className="h-3.5 w-3.5" /> Save voucher
            </Button>
            <Button variant="secondary" onClick={resetForm} disabled={saving}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset form
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
