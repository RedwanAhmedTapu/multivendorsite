"use client";

// Vendor campaign screens — browse published campaign programmes, register
// product variants at a campaign price with committed stock, and manage
// existing registrations. Backed by /api/marketing/vendor (vendorCampaignApi).

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AlertTriangle, ArrowDownWideNarrow, CheckCircle2, Megaphone, Package, Search, Tag, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { SectionCard } from "@/components/ui/section-card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePermissions } from "@/hooks/usePermissions";
import {
  useEditVendorRegistrationMutation,
  useGetVendorCampaignQuery,
  useGetVendorCampaignsQuery,
  useGetVendorRegistrationsQuery,
  useRegisterForCampaignMutation,
  useWithdrawVendorRegistrationMutation,
  type CampaignVariant,
  type VendorRegistration,
} from "@/features/vendorCampaignApi";
import { AccessNotice } from "@/components/ads/AdsShared";
import { DataPagination } from "@/components/ui/data-pagination";

const money = (d: string | number | null | undefined) => `৳${Number(d ?? 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const fmtDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "—");

const PHASE_LABEL: Record<string, string> = {
  UPCOMING: "Upcoming",
  REGISTRATION_OPEN: "Registration open",
  REGISTRATION_CLOSED: "Registration closed",
  LIVE: "Live",
  ENDED: "Ended",
  CANCELLED: "Cancelled",
  DRAFT: "Draft",
};

const REG_STATUS_STYLE: Record<string, string> = {
  PENDING: "bg-amber-50 text-amber-800 border-amber-200",
  APPROVED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  REJECTED: "bg-red-50 text-red-700 border-red-200",
  WITHDRAWN: "bg-slate-100 text-slate-600 border-slate-200",
};

function VendorCampaignGate({ children }: { children: React.ReactNode }) {
  const { isLoading, role } = usePermissions();
  if (isLoading) return <Skeleton className="h-40 w-full" />;
  if (role !== "VENDOR") {
    return (
      <AccessNotice title="Campaigns are managed by the store owner">
        Joining a campaign programme requires the store's offer-management permission.
      </AccessNotice>
    );
  }
  return <>{children}</>;
}

export type VendorCampaignsTab = "campaigns" | "registrations";

// ── campaign list ─────────────────────────────────────────────────────────

export function VendorCampaignsScreen({ initialTab = "campaigns" }: { initialTab?: VendorCampaignsTab }) {
  const [tab, setTab] = React.useState<VendorCampaignsTab>(initialTab);
  return (
    <VendorCampaignGate>
      <Tabs value={tab} onValueChange={(v) => setTab(v as VendorCampaignsTab)} className="space-y-4">
        <TabsList>
          <TabsTrigger value="campaigns">Available Campaigns</TabsTrigger>
          <TabsTrigger value="registrations">My Registrations</TabsTrigger>
        </TabsList>
        <TabsContent value="campaigns"><VendorCampaignsList /></TabsContent>
        {/* Lazy-mount: the registrations query only fires once the tab is opened. */}
        <TabsContent value="registrations">{tab === "registrations" ? <VendorRegistrations /> : null}</TabsContent>
      </Tabs>
    </VendorCampaignGate>
  );
}

const useDebounced = (value: string, ms = 350) => {
  const [v, setV] = React.useState(value);
  React.useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
};

function KpiStrip({ items }: { items: { label: string; value: number; hint?: string }[] }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {items.map((k) => (
        <div key={k.label} className="rounded-xl border-[1.5px] border-[#E5EAF2] bg-white px-3 py-2.5">
          <p className="text-[11px] font-medium uppercase tracking-wide text-[#7A90AB]">{k.label}</p>
          <p className="mt-0.5 text-lg font-bold tabular-nums text-[#0D1B2E]">{k.value}</p>
          {k.hint && <p className="text-[11px] text-[#9AA7BD]">{k.hint}</p>}
        </div>
      ))}
    </div>
  );
}

function VendorCampaignsList() {
  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebounced(search);
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(10);
  React.useEffect(() => setPage(1), [debouncedSearch]);
  const { data, isLoading, isFetching, isError, refetch } = useGetVendorCampaignsQuery({
    search: debouncedSearch || undefined,
    page,
    limit: pageSize,
  });
  const campaigns = data?.items ?? [];
  const pagination = data?.pagination;
  const stats = data?.stats;
  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-1">
        <h1 className="text-lg font-bold text-[#0D1B2E]">Campaign Programmes</h1>
        <p className="text-[12.5px] text-[#7A90AB]">
          Join platform campaigns — register your products at campaign prices and win featured placement.
          {data?.earliestEndAt ? ` Next campaign ends ${fmtDate(data.earliestEndAt)}.` : ""}
        </p>
      </div>

      <KpiStrip
        items={[
          { label: "Open campaigns", value: stats?.total ?? 0 },
          { label: "Registration open", value: stats?.registrationOpen ?? 0 },
          { label: "Live now", value: stats?.live ?? 0 },
        ]}
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" aria-hidden />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search campaigns…" className="pl-9" aria-label="Search campaigns" />
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
          Refresh
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
      ) : isError ? (
        <div role="alert" className="rounded-xl border-[1.5px] border-[#E5EAF2] bg-white p-8 text-center">
          <AlertTriangle className="mx-auto h-8 w-8 text-red-500" aria-hidden />
          <p className="mt-2 text-[14px] font-semibold text-[#0D1B2E]">Campaigns could not be loaded</p>
          <Button variant="outline" className="mt-3" onClick={() => refetch()}>Try again</Button>
        </div>
      ) : campaigns.length === 0 ? (
        <div className="rounded-xl border-[1.5px] border-[#E5EAF2] bg-white p-10 text-center">
          <Megaphone className="mx-auto h-8 w-8 text-[#94A3B8]" aria-hidden />
          <p className="mt-2 text-[14px] font-semibold text-[#0D1B2E]">{debouncedSearch ? "No campaigns match your search" : "No campaign programmes are open right now"}</p>
          <p className="mt-1 text-[13px] text-[#7A90AB]">{debouncedSearch ? "Try a different search term." : "Check back soon — new programmes appear here when published."}</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border-[1.5px] border-[#E5EAF2] bg-white">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Campaign</TableHead>
                <TableHead>Rules</TableHead>
                <TableHead className="text-right">Registered</TableHead>
                <TableHead>Registration deadline</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {campaigns.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="max-w-[240px]">
                    <p className="truncate text-[13px] font-semibold text-[#0D1B2E]" title={c.title}>{c.title}</p>
                    <p className="text-[11px] text-[#7A90AB]">
                      Ends {fmtDate(c.endAt)}
                      {(c.myCounts.pending + c.myCounts.approved + c.myCounts.rejected) > 0 &&
                        ` · You: ${c.myCounts.approved} approved, ${c.myCounts.pending} pending`}
                    </p>
                  </TableCell>
                  <TableCell className="text-[12px] text-[#475569]">
                    <span className="inline-flex items-center gap-1"><Tag className="h-3 w-3" aria-hidden />{Number(c.rules.minDiscountPercent)}% off</span>
                    <span className="ml-2 inline-flex items-center gap-1"><Package className="h-3 w-3" aria-hidden />min {c.rules.minStock} stock</span>
                  </TableCell>
                  <TableCell className="text-right text-[13px] tabular-nums">
                    {c.registered.count}{c.registered.limit != null ? `/${c.registered.limit}` : ""}
                  </TableCell>
                  <TableCell className="text-[12.5px] text-[#475569]">{fmtDate(c.registrationEndAt)}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={c.registrationOpen ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-slate-50 text-slate-600"}>
                      {PHASE_LABEL[c.phase] ?? c.phase}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button asChild size="sm" variant={c.registrationOpen ? "default" : "outline"} disabled={!c.registrationOpen}>
                      <Link href={`/vendor-dashboard/campaigns/${c.id}`}>
                        {c.registrationOpen ? "Register" : "View"}
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {pagination && (
            <DataPagination
              page={pagination.page}
              pageSize={pagination.limit}
              total={pagination.total}
              totalPages={pagination.totalPages}
              isFetching={isFetching}
              noun="campaigns"
              onPageChange={setPage}
              onPageSizeChange={(s) => { setPageSize(s); setPage(1); }}
              pageSizeOptions={[10, 20, 50, 100]}
            />
          )}
        </div>
      )}
    </div>
  );
}

// ── campaign detail: variant registration ─────────────────────────────────

interface DraftItem { variantId: string; campaignPrice: string; committedStock: string }

export function VendorCampaignDetailScreen({ id }: { id: string }) {
  return (
    <VendorCampaignGate>
      <VendorCampaignDetail id={id} />
    </VendorCampaignGate>
  );
}

function VendorCampaignDetail({ id }: { id: string }) {
  const [search, setSearch] = React.useState("");
  const [eligibleOnly, setEligibleOnly] = React.useState(true);
  const { data, isLoading, isError, refetch } = useGetVendorCampaignQuery({ id, search: search || undefined, eligibleOnly, limit: 100 });
  const [register, { isLoading: registering }] = useRegisterForCampaignMutation();
  const [drafts, setDrafts] = React.useState<Record<string, DraftItem>>({});

  const campaign = data?.campaign;
  const variants = data?.variants ?? [];

  const setDraft = (v: CampaignVariant, patch: Partial<DraftItem>) =>
    setDrafts((d) => ({
      ...d,
      [v.variantId]: {
        variantId: v.variantId,
        campaignPrice: d[v.variantId]?.campaignPrice ?? (v.maxCampaignPrice ?? ""),
        committedStock: d[v.variantId]?.committedStock ?? String(Math.max(v.stock, campaign?.rules.minStock ?? 1)),
        ...patch,
      },
    }));

  const submit = async () => {
    const items = Object.values(drafts)
      .filter((d) => d.campaignPrice && Number(d.campaignPrice) > 0 && Number(d.committedStock) > 0)
      .map((d) => ({ variantId: d.variantId, campaignPrice: String(Number(d.campaignPrice)), committedStock: Number(d.committedStock) }));
    if (!items.length) {
      toast.error("Enter a campaign price and stock for at least one variant");
      return;
    }
    try {
      const r = await register({ id, items }).unwrap();
      const created = (r.created?.length ?? 0) + (r.skipped?.length ?? 0);
      toast.success(`${created} variant${created === 1 ? "" : "s"} submitted for review`);
      setDrafts({});
      refetch();
    } catch (e: any) {
      toast.error(e?.data?.error || "Registration failed");
    }
  };

  if (isLoading) return <Skeleton className="h-64 w-full" />;
  if (isError || !campaign) {
    return (
      <div className="space-y-3 rounded-[14px] border-[1.5px] border-[#E5EAF2] bg-white p-8 text-center">
        <p className="text-[14px] font-semibold text-[#0D1B2E]">Campaign not found or not open</p>
        <Button asChild variant="outline"><Link href="/vendor-dashboard/campaigns">Back to Campaigns</Link></Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <Link href="/vendor-dashboard/campaigns" className="text-[12.5px] font-medium text-[#1e40af] hover:underline">← Campaigns</Link>
        <h1 className="mt-1 flex flex-wrap items-center gap-2 text-xl font-bold text-[#0D1B2E]">
          {campaign.title}
          <Badge variant="outline">{PHASE_LABEL[campaign.phase] ?? campaign.phase}</Badge>
        </h1>
        <p className="text-[12.5px] text-[#7A90AB]">
          Runs {fmtDate(campaign.startAt)} → {fmtDate(campaign.endAt)} · register by {fmtDate(campaign.registrationEndAt)}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-[14px] border-[1.5px] border-[#E5EAF2] bg-white px-4 py-3">
          <p className="text-[12px] font-medium text-[#7A90AB]">Min discount</p>
          <p className="mt-1 text-xl font-bold text-[#0D1B2E]">{Number(campaign.rules.minDiscountPercent)}%</p>
        </div>
        <div className="rounded-[14px] border-[1.5px] border-[#E5EAF2] bg-white px-4 py-3">
          <p className="text-[12px] font-medium text-[#7A90AB]">Min stock per variant</p>
          <p className="mt-1 text-xl font-bold text-[#0D1B2E]">{campaign.rules.minStock}</p>
        </div>
        <div className="rounded-[14px] border-[1.5px] border-[#E5EAF2] bg-white px-4 py-3">
          <p className="text-[12px] font-medium text-[#7A90AB]">Your registrations</p>
          <p className="mt-1 text-xl font-bold text-[#0D1B2E]">
            {campaign.registered.count}{campaign.registered.limit != null ? `/${campaign.registered.limit}` : ""}
          </p>
        </div>
      </div>

      <SectionCard
        icon={<Search className="h-4 w-4" />}
        title="Your products"
        subtitle="Set a campaign price (≤ max) and committed stock for each variant you want to register"
      >
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" aria-hidden />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products…" className="pl-9" />
          </div>
          <label className="flex items-center gap-2 text-[13px] text-[#334155]">
            <input type="checkbox" checked={eligibleOnly} onChange={(e) => setEligibleOnly(e.target.checked)} className="h-4 w-4" />
            Eligible only
          </label>
        </div>

        {variants.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-[#7A90AB]">{eligibleOnly ? "No eligible products — uncheck “Eligible only” to see all." : "You have no products."}</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product / variant</TableHead>
                  <TableHead className="text-right">Current price</TableHead>
                  <TableHead className="text-right">Max campaign price</TableHead>
                  <TableHead className="text-right">Stock</TableHead>
                  <TableHead className="w-[130px]">Campaign price</TableHead>
                  <TableHead className="w-[110px]">Commit stock</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {variants.map((v) => {
                  const draft = drafts[v.variantId];
                  const reg = v.registration;
                  const canEdit = campaign.registrationOpen && (reg == null || ["PENDING", "REJECTED"].includes(reg.status));
                  return (
                    <TableRow key={v.variantId}>
                      <TableCell>
                        <p className="text-[13px] font-semibold text-[#0D1B2E]">{v.product.name}</p>
                        <p className="text-[11.5px] text-[#7A90AB]">{v.variantName ?? v.sku ?? "—"}</p>
                        {!v.eligible && v.violations.length > 0 && (
                          <p className="mt-0.5 text-[11px] text-red-600">{v.violations.join(" · ")}</p>
                        )}
                        {reg?.rejectionReason && <p className="mt-0.5 text-[11px] text-red-600">Rejected: {reg.rejectionReason}</p>}
                      </TableCell>
                      <TableCell className="text-right text-[13px]">{money(v.currentPrice)}</TableCell>
                      <TableCell className="text-right text-[13px] font-medium text-[#0D1B2E]">{v.maxCampaignPrice ? money(v.maxCampaignPrice) : "—"}</TableCell>
                      <TableCell className="text-right text-[13px]">{v.stock}</TableCell>
                      <TableCell>
                        {canEdit ? (
                          <Input
                            type="number" min="0" step="0.01" className="h-8 w-[110px]"
                            value={draft?.campaignPrice ?? ""}
                            onChange={(e) => setDraft(v, { campaignPrice: e.target.value })}
                            placeholder={v.maxCampaignPrice ?? "0"}
                            aria-label={`Campaign price for ${v.product.name}`}
                          />
                        ) : (
                          <span className="text-[13px] text-[#334155]">{reg ? money(reg.campaignPrice) : "—"}</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {canEdit ? (
                          <Input
                            type="number" min="0" className="h-8 w-[90px]"
                            value={draft?.committedStock ?? ""}
                            onChange={(e) => setDraft(v, { committedStock: e.target.value })}
                            aria-label={`Committed stock for ${v.product.name}`}
                          />
                        ) : (
                          <span className="text-[13px] text-[#334155]">{reg ? reg.committedStock : "—"}</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {reg ? (
                          <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${REG_STATUS_STYLE[reg.status] ?? ""}`}>
                            {reg.status}
                          </span>
                        ) : v.eligible ? (
                          <span className="text-[11px] text-[#12805A]">Eligible</span>
                        ) : (
                          <span className="text-[11px] text-[#94A3B8]">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}

        {campaign.registrationOpen && (
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#F0F4FA] pt-4">
            <p className="text-[12px] text-[#7A90AB]">
              Registrations are reviewed by the platform. Approved variants appear at your campaign price during the campaign.
            </p>
            <Button onClick={submit} disabled={registering || Object.keys(drafts).length === 0}>
              {registering ? "Submitting…" : `Submit ${Object.keys(drafts).length || ""} registration${Object.keys(drafts).length === 1 ? "" : "s"}`}
            </Button>
          </div>
        )}
      </SectionCard>
    </div>
  );
}

// ── my registrations ──────────────────────────────────────────────────────

const REG_FILTERS: { value: string; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "WITHDRAWN", label: "Withdrawn" },
];

export function VendorRegistrationsScreen() {
  return (
    <VendorCampaignGate>
      <VendorRegistrations />
    </VendorCampaignGate>
  );
}

const REG_SORTS: { value: string; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "title_asc", label: "Campaign A–Z" },
  { value: "title_desc", label: "Campaign Z–A" },
  { value: "price_desc", label: "Price: high → low" },
  { value: "price_asc", label: "Price: low → high" },
];

function VendorRegistrations() {
  const [status, setStatus] = React.useState<string>("ALL");
  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebounced(search);
  const [sort, setSort] = React.useState("newest");
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(10);
  React.useEffect(() => setPage(1), [status, debouncedSearch, sort]);
  const { data, isLoading, isFetching, isError, refetch } = useGetVendorRegistrationsQuery({
    status: status === "ALL" ? undefined : (status as any),
    search: debouncedSearch || undefined,
    sort,
    page,
    limit: pageSize,
  });
  const [editReg] = useEditVendorRegistrationMutation();
  const [withdrawReg] = useWithdrawVendorRegistrationMutation();
  const [editing, setEditing] = React.useState<VendorRegistration | null>(null);
  const [editPrice, setEditPrice] = React.useState("");
  const [editStock, setEditStock] = React.useState("");

  const regs = data?.items ?? [];
  const pagination = data?.pagination;
  const stats = data?.stats;

  const openEdit = (r: VendorRegistration) => {
    setEditing(r);
    setEditPrice(String(Number(r.campaignPrice)));
    setEditStock(String(r.committedStock));
  };

  const saveEdit = async () => {
    if (!editing) return;
    try {
      await editReg({ id: editing.id, campaignPrice: editPrice, committedStock: Number(editStock) }).unwrap();
      toast.success("Registration updated");
      setEditing(null);
      refetch();
    } catch (e: any) {
      toast.error(e?.data?.error || "Update failed");
    }
  };

  const withdraw = async (r: VendorRegistration) => {
    const reason = window.prompt("Withdrawal reason (optional)") ?? undefined;
    try {
      await withdrawReg({ id: r.id, reason }).unwrap();
      toast.success("Registration withdrawn");
      refetch();
    } catch (e: any) {
      toast.error(e?.data?.error || "Withdraw failed");
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold text-[#0D1B2E]">My Campaign Registrations</h1>
          <p className="text-[12.5px] text-[#7A90AB]">Products you registered for platform campaigns.</p>
        </div>
      </div>

      {stats && (
        <KpiStrip
          items={[
            { label: "Total", value: stats.total ?? 0 },
            { label: "Pending", value: stats.PENDING ?? 0 },
            { label: "Approved", value: stats.APPROVED ?? 0 },
            { label: "Rejected", value: stats.REJECTED ?? 0 },
          ]}
        />
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" aria-hidden />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by product name…" className="pl-9" aria-label="Search registrations" />
        </div>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger className="w-full sm:w-[180px]" aria-label="Sort registrations">
            <ArrowDownWideNarrow className="mr-1.5 h-3.5 w-3.5 text-[#7A90AB]" aria-hidden />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {REG_SORTS.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-full sm:w-[140px]" aria-label="Filter by status"><SelectValue /></SelectTrigger>
          <SelectContent>
            {REG_FILTERS.map((f) => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <Skeleton className="h-56 w-full" />
      ) : isError ? (
        <div role="alert" className="rounded-xl border-[1.5px] border-[#E5EAF2] bg-white p-8 text-center">
          <p className="text-[14px] font-semibold text-[#0D1B2E]">Registrations could not be loaded</p>
          <Button variant="outline" className="mt-3" onClick={() => refetch()}>Try again</Button>
        </div>
      ) : regs.length === 0 ? (
        <div className="rounded-xl border-[1.5px] border-[#E5EAF2] bg-white p-10 text-center">
          <Tag className="mx-auto h-8 w-8 text-[#94A3B8]" aria-hidden />
          <p className="mt-2 text-[14px] font-semibold text-[#0D1B2E]">{debouncedSearch || status !== "ALL" ? "No registrations match your filters" : "No registrations yet"}</p>
          <Button asChild className="mt-4" variant="outline"><Link href="/vendor-dashboard/campaigns">Browse campaigns</Link></Button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border-[1.5px] border-[#E5EAF2] bg-white">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Campaign</TableHead>
                <TableHead>Product</TableHead>
                <TableHead className="text-right">Campaign price</TableHead>
                <TableHead className="text-right">Committed stock</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Submitted</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {regs.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="max-w-[200px] text-[13px]">
                    <p className="truncate font-medium text-[#0D1B2E]" title={r.campaign?.title ?? undefined}>
                      {r.campaign?.title ?? "Campaign"}
                    </p>
                    <p className="text-[11px] text-[#7A90AB]">{r.campaign?.slug ?? ""}</p>
                  </TableCell>
                  <TableCell className="text-[13px]">
                    {r.product?.name ?? "—"}
                    <span className="block text-[11px] text-[#7A90AB]">{r.variant?.sku ?? ""}</span>
                    {r.rejectionReason && <span className="block text-[11px] text-red-600">{r.rejectionReason}</span>}
                  </TableCell>
                  <TableCell className="text-right text-[13px]">{money(r.campaignPrice)}</TableCell>
                  <TableCell className="text-right text-[13px]">{r.committedStock}</TableCell>
                  <TableCell>
                    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${REG_STATUS_STYLE[r.status] ?? ""}`}>{r.status}</span>
                  </TableCell>
                  <TableCell className="text-[12px] text-[#7A90AB]">{fmtDate(r.createdAt)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      {["PENDING", "APPROVED"].includes(r.status) && (
                        <>
                          <Button variant="ghost" size="sm" onClick={() => openEdit(r)}>Edit</Button>
                          <Button variant="ghost" size="sm" onClick={() => withdraw(r)}>
                            <XCircle className="h-4 w-4 text-red-500" aria-label="Withdraw" />
                          </Button>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {pagination && (
            <DataPagination
              page={pagination.page}
              pageSize={pagination.limit}
              total={pagination.total}
              totalPages={pagination.totalPages}
              isFetching={isFetching}
              noun="registrations"
              onPageChange={setPage}
              onPageSizeChange={(s) => { setPageSize(s); setPage(1); }}
              pageSizeOptions={[10, 20, 50, 100]}
            />
          )}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Edit registration">
          <div className="w-full max-w-sm rounded-[14px] bg-white p-5 shadow-xl">
            <h2 className="text-[15px] font-bold text-[#0D1B2E]">Edit registration</h2>
            <div className="mt-4 space-y-3">
              <div>
                <Label htmlFor="edit-price">Campaign price (৳)</Label>
                <Input id="edit-price" type="number" min="0" step="0.01" className="mt-1" value={editPrice} onChange={(e) => setEditPrice(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="edit-stock">Committed stock</Label>
                <Input id="edit-stock" type="number" min="0" className="mt-1" value={editStock} onChange={(e) => setEditStock(e.target.value)} />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
              <Button onClick={saveEdit}><CheckCircle2 className="mr-1.5 h-4 w-4" aria-hidden /> Save</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
