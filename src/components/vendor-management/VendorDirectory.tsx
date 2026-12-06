// components/vendor-management/VendorDirectory.tsx
"use client";

// Admin "All Vendors" directory. Visual layer follows the Vendor Payouts console
// (Stitch tokens scoped under .payout-console): same surfaces, typography scale,
// spacing tokens, status chips and pagination. Behaviour is unchanged — every
// list/filter/search/page request is server-side (GET /vendormanagement), and
// category filtering is marked unavailable because that endpoint has no
// category parameter. Column visibility stays a per-browser preference
// (localStorage) and is never sent to the server.

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import * as XLSX from "xlsx";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Ban,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronsDown,
  Columns3,
  Eye,
  Loader2,
  MoreVertical,
  Pencil,
  Percent,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  Store,
  Users,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import "@/app/payout-console/payout-console.css";
import "@/app/admin-dashboard/@main/vendormanage/vendor-approval/vendor-approval.css";
import {
  useBulkUpdateCommissionsMutation,
  useCreateOrUpdateSubscriptionMutation,
  useExportVendorsMutation,
  useGetVendorInsightsQuery,
  useGetVendorsQuery,
  useSetCommissionRateMutation,
  useUpdateVendorStatusMutation,
  type Vendor,
  type VendorFilterQuery,
} from "@/features/vendorManageApi";
import CategoryTreeSelector from "./CategoryTreeSelector";
import VendorDrawer, { type DrawerTab } from "./VendorDrawer";
import {
  compactMoney,
  formatDate,
  formatDateTime,
  formatMoney,
  KYC_STATUS_LABEL,
  lastActivityAt,
  pageWindow,
  planLabel,
  ratingLabel,
  relativeTime,
  vendorCode,
  vendorInitials,
  VENDOR_STATUS_LABEL,
  type KycStatus,
} from "@/lib/vendor-directory";
import { useSubsVendorQuery } from "@/features/billingApi";

type VendorRef = { id: string; storeName: string; subscription?: { planType?: string; isActive?: boolean } | null };

/* ─── segment tabs ──────────────────────────────────────────────────────── */

type TabKey = "all" | "kyc" | "active" | "hold" | "risk" | "suspended";

const TABS: { key: TabKey; label: string; status?: Vendor["status"]; unavailable?: string }[] = [
  { key: "all", label: "All Vendors" },
  { key: "kyc", label: "Pending KYC", unavailable: "KYC status is not a supported list filter" },
  { key: "active", label: "Active Stores", status: "ACTIVE" },
  { key: "hold", label: "Payout On Hold", unavailable: "Payout hold state is not exposed by the vendor API" },
  { key: "risk", label: "At Risk", unavailable: "Risk scoring is not exposed by the vendor API" },
  { key: "suspended", label: "Suspended", status: "SUSPENDED" },
];

const PAGE_SIZES = [10, 25, 50, 100];

const COMMISSION_RANGES: { value: string; label: string; min?: number; max?: number }[] = [
  { value: "", label: "Any" },
  { value: "0-10", label: "0% – 10%", min: 0, max: 10 },
  { value: "10-20", label: "10% – 20%", min: 10, max: 20 },
  { value: "20-30", label: "20% – 30%", min: 20, max: 30 },
  { value: "30-100", label: "30% +", min: 30, max: 100 },
];
const PLAN_TYPES = ["FREE", "BASIC", "PREMIUM", "ENTERPRISE"] as const;

const SUB_STATE_LABEL: Record<string, string> = {
  NONE: "No plan",
  PENDING: "Pending",
  ACTIVE: "Active",
  GRACE: "Grace period",
  EXPIRED: "Expired",
  CANCELLED: "Cancelled",
  SUSPENDED: "Suspended",
};

// Filters advertise every value the API accepts, not just the values present in
// the current vendor rows (an empty segment must still be selectable).
const PLAN_FILTER_OPTIONS = [...PLAN_TYPES, "NONE"] as const;
const PAYOUT_CYCLE_FILTER_OPTIONS = ["WEEKLY", "BIWEEKLY", "MONTHLY", "QUARTERLY", "CUSTOM", "NONE"] as const;
const PAYOUT_CYCLE_LABEL: Record<(typeof PAYOUT_CYCLE_FILTER_OPTIONS)[number], string> = {
  WEEKLY: "Weekly",
  BIWEEKLY: "Bi-weekly",
  MONTHLY: "Monthly",
  QUARTERLY: "Quarterly",
  CUSTOM: "Custom",
  NONE: "No override",
};

type ColumnKey =
  | "vendor"
  | "contact"
  | "kyc"
  | "products"
  | "commission"
  | "rating"
  | "status"
  | "fulfillment"
  | "plan"
  | "payout"
  | "sales"
  | "joined"
  | "lastLogin"
  | "lastActive";

// The admin can hide any data column except vendor identity. The choice is a
// per-browser preference (localStorage), not server state.
const COLUMN_DEFS: { key: ColumnKey; label: string; width: number; locked?: boolean }[] = [
  { key: "vendor", label: "Vendor & Code", width: 220, locked: true },
  { key: "contact", label: "Contact", width: 180 },
  { key: "kyc", label: "KYC Status", width: 130 },
  { key: "products", label: "Products", width: 95 },
  { key: "commission", label: "Commission", width: 115 },
  { key: "rating", label: "Rating", width: 90 },
  { key: "status", label: "Status", width: 115 },
  { key: "fulfillment", label: "Fulfillment", width: 130 },
  { key: "plan", label: "Plan", width: 115 },
  { key: "payout", label: "Payout", width: 180 },
  { key: "sales", label: "Sales (GMV)", width: 140 },
  { key: "joined", label: "Joined", width: 125 },
  { key: "lastLogin", label: "Last Logged In", width: 135 },
  { key: "lastActive", label: "Last Active", width: 125 },
];
const COLUMN_PREF_KEY = "finixmart.vendorDirectory.columns.v1";
const ALL_COLUMNS_VISIBLE = Object.fromEntries(COLUMN_DEFS.map((c) => [c.key, true])) as Record<ColumnKey, boolean>;
const FILTER_CONTROL =
  "h-9 appearance-none rounded-xl border border-slate-200 bg-white pl-3 pr-8 font-label-md text-label-md text-slate-600 outline-none transition hover:border-slate-300 focus:ring-2 focus:ring-primary/15 cursor-pointer";

// Payouts-style avatar tints (Pending / Earnings rotate through these).
const AVATAR = [
  "bg-surface-container text-primary",
  "bg-surface-variant text-primary",
  "bg-surface-container-high text-primary",
  "bg-primary/10 text-primary",
];

function loadColumnPrefs(): Record<ColumnKey, boolean> | null {
  try {
    const raw = window.localStorage.getItem(COLUMN_PREF_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Record<string, unknown>;
    const next = { ...ALL_COLUMNS_VISIBLE };
    for (const col of COLUMN_DEFS) {
      if (!col.locked && typeof saved[col.key] === "boolean") next[col.key] = saved[col.key] as boolean;
    }
    return next;
  } catch {
    return null;
  }
}

const STATUS_CHIP: Record<Vendor["status"], string> = {
  ACTIVE: "bg-[#E9F8F0] text-[#12805A] border border-[#A7E3C7]",
  PENDING: "bg-amber-50 text-amber-700 border border-amber-200",
  SUSPENDED: "bg-rose-50 text-rose-700 border border-rose-200",
  DEACTIVATED: "bg-slate-100 text-slate-600 border border-slate-200",
};

const KYC_CHIP: Record<KycStatus, string> = {
  PENDING: "bg-amber-50 text-amber-700 border border-amber-200",
  UNDER_REVIEW: "bg-primary-tint text-primary border border-border-strong",
  VERIFIED: "bg-[#E9F8F0] text-[#12805A] border border-[#A7E3C7]",
  REJECTED: "bg-rose-50 text-rose-700 border border-rose-200",
  SUSPENDED: "bg-slate-100 text-slate-600 border border-slate-200",
};

function Chip({ children, tone }: { children: React.ReactNode; tone: string }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-semibold ${tone}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}

function payoutAccountLabel(vendor: Vendor): { primary: string; secondary: string } {
  const account = vendor.paymentAccounts?.find((a) => a.isDefault) ?? vendor.paymentAccounts?.[0];
  if (!account) return { primary: "—", secondary: "No payout account" };
  const number = account.accountNumber || account.walletNumber || "";
  const bank = account.bankBranch?.bank?.name;
  return {
    primary: bank || account.mobileProvider || account.cardProcessor || account.type,
    secondary: [number ? `••••${number.slice(-4)}` : "", account.type.replace(/_/g, " ")].filter(Boolean).join(" · "),
  };
}

/* ─── dialogs ───────────────────────────────────────────────────────────── */

function Overlay({ children, onClose, wide = false }: { children: React.ReactNode; onClose: () => void; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-inverse-surface/40 p-3 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl ${wide ? "max-w-lg" : "max-w-md"}`}
      >
        {children}
      </div>
    </div>
  );
}

/* ─── page ──────────────────────────────────────────────────────────────── */

export default function VendorDirectory() {
  const router = useRouter();
  const [tabKey, setTabKey] = useState<TabKey>("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [commissionRange, setCommissionRange] = useState("");
  const [planFilter, setPlanFilter] = useState("");
  const [cycleFilter, setCycleFilter] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [sort, setSort] = useState<{ by: "createdAt" | "storeName"; order: "asc" | "desc" }>({ by: "createdAt", order: "desc" });
  const [selected, setSelected] = useState<string[]>([]);
  const [menu, setMenu] = useState<{ vendor: Vendor; x: number; y: number } | null>(null);
  const [drawer, setDrawer] = useState<{ vendorId: string; tab: DrawerTab } | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<Vendor | null>(null);
  const [planTarget, setPlanTarget] = useState<VendorRef | null>(null);
  const [planForm, setPlanForm] = useState<{ planType: string; isActive: boolean }>({ planType: "FREE", isActive: true });
  const [commissionTarget, setCommissionTarget] = useState<{ vendors: VendorRef[]; bulk: boolean } | null>(null);
  const [commissionForm, setCommissionForm] = useState<{ categoryId: string; categoryPath: string; rate: string; note: string; pickCategory: boolean }>({
    categoryId: "",
    categoryPath: "",
    rate: "",
    note: "",
    pickCategory: false,
  });
  const [visibleColumns, setVisibleColumns] = useState<Record<ColumnKey, boolean>>(ALL_COLUMNS_VISIBLE);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const columnsRef = useRef<HTMLDivElement>(null);

  const activeTab = TABS.find((t) => t.key === tabKey)!;
  const unavailable = Boolean(activeTab.unavailable);

  // debounce search — the API receives the term, the table is never filtered locally
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    setSelected([]);
  }, [tabKey, search, commissionRange, planFilter, cycleFilter, page, limit, sort.by, sort.order]);

  // ⌘K / Ctrl+K focuses the search field (the hint shown in the input)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Preferences are applied after mount so the prerendered table and the first
  // client render agree; localStorage is never read during render.
  useEffect(() => {
    const saved = loadColumnPrefs();
    if (saved) setVisibleColumns(saved);
  }, []);

  useEffect(() => {
    if (!columnsOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (columnsRef.current && !columnsRef.current.contains(e.target as Node)) setColumnsOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setColumnsOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [columnsOpen]);

  const commissionRangeOption = COMMISSION_RANGES.find((r) => r.value === commissionRange);
  const query = {
    page,
    limit,
    ...(search ? { search } : {}),
    ...(activeTab.status ? { status: activeTab.status } : {}),
    ...(commissionRangeOption?.min !== undefined ? { commissionMin: commissionRangeOption.min, commissionMax: commissionRangeOption.max } : {}),
    ...(planFilter ? { planType: planFilter as NonNullable<VendorFilterQuery["planType"]> } : {}),
    ...(cycleFilter ? { payoutCycle: cycleFilter as NonNullable<VendorFilterQuery["payoutCycle"]> } : {}),
    sortBy: sort.by,
    sortOrder: sort.order,
  };

  const { data, isLoading, isFetching, isError, refetch } = useGetVendorsQuery(query, { skip: unavailable });
  const { data: totalCount, refetch: refetchTotal } = useGetVendorsQuery({ page: 1, limit: 1 });
  const { data: activeCount, refetch: refetchActive } = useGetVendorsQuery({ page: 1, limit: 1, status: "ACTIVE" });
  const { data: suspendedCount, refetch: refetchSuspended } = useGetVendorsQuery({ page: 1, limit: 1, status: "SUSPENDED" });
  const { data: insights, isLoading: insightsLoading, isError: insightsError, refetch: refetchInsights } = useGetVendorInsightsQuery();

  const [exportVendors, { isLoading: exporting }] = useExportVendorsMutation();
  const [updateStatus, { isLoading: statusSaving }] = useUpdateVendorStatusMutation();
  const [savePlan, { isLoading: planSaving }] = useCreateOrUpdateSubscriptionMutation();
  const [setCommission, { isLoading: commissionSaving }] = useSetCommissionRateMutation();
  const [bulkCommission, { isLoading: bulkSaving }] = useBulkUpdateCommissionsMutation();

  // Live subscription detail for the plan dialog — package, cycle, dates and
  // per-feature entitlements (including offer/vendor overrides) from
  // GET /admin/subscriptions/vendors/:id. Only fetched while the dialog is open.
  const { data: planSubRaw, isLoading: planSubLoading } = useSubsVendorQuery(planTarget?.id ?? "", { skip: !planTarget });
  const planSub = planSubRaw?.data;

  const vendors = data?.data ?? [];
  const pagination = data?.pagination ?? { total: 0, page, limit, pages: 0 };
  const total = pagination.total;
  const pages = pagination.pages;
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  const counts: Record<TabKey, number | null> = {
    all: totalCount?.pagination.total ?? null,
    kyc: null,
    active: activeCount?.pagination.total ?? null,
    hold: null,
    risk: null,
    suspended: suspendedCount?.pagination.total ?? null,
  };

  const refreshAll = () => {
    refetch();
    refetchTotal();
    refetchActive();
    refetchSuspended();
    refetchInsights();
  };

  const persistColumnPrefs = (next: Record<ColumnKey, boolean>) => {
    try {
      window.localStorage.setItem(COLUMN_PREF_KEY, JSON.stringify(next));
    } catch {
      /* storage can be unavailable (private mode); the toggle still works for this session */
    }
  };
  const toggleColumn = (key: ColumnKey) => {
    const next = { ...visibleColumns, [key]: !visibleColumns[key] };
    setVisibleColumns(next);
    persistColumnPrefs(next);
  };
  const showAllColumns = () => {
    setVisibleColumns(ALL_COLUMNS_VISIBLE);
    persistColumnPrefs(ALL_COLUMNS_VISIBLE);
  };

  // checkbox + action are always rendered; the rest follow the preference.
  const columnCount = 2 + COLUMN_DEFS.filter((c) => visibleColumns[c.key]).length;
  const tableMinWidth = Math.max(560, Math.round((1240 * columnCount) / 14));
  const hiddenColumnCount = COLUMN_DEFS.filter((c) => !c.locked && !visibleColumns[c.key]).length;

  const allPageSelected = vendors.length > 0 && vendors.every((v) => selected.includes(v.id));
  const toggleAll = () =>
    setSelected(allPageSelected ? [] : vendors.map((v) => v.id));

  const toggleSort = (by: "createdAt" | "storeName") => {
    setPage(1);
    setSort((prev) => (prev.by === by ? { by, order: prev.order === "asc" ? "desc" : "asc" } : { by, order: "asc" }));
  };

  const handleExport = async () => {
    try {
      const result = await exportVendors({
        filters: { search: search || undefined, status: activeTab.status },
        fields: ["storeName", "email", "phone", "status", "totalSales", "createdAt"],
      }).unwrap();
      const rows: any[] = Array.isArray(result) ? result : ((result as any)?.data ?? []);
      const worksheet = XLSX.utils.json_to_sheet(
        rows.map((row) => ({
          "Store Name": row.storeName ?? "",
          Email: row.email ?? row.user?.email ?? "",
          Phone: row.phone ?? row.user?.phone ?? "",
          Status: row.status ?? "",
          "Total Sales (৳)": row.totalSales ?? row.performance?.totalSales ?? 0,
          Joined: row.createdAt ? formatDate(row.createdAt) : "",
        }))
      );
      worksheet["!cols"] = [{ wch: 24 }, { wch: 28 }, { wch: 16 }, { wch: 14 }, { wch: 16 }, { wch: 14 }];
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Vendors");
      XLSX.writeFile(workbook, `vendors-${new Date().toISOString().split("T")[0]}.xlsx`);
    } catch {
      toast.error("Export failed");
    }
  };

  const confirmStatusChange = async () => {
    if (!suspendTarget) return;
    const next = suspendTarget.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED";
    try {
      await updateStatus({ id: suspendTarget.id, status: next }).unwrap();
      toast.success(next === "SUSPENDED" ? `${suspendTarget.storeName} suspended` : `${suspendTarget.storeName} reactivated`);
      setSuspendTarget(null);
      refreshAll();
    } catch (err) {
      const message = (err as { data?: { message?: string } })?.data?.message;
      toast.error(message || "Could not update vendor status");
    }
  };

  const openPlan = (vendor: VendorRef) => {
    const current = vendor.subscription?.planType;
    setPlanForm({
      planType: current && (PLAN_TYPES as readonly string[]).includes(current) ? current : "FREE",
      isActive: vendor.subscription?.isActive ?? true,
    });
    setPlanTarget(vendor);
  };

  const submitPlan = async () => {
    if (!planTarget) return;
    try {
      await savePlan({ vendorId: planTarget.id, data: { planType: planForm.planType as (typeof PLAN_TYPES)[number], isActive: planForm.isActive } }).unwrap();
      toast.success("Subscription plan updated");
      setPlanTarget(null);
      refreshAll();
    } catch (err) {
      const message = (err as { data?: { message?: string } })?.data?.message;
      toast.error(message || "Could not update the plan");
    }
  };

  const openCommission = (vendors: VendorRef[], bulk: boolean) => {
    setCommissionForm({ categoryId: "", categoryPath: "", rate: "", note: "", pickCategory: false });
    setCommissionTarget({ vendors, bulk });
  };

  const submitCommission = async () => {
    if (!commissionTarget) return;
    const rate = Number(commissionForm.rate);
    if (!commissionForm.categoryId) return toast.error("Choose a category");
    if (!Number.isFinite(rate) || rate < 0 || rate > 100) return toast.error("Rate must be between 0 and 100");
    try {
      if (commissionTarget.bulk) {
        await bulkCommission({ vendorIds: commissionTarget.vendors.map((v) => v.id), rate, categoryId: commissionForm.categoryId }).unwrap();
        toast.success(`Commission updated for ${commissionTarget.vendors.length} vendors`);
      } else {
        await setCommission({
          vendorId: commissionTarget.vendors[0].id,
          data: { categoryId: commissionForm.categoryId, rate, note: commissionForm.note.trim() || undefined },
        }).unwrap();
        toast.success("Commission rule saved");
      }
      setCommissionTarget(null);
      refreshAll();
    } catch (err) {
      const message = (err as { data?: { message?: string } })?.data?.message;
      toast.error(message || "Could not save the commission");
    }
  };

  const menuVendor = menu?.vendor ?? null;
  const pagePills = useMemo(() => pageWindow(page, pages), [page, pages]);

  // A missing figure and a genuine ৳0 look identical in money formatting, so an
  // empty quarter shows "—" with a reason instead of a misleading total.
  const insight = insights?.data;
  const insightQuarter = insight?.quarter.key;
  const gmvValue = insightsLoading
    ? "…"
    : !insight || insightsError
      ? "—"
      : insight.coverage.deliveredOrders > 0
        ? compactMoney(insight.gmv)
        : "—";
  const gmvNote = insightsLoading
    ? "Loading quarter totals…"
    : insightsError
      ? "Could not load insights"
      : !insight
        ? "No insight data"
        : insight.coverage.deliveredOrders > 0
          ? `${insight.coverage.deliveredOrders} delivered order${insight.coverage.deliveredOrders === 1 ? "" : "s"} · ${insightQuarter}`
          : `No delivered orders · ${insightQuarter}`;
  const takeValue = insightsLoading
    ? "…"
    : !insight || insightsError
      ? "—"
      : insight.coverage.ledgerEntries > 0
        ? compactMoney(insight.platformTake)
        : "—";
  const takeNote = insightsLoading
    ? "Loading ledger totals…"
    : insightsError
      ? "Could not load insights"
      : !insight
        ? "No insight data"
        : insight.coverage.ledgerEntries > 0
          ? `${insight.coverage.ledgerEntries} ledger entr${insight.coverage.ledgerEntries === 1 ? "y" : "ies"} · ${insightQuarter}`
          : `No ledger entries · ${insightQuarter}`;

  const activeShare =
    counts.all && counts.active !== null ? `${((counts.active / counts.all) * 100).toFixed(1)}%` : "—";
  const ledgerEntries = insight?.coverage.ledgerEntries ?? 0;

  return (
    <div className="payout-console va-proto min-h-full bg-surface text-on-surface">
      <div className="w-full px-gutter-desktop py-space-md">
        <div className="flex w-full flex-col space-y-space-md pb-space-xl">
          {/* header — prototype title banner */}
          <header className="flex flex-col justify-between gap-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm md:flex-row md:items-center">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-primary-tint bg-primary-tint text-primary shadow-sm">
                <Store size={22} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-xl font-bold tracking-tight text-slate-900 md:text-2xl">Vendor Management</h1>
                  <span className="inline-flex items-center rounded-full border border-[#A7E3C7] bg-[#E9F8F0] px-2 py-0.5 text-xs font-semibold text-[#12805A]">
                    <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-[#16A36A]" />
                    Vendor Approval
                  </span>
                </div>
                <p className="mt-0.5 text-sm text-slate-500">Review vendors, verify KYC, and control account status</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <button
                type="button"
                onClick={handleExport}
                disabled={exporting}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60"
              >
                {exporting ? <Loader2 size={15} className="animate-spin" /> : <ArrowDown size={15} />}
                Export Report
              </button>
            </div>
          </header>

          {/* KPIs — only what the API can answer */}
          <section aria-label="Vendor metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
            <Kpi
              label="Total Vendors"
              value={counts.all === null ? "…" : counts.all.toLocaleString()}
              icon={<Users size={16} />}
              note="All statuses"
              footer={{ label: "List scope", value: "Server-paginated" }}
            />
            <Kpi
              label="Pending KYC"
              value="—"
              icon={<ShieldCheck size={16} />}
              note="Not exposed by the vendor API"
              badge={{ text: "Not enabled", tone: "bg-slate-100 text-slate-600" }}
              iconTone="bg-slate-100 text-slate-500"
              valueTone="text-slate-400"
              footer={{ label: "KYC filter", value: "Not enabled" }}
            />
            <Kpi
              label="Active Stores"
              value={counts.active === null ? "…" : counts.active.toLocaleString()}
              icon={<Store size={16} />}
              note={counts.all && counts.active !== null ? `${((counts.active / counts.all) * 100).toFixed(1)}% of vendors` : "Active"}
              badge={counts.all && counts.active !== null ? { text: activeShare, tone: "bg-slate-100 text-slate-600" } : undefined}
              iconTone="bg-[#E9F8F0] text-[#12805A]"
              footer={{ label: "Active share", value: activeShare }}
            />
            <Kpi
              label="Vendor GMV (Quarter)"
              value={gmvValue}
              icon={<Wallet size={16} />}
              note={gmvNote}
              iconTone="bg-blue-50 text-blue-600"
              footer={{ label: "Quarter", value: insightQuarter ?? "—" }}
            />
            <Kpi
              label="Platform Take (Revenue)"
              value={takeValue}
              icon={<Percent size={16} />}
              note={takeNote}
              featured
              iconTone="bg-primary-tint text-primary"
              valueTone="text-primary-hover"
              footer={{ label: "Ledger entries", value: ledgerEntries > 0 ? ledgerEntries.toLocaleString() : "—" }}
            />
          </section>

          {/* toolbar — search, filters, column picker and segment chips */}
          <section className="w-full space-y-space-sm rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm">
            <div className="flex flex-wrap items-center gap-space-xs">
              <div className="relative min-w-[220px] flex-1">
                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  ref={searchRef}
                  type="search"
                  aria-label="Search vendors by store name, vendor code, email or trade license"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search vendors…"
                  className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-14 font-body-sm text-body-sm text-on-surface placeholder:text-slate-400 transition-all focus:border-border-strong focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/15"
                />
                <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md bg-slate-100 px-1.5 py-0.5 font-code-sm text-code-sm font-medium text-slate-500">
                  ⌘K
                </kbd>
              </div>

              <div ref={columnsRef} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setColumnsOpen((open) => !open)}
                  aria-expanded={columnsOpen}
                  aria-haspopup="true"
                  aria-label="Choose which columns are visible"
                  title="Choose which columns are visible"
                  className="flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 font-label-md text-label-md font-medium text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900"
                >
                  <Columns3 size={15} className="text-slate-400" />
                  <span className="hidden sm:inline">Columns</span>
                  {hiddenColumnCount > 0 && (
                    <span className="rounded-full bg-primary px-1.5 font-code-sm text-code-sm font-semibold text-white">{hiddenColumnCount}</span>
                  )}
                </button>
                {columnsOpen && (
                  <div
                    role="menu"
                    aria-label="Visible table columns"
                    className="absolute right-0 top-full z-40 mt-2 w-60 rounded-2xl border border-slate-200 bg-white p-space-sm shadow-lg"
                  >
                    <div className="flex items-center justify-between px-2 pb-1.5 pt-0.5 font-code-sm text-code-sm uppercase tracking-wider text-secondary">
                      <span>Visible columns</span>
                      <button type="button" onClick={showAllColumns} className="normal-case font-semibold text-primary hover:underline">
                        Show all
                      </button>
                    </div>
                    {COLUMN_DEFS.map((col) => (
                      <label
                        key={col.key}
                        className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 font-label-md text-label-md text-on-surface transition hover:bg-surface-container-low"
                      >
                        <input
                          type="checkbox"
                          checked={visibleColumns[col.key]}
                          disabled={col.locked}
                          onChange={() => toggleColumn(col.key)}
                          className="h-3.5 w-3.5 rounded accent-primary disabled:cursor-not-allowed disabled:opacity-50"
                        />
                        {col.label}
                        {col.locked && <span className="ml-auto font-code-sm text-code-sm text-secondary">always</span>}
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={refreshAll}
                aria-label="Refresh vendor list"
                title="Refresh"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
              >
                <RefreshCw size={15} className={isFetching ? "animate-spin" : ""} />
              </button>

              <FilterPill label="Category: All" title="Category filtering is not supported by GET /vendormanagement" />

              <label className="relative shrink-0">
                <span className="sr-only">Commission range</span>
                <select
                  value={commissionRange}
                  onChange={(e) => {
                    setCommissionRange(e.target.value);
                    setPage(1);
                  }}
                  className={FILTER_CONTROL}
                >
                  {COMMISSION_RANGES.map((r) => (
                    <option key={r.value} value={r.value}>{`Commission: ${r.label}`}</option>
                  ))}
                </select>
                <ChevronsDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-secondary" />
              </label>

              <label className="relative shrink-0">
                <span className="sr-only">Payout cycle</span>
                <select
                  value={cycleFilter}
                  onChange={(e) => {
                    setCycleFilter(e.target.value);
                    setPage(1);
                  }}
                  className={FILTER_CONTROL}
                >
                  <option value="">Payout: All</option>
                  {PAYOUT_CYCLE_FILTER_OPTIONS.map((cycle) => (
                    <option key={cycle} value={cycle}>{`Payout: ${PAYOUT_CYCLE_LABEL[cycle]}`}</option>
                  ))}
                </select>
                <ChevronsDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-secondary" />
              </label>

              <label className="relative shrink-0">
                <span className="sr-only">Subscription plan</span>
                <select
                  value={planFilter}
                  onChange={(e) => {
                    setPlanFilter(e.target.value);
                    setPage(1);
                  }}
                  className={FILTER_CONTROL}
                >
                  <option value="">Plan: All</option>
                  {PLAN_FILTER_OPTIONS.map((plan) => (
                    <option key={plan} value={plan}>{`Plan: ${plan === "NONE" ? "No plan" : planLabel(plan)}`}</option>
                  ))}
                </select>
                <ChevronsDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-secondary" />
              </label>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm pt-space-xs">
              <div className="flex flex-wrap items-center gap-space-xs">
                <span className="mr-1 shrink-0 font-code-sm text-code-sm uppercase tracking-wider text-slate-400">Views:</span>
                {TABS.map((t) => {
                  const active = tabKey === t.key;
                  const count = counts[t.key];
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => {
                        setTabKey(t.key);
                        setPage(1);
                      }}
                      title={t.unavailable}
                      aria-pressed={active}
                      className={
                        active
                          ? "whitespace-nowrap rounded-xl bg-slate-900 px-3.5 py-2 font-label-sm text-label-sm font-semibold text-white shadow-sm"
                          : "whitespace-nowrap rounded-xl px-3.5 py-2 font-label-sm text-label-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                      }
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {t.key === "risk" && <AlertTriangle size={12} className={active ? "text-white" : "text-amber-600"} />}
                        {t.label}
                        <span
                          className={
                            active
                              ? "rounded-full bg-slate-700 px-1.5 py-0.5 text-[10px] font-semibold text-white"
                              : `rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                                  t.key === "kyc" || t.key === "risk"
                                    ? "bg-amber-100 text-amber-800"
                                    : t.key === "active"
                                      ? "bg-[#E9F8F0] text-[#12805A]"
                                      : t.key === "hold"
                                        ? "bg-rose-100 text-rose-800"
                                        : "bg-slate-200 text-slate-700"
                                }`
                          }
                        >
                          {count === null ? "—" : count.toLocaleString()}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="flex shrink-0 items-center gap-space-sm self-end font-code-sm text-code-sm text-slate-500 sm:self-auto">
                <span>
                  Displaying: <strong className="text-slate-900">{vendors.length}</strong> of <strong className="text-slate-900">{total}</strong>
                </span>
                {isFetching ? <Loader2 size={14} className="animate-spin" /> : null}
              </div>
            </div>

            <p className="font-code-sm text-code-sm text-slate-400">
              Commission, payout-cycle and plan filters run server-side on <code className="font-mono">GET /vendormanagement</code>. Category filtering is not
              supported by the vendor API yet.
            </p>
          </section>

          {/* table card */}
          <section className="w-full overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-space-sm border-b border-slate-200 bg-slate-50/90 px-space-md py-space-sm">
              <div className="flex items-center gap-space-sm font-code-sm text-code-sm text-slate-500">
                <span className="font-semibold text-slate-900">{selected.length ? `${selected.length} selected` : `${vendors.length} vendors displayed`}</span>
                <span className="text-slate-300">•</span>
                <span>
                  Page {page} of {Math.max(pages, 1)}
                </span>
              </div>
              <div className="flex items-center gap-space-sm">
                <button
                  type="button"
                  onClick={() => openCommission(vendors.filter((v) => selected.includes(v.id)), true)}
                  disabled={!selected.length}
                  className="inline-flex items-center gap-1 font-label-sm text-label-sm font-semibold text-primary transition-colors hover:text-primary disabled:pointer-events-none disabled:opacity-40"
                >
                  <Percent size={13} /> Bulk Commission Update
                </button>
                {selected.length > 0 && (
                  <button type="button" onClick={() => setSelected([])} className="font-label-sm text-label-sm text-slate-500 transition-colors hover:text-rose-600">
                    Clear
                  </button>
                )}
              </div>
            </div>

            {unavailable ? (
              <div className="px-space-lg py-16 text-center">
                <div className="mx-auto mb-space-sm w-10 h-10 rounded-lg bg-surface-container text-on-surface-variant flex items-center justify-center">
                  <Ban size={18} />
                </div>
                <p className="font-headline-sm text-headline-sm font-semibold text-on-surface">{activeTab.label} is not available</p>
                <p className="mx-auto mt-1 max-w-md font-body-sm text-body-sm text-secondary">
                  {activeTab.unavailable}. The vendor list endpoint only filters by <code className="font-mono">status</code>, so this segment is not shown instead of
                  presenting unfiltered results.
                </p>
                <button
                  type="button"
                  onClick={() => setTabKey("all")}
                  className="mt-space-md px-4 py-2 rounded-lg bg-primary-container text-on-primary font-label-md text-label-md font-semibold hover:bg-primary transition-all shadow-md active:scale-95"
                >
                  Back to all vendors
                </button>
              </div>
            ) : (
              <>
                {isError && (
                  <div role="alert" className="mx-space-md mt-space-md flex items-center justify-between gap-space-sm rounded-lg bg-error-container px-space-md py-space-sm font-body-sm text-body-sm text-on-error-container">
                    Could not load vendors.
                    <button type="button" onClick={refreshAll} className="font-semibold underline">
                      Retry
                    </button>
                  </div>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left" style={{ minWidth: tableMinWidth }}>
                    <thead>
                      <tr className="h-10 select-none border-b border-slate-200 bg-slate-50/80 font-code-sm text-code-sm uppercase tracking-wider text-slate-500">
                        <th className="w-10 px-space-md py-2 text-center">
                          <input
                            type="checkbox"
                            aria-label="Select all vendors on this page"
                            checked={allPageSelected}
                            onChange={toggleAll}
                            className="h-4 w-4 cursor-pointer rounded accent-primary"
                          />
                        </th>
                        <th className="min-w-[210px] px-space-md py-2 font-medium">
                          <button type="button" onClick={() => toggleSort("storeName")} className="flex items-center gap-1 hover:text-on-surface">
                            Vendor &amp; Code {sort.by === "storeName" ? sort.order === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} /> : null}
                          </button>
                        </th>
                        {visibleColumns.contact && <th className="min-w-[170px] px-space-md py-2 font-medium">Contact</th>}
                        {visibleColumns.kyc && <th className="min-w-[120px] px-space-md py-2 font-medium">KYC Status</th>}
                        {visibleColumns.products && <th className="min-w-[90px] px-space-md py-2 font-medium">Products</th>}
                        {visibleColumns.commission && <th className="min-w-[110px] px-space-md py-2 font-medium">Commission</th>}
                        {visibleColumns.rating && <th className="min-w-[80px] px-space-md py-2 font-medium">Rating</th>}
                        {visibleColumns.status && <th className="min-w-[110px] px-space-md py-2 font-medium">Status</th>}
                        {visibleColumns.fulfillment && <th className="min-w-[120px] px-space-md py-2 font-medium">Fulfillment</th>}
                        {visibleColumns.plan && <th className="min-w-[110px] px-space-md py-2 font-medium">Plan</th>}
                        {visibleColumns.payout && <th className="min-w-[170px] px-space-md py-2 font-medium">Payout</th>}
                        {visibleColumns.sales && <th className="min-w-[130px] px-space-md py-2 font-medium">Sales (GMV)</th>}
                        {visibleColumns.joined && (
                          <th className="min-w-[120px] px-space-md py-2 font-medium">
                            <button type="button" onClick={() => toggleSort("createdAt")} className="flex items-center gap-1 hover:text-on-surface">
                              Joined {sort.by === "createdAt" ? sort.order === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} /> : null}
                            </button>
                          </th>
                        )}
                        {visibleColumns.lastLogin && <th className="min-w-[125px] px-space-md py-2 font-medium">Last Logged In</th>}
                        {visibleColumns.lastActive && <th className="min-w-[115px] px-space-md py-2 font-medium">Last Active</th>}
                        <th className="min-w-[60px] px-space-md py-2 font-medium text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-container-high/40 font-body-sm text-body-sm">
                      {isLoading &&
                        Array.from({ length: 5 }).map((_, i) => (
                          <tr key={`skeleton-${i}`}>
                            {Array.from({ length: columnCount }).map((__, j) => (
                              <td key={j} className="px-space-md py-3.5">
                                <div className="h-3 animate-pulse rounded bg-surface-container" />
                              </td>
                            ))}
                          </tr>
                        ))}

                      {!isLoading && vendors.length === 0 && (
                        <tr>
                          <td colSpan={columnCount} className="px-space-md py-10 text-center font-body-sm text-body-sm text-secondary">
                            No vendors match this query.
                          </td>
                        </tr>
                      )}

                      {!isLoading &&
                        vendors.map((vendor, i) => {
                          const kyc = vendor.verificationStatus;
                          const payout = payoutAccountLabel(vendor);
                          const isSelected = selected.includes(vendor.id);
                          const lastLoginAt = vendor.user?.loginHistory?.[0]?.loginAt ?? null;
                          const lastActiveAt = lastActivityAt(vendor);
                          return (
                            <tr
                              key={vendor.id}
                              onClick={() => setDrawer({ vendorId: vendor.id, tab: "overview" })}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" && e.target === e.currentTarget) {
                                  setDrawer({ vendorId: vendor.id, tab: "overview" });
                                }
                              }}
                              tabIndex={0}
                              title={`Open ${vendor.storeName} details`}
                              className={`cursor-pointer transition-colors hover:bg-slate-50/80 focus-visible:bg-primary-tint/60 focus-visible:outline-none ${isSelected ? "bg-primary-tint/60" : ""}`}
                            >
                              <td className="px-space-md py-3 text-center" onClick={(e) => e.stopPropagation()}>
                                <input
                                  type="checkbox"
                                  aria-label={`Select ${vendor.storeName}`}
                                  checked={isSelected}
                                  onChange={() =>
                                    setSelected((prev) => (prev.includes(vendor.id) ? prev.filter((id) => id !== vendor.id) : [...prev, vendor.id]))
                                  }
                                  className="h-4 w-4 cursor-pointer rounded accent-primary"
                                />
                              </td>
                              <td className="px-space-md py-3">
                                <div className="flex items-center gap-space-sm min-w-0">
                                  <div className={`w-9 h-9 shrink-0 rounded-lg flex items-center justify-center font-label-md text-label-md font-bold ${AVATAR[i % AVATAR.length]}`}>
                                    {vendorInitials(vendor.storeName)}
                                  </div>
                                  <div className="flex flex-col min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="truncate font-label-lg text-label-lg font-semibold text-on-surface">{vendor.storeName}</span>
                                      <span className="shrink-0 font-code-sm text-code-sm text-secondary">{vendorCode(vendor.id)}</span>
                                    </div>
                                    <div className="font-code-sm text-code-sm text-secondary">
                                      {vendor.accountType === "BUSINESS" ? "Business" : "Individual seller"}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              {visibleColumns.contact && (
                                <td className="px-space-md py-3">
                                  <span className="block max-w-[170px] truncate font-label-md text-label-md font-medium text-on-surface">{vendor.user?.email || "—"}</span>
                                  <span className="block font-code-sm text-code-sm text-secondary">{vendor.user?.phone || "—"}</span>
                                </td>
                              )}
                              {visibleColumns.kyc && (
                                <td className="px-space-md py-3">
                                  {kyc ? <Chip tone={KYC_CHIP[kyc] ?? KYC_CHIP.PENDING}>{KYC_STATUS_LABEL[kyc] ?? kyc}</Chip> : <span className="text-secondary">—</span>}
                                </td>
                              )}
                              {visibleColumns.products && (
                                <td className="px-space-md py-3">
                                  <span className="font-label-md text-label-md font-semibold text-on-surface">{vendor._count?.products ?? 0}</span>
                                  <span className="block font-code-sm text-code-sm text-secondary">SKUs</span>
                                </td>
                              )}
                              {visibleColumns.commission && (
                                <td className="px-space-md py-3">
                                  <span className="font-label-md text-label-md font-semibold text-on-surface">{Number(vendor.currentCommissionRate) || 0}%</span>
                                </td>
                              )}
                              {visibleColumns.rating && (
                                <td className="px-space-md py-3">
                                  <span className="inline-flex items-center gap-1 font-label-md text-label-md text-on-surface-variant">
                                    <Star size={12} className={Number(vendor.performance?.avgRating) > 0 ? "text-amber-600" : "text-secondary/30"} />
                                    {ratingLabel(vendor.performance?.avgRating)}
                                  </span>
                                </td>
                              )}
                              {visibleColumns.status && (
                                <td className="px-space-md py-3">
                                  <Chip tone={STATUS_CHIP[vendor.status] ?? STATUS_CHIP.PENDING}>{VENDOR_STATUS_LABEL[vendor.status] ?? vendor.status}</Chip>
                                </td>
                              )}
                              {visibleColumns.fulfillment && (
                                <td className="px-space-md py-3">
                                  <span className="font-label-md text-label-md font-semibold text-on-surface">
                                    {Number(vendor.performance?.fulfillmentRatePct) > 0 ? `${Number(vendor.performance?.fulfillmentRatePct).toFixed(1)}%` : "—"}
                                  </span>
                                  <span className="block font-code-sm text-code-sm text-secondary">{vendor.performance?.totalOrders ?? 0} orders</span>
                                </td>
                              )}
                              {visibleColumns.plan && (
                                <td className="px-space-md py-3">
                                  {vendor.subscription?.planType ? (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded bg-primary-fixed font-code-sm text-code-sm font-semibold text-primary">
                                      {planLabel(vendor.subscription.planType)}
                                    </span>
                                  ) : (
                                    <span className="text-secondary">—</span>
                                  )}
                                </td>
                              )}
                              {visibleColumns.payout && (
                                <td className="px-space-md py-3">
                                  <span className="block font-label-md text-label-md font-semibold text-on-surface">{payout.primary}</span>
                                  <span className="block font-code-sm text-code-sm text-secondary">{payout.secondary}</span>
                                </td>
                              )}
                              {visibleColumns.sales && (
                                <td className="px-space-md py-3">
                                  <span className="block font-label-md text-label-md font-bold text-on-surface">{compactMoney(vendor.performance?.totalSales)}</span>
                                  <span className="block font-code-sm text-code-sm text-secondary">{formatMoney(vendor.performance?.totalSales)}</span>
                                </td>
                              )}
                              {visibleColumns.joined && (
                                <td className="px-space-md py-3">
                                  <span className="inline-flex items-center gap-1 font-code-sm text-code-sm text-secondary">
                                    <CalendarDays size={12} /> {formatDate(vendor.createdAt)}
                                  </span>
                                </td>
                              )}
                              {visibleColumns.lastLogin && (
                                <td className="px-space-md py-3">
                                  {lastLoginAt ? (
                                    <>
                                      <span className="block font-label-md text-label-md font-medium text-on-surface" title={formatDateTime(lastLoginAt)}>
                                        {relativeTime(lastLoginAt)}
                                      </span>
                                      <span className="block font-code-sm text-code-sm text-secondary">{formatDate(lastLoginAt)}</span>
                                    </>
                                  ) : (
                                    <span className="font-code-sm text-code-sm text-secondary">Never logged in</span>
                                  )}
                                </td>
                              )}
                              {visibleColumns.lastActive && (
                                <td className="px-space-md py-3">
                                  {lastActiveAt ? (
                                    <>
                                      <span className="block font-label-md text-label-md font-medium text-on-surface" title={formatDateTime(lastActiveAt)}>
                                        {relativeTime(lastActiveAt)}
                                      </span>
                                      <span className="block font-code-sm text-code-sm text-secondary">
                                        {lastActiveAt === lastLoginAt ? "last login" : "last order"}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="font-code-sm text-code-sm text-secondary">No activity</span>
                                  )}
                                </td>
                              )}
                              <td className="px-space-md py-3" onClick={(e) => e.stopPropagation()}>
                                <div className="flex items-center justify-center gap-1">
                                  <button
                                    type="button"
                                    aria-label={`Actions for ${vendor.storeName}`}
                                    aria-haspopup="menu"
                                    aria-expanded={menu?.vendor.id === vendor.id}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const rect = e.currentTarget.getBoundingClientRect();
                                      setMenu({
                                        vendor,
                                        x: Math.max(8, Math.min(rect.right - 264, (window.innerWidth || 1024) - 272)),
                                        y: Math.min(rect.bottom + 6, (window.innerHeight || 768) - 380),
                                      });
                                    }}
                                    className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                                  >
                                    <MoreVertical size={15} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>

                {/* pagination */}
                <div className="flex flex-col items-center justify-between gap-space-sm border-t border-slate-200 bg-slate-50/90 p-space-md sm:flex-row">
                  <div className="flex flex-wrap items-center gap-space-sm font-body-sm text-body-sm text-slate-500">
                    <span>
                      Showing <strong className="font-semibold text-slate-900">{from}</strong> to <strong className="font-semibold text-slate-900">{to}</strong> of{" "}
                      <strong className="font-semibold text-slate-900">{total}</strong> vendors
                    </span>
                    <span className="h-4 w-px bg-slate-200" />
                    <label className="flex items-center gap-space-xs">
                      <span>Rows:</span>
                      <select
                        aria-label="Rows per page"
                        value={limit}
                        onChange={(e) => {
                          setLimit(Number(e.target.value));
                          setPage(1);
                        }}
                        className="h-8 rounded-lg border border-slate-200 bg-white px-2 font-body-sm text-body-sm text-slate-700 focus:outline-none"
                      >
                        {PAGE_SIZES.map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Previous page"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:text-slate-900 disabled:opacity-40"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    {pagePills.map((p, i) =>
                      p === "…" ? (
                        <span key={`gap-${i}`} className="px-1 font-code-sm text-code-sm text-slate-400">
                          …
                        </span>
                      ) : (
                        <button
                          key={p}
                          type="button"
                          aria-label={`Page ${p}`}
                          aria-current={p === page ? "page" : undefined}
                          onClick={() => setPage(p)}
                          className={
                            p === page
                              ? "flex h-8 w-8 items-center justify-center rounded-lg bg-primary font-code-sm text-code-sm font-bold text-white shadow-sm"
                              : "flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white font-code-sm text-code-sm font-medium text-slate-600 transition-colors hover:bg-slate-50"
                          }
                        >
                          {p}
                        </button>
                      )
                    )}
                    <button
                      type="button"
                      aria-label="Next page"
                      disabled={page >= Math.max(pages, 1)}
                      onClick={() => setPage((p) => Math.min(Math.max(pages, 1), p + 1))}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:text-slate-900 disabled:opacity-40"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      </div>

      {/* row action popover — fixed so the horizontal table scroll cannot clip it */}
      {menuVendor && (
        <>
          <div className="fixed inset-0 z-[60]" onClick={() => setMenu(null)} aria-hidden="true" />
          <div
            role="menu"
            aria-label={`Actions for ${menuVendor.storeName}`}
            className="fixed z-[61] w-64 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white py-1.5 text-left shadow-lg"
            style={{ left: menu!.x, top: menu!.y }}
          >
            <div className="bg-slate-50 px-space-md py-space-sm">
              <p className="truncate font-label-md text-label-md font-semibold text-on-surface">
                {menuVendor.storeName} ({vendorCode(menuVendor.id)})
              </p>
              <p className="font-code-sm text-code-sm text-secondary">Quick operations</p>
            </div>
            <div className="py-1">
              <MenuItem icon={<Eye size={14} />} label="View store details" onClick={() => { setDrawer({ vendorId: menuVendor.id, tab: "overview" }); setMenu(null); }} />
              <MenuItem
                icon={<Pencil size={14} />}
                label="Edit vendor info & contracts"
                onClick={() => {
                  setMenu(null);
                  router.push(`/admin-dashboard/vendormanage/vendor-approval/${menuVendor.id}`);
                }}
              />
            </div>
            <div className="py-1">
              <MenuItem icon={<RefreshCw size={14} />} label="Change subscription plan" onClick={() => { openPlan(menuVendor); setMenu(null); }} />
              <MenuItem
                icon={<Percent size={14} />}
                label="Configure commission"
                onClick={() => {
                  setMenu(null);
                  router.push(`/admin-dashboard/commission?tab=vendor&vendor=${menuVendor.id}`);
                }}
              />
              <MenuItem icon={<ShieldCheck size={14} />} label="Review KYC documents" onClick={() => { setDrawer({ vendorId: menuVendor.id, tab: "kyc" }); setMenu(null); }} />
            </div>
            <div className="py-1">
              <MenuItem
                icon={<Wallet size={14} />}
                label="View payout ledger"
                onClick={() => {
                  setDrawer({ vendorId: menuVendor.id, tab: "payout" });
                  setMenu(null);
                }}
              />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setSuspendTarget(menuVendor);
                  setMenu(null);
                }}
                className="flex w-full items-center gap-space-sm px-space-md py-1.5 font-label-md text-label-md font-semibold text-error transition hover:bg-error-container/40"
              >
                <Ban size={14} /> {menuVendor.status === "SUSPENDED" ? "Reactivate store" : "Suspend store"}
              </button>
            </div>
          </div>
        </>
      )}

      {/* drawer */}
      {drawer && (
        <VendorDrawer
          vendorId={drawer.vendorId}
          initialTab={drawer.tab}
          onClose={() => setDrawer(null)}
          onChanged={refreshAll}
          onEdit={(vendor) => router.push(`/admin-dashboard/vendormanage/vendor-approval/${vendor.id}`)}
          onConfigureCommission={(vendor) => openCommission([vendor], false)}
          onChangePlan={(vendor) => openPlan(vendor)}
        />
      )}

      {/* suspend / reactivate confirm */}
      {suspendTarget && (
        <Overlay onClose={() => setSuspendTarget(null)}>
          <div className="flex items-center justify-between border-b border-surface-container-low px-space-lg py-space-md">
            <h2 className="font-headline-sm text-headline-sm font-semibold text-on-surface">
              {suspendTarget.status === "SUSPENDED" ? "Reactivate store" : "Suspend store"}
            </h2>
            <button type="button" onClick={() => setSuspendTarget(null)} aria-label="Close" className="p-1 rounded text-secondary hover:bg-surface-container hover:text-on-surface transition-colors">
              <X size={16} />
            </button>
          </div>
          <div className="space-y-space-sm px-space-lg py-space-md font-body-sm text-body-sm text-secondary">
            <p>
              {suspendTarget.status === "SUSPENDED"
                ? `${suspendTarget.storeName} will be set back to ACTIVE and can sell again.`
                : `${suspendTarget.storeName} will be set to SUSPENDED and its storefront will stop accepting orders.`}
            </p>
            <p className="rounded-lg bg-error-container/40 px-space-md py-space-sm text-on-error-container">
              The vendor is not notified automatically and payouts are not put on hold by this action.
            </p>
          </div>
          <div className="flex items-center justify-end gap-space-sm border-t border-surface-container-low bg-surface-container-low px-space-lg py-space-sm">
            <button
              type="button"
              onClick={() => setSuspendTarget(null)}
              className="px-3.5 py-2 rounded-lg bg-surface-container text-on-surface font-label-md text-label-md font-semibold hover:bg-surface-container-high transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmStatusChange}
              disabled={statusSaving}
              className={`px-4 py-2 rounded-lg font-label-md text-label-md font-semibold shadow-md transition-all active:scale-95 disabled:opacity-60 ${
                suspendTarget.status === "SUSPENDED" ? "bg-primary-container text-on-primary hover:bg-primary" : "bg-error text-on-error hover:bg-on-error-container"
              }`}
            >
              {statusSaving ? "Saving…" : suspendTarget.status === "SUSPENDED" ? "Reactivate" : "Suspend"}
            </button>
          </div>
        </Overlay>
      )}

      {/* plan dialog */}
      {planTarget && (
        <Overlay onClose={() => setPlanTarget(null)}>
          <div className="flex items-center justify-between border-b border-surface-container-low px-space-lg py-space-md">
            <h2 className="font-headline-sm text-headline-sm font-semibold text-on-surface">Change subscription plan</h2>
            <button type="button" onClick={() => setPlanTarget(null)} aria-label="Close" className="p-1 rounded text-secondary hover:bg-surface-container hover:text-on-surface transition-colors">
              <X size={16} />
            </button>
          </div>
          <div className="flex-1 space-y-space-sm overflow-y-auto px-space-lg py-space-md">
            <p className="font-code-sm text-code-sm text-secondary">{planTarget.storeName}</p>

            {/* Current subscription — what the vendor actually has today, before
                any change. Package/cycle/dates come from the subscription
                platform; legacy planType rows fall back to the tier label. */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
              {planSubLoading ? (
                <p className="text-xs text-slate-400">Loading current subscription…</p>
              ) : planSub ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">
                      {planSub.package?.name ?? planLabel(planTarget.subscription?.planType)}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                        planSub.evaluation.state === "ACTIVE"
                          ? "bg-[#E9F8F0] text-[#12805A]"
                          : planSub.evaluation.state === "NONE"
                            ? "bg-slate-100 text-slate-500"
                            : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {SUB_STATE_LABEL[planSub.evaluation.state] ?? planSub.evaluation.state}
                    </span>
                    {planTarget.subscription?.isActive === false && (
                      <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rose-600">Inactive</span>
                    )}
                  </div>
                  <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-slate-500">
                    {planSub.subscription?.cycle?.name && <div>Cycle: <span className="font-semibold text-slate-700">{planSub.subscription.cycle.name}</span></div>}
                    {planSub.subscription?.startedAt && <div>Started: <span className="font-semibold text-slate-700">{formatDate(planSub.subscription.startedAt)}</span></div>}
                    {planSub.subscription?.expiresAt && <div>Expires: <span className="font-semibold text-slate-700">{formatDate(planSub.subscription.expiresAt)}</span></div>}
                    {planSub.subscription?.amountPaid != null && <div>Paid: <span className="font-semibold text-slate-700">{formatMoney(Number(planSub.subscription.amountPaid))}</span></div>}
                  </dl>
                  {planSub.entitlements.length > 0 ? (
                    <ul className="mt-2 max-h-44 space-y-1 overflow-y-auto border-t border-slate-200/70 pt-2">
                      {planSub.entitlements.map((e) => (
                        <li key={e.key} className="flex items-center gap-1.5 text-[11px]">
                          {e.granted ? (
                            <CheckCircle2 size={12} className="shrink-0 text-[#16A36A]" />
                          ) : (
                            <XCircle size={12} className="shrink-0 text-slate-300" />
                          )}
                          <span className={e.granted ? "font-medium text-slate-700" : "text-slate-400"}>{e.name}</span>
                          {e.sources.length > 0 && (
                            <span className="ml-auto shrink-0 rounded bg-white px-1 py-0.5 font-code-sm text-[9px] font-semibold uppercase tracking-wide text-slate-400">
                              {e.sources.join(" · ")}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 border-t border-slate-200/70 pt-2 text-[11px] text-slate-400">
                      No feature entitlements — this vendor is on the legacy plan tier; package features apply to dynamic subscriptions.
                    </p>
                  )}
                </>
              ) : (
                <p className="text-xs text-slate-400">Subscription details unavailable.</p>
              )}
            </div>

            <label className="block">
              <span className="font-code-sm text-code-sm uppercase tracking-wider text-secondary font-semibold">Plan</span>
              <select
                aria-label="Subscription plan"
                value={planForm.planType}
                onChange={(e) => setPlanForm((f) => ({ ...f, planType: e.target.value }))}
                className="mt-1 h-9 w-full rounded-lg bg-surface-container-low px-3 font-label-md text-label-md text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
              >
                {PLAN_TYPES.map((p) => (
                  <option key={p} value={p}>
                    {planLabel(p)}
                    {p === planTarget.subscription?.planType ? " — current" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 font-body-sm text-body-sm text-secondary">
              <input
                type="checkbox"
                checked={planForm.isActive}
                onChange={(e) => setPlanForm((f) => ({ ...f, isActive: e.target.checked }))}
                className="h-4 w-4 rounded accent-primary"
              />
              Subscription active
            </label>
            <p className="font-code-sm text-code-sm text-secondary">Uses the existing vendor subscription endpoint (plan type and active flag only).</p>
          </div>
          <div className="flex items-center justify-end gap-space-sm border-t border-surface-container-low bg-surface-container-low px-space-lg py-space-sm">
            <button
              type="button"
              onClick={() => setPlanTarget(null)}
              className="px-3.5 py-2 rounded-lg bg-surface-container text-on-surface font-label-md text-label-md font-semibold hover:bg-surface-container-high transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={submitPlan}
              disabled={planSaving}
              className="px-4 py-2 rounded-lg bg-primary-container text-on-primary font-label-md text-label-md font-semibold hover:bg-primary shadow-md transition-all active:scale-95 disabled:opacity-60"
            >
              {planSaving ? "Saving…" : "Save plan"}
            </button>
          </div>
        </Overlay>
      )}

      {/* commission dialog (single + bulk) */}
      {commissionTarget && (
        <Overlay onClose={() => setCommissionTarget(null)} wide>
          <div className="flex items-center justify-between border-b border-surface-container-low px-space-lg py-space-md">
            <div>
              <h2 className="font-headline-sm text-headline-sm font-semibold text-on-surface">{commissionTarget.bulk ? `Bulk commission · ${commissionTarget.vendors.length} vendors` : "Configure commission"}</h2>
              <p className="font-code-sm text-code-sm text-secondary">
                {commissionTarget.bulk ? "Applies one category rate to every selected vendor." : commissionTarget.vendors[0]?.storeName}
              </p>
            </div>
            <button type="button" onClick={() => setCommissionTarget(null)} aria-label="Close" className="p-1 rounded text-secondary hover:bg-surface-container hover:text-on-surface transition-colors">
              <X size={16} />
            </button>
          </div>
          <div className="flex-1 space-y-space-md overflow-y-auto px-space-lg py-space-md">
            <div>
              <span className="font-code-sm text-code-sm uppercase tracking-wider text-secondary font-semibold">Category</span>
              {commissionForm.categoryId && !commissionForm.pickCategory ? (
                <div className="mt-1 flex items-center justify-between gap-space-sm rounded-lg bg-primary-fixed px-space-md py-space-sm">
                  <span className="truncate font-label-md text-label-md font-semibold text-primary">{commissionForm.categoryPath}</span>
                  <button type="button" onClick={() => setCommissionForm((f) => ({ ...f, pickCategory: true }))} className="font-label-md text-label-md font-semibold text-primary hover:underline">
                    Change
                  </button>
                </div>
              ) : (
                <div className="mt-1 rounded-lg bg-surface-container-low p-space-sm">
                  <CategoryTreeSelector
                    onSelect={(id, path, isLeaf) => {
                      if (!isLeaf) {
                        toast.error("Select a leaf category");
                        return;
                      }
                      setCommissionForm((f) => ({ ...f, categoryId: id, categoryPath: path, pickCategory: false }));
                    }}
                  />
                </div>
              )}
            </div>
            <label className="block">
              <span className="font-code-sm text-code-sm uppercase tracking-wider text-secondary font-semibold">Rate (%)</span>
              <input
                type="number"
                min={0}
                max={100}
                step="0.1"
                aria-label="Commission rate"
                value={commissionForm.rate}
                onChange={(e) => setCommissionForm((f) => ({ ...f, rate: e.target.value }))}
                className="mt-1 h-9 w-full rounded-lg bg-surface-container-low px-3 font-body-sm text-body-sm text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder="e.g. 8.5"
              />
            </label>
            {!commissionTarget.bulk && (
              <label className="block">
                <span className="font-code-sm text-code-sm uppercase tracking-wider text-secondary font-semibold">Note</span>
                <input
                  type="text"
                  value={commissionForm.note}
                  onChange={(e) => setCommissionForm((f) => ({ ...f, note: e.target.value }))}
                  maxLength={200}
                  className="mt-1 h-9 w-full rounded-lg bg-surface-container-low px-3 font-body-sm text-body-sm text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
                  placeholder="Optional internal note"
                />
              </label>
            )}
          </div>
          <div className="flex items-center justify-end gap-space-sm border-t border-surface-container-low bg-surface-container-low px-space-lg py-space-sm">
            <button
              type="button"
              onClick={() => setCommissionTarget(null)}
              className="px-3.5 py-2 rounded-lg bg-surface-container text-on-surface font-label-md text-label-md font-semibold hover:bg-surface-container-high transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={submitCommission}
              disabled={commissionSaving || bulkSaving}
              className="px-4 py-2 rounded-lg bg-primary-container text-on-primary font-label-md text-label-md font-semibold hover:bg-primary shadow-md transition-all active:scale-95 disabled:opacity-60"
            >
              {commissionSaving || bulkSaving ? "Saving…" : commissionTarget.bulk ? "Apply to selected" : "Save commission"}
            </button>
          </div>
        </Overlay>
      )}
    </div>
  );
}

/* ─── bits ──────────────────────────────────────────────────────────────── */

function Kpi({
  label,
  value,
  icon,
  note,
  badge,
  iconTone = "bg-primary-tint text-primary",
  valueTone = "text-slate-900",
  footer,
  featured = false,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  note: string;
  badge?: { text: string; tone: string };
  iconTone?: string;
  valueTone?: string;
  footer: { label: string; value: string };
  featured?: boolean;
}) {
  return (
    <div
      className={`relative rounded-2xl border p-5 shadow-sm transition-all hover:shadow-md ${
        featured
          ? "border-border-strong/90 bg-gradient-to-br from-primary-tint/50 via-white to-primary-tint/30 hover:border-border-strong"
          : "border-slate-200/80 bg-white hover:border-slate-300"
      }`}
    >
      <div className="mb-3 flex items-center justify-between gap-space-sm">
        <span className={`text-xs font-semibold uppercase tracking-wider ${featured ? "text-primary" : "text-slate-500"}`}>{label}</span>
        <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${iconTone}`}>{icon}</div>
      </div>
      <div className="flex flex-wrap items-baseline gap-2">
        <span className={`text-2xl font-extrabold tracking-tight ${valueTone}`}>{value}</span>
        {badge ? <span className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${badge.tone}`}>{badge.text}</span> : null}
      </div>
      <p className="mt-1 text-[11px] text-slate-500">{note}</p>
      <div className="mt-3 flex items-center justify-between gap-space-xs border-t border-slate-100 pt-2 text-[11px] text-slate-400">
        <span>{footer.label}</span>
        <span className="truncate text-right font-medium text-slate-600">{footer.value}</span>
      </div>
    </div>
  );
}

function FilterPill({ label, title }: { label: string; title: string }) {
  return (
    <span
      aria-disabled="true"
      title={title}
      className="inline-flex h-9 shrink-0 cursor-not-allowed items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/60 pl-3 pr-2.5 font-label-md text-label-md text-slate-400 opacity-70"
    >
      {label}
      <ChevronsDown size={14} />
    </span>
  );
}

function MenuItem({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="flex w-full items-center gap-space-sm px-space-md py-1.5 font-label-md text-label-md text-on-surface transition hover:bg-surface-container-low"
    >
      <span className="text-secondary">{icon}</span>
      {label}
    </button>
  );
}
