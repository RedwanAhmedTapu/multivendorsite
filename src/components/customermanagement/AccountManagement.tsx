'use client';

// Admin › Customer Account Management.
// Data: GET /customermanagement (list + totals), GET /customermanagement/:id
// (View), PUT /customermanagement/:id/block (suspend / reactivate),
// GET /customermanagement/:userId/reviews and POST /customermanagement/export.
// Each row carries `stats` (orders/items/delivered/cancelled/returned/refunded,
// cancel reasons, returns, refunds, last login, trust score) computed by the
// backend — see services/customer.service.ts withOrderStats.

import { useEffect, useMemo, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BadgeCheck,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Eye,
  Mail,
  MoreHorizontal,
  Package,
  Phone,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Star,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import {
  type Customer,
  type CustomerOrderStats,
  useExportCustomersMutation,
  useGetCustomerByIdQuery,
  useGetCustomerReviewsQuery,
  useGetCustomersQuery,
  useToggleCustomerBlockMutation,
} from '@/features/customerManageApi';
import {
  ACCOUNT_STATUS_OPTIONS,
  DEFAULT_FILTERS,
  DEFAULT_LIST_STATE,
  EXPORT_FIELDS,
  PAGE_SIZES,
  TRUST_TONE_DOT,
  TRUST_TONE_TEXT,
  accountStatus,
  buildCustomerQuery,
  displayName,
  exportBytes,
  exportFilters,
  filtersEqual,
  formatBdPhone,
  formatJoined,
  formatLastLogin,
  hasActiveFilters,
  initials,
  pageList,
  rangeLabel,
  shortId,
  trustTone,
  validateDateRange,
  type AccountStatusFilter,
  type CustomerFilters,
  type CustomerListState,
  type CustomerSortField,
} from '@/lib/customers/customer-view';

const card = 'rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]';
const primaryBtn =
  'border-0 bg-gradient-to-r from-primary to-violet-600 text-white shadow-sm shadow-primary/20 hover:from-primary hover:to-violet-500';
const secondaryBtn = 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50';
const field =
  'h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-[12px] text-slate-800 placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20';
const thCls = 'h-9 whitespace-nowrap border-b border-slate-100 bg-[#F6F9FC] px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-[#647789]';
const tdCls = 'border-b border-slate-100 px-3 py-2.5 align-middle text-[13px] text-[#33475B]';

/** Minimal API error → message (never echoes server internals). */
function errorMessage(error: unknown): string {
  const e = error as { status?: unknown; data?: { error?: unknown; message?: unknown } } | undefined;
  if (e?.status === 401) return 'Your session has expired. Please sign in again.';
  if (e?.status === 403) return "You don't have permission to view customers.";
  if (e?.status === 'FETCH_ERROR') return 'The server could not be reached. Check your connection and try again.';
  const m = e?.data?.error ?? e?.data?.message;
  return typeof m === 'string' && m.length < 160 ? m : 'Something went wrong while loading customers.';
}

function useDebounced<T>(value: T, delay = 400): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return v;
}

// ---------------------------------------------------------------------------
// Small presentational pieces
// ---------------------------------------------------------------------------

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone,
  loading,
}: {
  label: string;
  value: React.ReactNode;
  hint: string;
  icon: LucideIcon;
  tone: string;
  loading?: boolean;
}) {
  return (
    <div className={cn(card, 'flex items-start justify-between gap-3 p-3.5')}>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-500">{label}</p>
        {loading ? (
          <Skeleton className="mt-1.5 h-6 w-16" />
        ) : (
          <p className="mt-1 text-[20px] font-semibold tracking-tight tabular-nums text-slate-900">{value}</p>
        )}
        <p className="mt-0.5 truncate text-[11px] text-slate-500">{hint}</p>
      </div>
      <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-lg', tone)}>
        <Icon className="h-4 w-4" aria-hidden />
      </span>
    </div>
  );
}

function StatusBadge({ status }: { status: 'active' | 'suspended' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4',
        status === 'active'
          ? 'border-[#A7E3C7] bg-[#E9F8F0] text-[#12805A]'
          : 'border-rose-200 bg-rose-50 text-rose-700',
      )}
    >
      <span aria-hidden className={cn('h-1.5 w-1.5 rounded-full', status === 'active' ? 'bg-[#16A36A]' : 'bg-rose-500')} />
      {status === 'active' ? 'Active' : 'Suspended'}
    </span>
  );
}

function VerifiedChip({ verified }: { verified?: boolean }) {
  return verified ? (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-medium text-primary">
      <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> Verified
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-medium text-amber-600">
      <Clock className="h-3.5 w-3.5" aria-hidden /> Unverified
    </span>
  );
}

function CustomerAvatar({ customer, size = 'sm' }: { customer: Customer; size?: 'sm' | 'lg' }) {
  const src = customer.customerProfile?.profileImage || customer.avatar || undefined;
  return (
    <Avatar className={cn(size === 'lg' ? 'h-9 w-9' : 'h-8 w-8', 'ring-1 ring-slate-200')}>
      {src && <AvatarImage src={src} alt="" />}
      <AvatarFallback className="bg-primary-tint text-[11px] font-semibold text-primary">
        {initials(customer)}
      </AvatarFallback>
    </Avatar>
  );
}

function CopyId({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(id);
          setCopied(true);
        } catch {
          toast.error("Couldn't copy the customer ID");
        }
      }}
      className="inline-flex items-center gap-1 rounded font-mono text-[10px] text-slate-400 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
      aria-label={copied ? 'Customer ID copied' : `Copy customer ID ${id}`}
      title={id}
    >
      {shortId(id)}
      {copied ? <Check className="h-3 w-3 text-[#12805A]" /> : <Copy className="h-3 w-3" />}
    </button>
  );
}

function SortHeader({
  label,
  field: f,
  state,
  onSort,
}: {
  label: string;
  field: CustomerSortField;
  state: CustomerListState;
  onSort: (f: CustomerSortField) => void;
}) {
  const active = state.sortBy === f;
  const Icon = !active ? ArrowUpDown : state.sortOrder === 'asc' ? ArrowUp : ArrowDown;
  return (
    <button
      type="button"
      onClick={() => onSort(f)}
      className={cn('inline-flex items-center gap-1 uppercase tracking-wide hover:text-slate-900', active && 'text-primary')}
      aria-label={`Sort by ${label}${active ? (state.sortOrder === 'asc' ? ', ascending' : ', descending') : ''}`}
    >
      {label}
      <Icon className="h-3 w-3" aria-hidden />
    </button>
  );
}

/** Tiny trust-score donut: delivered share of terminal orders. */
function TrustDonut({ score }: { score: number | null }) {
  const tone = trustTone(score);
  const pct = score ?? 0;
  const r = 9;
  const circ = 2 * Math.PI * r;
  const color = TRUST_TONE_DOT[tone];
  return (
    <span className="inline-flex items-center gap-2" title={score === null ? 'No completed or failed orders yet' : `Trust score ${score}% — delivered share of finished orders`}>
      <svg width="26" height="26" viewBox="0 0 26 26" className="-rotate-90" aria-hidden>
        <circle cx="13" cy="13" r={r} fill="none" stroke="#EFF4F9" strokeWidth="4" />
        {score !== null && (
          <circle
            cx="13" cy="13" r={r} fill="none"
            stroke={color} strokeWidth="4" strokeLinecap="round"
            strokeDasharray={`${(pct / 100) * circ} ${circ}`}
          />
        )}
      </svg>
      <span className={cn('text-[13px] font-semibold tabular-nums', TRUST_TONE_TEXT[tone])}>
        {score === null ? '—' : `${score}%`}
      </span>
    </span>
  );
}

/** Compact order-activity cell: totals + delivered/cancelled/returned breakdown. */
function OrdersCell({ stats }: { stats: CustomerOrderStats | undefined }) {
  if (!stats || stats.orders === 0) {
    return <span className="text-slate-400">No orders</span>;
  }
  const cancelTip = stats.cancelReasons.length
    ? stats.cancelReasons.map((r) => `${r.reason}: ${r.count}`).join('\n')
    : undefined;
  return (
    <div className="min-w-0">
      <p className="font-medium tabular-nums text-slate-800">
        {stats.orders} order{stats.orders === 1 ? '' : 's'}
        <span className="ml-1.5 text-[11px] font-normal text-slate-500">· {stats.items} item{stats.items === 1 ? '' : 's'}</span>
      </p>
      <p className="mt-0.5 flex flex-wrap gap-x-2 text-[10px] leading-4 text-slate-500">
        <span className="text-[#12805A]">{stats.delivered} del</span>
        {stats.inProgress > 0 && <span>{stats.inProgress} live</span>}
        {stats.cancelled > 0 && (
          <span className="text-rose-600" title={cancelTip}>-{stats.cancelled} can</span>
        )}
        {(stats.returned > 0 || stats.returns > 0) && (
          <span className="text-amber-600">↩ {stats.returned + stats.returns}</span>
        )}
        {stats.refunded + stats.refunds > 0 && <span className="text-violet-600">฿ {stats.refunded + stats.refunds}</span>}
        {stats.failedToDeliver > 0 && <span className="text-rose-500">✕ {stats.failedToDeliver}</span>}
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function AccountManagement() {
  // `applied` drives the query; `draft` is what the filter row shows.
  const [applied, setApplied] = useState<CustomerListState>(DEFAULT_LIST_STATE);
  const [draft, setDraft] = useState<CustomerFilters>(DEFAULT_FILTERS);
  const [dateError, setDateError] = useState<string | null>(null);

  const [viewId, setViewId] = useState<string | null>(null);
  const [reviewsFor, setReviewsFor] = useState<Customer | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<Customer | null>(null);
  const [reactivateTarget, setReactivateTarget] = useState<Customer | null>(null);
  const [reason, setReason] = useState('');

  // Search applies itself after typing pauses; status/dates wait for Apply.
  const debouncedSearch = useDebounced(draft.search, 400);
  useEffect(() => {
    setApplied((a) => (a.search.trim() === debouncedSearch.trim() ? a : { ...a, search: debouncedSearch, page: 1 }));
  }, [debouncedSearch]);

  const query = useMemo(() => buildCustomerQuery(applied), [applied]);
  // Fresh results on every filter/page change (Apply / Reset never show cached rows).
  const list = useGetCustomersQuery(query, { refetchOnMountOrArgChange: true });
  // Totals straight from the API's pagination.total (limit=1 → one tiny row each).
  const totalAll = useGetCustomersQuery({ page: 1, limit: 1 });
  const totalActive = useGetCustomersQuery({ page: 1, limit: 1, status: 'active' });
  const totalBlocked = useGetCustomersQuery({ page: 1, limit: 1, status: 'blocked' });

  const [toggleCustomerBlock, { isLoading: toggling }] = useToggleCustomerBlockMutation();
  const [exportCustomers, { isLoading: exporting }] = useExportCustomersMutation();

  // currentData is undefined while new filters load → no stale rows.
  const rows = list.currentData?.data ?? [];
  const pagination = list.currentData?.pagination ?? list.data?.pagination;
  const total = pagination?.total ?? 0;
  const pages = Math.max(1, pagination?.pages ?? 1);
  const loadingRows = list.isLoading || (list.isFetching && !list.currentData);
  const draftDirty = !filtersEqual(draft, applied);
  const filtered = hasActiveFilters(applied);

  // Keep the page in range when totals shrink (e.g. after a suspension).
  useEffect(() => {
    if (pagination && applied.page > Math.max(1, pagination.pages)) setApplied((a) => ({ ...a, page: Math.max(1, pagination.pages) }));
  }, [pagination, applied.page]);

  const apply = () => {
    const err = validateDateRange(draft.from, draft.to);
    setDateError(err);
    if (err) return;
    const next = { ...applied, ...draft, page: 1 };
    // Same filters as already applied → Apply still refreshes from the server.
    if (JSON.stringify(buildCustomerQuery(next)) === JSON.stringify(query)) list.refetch();
    else setApplied(next);
  };
  const reset = () => {
    setDraft(DEFAULT_FILTERS);
    setDateError(null);
    setApplied((a) => ({ ...DEFAULT_LIST_STATE, limit: a.limit }));
  };
  const sort = (f: CustomerSortField) =>
    setApplied((a) => ({
      ...a,
      page: 1,
      sortBy: f,
      sortOrder: a.sortBy === f ? (a.sortOrder === 'asc' ? 'desc' : 'asc') : f === 'createdAt' ? 'desc' : 'asc',
    }));
  const goPage = (p: number) => setApplied((a) => ({ ...a, page: Math.min(Math.max(1, p), pages) }));

  const refreshTotals = () => {
    totalAll.refetch();
    totalActive.refetch();
    totalBlocked.refetch();
  };

  const suspend = async () => {
    if (!suspendTarget || !reason.trim() || toggling) return;
    try {
      // block=false → isActive=false (see customer.service toggleCustomerBlock)
      await toggleCustomerBlock({ id: suspendTarget.id, block: false, reason: reason.trim() }).unwrap();
      toast.success(`${displayName(suspendTarget)} has been suspended`);
      setSuspendTarget(null);
      setReason('');
      refreshTotals();
    } catch {
      toast.error("Couldn't suspend this account. Please try again.");
    }
  };

  const reactivate = async () => {
    if (!reactivateTarget || toggling) return;
    try {
      await toggleCustomerBlock({ id: reactivateTarget.id, block: true }).unwrap();
      toast.success(`${displayName(reactivateTarget)} has been reactivated`);
      setReactivateTarget(null);
      refreshTotals();
    } catch {
      toast.error("Couldn't reactivate this account. Please try again.");
    }
  };

  const handleExport = async () => {
    try {
      const result = await exportCustomers({ format: 'excel', fields: [...EXPORT_FIELDS], filters: exportFilters(applied) }).unwrap();
      const file = exportBytes(result);
      if (!file) {
        toast.error('The export came back in an unexpected format.');
        return;
      }
      const blob = new Blob([file.bytes as BlobPart], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.fileName ?? `customers-${new Date().toISOString().slice(0, 10)}.xlsx`;
      link.click();
      window.URL.revokeObjectURL(url);
      toast.success(filtered ? 'Exported the filtered customers' : 'Exported all customers');
    } catch {
      toast.error('Export failed. Please try again.');
    }
  };

  const fmtCount = (n: number | undefined) => (typeof n === 'number' ? n.toLocaleString('en-BD') : '—');

  const actions = (c: Customer) => {
    const status = accountStatus(c);
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-slate-500 hover:bg-slate-100" aria-label={`Actions for ${displayName(c)}`}>
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48 rounded-lg">
          <DropdownMenuLabel className="text-[11px] text-slate-500">Account actions</DropdownMenuLabel>
          <DropdownMenuItem onClick={() => setViewId(c.id)}>
            <Eye className="mr-2 h-4 w-4" /> View details
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setReviewsFor(c)}>
            <Star className="mr-2 h-4 w-4" /> Reviews given
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {status === 'active' ? (
            <DropdownMenuItem className="text-rose-600 focus:text-rose-700" onClick={() => { setReason(''); setSuspendTarget(c); }}>
              <UserX className="mr-2 h-4 w-4" /> Suspend account
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem className="text-[#12805A] focus:text-[#12805A]" onClick={() => setReactivateTarget(c)}>
              <UserCheck className="mr-2 h-4 w-4" /> Reactivate account
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  const reviewsCount = (c: Customer) => c._count?.reviews ?? 0;

  return (
    <div className="space-y-3">
      {/* Header */}
      <header className={cn(card, 'flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between')}>
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary-tint text-primary">
            <Users className="h-4 w-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="text-[15px] font-semibold tracking-tight text-slate-900">Customer Accounts</h1>
            <p className="truncate text-[11px] text-slate-500">View, manage, and monitor customer accounts, activity, and status.</p>
          </div>
        </div>
        {/* No "Add customer": the API has no create route (POST /customermanagement isn't mounted). */}
        <Button type="button" variant="outline" size="sm" className={cn('h-8 w-full sm:w-auto', secondaryBtn)} onClick={handleExport} disabled={exporting}>
          <Download className="mr-1.5 h-3.5 w-3.5 text-primary" />
          {exporting ? 'Exporting…' : filtered ? 'Export filtered' : 'Export'}
        </Button>
      </header>

      {/* Summary */}
      <section aria-label="Customer summary" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <StatCard label="Total Customers" icon={Users} tone="bg-primary-tint text-primary" loading={totalAll.isLoading}
          value={totalAll.isError ? '—' : fmtCount(totalAll.data?.pagination.total)} hint="All customer accounts" />
        <StatCard label="Active Accounts" icon={UserCheck} tone="bg-[#E9F8F0] text-[#12805A]" loading={totalActive.isLoading}
          value={totalActive.isError ? '—' : fmtCount(totalActive.data?.pagination.total)} hint="Can sign in and order" />
        <StatCard label="Suspended" icon={UserX} tone="bg-rose-50 text-rose-600" loading={totalBlocked.isLoading}
          value={totalBlocked.isError ? '—' : fmtCount(totalBlocked.data?.pagination.total)} hint="Access blocked by an admin" />
        <StatCard label="Pending Verification" icon={ShieldAlert} tone="bg-amber-50 text-amber-600" value="—"
          hint="Not countable yet — the API can't filter by verification" />
      </section>

      {/* Filters */}
      <section aria-label="Search and filters" className={cn(card, 'p-3')}>
        <form
          className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-[minmax(16rem,1fr)_10rem_9rem_9rem_auto]"
          onSubmit={(e) => { e.preventDefault(); apply(); }}
        >
          <div className="relative md:col-span-2 xl:col-span-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              type="search"
              aria-label="Search customers by name, email or phone"
              placeholder="Search name, email or phone"
              value={draft.search}
              onChange={(e) => setDraft((d) => ({ ...d, search: e.target.value }))}
              className={cn(field, 'pl-8 pr-7 [&::-webkit-search-cancel-button]:hidden')}
              maxLength={100}
            />
            {draft.search && (
              <button type="button" aria-label="Clear search" onClick={() => setDraft((d) => ({ ...d, search: '' }))}
                className="absolute right-2 top-1/2 grid h-5 w-5 -translate-y-1/2 place-items-center rounded text-slate-400 hover:bg-slate-100">
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
          <select
            aria-label="Account status"
            value={draft.status}
            onChange={(e) => setDraft((d) => ({ ...d, status: e.target.value as AccountStatusFilter }))}
            className={field}
          >
            {ACCOUNT_STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          <label className="relative block">
            <span className="sr-only">Registered from</span>
            <CalendarDays className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden />
            <input type="date" aria-label="Registered from" value={draft.from} max={draft.to || undefined}
              onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))} className={cn(field, 'pl-8')} aria-invalid={!!dateError} />
          </label>
          <label className="relative block">
            <span className="sr-only">Registered to</span>
            <CalendarDays className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden />
            <input type="date" aria-label="Registered to" value={draft.to} min={draft.from || undefined}
              onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))} className={cn(field, 'pl-8')} aria-invalid={!!dateError} />
          </label>
          <div className="flex gap-2">
            <Button type="submit" size="sm" className={cn('relative h-9 flex-1 xl:flex-none', primaryBtn)}>
              <SlidersHorizontal className="mr-1.5 h-3.5 w-3.5" /> Apply
              {draftDirty && <span aria-label="Unapplied changes" className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-white" />}
            </Button>
            <Button type="button" variant="outline" size="sm" className={cn('h-9 flex-1 xl:flex-none', secondaryBtn)} onClick={reset}
              disabled={!filtered && !draftDirty && !dateError}>
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Reset
            </Button>
          </div>
        </form>
        {dateError && <p role="alert" className="mt-2 text-[11px] font-medium text-rose-600">{dateError}</p>}
      </section>

      {/* Table */}
      <section aria-label="Customers" className={cn(card, 'overflow-hidden')}>
        <div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[13px] font-semibold text-slate-900">Customers</h2>
            <p className="text-[11px] text-slate-500" aria-live="polite">
              {list.isError ? 'Results unavailable' : loadingRows ? 'Loading…' : `${total.toLocaleString('en-BD')} ${filtered ? 'matching' : 'total'} customer${total === 1 ? '' : 's'}`}
            </p>
          </div>
          <label className="flex items-center gap-2 text-[11px] text-slate-500">
            Rows
            <select
              aria-label="Rows per page"
              value={applied.limit}
              onChange={(e) => setApplied((a) => ({ ...a, limit: Number(e.target.value), page: 1 }))}
              className="h-7 rounded-md border border-slate-200 bg-white px-1.5 text-[11px] text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        </div>

        {list.isError ? (
          <div role="alert" className="flex flex-col items-center px-6 py-12 text-center">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-rose-50 text-rose-500">
              <AlertTriangle className="h-5 w-5" aria-hidden />
            </span>
            <p className="mt-2.5 text-[13px] font-semibold text-slate-900">Couldn&apos;t load customers</p>
            <p className="mt-1 max-w-sm text-[12px] text-slate-500">{errorMessage(list.error)}</p>
            <Button type="button" variant="outline" size="sm" className={cn('mt-3 h-8', secondaryBtn)} onClick={() => list.refetch()}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Try again
            </Button>
          </div>
        ) : loadingRows ? (
          <div className="divide-y divide-slate-100" aria-busy="true" aria-label="Loading customers">
            {Array.from({ length: Math.min(applied.limit, 6) }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3">
                <Skeleton className="h-8 w-8 rounded-full" />
                <div className="flex-1 space-y-1.5"><Skeleton className="h-3.5 w-1/3" /><Skeleton className="h-3 w-1/5" /></div>
                <Skeleton className="hidden h-3.5 w-24 md:block" />
                <Skeleton className="hidden h-5 w-16 rounded-full md:block" />
                <Skeleton className="h-7 w-7 rounded-md" />
              </div>
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-primary-tint text-primary">
              <Users className="h-5 w-5" aria-hidden />
            </span>
            <p className="mt-2.5 text-[13px] font-semibold text-slate-900">{filtered ? 'No customers match these filters' : 'No customers yet'}</p>
            <p className="mt-1 max-w-sm text-[12px] text-slate-500">
              {filtered ? 'Try a different search, status or date range.' : 'Customer accounts appear here once people register.'}
            </p>
            {filtered && (
              <Button type="button" variant="outline" size="sm" className={cn('mt-3 h-8', secondaryBtn)} onClick={reset}>
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Reset filters
              </Button>
            )}
          </div>
        ) : (
          <div className={cn('transition-opacity', list.isFetching && 'opacity-60')}>
            {/* md+ table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[880px] table-fixed text-[13px]">
                <thead>
                  <tr className="border-b border-slate-100">
                    <th scope="col" className={cn(thCls, 'w-[22%]')}><SortHeader label="Customer" field="name" state={applied} onSort={sort} /></th>
                    <th scope="col" className={cn(thCls, 'w-[20%]')}><SortHeader label="Contact" field="email" state={applied} onSort={sort} /></th>
                    <th scope="col" className={cn(thCls, 'w-[11%]')}>Status</th>
                    <th scope="col" className={cn(thCls, 'w-[10%]')}>Trust</th>
                    <th scope="col" className={cn(thCls, 'w-[17%]')}>Orders</th>
                    <th scope="col" className={cn(thCls, 'w-[8%] text-center')}>Reviews</th>
                    <th scope="col" className={cn(thCls, 'w-[10%]')}>Last login</th>
                    <th scope="col" className={cn(thCls, 'w-[10%]')}><SortHeader label="Joined" field="createdAt" state={applied} onSort={sort} /></th>
                    <th scope="col" className={cn(thCls, 'w-12 text-right')}><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((c) => {
                    const joined = formatJoined(c.createdAt);
                    const phone = formatBdPhone(c.phone);
                    const login = formatLastLogin(c.stats?.lastLoginAt);
                    const reviewN = reviewsCount(c);
                    return (
                      <tr key={c.id} className="transition-colors hover:bg-slate-50/60">
                        <td className={cn(tdCls, 'px-3')}>
                          <div className="flex min-w-0 items-center gap-2.5">
                            <CustomerAvatar customer={c} />
                            <div className="min-w-0">
                              <button type="button" onClick={() => setViewId(c.id)} className="block max-w-full truncate text-left font-semibold text-slate-800 hover:text-primary">
                                {displayName(c)}
                              </button>
                              <CopyId id={c.id} />
                            </div>
                          </div>
                        </td>
                        <td className={tdCls}>
                          {c.email ? (
                            <p className="flex min-w-0 items-center gap-1.5 text-slate-700"><Mail className="h-3 w-3 shrink-0 text-slate-400" aria-hidden /><span className="truncate" title={c.email}>{c.email}</span></p>
                          ) : <p className="text-slate-400">No email</p>}
                          {phone ? (
                            <p className="mt-0.5 flex items-center gap-1.5 text-[11px] tabular-nums text-slate-500"><Phone className="h-3 w-3 shrink-0 text-slate-400" aria-hidden />{phone}</p>
                          ) : <p className="mt-0.5 text-[11px] text-slate-400">No phone</p>}
                        </td>
                        <td className={tdCls}>
                          <StatusBadge status={accountStatus(c)} />
                          <div className="mt-1"><VerifiedChip verified={c.isVerified} /></div>
                        </td>
                        <td className={tdCls}>
                          <TrustDonut score={c.stats?.trustScore ?? null} />
                        </td>
                        <td className={tdCls}>
                          <OrdersCell stats={c.stats} />
                        </td>
                        <td className={cn(tdCls, 'text-center')}>
                          <button
                            type="button"
                            onClick={() => setReviewsFor(c)}
                            disabled={reviewN === 0}
                            className={cn(
                              'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[12px] font-semibold tabular-nums transition-colors',
                              reviewN > 0 ? 'text-primary hover:bg-primary-tint' : 'cursor-default text-slate-300',
                            )}
                            title={reviewN > 0 ? 'Show reviews this customer wrote' : 'No reviews yet'}
                          >
                            <Star className={cn('h-3 w-3', reviewN > 0 && 'fill-amber-400 text-amber-400')} aria-hidden />
                            {reviewN}
                          </button>
                        </td>
                        <td className={tdCls}>
                          <span className="whitespace-nowrap text-slate-700" title={login.title}>{login.text}</span>
                        </td>
                        <td className={tdCls}>
                          <p className="whitespace-nowrap text-slate-700">{joined.date}</p>
                          {joined.relative && <p className="text-[11px] text-slate-500">{joined.relative}</p>}
                        </td>
                        <td className={cn(tdCls, 'px-2 text-right')}>{actions(c)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* phones: cards */}
            <ul className="divide-y divide-slate-100 md:hidden">
              {rows.map((c) => {
                const phone = formatBdPhone(c.phone);
                const login = formatLastLogin(c.stats?.lastLoginAt);
                return (
                  <li key={c.id} className="flex items-start gap-2.5 px-4 py-3">
                    <CustomerAvatar customer={c} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-semibold text-slate-800">{displayName(c)}</p>
                          <CopyId id={c.id} />
                        </div>
                        <div className="-mr-1.5 -mt-1 shrink-0">{actions(c)}</div>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <StatusBadge status={accountStatus(c)} />
                        <VerifiedChip verified={c.isVerified} />
                        <TrustDonut score={c.stats?.trustScore ?? null} />
                      </div>
                      <p className="mt-1 truncate text-[11px] text-slate-500">{c.email || 'No email'}{phone ? ` · ${phone}` : ''}</p>
                      <div className="mt-1"><OrdersCell stats={c.stats} /></div>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {reviewsCount(c)} review{reviewsCount(c) === 1 ? '' : 's'} · Last login {login.text} · Joined {formatJoined(c.createdAt).date}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Pagination */}
        {!list.isError && total > 0 && (
          <nav aria-label="Customer pages" className="flex flex-col gap-2 border-t border-slate-100 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[11px] text-slate-500">{rangeLabel(applied.page, applied.limit, total, rows.length)} · Page {applied.page} of {pages}</p>
            <div className="flex items-center gap-1">
              <Button type="button" variant="outline" size="sm" className={cn('h-7 px-2', secondaryBtn)} disabled={applied.page <= 1 || list.isFetching} onClick={() => goPage(applied.page - 1)} aria-label="Previous page">
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              {pageList(applied.page, pages).map((p, i) =>
                p === '…' ? (
                  <span key={`gap-${i}`} className="px-1 text-[11px] text-slate-400">…</span>
                ) : (
                  <button
                    key={p}
                    type="button"
                    onClick={() => goPage(p)}
                    aria-current={p === applied.page ? 'page' : undefined}
                    disabled={list.isFetching}
                    className={cn(
                      'h-7 min-w-7 rounded-md px-1.5 text-[11px] font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20',
                      p === applied.page ? 'bg-primary text-white' : 'text-slate-600 hover:bg-slate-100',
                    )}
                  >
                    {p}
                  </button>
                ),
              )}
              <Button type="button" variant="outline" size="sm" className={cn('h-7 px-2', secondaryBtn)} disabled={applied.page >= pages || list.isFetching} onClick={() => goPage(applied.page + 1)} aria-label="Next page">
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </nav>
        )}
      </section>

      <CustomerDetailSheet id={viewId} onClose={() => setViewId(null)} onShowReviews={(c) => { setViewId(null); setReviewsFor(c); }} />
      <CustomerReviewsSheet customer={reviewsFor} onClose={() => setReviewsFor(null)} />

      {/* Suspend */}
      <Dialog open={!!suspendTarget} onOpenChange={(o) => { if (!o && !toggling) setSuspendTarget(null); }}>
        <DialogContent className="rounded-xl sm:max-w-md">
          <form onSubmit={(e) => { e.preventDefault(); suspend(); }} className="space-y-4">
            <DialogHeader>
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-rose-50 text-rose-600"><UserX className="h-4 w-4" /></span>
                <div className="space-y-1 text-left">
                  <DialogTitle className="text-[15px] text-slate-900">Suspend account?</DialogTitle>
                  <DialogDescription className="text-[12px] text-slate-500">
                    {suspendTarget ? displayName(suspendTarget) : 'This customer'} won&apos;t be able to use their account until it&apos;s reactivated.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label htmlFor="suspend-reason" className="text-[11px] font-semibold text-slate-600">Reason <span className="text-rose-500">*</span></Label>
              <Textarea id="suspend-reason" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)}
                placeholder="Why is this account being suspended?" className="rounded-md border-slate-300 text-[12px]" />
              <p className="text-[10px] text-slate-400">Saved to the account&apos;s activity log.</p>
            </div>
            <DialogFooter className="gap-2 sm:gap-2">
              <Button type="button" variant="outline" size="sm" className={secondaryBtn} disabled={toggling} onClick={() => setSuspendTarget(null)}>Cancel</Button>
              <Button type="submit" size="sm" className="bg-rose-600 text-white hover:bg-rose-500" disabled={!reason.trim() || toggling}>
                {toggling ? 'Suspending…' : 'Suspend account'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reactivate */}
      <Dialog open={!!reactivateTarget} onOpenChange={(o) => { if (!o && !toggling) setReactivateTarget(null); }}>
        <DialogContent className="rounded-xl sm:max-w-md">
          <DialogHeader>
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#E9F8F0] text-[#12805A]"><UserCheck className="h-4 w-4" /></span>
              <div className="space-y-1 text-left">
                <DialogTitle className="text-[15px] text-slate-900">Reactivate account?</DialogTitle>
                <DialogDescription className="text-[12px] text-slate-500">
                  {reactivateTarget ? displayName(reactivateTarget) : 'This customer'} will be able to sign in and order again.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button type="button" variant="outline" size="sm" className={secondaryBtn} disabled={toggling} onClick={() => setReactivateTarget(null)}>Cancel</Button>
            <Button type="button" size="sm" className="bg-[#16A36A] text-white hover:bg-[#16A36A]" disabled={toggling} onClick={reactivate}>
              {toggling ? 'Reactivating…' : 'Reactivate'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---------------------------------------------------------------------------
// View: read-only details from GET /customermanagement/:id
// ---------------------------------------------------------------------------

interface CustomerDetail extends Customer {
  reviews?: Array<{ id: string }>;
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1.5 text-[12px]">
      <dt className="text-slate-500">{label}</dt>
      <dd className="min-w-0 text-right text-slate-800">{children}</dd>
    </div>
  );
}

function MiniStat({ label, value, tone }: { label: string; value: React.ReactNode; tone?: string }) {
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50/60 px-2.5 py-2">
      <p className="text-[10px] font-medium text-slate-500">{label}</p>
      <p className={cn('mt-0.5 text-[13px] font-semibold tabular-nums text-slate-800', tone)}>{value}</p>
    </div>
  );
}

function CustomerDetailSheet({ id, onClose, onShowReviews }: {
  id: string | null;
  onClose: () => void;
  onShowReviews: (c: Customer) => void;
}) {
  const { data, isFetching, isError, refetch } = useGetCustomerByIdQuery(id ?? '', { skip: !id });
  const c = (id && data?.id === id ? data : null) as CustomerDetail | null;
  const profile = c?.customerProfile;
  const stats = c?.stats;
  const dob = profile?.dateOfBirth ? formatJoined(profile.dateOfBirth).date : null;
  const login = formatLastLogin(stats?.lastLoginAt);
  const reviewN = c ? (c._count?.reviews ?? c.reviews?.length ?? 0) : 0;

  return (
    <Sheet open={!!id} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto p-0 sm:max-w-md">
        <SheetHeader className="border-b border-slate-100 px-4 py-3">
          <SheetTitle className="text-[15px] text-slate-900">Customer details</SheetTitle>
          <SheetDescription className="text-[11px] text-slate-500">Read-only account information.</SheetDescription>
        </SheetHeader>
        {isError ? (
          <div role="alert" className="px-5 py-10 text-center text-[13px] text-slate-600">
            Couldn&apos;t load this customer.
            <div className="mt-3"><Button size="sm" variant="outline" className={secondaryBtn} onClick={() => refetch()}>Try again</Button></div>
          </div>
        ) : !c || isFetching ? (
          <div className="space-y-3 px-5 py-5" aria-busy="true">
            <div className="flex items-center gap-3"><Skeleton className="h-9 w-9 rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/3" /></div></div>
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-4 w-full" />)}
          </div>
        ) : (
          <div className="space-y-4 px-4 py-4">
            <div className="flex items-center gap-2.5">
              <CustomerAvatar customer={c} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold text-slate-900">{displayName(c)}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <StatusBadge status={accountStatus(c)} />
                  <VerifiedChip verified={c.isVerified} />
                  <TrustDonut score={stats?.trustScore ?? null} />
                </div>
              </div>
            </div>

            <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200/90 px-3">
              <DetailRow label="Customer ID"><span className="break-all font-mono text-[11px]">{c.id}</span></DetailRow>
              <DetailRow label="Email">{c.email || '—'}</DetailRow>
              <DetailRow label="Phone">{formatBdPhone(c.phone) || '—'}</DetailRow>
              <DetailRow label="Joined">{formatJoined(c.createdAt).date}</DetailRow>
              <DetailRow label="Last login"><span title={login.title}>{login.text}</span></DetailRow>
              <DetailRow label="Social verification">{profile?.isVerifiedBySocialMedia ? 'Verified' : 'No'}</DetailRow>
              {profile?.gender && <DetailRow label="Gender"><span className="capitalize">{profile.gender.toLowerCase()}</span></DetailRow>}
              {dob && <DetailRow label="Date of birth">{dob}</DetailRow>}
            </dl>

            {/* Order activity — the numbers behind the table's Trust/Orders cells */}
            <section aria-label="Order activity">
              <h3 className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                <Package className="h-3.5 w-3.5" /> Order activity
              </h3>
              {stats && stats.orders > 0 ? (
                <>
                  <div className="grid grid-cols-3 gap-1.5">
                    <MiniStat label="Orders" value={stats.orders} />
                    <MiniStat label="Items" value={stats.items.toLocaleString('en-BD')} />
                    <MiniStat label="Delivered" value={stats.delivered} tone="text-[#12805A]" />
                    <MiniStat label="In progress" value={stats.inProgress} />
                    <MiniStat label="Cancelled" value={stats.cancelled} tone={stats.cancelled ? 'text-rose-600' : undefined} />
                    <MiniStat label="Returned" value={stats.returned + stats.returns} tone={stats.returned + stats.returns ? 'text-amber-600' : undefined} />
                    <MiniStat label="Refunded" value={stats.refunded + stats.refunds} tone={stats.refunded + stats.refunds ? 'text-violet-600' : undefined} />
                    <MiniStat label="Failed" value={stats.failedToDeliver} tone={stats.failedToDeliver ? 'text-rose-600' : undefined} />
                    <MiniStat label="Trust" value={stats.trustScore === null ? '—' : `${stats.trustScore}%`} />
                  </div>
                  {stats.cancelReasons.length > 0 && (
                    <div className="mt-2 rounded-lg border border-rose-100 bg-rose-50/50 px-3 py-2">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-rose-500">Cancellation reasons</p>
                      <ul className="mt-1 space-y-0.5">
                        {stats.cancelReasons.map((r) => (
                          <li key={r.reason} className="flex items-center justify-between text-[12px] text-slate-700">
                            <span className="truncate pr-2">{r.reason}</span>
                            <span className="font-semibold tabular-nums text-rose-600">×{r.count}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              ) : (
                <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-3 py-3 text-center text-[12px] text-slate-500">
                  No orders yet — activity stats appear after the first order.
                </p>
              )}
            </section>

            <div className="flex items-center gap-2">
              <Button
                type="button" variant="outline" size="sm" className={cn('h-8 flex-1', secondaryBtn)}
                onClick={() => onShowReviews(c)} disabled={reviewN === 0}
              >
                <Star className="mr-1.5 h-3.5 w-3.5 text-amber-400" />
                {reviewN} review{reviewN === 1 ? '' : 's'} given
              </Button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// Reviews the customer wrote (GET /customermanagement/:userId/reviews)
// ---------------------------------------------------------------------------

interface CustomerReview {
  id: string;
  rating?: number;
  comment?: string | null;
  createdAt?: string;
  isApproved?: boolean;
  isFlagged?: boolean;
  status?: string;
  product?: { id?: string; name?: string; slug?: string } | null;
}

function ReviewStars({ rating }: { rating?: number }) {
  const r = Math.max(0, Math.min(5, Math.round(rating ?? 0)));
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${r} out of 5 stars`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} className={cn('h-3 w-3', i < r ? 'fill-amber-400 text-amber-400' : 'text-slate-200')} aria-hidden />
      ))}
    </span>
  );
}

function CustomerReviewsSheet({ customer, onClose }: { customer: Customer | null; onClose: () => void }) {
  const { data, isFetching, isError, refetch } = useGetCustomerReviewsQuery(customer?.id ?? '', { skip: !customer });
  // Endpoint returns { data: Review[], pagination } — tolerate a bare array too.
  const payload = data as { data?: CustomerReview[]; pagination?: { total?: number } } | CustomerReview[] | undefined;
  const reviews: CustomerReview[] = Array.isArray(payload) ? payload : (payload?.data ?? []);
  const total = Array.isArray(payload) ? reviews.length : (payload?.pagination?.total ?? reviews.length);

  return (
    <Sheet open={!!customer} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto p-0 sm:max-w-md">
        <SheetHeader className="border-b border-slate-100 px-4 py-3">
          <SheetTitle className="text-[15px] text-slate-900">Reviews by {customer ? displayName(customer) : ''}</SheetTitle>
          <SheetDescription className="text-[11px] text-slate-500">
            {isFetching ? 'Loading…' : `${total.toLocaleString('en-BD')} review${total === 1 ? '' : 's'} written by this customer`}
          </SheetDescription>
        </SheetHeader>
        {isError ? (
          <div role="alert" className="px-5 py-10 text-center text-[13px] text-slate-600">
            Couldn&apos;t load reviews.
            <div className="mt-3"><Button size="sm" variant="outline" className={secondaryBtn} onClick={() => refetch()}>Try again</Button></div>
          </div>
        ) : isFetching && reviews.length === 0 ? (
          <div className="space-y-3 px-4 py-4" aria-busy="true">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}
          </div>
        ) : reviews.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-amber-50 text-amber-500">
              <Star className="h-5 w-5" aria-hidden />
            </span>
            <p className="mt-2.5 text-[13px] font-semibold text-slate-900">No reviews yet</p>
            <p className="mt-1 text-[12px] text-slate-500">Reviews this customer writes on delivered products will appear here.</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 px-4">
            {reviews.map((r) => (
              <li key={r.id} className="py-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="min-w-0 truncate text-[13px] font-semibold text-slate-800">
                    {r.product?.name || 'Unknown product'}
                  </p>
                  <ReviewStars rating={r.rating} />
                </div>
                {r.comment && <p className="mt-1 text-[12px] leading-5 text-slate-600">{r.comment}</p>}
                <div className="mt-1.5 flex items-center gap-2 text-[10px] text-slate-400">
                  {r.createdAt && <span>{formatJoined(r.createdAt).date}</span>}
                  {r.isFlagged && <span className="rounded border border-rose-200 bg-rose-50 px-1 py-px font-medium text-rose-600">Flagged</span>}
                  {r.isApproved === false && !r.isFlagged && <span className="rounded border border-amber-200 bg-amber-50 px-1 py-px font-medium text-amber-700">Pending</span>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </SheetContent>
    </Sheet>
  );
}
