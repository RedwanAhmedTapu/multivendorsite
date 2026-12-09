"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { BookOpen, ChevronDown, ChevronUp, Landmark, MoreVertical, Pencil, Plus, Printer, Search, Trash2, X } from "lucide-react";
import type { ChartOfAccount } from "@/features/accountingApi";
import {
  useCreateChartOfAccountMutation,
  useDeleteChartOfAccountMutation,
  useGetChartOfAccountsQuery,
  useUpdateChartOfAccountMutation,
} from "@/features/accountingApi";
import { Badge, Button, Card, EmptyState, ErrorNotice, Field, Modal, Skeleton, cx, inputCls, selectCls, tdCls, textareaCls, thCls, type Tone } from "./ui";
import { PrintTable, type PrintRow } from "./print/PrintTable";
import type { AccountingEntity } from "./types";

type SortField = "code" | "name" | "accountClass" | "accountType" | "nature" | "balance";
type SortDir = "asc" | "desc";

const CLASSES = [
  { value: "ASSET", label: "Assets" },
  { value: "LIABILITY", label: "Liabilities" },
  { value: "EQUITY", label: "Equity" },
  { value: "INCOME", label: "Income" },
  { value: "EXPENSE", label: "Expenses" },
] as const;

const CLASS_TONE: Record<string, Tone> = { ASSET: "sky", LIABILITY: "red", EQUITY: "green", INCOME: "indigo", EXPENSE: "amber" };
const CLASS_PREFIX: Record<string, string> = { ASSET: "AS", LIABILITY: "LI", EQUITY: "EQ", INCOME: "IN", EXPENSE: "EX" };

const TYPES_BY_CLASS: Record<string, { value: string; label: string }[]> = {
  ASSET: [
    { value: "CURRENT_ASSET", label: "Current Asset" },
    { value: "FIXED_ASSET", label: "Fixed Asset" },
    { value: "NON_CURRENT_ASSET", label: "Non-Current Asset" },
  ],
  LIABILITY: [
    { value: "CURRENT_LIABILITY", label: "Current Liability" },
    { value: "NON_CURRENT_LIABILITY", label: "Non-Current Liability" },
  ],
  EQUITY: [{ value: "EQUITY", label: "Equity" }],
  INCOME: [{ value: "INCOME", label: "Income" }],
  EXPENSE: [{ value: "EXPENSE", label: "Expense" }],
};

const GROUPS: { value: string; label: string; cls: string }[] = [
  { value: "CASH_AND_BANK", label: "Cash & Bank", cls: "ASSET" },
  { value: "ACCOUNTS_RECEIVABLE", label: "Accounts Receivable", cls: "ASSET" },
  { value: "FIXED_ASSETS", label: "Fixed Assets", cls: "ASSET" },
  { value: "INVESTMENT", label: "Investment", cls: "ASSET" },
  { value: "ACCOUNTS_PAYABLE", label: "Accounts Payable", cls: "LIABILITY" },
  { value: "EXPENSE_LIABILITIES", label: "Expense Liabilities", cls: "LIABILITY" },
  { value: "STATUTORY", label: "Statutory", cls: "LIABILITY" },
  { value: "LOANS", label: "Loans", cls: "LIABILITY" },
  { value: "ADMIN_EXPENSE", label: "Admin Expense", cls: "EXPENSE" },
  { value: "DIRECT_EXPENSE", label: "Direct Expense", cls: "EXPENSE" },
  { value: "OPERATING_EXPENSE", label: "Operating Expense", cls: "EXPENSE" },
  { value: "NON_CASH_EXPENSE", label: "Non-Cash Expense", cls: "EXPENSE" },
];

const PAGE_SIZES = [10, 25, 50, 100];

const typeLabel = (t: string) => t.replace(/_/g, " ").toLowerCase();

/** Signed closing balance + Dr/Cr suffix, matching the trial-balance convention. */
function BalanceCell({ account }: { account: ChartOfAccount }) {
  if (account.balance === undefined) return <span className="text-slate-300">—</span>;
  const bal = Number(account.balance);
  const abs = Math.abs(bal).toLocaleString("en-BD", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  // balance is already nature-signed: positive = normal side of the account.
  const suffix = bal >= 0 ? (account.nature === "DEBIT" ? "Dr" : "Cr") : account.nature === "DEBIT" ? "Cr" : "Dr";
  return (
    <span className="tabular-nums whitespace-nowrap">
      ৳{abs} <span className="text-[10px] font-medium text-slate-400">{suffix}</span>
    </span>
  );
}

export default function AccountsSection({ entity }: { entity: AccountingEntity }) {
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [sourceFilter, setSourceFilter] = useState<"all" | "system" | "custom">("all");
  const [sortField, setSortField] = useState<SortField>("code");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);

  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: "", accountClass: "", accountType: "", group: "" });
  const [touched, setTouched] = useState(false);
  const [toDelete, setToDelete] = useState<ChartOfAccount | null>(null);
  const [toToggle, setToToggle] = useState<ChartOfAccount | null>(null);
  const [editing, setEditing] = useState<ChartOfAccount | null>(null);
  const [editForm, setEditForm] = useState({ name: "", group: "", description: "" });
  const [openMenu, setOpenMenu] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useGetChartOfAccountsQuery({
    entityType: entity.entityType,
    entityId: entity.entityId,
    includeInactive: true,
  });
  const [createAccount, { isLoading: saving }] = useCreateChartOfAccountMutation();
  const [updateAccount, { isLoading: updating }] = useUpdateChartOfAccountMutation();
  const [deleteAccount, { isLoading: deleting }] = useDeleteChartOfAccountMutation();
  const accounts = data?.data ?? [];

  const accountTypes = useMemo(
    () => [...new Set(accounts.map((a) => a.accountType))].sort(),
    [accounts],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts.filter((a) => {
      const matches = !q || a.code.toLowerCase().includes(q) || a.name.toLowerCase().includes(q);
      return (
        matches &&
        (classFilter === "all" || a.accountClass === classFilter) &&
        (typeFilter === "all" || a.accountType === typeFilter) &&
        (statusFilter === "all" || (statusFilter === "active" ? a.isActive : !a.isActive)) &&
        (sourceFilter === "all" || (sourceFilter === "system" ? a.isSystem : !a.isSystem))
      );
    });
  }, [accounts, search, classFilter, typeFilter, statusFilter, sourceFilter]);

  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      const av = sortField === "balance" ? Number(a.balance ?? 0) : String(a[sortField] ?? "").toLowerCase();
      const bv = sortField === "balance" ? Number(b.balance ?? 0) : String(b[sortField] ?? "").toLowerCase();
      if (av < bv) return sortDir === "asc" ? -1 : 1;
      if (av > bv) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
  }, [filtered, sortField, sortDir]);

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const paged = sorted.slice((page - 1) * pageSize, page * pageSize);

  const sortBy = (field: SortField) => {
    if (sortField === field) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortField(field);
      setSortDir("asc");
    }
    setPage(1);
  };

  const SortTh = ({ field, label, right }: { field: SortField; label: string; right?: boolean }) => {
    const active = sortField === field;
    return (
      <th className={cx(thCls, right && "text-right")}>
        <button type="button" onClick={() => sortBy(field)} className="inline-flex items-center gap-1 hover:text-slate-700">
          {label}
          {active ? (
            sortDir === "asc" ? <ChevronUp className="h-3 w-3 text-primary" /> : <ChevronDown className="h-3 w-3 text-primary" />
          ) : (
            <ChevronDown className="h-3 w-3 text-slate-300" />
          )}
        </button>
      </th>
    );
  };

  const resetForm = () => {
    setForm({ name: "", accountClass: "", accountType: "", group: "" });
    setTouched(false);
    setCreating(false);
  };

  const changeClass = (value: string) =>
    setForm({ name: form.name, accountClass: value, accountType: TYPES_BY_CLASS[value]?.[0]?.value ?? "", group: "" });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!form.name.trim() || !form.accountClass || !form.accountType) return toast.error("Fill in the required fields");

    try {
      await createAccount({
        name: form.name.trim(),
        accountClass: form.accountClass,
        accountType: form.accountType,
        group: form.group || undefined,
        nature: form.accountClass,
        entityType: entity.entityType,
        entityId: entity.entityId,
        isSystem: false,
      }).unwrap();
      toast.success("Account created");
      resetForm();
      refetch();
    } catch (err: any) {
      toast.error(err?.data?.message || "Failed to create account");
    }
  };

  const openEdit = (a: ChartOfAccount) => {
    setEditing(a);
    setEditForm({ name: a.name, group: a.group ?? "", description: "" });
    setOpenMenu(null);
  };

  const submitEdit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!editing || !editForm.name.trim()) return toast.error("Account name is required");
    try {
      await updateAccount({
        id: editing.id,
        data: { name: editForm.name.trim(), group: editForm.group || undefined, description: editForm.description.trim() || null },
      }).unwrap();
      toast.success("Account updated");
      setEditing(null);
      refetch();
    } catch (err: any) {
      toast.error(err?.data?.message || "Failed to update account");
    }
  };

  const toggleActive = async (a: ChartOfAccount) => {
    setToToggle(null);
    setOpenMenu(null);
    try {
      await updateAccount({ id: a.id, data: { isActive: !a.isActive } }).unwrap();
      toast.success(a.isActive ? "Account deactivated" : "Account activated");
      refetch();
    } catch (err: any) {
      toast.error(err?.data?.message || "Failed to update account status");
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteAccount(toDelete.id).unwrap();
      toast.success("Account deleted");
      setToDelete(null);
      refetch();
    } catch (err: any) {
      // Backend rejects accounts with ledger activity / system flags — surface why.
      toast.error(err?.data?.message || "Failed to delete account");
      setToDelete(null);
    }
  };

  const displayName = form.accountClass && form.name.trim() ? `${CLASS_PREFIX[form.accountClass]}: ${form.name}` : "";
  const showErr = (k: "name" | "accountClass" | "accountType") => touched && !form[k];
  const ledgerHref = (a: ChartOfAccount) =>
    `${entity.entityType === "VENDOR" ? "/vendor-dashboard" : "/admin-dashboard"}/accounting?tab=ledger&account=${a.id}`;

  const RowMenu = ({ a }: { a: ChartOfAccount }) => (
    <div className="relative inline-block text-left">
      {openMenu === a.id && (
        <button type="button" aria-label="Close menu" className="fixed inset-0 z-10 cursor-default" onClick={() => setOpenMenu(null)} />
      )}
      <button
        type="button"
        title="Account actions"
        onClick={() => setOpenMenu(openMenu === a.id ? null : a.id)}
        className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      {openMenu === a.id && (
        <div className="absolute right-0 z-20 mt-1 w-44 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          <Link
            href={ledgerHref(a)}
            onClick={() => setOpenMenu(null)}
            className="flex items-center gap-2 px-3 py-1.5 text-[12px] text-slate-700 hover:bg-slate-50"
          >
            <BookOpen className="h-3.5 w-3.5 text-slate-400" /> View ledger
          </Link>
          {!a.isSystem && a.canDelete && (
            a.hasLockedVoucher ? (
              <span
                title="Referenced by locked vouchers — editing is blocked to preserve immutable audit records"
                className="flex cursor-not-allowed items-center gap-2 px-3 py-1.5 text-left text-[12px] text-slate-300"
              >
                <Pencil className="h-3.5 w-3.5" /> Edit
              </span>
            ) : (
              <button
                type="button"
                onClick={() => openEdit(a)}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] text-slate-700 hover:bg-slate-50"
              >
                <Pencil className="h-3.5 w-3.5 text-slate-400" /> Edit
              </button>
            )
          )}
          <button
            type="button"
            onClick={() => { setOpenMenu(null); setToToggle(a); }}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] text-slate-700 hover:bg-slate-50"
          >
            {a.isActive ? "Deactivate" : "Activate"}
          </button>
          {!a.isSystem && a.canDelete && (
            <button
              type="button"
              onClick={() => { setOpenMenu(null); setToDelete(a); }}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </button>
          )}
        </div>
      )}
    </div>
  );

  // Print mirrors the current filter/sort so the document matches the screen.
  const printRows = useMemo<PrintRow[]>(
    () =>
      sorted.map((a) => ({
        key: a.id,
        node: (
          <tr className="acc-print-tr">
            <td style={{ fontFamily: "monospace", fontSize: "8pt" }}>{a.code}</td>
            <td>
              {a.name}
              {!a.isActive && <span style={{ color: "#b45309", fontSize: "7pt" }}> · inactive</span>}
              {a.group && <span style={{ color: "#555", fontSize: "7pt" }}> · {a.group.replace(/_/g, " ").toLowerCase()}</span>}
            </td>
            <td>{a.accountClass}</td>
            <td>{typeLabel(a.accountType)}</td>
            <td className="acc-print-num">{a.balance !== undefined ? `৳${Math.abs(Number(a.balance)).toLocaleString("en-BD", { minimumFractionDigits: 2 })}` : "—"}</td>
            <td>{a.isActive ? "Active" : "Inactive"}</td>
            <td>{a.isSystem ? "System" : "Custom"}</td>
            <td>{a.nature}</td>
          </tr>
        ),
      })),
    [sorted],
  );

  return (
    <div className="space-y-3">
      {sorted.length > 0 && (
        <PrintTable
          title="Chart of Accounts"
          meta={`${sorted.length} account${sorted.length === 1 ? "" : "s"}${classFilter !== "all" ? ` · class: ${classFilter.toLowerCase()}` : ""}${typeFilter !== "all" ? ` · type: ${typeLabel(typeFilter)}` : ""}${statusFilter !== "all" ? ` · ${statusFilter}` : ""}${sourceFilter !== "all" ? ` · ${sourceFilter}` : ""}${search.trim() ? ` · search: "${search.trim()}"` : ""}`}
          head={
            <tr>
              <th>Code</th>
              <th>Account</th>
              <th>Class</th>
              <th>Type</th>
              <th className="acc-print-num">Balance</th>
              <th>Status</th>
              <th>Source</th>
              <th>Nature</th>
            </tr>
          }
          rows={printRows}
          footerSummary={`${sorted.length} accounts`}
        />
      )}
      <Card
        title="Chart of accounts"
        subtitle={`${accounts.length} accounts in the ledger`}
        action={
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => window.print()} disabled={!sorted.length}>
              <Printer className="h-3.5 w-3.5" /> Print
            </Button>
            {!creating && (
              <Button size="sm" onClick={() => setCreating(true)}>
                <Plus className="h-3.5 w-3.5" /> Add account
              </Button>
            )}
          </div>
        }
        flush
      >
        {creating && (
          <form onSubmit={submit} className="border-b border-slate-100 bg-slate-50/60 p-3">
            <div className="mb-2.5 flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">New account</p>
              <button type="button" onClick={resetForm} className="rounded-md p-1 text-slate-400 hover:bg-white hover:text-slate-700" title="Close">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Account name">
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Petty Cash"
                  className={cx(inputCls, showErr("name") && "border-rose-400 ring-2 ring-rose-500/15")}
                />
              </Field>
              <Field label="Class">
                <select value={form.accountClass} onChange={(e) => changeClass(e.target.value)} className={cx(selectCls, showErr("accountClass") && "border-rose-400")}>
                  <option value="">Select class</option>
                  {CLASSES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </Field>
              <Field label="Type">
                <select value={form.accountType} onChange={(e) => setForm({ ...form, accountType: e.target.value })} className={cx(selectCls, showErr("accountType") && "border-rose-400")} disabled={!form.accountClass}>
                  <option value="">Select type</option>
                  {(TYPES_BY_CLASS[form.accountClass] ?? []).map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </Field>
              <Field label="Group (optional)">
                <select value={form.group} onChange={(e) => setForm({ ...form, group: e.target.value })} className={selectCls} disabled={!form.accountClass}>
                  <option value="">No group</option>
                  {GROUPS.filter((g) => g.cls === form.accountClass).map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
                </select>
              </Field>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-slate-500">
                Display name: <span className="font-mono font-semibold text-slate-700">{displayName || "—"}</span>
              </p>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={resetForm}>Cancel</Button>
                <Button type="submit" size="sm" loading={saving}>Save account</Button>
              </div>
            </div>
          </form>
        )}

        <div className="border-b border-slate-100 p-3">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_150px_160px_130px_130px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search by code or account name…"
                className={cx(inputCls, "pl-8")}
              />
            </div>
            <select value={classFilter} onChange={(e) => { setClassFilter(e.target.value); setPage(1); }} className={selectCls} aria-label="Filter by class">
              <option value="all">All classes</option>
              {CLASSES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
            <select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }} className={selectCls} aria-label="Filter by type">
              <option value="all">All types</option>
              {accountTypes.map((t) => <option key={t} value={t}>{typeLabel(t)}</option>)}
            </select>
            <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value as typeof statusFilter); setPage(1); }} className={selectCls} aria-label="Filter by status">
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            <select value={sourceFilter} onChange={(e) => { setSourceFilter(e.target.value as typeof sourceFilter); setPage(1); }} className={selectCls} aria-label="Filter by source">
              <option value="all">All sources</option>
              <option value="system">System</option>
              <option value="custom">Custom</option>
            </select>
          </div>
        </div>

        {isError && <div className="border-b border-slate-100 p-3"><ErrorNotice error={error} onRetry={refetch} /></div>}

        {isLoading ? (
          <div className="p-4"><Skeleton rows={6} /></div>
        ) : sorted.length === 0 ? (
          <div className="p-4">
            <EmptyState icon={<Landmark />} title="No accounts found" body="Try a different search, or add a new account." />
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[820px] border-collapse text-left text-[13px]">
                <thead>
                  <tr>
                    <SortTh field="code" label="Code" />
                    <SortTh field="name" label="Account" />
                    <SortTh field="accountClass" label="Class" />
                    <SortTh field="accountType" label="Type" />
                    <SortTh field="balance" label="Balance" right />
                    <th className={thCls}>Status</th>
                    <th className={thCls}>Source</th>
                    <th className={cx(thCls, "text-right")}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.map((a) => (
                    <tr key={a.id} className={cx("transition hover:bg-slate-50/70", !a.isActive && "opacity-60")}>
                      <td className={cx(tdCls, "font-mono text-[12px] font-semibold text-primary")}>{a.code}</td>
                      <td className={tdCls}>
                        <span className="font-medium text-slate-800">{a.name}</span>
                        {!a.isActive && <Badge tone="amber">Inactive</Badge>}
                        {a.group && <span className="ml-2 text-[10px] uppercase tracking-wide text-slate-400">{a.group.replace(/_/g, " ")}</span>}
                      </td>
                      <td className={tdCls}><Badge tone={CLASS_TONE[a.accountClass] ?? "slate"}>{a.accountClass}</Badge></td>
                      <td className={cx(tdCls, "text-slate-600")}>{typeLabel(a.accountType)}</td>
                      <td className={cx(tdCls, "text-right text-slate-700")}><BalanceCell account={a} /></td>
                      <td className={tdCls}>
                        <Badge tone={a.isActive ? "green" : "red"}>{a.isActive ? "Active" : "Inactive"}</Badge>
                      </td>
                      <td className={tdCls}>
                        <Badge tone={a.isSystem ? "violet" : "sky"}>{a.isSystem ? "System" : "Custom"}</Badge>
                      </td>
                      <td className={cx(tdCls, "text-right")}><RowMenu a={a} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-2 p-3 md:hidden">
              {paged.map((a) => (
                <div key={a.id} className={cx("rounded-xl border border-slate-200 p-3", !a.isActive && "opacity-60")}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-slate-800">{a.name}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-primary">{a.code}</p>
                    </div>
                    <RowMenu a={a} />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <Badge tone={CLASS_TONE[a.accountClass] ?? "slate"}>{a.accountClass}</Badge>
                    <span className="text-[11px] text-slate-500">{typeLabel(a.accountType)}</span>
                    <Badge tone={a.isActive ? "green" : "red"}>{a.isActive ? "Active" : "Inactive"}</Badge>
                    <Badge tone={a.isSystem ? "violet" : "sky"}>{a.isSystem ? "System" : "Custom"}</Badge>
                  </div>
                  <p className="mt-1.5 text-[12px] text-slate-600">
                    Balance: <BalanceCell account={a} />
                  </p>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-2 border-t border-slate-100 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <span>Rows</span>
                <select value={String(pageSize)} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} className={cx(selectCls, "h-7 w-16")} aria-label="Rows per page">
                  {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
                <span>{sorted.length === 0 ? "0 results" : `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, sorted.length)} of ${sorted.length}`}</span>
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
        open={!!toDelete}
        title="Delete account"
        onClose={() => setToDelete(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setToDelete(null)} disabled={deleting}>Cancel</Button>
            <Button variant="danger" onClick={confirmDelete} loading={deleting}>Delete account</Button>
          </>
        }
      >
        <p className="text-[12px] leading-5 text-slate-600">
          Delete <strong className="text-slate-900">[{toDelete?.code}] {toDelete?.name}</strong> from the chart of accounts? This
          can only be done for accounts with no ledger activity — the server rejects deletion when transactions exist.
        </p>
      </Modal>

      <Modal
        open={!!toToggle}
        title={toToggle?.isActive ? "Deactivate account" : "Activate account"}
        onClose={() => setToToggle(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setToToggle(null)} disabled={updating}>Cancel</Button>
            <Button variant={toToggle?.isActive ? "danger" : "primary"} onClick={() => toToggle && toggleActive(toToggle)} loading={updating}>
              {toToggle?.isActive ? "Deactivate" : "Activate"}
            </Button>
          </>
        }
      >
        <p className="text-[12px] leading-5 text-slate-600">
          {toToggle?.isActive ? (
            <>
              Deactivate <strong className="text-slate-900">[{toToggle?.code}] {toToggle?.name}</strong>? It will no longer be
              available for new vouchers, but all historical ledger entries remain intact and accessible.
            </>
          ) : (
            <>
              Activate <strong className="text-slate-900">[{toToggle?.code}] {toToggle?.name}</strong>? It will become available
              for new transactions again.
            </>
          )}
        </p>
      </Modal>

      <Modal
        open={!!editing}
        title={`Edit account${editing ? ` [${editing.code}]` : ""}`}
        onClose={() => setEditing(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)} disabled={updating}>Cancel</Button>
            <Button onClick={() => void submitEdit()} loading={updating}>Save changes</Button>
          </>
        }
      >
        <form onSubmit={submitEdit} className="space-y-3">
          <Field label="Account name">
            <input value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Group">
            <select value={editForm.group} onChange={(e) => setEditForm({ ...editForm, group: e.target.value })} className={selectCls}>
              <option value="">No group</option>
              {GROUPS.filter((g) => g.cls === editing?.accountClass).map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
            </select>
          </Field>
          <Field label="Description">
            <textarea value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} rows={2} className={textareaCls} />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
