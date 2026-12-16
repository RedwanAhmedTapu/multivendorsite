"use client";

// Admin "Advertisements" — real /api/ads backend.
//   List: review queue + status tabs + summary + manual-priority badges.
//   Detail: approve / reject / pause / resume / suspend + priority override.
//   Config tab: packages, placements and CPC pricing (advertisementManagement).
// Access display is UI-only; enforcement is the backend's permission checks.

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowUp, CheckCircle2, Eye, FileText, MessageSquare, MousePointerClick, Package, Pencil, Plus, Settings2, Store, Trash2, TrendingUp, Wallet, XCircle } from "lucide-react";
import { PanelSkeleton, Sk, StatsSkeleton } from "@/components/admin/ui/AdminSkeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SectionCard } from "@/components/ui/section-card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePermissions } from "@/hooks/usePermissions";
import {
  useAdminReviewAdMutation,
  useAdminSetAdStatusMutation,
  useAdminSetPriorityMutation,
  useDeleteAdminPackageMutation,
  useGetAdminAdQuery,
  useGetAdminAdsQuery,
  useGetAdminCpcConfigQuery,
  useGetAdminPackagesQuery,
  useGetAdminPlacementsQuery,
  useSetAdminCpcConfigMutation,
  useUpsertAdminPackageMutation,
  useUpsertAdminPlacementMutation,
  type AdCampaign,
  type AdPackage,
  type AdPlacementConfig,
  type AdType,
} from "@/features/adsApi";
import {
  AD_TYPE_LABEL,
  MAX_REJECTION_REASON,
  adSummary,
  formatAdDate,
  formatAdDateTime,
  money,
  num,
  productsOf,
} from "@/lib/ads/ads-ui";
import { AccessNotice, AdCreativePreview, AdStatusBadge, CampaignFacts, ProductThumb, StoreLogo, SummaryCards } from "./AdsShared";
import { AdsCampaignList } from "./AdsCampaignList";

function AdminAdsGate({ children }: { children: React.ReactNode }) {
  const { isLoading, role } = usePermissions();
  if (isLoading) {
    return (
      <div aria-busy="true" aria-label="Loading advertisements" className="space-y-4">
        <div className="space-y-2">
          <Sk className="h-6 w-56" />
          <Sk soft className="h-3 w-80 max-w-full" />
        </div>
        <Sk soft className="h-12 w-full rounded-2xl" />
        <StatsSkeleton count={4} />
        <PanelSkeleton rows={6} cols={6} />
      </div>
    );
  }
  if (role !== "ADMIN" && role !== "EMPLOYEE") {
    return (
      <AccessNotice title="Advertisement management is limited to administrators">
        Staff access uses the advertisement permissions granted on the employee record.
      </AccessNotice>
    );
  }
  return <>{children}</>;
}

export function AdminAdsListScreen() {
  return (
    <AdminAdsGate>
      <AdminAdsTabs />
    </AdminAdsGate>
  );
}

function AdminAdsTabs() {
  return (
    <Tabs defaultValue="campaigns" className="space-y-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-bold text-[#0D1B2E]">Advertisements</h1>
        <p className="text-[13px] text-[#7A90AB]">Review vendor campaigns, manage placements, packages and CPC pricing.</p>
      </div>
      <TabsList>
        <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
        <TabsTrigger value="config">Configuration</TabsTrigger>
      </TabsList>
      <TabsContent value="campaigns">
        <AdminAdsList />
      </TabsContent>
      <TabsContent value="config">
        <AdminAdsConfig />
      </TabsContent>
    </Tabs>
  );
}

function AdminAdsList() {
  const { data, isLoading, isError, refetch } = useGetAdminAdsQuery({ limit: 100 });
  const { data: placements } = useGetAdminPlacementsQuery();
  const campaigns = data?.items ?? [];
  const s = adSummary(campaigns);
  const countBy = (st: string) => data?.statusCounts?.find((x) => x.status === st)?._count ?? 0;
  return (
    <div className="space-y-4">
      <SummaryCards
        items={[
          { label: "Pending review", value: countBy("PENDING_REVIEW") || s.pendingReview, tone: "amber" },
          { label: "Payment pending", value: countBy("PAYMENT_PENDING") || s.paymentPending, tone: "blue" },
          { label: "Active", value: countBy("ACTIVE"), tone: "green" },
          { label: "Wallet float", value: money(data?.walletFloat ?? 0), hint: "Vendor prepaid balances", tone: "purple" },
        ]}
      />
      <AdsCampaignList
        campaigns={campaigns}
        isLoading={isLoading}
        isError={isError}
        onRetry={() => refetch()}
        placements={placements}
        showVendor
        detailHref={(id) => `/admin-dashboard/advertisements/${id}`}
        statusTabs={["PENDING_REVIEW", "PAYMENT_PENDING", "ACTIVE", "PAUSED", "OUT_OF_BUDGET", "REJECTED", "SUSPENDED", "ENDED"]}
        emptyTitle="No advertisement campaigns yet"
      />
    </div>
  );
}

// ── configuration tab ────────────────────────────────────────────────────

function AdminAdsConfig() {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <AdminPackagesCard />
      <AdminPlacementsCard />
      <AdminCpcCard />
    </div>
  );
}

function AdminPackagesCard() {
  const { data: packages, isLoading } = useGetAdminPackagesQuery();
  const [upsert, { isLoading: saving }] = useUpsertAdminPackageMutation();
  const [del, { isLoading: deleting }] = useDeleteAdminPackageMutation();
  const [editing, setEditing] = React.useState<AdPackage | "new" | null>(null);

  const save = async (body: any) => {
    try {
      await upsert({ id: editing && editing !== "new" ? editing.id : undefined, body }).unwrap();
      toast.success("Package saved");
      setEditing(null);
    } catch (e: any) {
      toast.error(e?.data?.error || "Could not save package");
    }
  };

  return (
    <SectionCard
      icon={<Wallet className="h-4 w-4" />}
      title="Duration packages"
      subtitle="Fixed-duration pricing vendors can buy"
      actions={
        <Button size="sm" variant="outline" onClick={() => setEditing("new")}>
          <Plus className="mr-1 h-4 w-4" aria-hidden /> New
        </Button>
      }
    >
      {isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : (packages ?? []).length === 0 ? (
        <p className="py-4 text-center text-[13px] text-[#7A90AB]">No packages yet — vendors cannot buy fixed-duration ads until you add one.</p>
      ) : (
        <ul className="divide-y divide-[#F0F4FA]">
          {(packages ?? []).map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 py-2">
              <div>
                <p className="text-[13px] font-semibold text-[#0D1B2E]">{p.name} {!p.isActive && <span className="text-[11px] font-normal text-[#7A90AB]">(inactive)</span>}</p>
                <p className="text-[12px] text-[#7A90AB]">
                  {p.durationDays} days · {money(p.price)}
                  {p.adTypes?.length ? ` · ${p.adTypes.join(", ")}` : ""}
                </p>
              </div>
              <div className="flex gap-1">
                <Button variant="ghost" size="sm" onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`}><Pencil className="h-4 w-4" /></Button>
                <Button variant="ghost" size="sm" disabled={deleting} onClick={async () => { try { await del(p.id).unwrap(); toast.success("Package deleted"); } catch (e: any) { toast.error(e?.data?.error || "Delete failed"); } }} aria-label={`Delete ${p.name}`}>
                  <Trash2 className="h-4 w-4 text-red-500" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing === "new" ? "New package" : "Edit package"}</DialogTitle>
            <DialogDescription>Vendors see active packages when creating fixed-duration ads.</DialogDescription>
          </DialogHeader>
          {editing && editing !== "new" && <PackageForm initial={editing} onSave={save} saving={saving} />}
          {editing === "new" && <PackageForm initial={null} onSave={save} saving={saving} />}
        </DialogContent>
      </Dialog>
    </SectionCard>
  );
}

/** Chip multi-select for allowed ad types — keeps the comma-separated
 *  contract the backend expects while preventing duplicates/typos. */
function AdTypesField({ value, onChange }: { value: string; onChange: (csv: string) => void }) {
  const selected = value.split(",").map((x) => x.trim().toUpperCase()).filter(Boolean);
  const toggle = (t: AdType) => {
    const next = selected.includes(t) ? selected.filter((x) => x !== t) : [...selected, t];
    onChange(next.join(","));
  };
  return (
    <div>
      <Label>Allowed ad types</Label>
      <div className="mt-1.5 flex flex-wrap gap-2" role="group" aria-label="Allowed ad types">
        {(Object.keys(AD_TYPE_LABEL) as AdType[]).map((t) => {
          const sel = selected.includes(t);
          return (
            <button
              key={t}
              type="button"
              aria-pressed={sel}
              onClick={() => toggle(t)}
              className={`rounded-full border px-3 py-1 text-[12px] font-medium transition ${sel ? "border-[#1e40af] bg-[#EEF3FB] text-[#1e40af]" : "border-[#E5EAF2] bg-white text-[#475569] hover:border-[#C7D2E3]"}`}
            >
              {AD_TYPE_LABEL[t]}
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-[11px] text-[#7A90AB]">None selected = all ad types.</p>
    </div>
  );
}

function PackageForm({ initial, onSave, saving }: { initial: AdPackage | null; onSave: (b: any) => void; saving: boolean }) {
  const [f, setF] = React.useState({
    name: initial?.name ?? "",
    durationDays: initial?.durationDays ?? 7,
    price: initial ? String(num(initial.price)) : "",
    adTypes: (initial?.adTypes ?? []).join(","),
    placements: (initial?.placements ?? []).join(","),
    maxSlots: initial?.maxSlots?.toString() ?? "",
    requiresApproval: initial?.requiresApproval ?? true,
    isActive: initial?.isActive ?? true,
    sortOrder: initial?.sortOrder ?? 0,
  });
  const { data: placements } = useGetAdminPlacementsQuery();
  const set = (k: string, v: any) => setF((x) => ({ ...x, [k]: v }));
  const csv = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);
  return (
    <div className="space-y-3">
      <div><Label>Name</Label><Input className="mt-1" value={f.name} onChange={(e) => set("name", e.target.value)} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label>Duration (days)</Label><Input className="mt-1" type="number" min={1} value={f.durationDays} onChange={(e) => set("durationDays", Number(e.target.value))} /></div>
        <div><Label>Price (৳)</Label><Input className="mt-1" type="number" min={0} step="0.01" value={f.price} onChange={(e) => set("price", e.target.value)} /></div>
      </div>
      <AdTypesField value={f.adTypes} onChange={(v) => set("adTypes", v)} />
      <div>
        <Label>Allowed placements</Label>
        <div className="mt-1 flex flex-wrap gap-2">
          {(placements ?? []).map((p) => {
            const sel = f.placements.split(",").map((x) => x.trim()).includes(p.placement);
            return (
              <button key={p.placement} type="button" onClick={() => {
                const cur = csv(f.placements);
                set("placements", (sel ? cur.filter((x) => x !== p.placement) : [...cur, p.placement]).join(","));
              }} className={`rounded-full border px-2.5 py-1 text-[12px] ${sel ? "border-[#1e40af] bg-[#EEF3FB] text-[#1e40af]" : "border-[#E5EAF2] text-[#475569]"}`}>
                {p.label}
              </button>
            );
          })}
        </div>
        <p className="mt-1 text-[11px] text-[#7A90AB]">None selected = all placements.</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label>Max slots (optional)</Label><Input className="mt-1" type="number" min={0} value={f.maxSlots} onChange={(e) => set("maxSlots", e.target.value)} placeholder="∞" /></div>
        <div><Label>Sort order</Label><Input className="mt-1" type="number" value={f.sortOrder} onChange={(e) => set("sortOrder", Number(e.target.value))} /></div>
      </div>
      <label className="flex items-center gap-2 text-[13px] text-[#334155]"><Switch checked={f.requiresApproval} onCheckedChange={(v) => set("requiresApproval", v)} /> Requires admin approval</label>
      <label className="flex items-center gap-2 text-[13px] text-[#334155]"><Switch checked={f.isActive} onCheckedChange={(v) => set("isActive", v)} /> Active (visible to vendors)</label>
      <DialogFooter>
        <Button onClick={() => onSave({
          name: f.name.trim(), durationDays: f.durationDays, price: Number(f.price),
          adTypes: csv(f.adTypes), placements: csv(f.placements),
          maxSlots: f.maxSlots ? Number(f.maxSlots) : null,
          requiresApproval: f.requiresApproval, isActive: f.isActive, sortOrder: f.sortOrder,
        })} disabled={saving || !f.name.trim() || !f.price}>
          {saving ? "Saving…" : "Save package"}
        </Button>
      </DialogFooter>
    </div>
  );
}

function AdminPlacementsCard() {
  const { data: placements, isLoading } = useGetAdminPlacementsQuery();
  const [upsert, { isLoading: saving }] = useUpsertAdminPlacementMutation();
  const [editing, setEditing] = React.useState<AdPlacementConfig | null>(null);

  return (
    <SectionCard icon={<LayoutIcon />} title="Placements" subtitle="Where ads can appear on the storefront">
      {isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : (
        <ul className="divide-y divide-[#F0F4FA]">
          {(placements ?? []).map((p) => (
            <li key={p.placement} className="flex items-center justify-between gap-3 py-2">
              <div>
                <p className="text-[13px] font-semibold text-[#0D1B2E]">{p.label} {!p.isActive && <span className="text-[11px] font-normal text-[#7A90AB]">(inactive)</span>}</p>
                <p className="text-[12px] text-[#7A90AB]">
                  {p.placement} · types: {p.adTypes?.length ? p.adTypes.join(", ") : "all"} · slots: {p.maxSlots ?? "∞"}
                  {p.allowExternalUrl ? " · external URLs allowed" : ""}
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setEditing(p)} aria-label={`Edit ${p.label}`}><Pencil className="h-4 w-4" /></Button>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit placement — {editing?.label}</DialogTitle>
            <DialogDescription>Placement key <code>{editing?.placement}</code> is fixed.</DialogDescription>
          </DialogHeader>
          {editing && <PlacementForm initial={editing} onSave={async (b) => {
            try { await upsert({ placement: editing.placement, body: b }).unwrap(); toast.success("Placement saved"); setEditing(null); }
            catch (e: any) { toast.error(e?.data?.error || "Save failed"); }
          }} saving={saving} />}
        </DialogContent>
      </Dialog>
    </SectionCard>
  );
}

function LayoutIcon() {
  return <Settings2 className="h-4 w-4" />;
}

function PlacementForm({ initial, onSave, saving }: { initial: AdPlacementConfig; onSave: (b: any) => void; saving: boolean }) {
  const [f, setF] = React.useState({
    label: initial.label,
    adTypes: (initial.adTypes ?? []).join(","),
    maxSlots: initial.maxSlots?.toString() ?? "",
    isActive: initial.isActive,
    allowExternalUrl: initial.allowExternalUrl,
    sortOrder: initial.sortOrder,
  });
  const set = (k: string, v: any) => setF((x) => ({ ...x, [k]: v }));
  const csv = (s: string) => s.split(",").map((x) => x.trim().toUpperCase()).filter(Boolean);
  return (
    <div className="space-y-3">
      <div><Label>Label</Label><Input className="mt-1" value={f.label} onChange={(e) => set("label", e.target.value)} /></div>
      <AdTypesField value={f.adTypes} onChange={(v) => set("adTypes", v)} />
      <div className="grid grid-cols-2 gap-3">
        <div><Label>Max slots</Label><Input className="mt-1" type="number" min={0} value={f.maxSlots} onChange={(e) => set("maxSlots", e.target.value)} placeholder="∞" /></div>
        <div><Label>Sort order</Label><Input className="mt-1" type="number" value={f.sortOrder} onChange={(e) => set("sortOrder", Number(e.target.value))} /></div>
      </div>
      <label className="flex items-center gap-2 text-[13px] text-[#334155]"><Switch checked={f.isActive} onCheckedChange={(v) => set("isActive", v)} /> Active</label>
      <label className="flex items-center gap-2 text-[13px] text-[#334155]"><Switch checked={f.allowExternalUrl} onCheckedChange={(v) => set("allowExternalUrl", v)} /> Allow external URLs</label>
      <DialogFooter>
        <Button onClick={() => onSave({
          label: f.label.trim(), adTypes: csv(f.adTypes),
          maxSlots: f.maxSlots ? Number(f.maxSlots) : null,
          isActive: f.isActive, allowExternalUrl: f.allowExternalUrl, sortOrder: f.sortOrder,
        })} disabled={saving || !f.label.trim()}>
          {saving ? "Saving…" : "Save placement"}
        </Button>
      </DialogFooter>
    </div>
  );
}

function AdminCpcCard() {
  const { data: cfg, isLoading } = useGetAdminCpcConfigQuery();
  const [save, { isLoading: saving }] = useSetAdminCpcConfigMutation();
  const [f, setF] = React.useState({ minCpc: "", maxCpc: "", defaultDailyBudget: "" });
  React.useEffect(() => {
    if (cfg) setF({ minCpc: String(num(cfg.minCpc)), maxCpc: String(num(cfg.maxCpc)), defaultDailyBudget: String(num(cfg.defaultDailyBudget)) });
  }, [cfg]);
  return (
    <SectionCard icon={<Wallet className="h-4 w-4" />} title="CPC pricing" subtitle="Bid bounds and default daily budget">
      {isLoading ? <Skeleton className="h-32 w-full" /> : (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <div><Label>Min bid (৳)</Label><Input className="mt-1" type="number" min={0} step="0.01" value={f.minCpc} onChange={(e) => setF((x) => ({ ...x, minCpc: e.target.value }))} /></div>
            <div><Label>Max bid (৳)</Label><Input className="mt-1" type="number" min={0} step="0.01" value={f.maxCpc} onChange={(e) => setF((x) => ({ ...x, maxCpc: e.target.value }))} /></div>
            <div><Label>Default daily (৳)</Label><Input className="mt-1" type="number" min={0} step="0.01" value={f.defaultDailyBudget} onChange={(e) => setF((x) => ({ ...x, defaultDailyBudget: e.target.value }))} /></div>
          </div>
          <Button size="sm" disabled={saving} onClick={async () => {
            try {
              await save({ minCpc: Number(f.minCpc), maxCpc: Number(f.maxCpc), defaultDailyBudget: Number(f.defaultDailyBudget) }).unwrap();
              toast.success("CPC pricing saved");
            } catch (e: any) { toast.error(e?.data?.error || "Save failed"); }
          }}>
            {saving ? "Saving…" : "Save pricing"}
          </Button>
        </div>
      )}
    </SectionCard>
  );
}

// ── detail / review ───────────────────────────────────────────────────────

export function AdminAdReviewScreen({ id }: { id: string }) {
  return (
    <AdminAdsGate>
      <AdminAdReview id={id} />
    </AdminAdsGate>
  );
}

function AdminAdReview({ id }: { id: string }) {
  const { data: c, isLoading, isError, refetch } = useGetAdminAdQuery(id);
  const { data: placements } = useGetAdminPlacementsQuery();
  const [review, { isLoading: reviewing }] = useAdminReviewAdMutation();
  const [setStatus, { isLoading: statusBusy }] = useAdminSetAdStatusMutation();
  const [setPriority, { isLoading: priorityBusy }] = useAdminSetPriorityMutation();
  const [note, setNote] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [confirm, setConfirm] = React.useState<null | "approve" | "reject">(null);
  const [priorityInput, setPriorityInput] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (c) setPriorityInput(c.manualPriority != null ? String(c.manualPriority) : "");
  }, [c?.id, c?.manualPriority]);

  if (isLoading) {
    return (
      <div aria-busy="true" aria-label="Loading campaign review" className="space-y-4">
        <Sk soft className="h-3 w-40" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <Sk className="h-48 w-full rounded-[14px]" />
            <PanelSkeleton rows={5} cols={4} />
          </div>
          <div className="space-y-4">
            <Sk className="h-40 w-full rounded-[14px]" />
            <Sk className="h-56 w-full rounded-[14px]" />
          </div>
        </div>
      </div>
    );
  }
  if (isError || !c) {
    return (
      <div className="space-y-3 rounded-[14px] border-[1.5px] border-[#E5EAF2] bg-white p-8 text-center">
        <p className="text-[14px] font-semibold text-[#0D1B2E]">Campaign not found</p>
        <Button asChild variant="outline">
          <Link href="/admin-dashboard/advertisements">Back to Advertisements</Link>
        </Button>
      </div>
    );
  }

  const pending = c.status === "PENDING_REVIEW";
  const reasonMissing = !reason.trim();
  const products = productsOf(c);

  const decide = async () => {
    if (!confirm) return;
    setError(null);
    try {
      await review({ id: c.id, action: confirm, reason: confirm === "reject" ? reason : note || undefined }).unwrap();
      toast.success(confirm === "approve" ? "Campaign approved" : "Campaign rejected");
      setConfirm(null);
      setReason("");
      setNote("");
      refetch();
    } catch (e: any) {
      setError(e?.data?.error || "Decision failed");
    }
  };

  const act = async (action: "pause" | "resume" | "suspend", r?: string) => {
    try {
      await setStatus({ id: c.id, action, reason: r }).unwrap();
      toast.success(`Campaign ${action === "resume" ? "resumed" : action + "d"}`);
      refetch();
    } catch (e: any) {
      toast.error(e?.data?.error || "Action failed");
    }
  };

  const savePriority = async () => {
    const v = priorityInput.trim() === "" ? null : Number(priorityInput);
    if (v !== null && (!Number.isInteger(v) || v < 0 || v > 9999)) {
      toast.error("Priority must be an integer between 0 and 9999");
      return;
    }
    try {
      await setPriority({ id: c.id, manualPriority: v }).unwrap();
      toast.success(v == null ? "Manual priority cleared" : `Priority set to ${v}`);
      refetch();
    } catch (e: any) {
      toast.error(e?.data?.error || "Could not update priority");
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <Link href="/admin-dashboard/advertisements" className="text-[12.5px] font-medium text-[#1e40af] hover:underline">
          ← Advertisements
        </Link>
        <h1 className="mt-1 flex flex-wrap items-center gap-2 text-xl font-bold text-[#0D1B2E]">
          {c.name} <AdStatusBadge status={c.status} />
        </h1>
        <p className="text-[12.5px] text-[#7A90AB]">
          {c.vendor?.storeName ?? "Unknown vendor"} · submitted {formatAdDate(c.submittedAt)} · {c.billingModel === "CPC" ? `CPC ${money(c.bidCpc)}` : c.package ? `${c.package.name} (${money(c.package.price)})` : "fixed duration"}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(320px,420px)]">
        <div className="space-y-4">
          <SectionCard icon={<Store className="h-4 w-4" aria-hidden />} title="Vendor">
            <div className="flex items-center gap-3">
              <StoreLogo name={c.vendor?.storeName ?? "?"} url={c.vendor?.logoUrl} size={40} />
              <div>
                <p className="text-[13.5px] font-semibold text-[#0D1B2E]">{c.vendor?.storeName ?? "—"}</p>
                <p className="text-[11.5px] text-[#7A90AB]">{[c.vendor?.email, c.vendor?.phone].filter(Boolean).join(" · ") || "No contact on file"}</p>
              </div>
            </div>
          </SectionCard>
          <SectionCard icon={<FileText className="h-4 w-4" aria-hidden />} title="Campaign">
            <CampaignFacts campaign={c} placements={placements} />
          </SectionCard>
          {c.type === "PRODUCT" && (
            <SectionCard icon={<Package className="h-4 w-4" aria-hidden />} title="Selected products" subtitle={`${products.length} product${products.length === 1 ? "" : "s"}`}>
              {products.length === 0 ? (
                <p className="text-[13px] text-[#7A90AB]">No products attached.</p>
              ) : (
                <ul className="divide-y divide-[#F0F4FA]">
                  {products.map((p) => (
                    <li key={p.id} className="flex items-center gap-3 py-2">
                      <ProductThumb name={p.name} image={p.image} size={40} />
                      <span className="text-[13px] text-[#0D1B2E]">{p.name}</span>
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>
          )}
          {c.destinationUrl && (
            <SectionCard icon={<MousePointerClick className="h-4 w-4" aria-hidden />} title="Destination">
              <p className="break-all text-[13px] text-[#1e40af] underline">{c.destinationUrl}</p>
            </SectionCard>
          )}
          {(c.reviewedAt || c.rejectionReason || c.pausedReason) && (
            <SectionCard icon={<MessageSquare className="h-4 w-4" aria-hidden />} title="Review history">
              <ul className="space-y-1.5 text-[13px] text-[#334155]">
                {c.reviewedAt && <li>Reviewed {formatAdDateTime(c.reviewedAt)}</li>}
                {c.rejectionReason && <li className="text-red-700">Rejection: {c.rejectionReason}</li>}
                {c.pausedReason && <li className="text-amber-800">{c.pausedReason}</li>}
              </ul>
            </SectionCard>
          )}
          {(c.dailyStats?.length ?? 0) > 0 && (
            <SectionCard icon={<TrendingUp className="h-4 w-4" aria-hidden />} title="Performance (recent)" subtitle="Impressions / clicks / spend per day">
              <ul className="divide-y divide-[#F0F4FA] text-[13px]">
                {c.dailyStats!.slice(0, 14).map((d) => (
                  <li key={d.date} className="flex justify-between py-1.5">
                    <span className="text-[#334155]">{new Date(d.date).toLocaleDateString()}</span>
                    <span className="text-[#7A90AB]">{d.impressions} imp · {d.clicks} clicks · {money(d.spend)}</span>
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}
        </div>

        <div className="space-y-4">
          <SectionCard icon={<Eye className="h-4 w-4" aria-hidden />} title="Creative preview">
            <AdCreativePreview campaign={c} storeName={c.vendor?.storeName ?? "Store"} logoUrl={c.vendor?.logoUrl} />
          </SectionCard>

          <SectionCard icon={<ArrowUp className="h-4 w-4" aria-hidden />} title="Sponsored priority" subtitle="Manual override beats automatic ranking">
            <div className="flex gap-2">
              <Input value={priorityInput} onChange={(e) => setPriorityInput(e.target.value)} placeholder="Auto" inputMode="numeric" aria-label="Manual priority" />
              <Button variant="outline" onClick={savePriority} disabled={priorityBusy}>Set</Button>
              {c.manualPriority != null && (
                <Button variant="ghost" onClick={() => { setPriorityInput(""); setPriority({ id: c.id, manualPriority: null }).unwrap().then(() => refetch()).catch((e: any) => toast.error(e?.data?.error || "Failed")); }} disabled={priorityBusy}>
                  Clear
                </Button>
              )}
            </div>
            <p className="mt-1.5 text-[11px] text-[#7A90AB]">Lower numbers serve first. Empty = automatic ranking.</p>
          </SectionCard>

          {pending ? (
            <SectionCard icon={<CheckCircle2 className="h-4 w-4" aria-hidden />} title="Decision" subtitle="Approve sends the vendor to payment; reject requires a reason">
              <div className="space-y-3">
                <div>
                  <Label htmlFor="review-note">Reviewer note (optional)</Label>
                  <Textarea id="review-note" className="mt-1.5" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Internal note" />
                </div>
                <div>
                  <Label htmlFor="review-reason">Rejection reason (required to reject)</Label>
                  <Textarea id="review-reason" className="mt-1.5" rows={3} maxLength={MAX_REJECTION_REASON} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Explain what the vendor needs to change" />
                  <p className="mt-1 text-[11px] text-[#7A90AB]">{reason.trim().length}/{MAX_REJECTION_REASON}</p>
                </div>
                {error && <p role="alert" className="text-[12px] font-medium text-red-600">{error}</p>}
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button className="flex-1" disabled={reviewing} onClick={() => setConfirm("approve")}>
                    <CheckCircle2 className="mr-1.5 h-4 w-4" aria-hidden /> Approve
                  </Button>
                  <Button className="flex-1" variant="destructive" disabled={reasonMissing || reviewing} onClick={() => setConfirm("reject")}>
                    <XCircle className="mr-1.5 h-4 w-4" aria-hidden /> Reject
                  </Button>
                </div>
                {reasonMissing && <p className="text-[11px] text-[#7A90AB]">Enter a rejection reason to enable Reject.</p>}
              </div>
            </SectionCard>
          ) : (
            <SectionCard icon={<Settings2 className="h-4 w-4" aria-hidden />} title="Status controls">
              <div className="flex flex-wrap gap-2">
                {["ACTIVE", "PAUSED", "OUT_OF_BUDGET"].includes(c.status) && (
                  <Button variant="outline" size="sm" disabled={statusBusy} onClick={() => act("pause")}>Pause</Button>
                )}
                {["PAUSED", "OUT_OF_BUDGET"].includes(c.status) && (
                  <Button variant="outline" size="sm" disabled={statusBusy} onClick={() => act("resume")}>Resume</Button>
                )}
                {!["SUSPENDED", "ENDED"].includes(c.status) && (
                  <Button variant="destructive" size="sm" disabled={statusBusy} onClick={() => {
                    const r = window.prompt("Suspension reason (optional)") ?? undefined;
                    act("suspend", r);
                  }}>Suspend</Button>
                )}
              </div>
              <p className="mt-2 text-[11px] text-[#7A90AB]">The vendor is notified on every status change.</p>
            </SectionCard>
          )}
        </div>
      </div>

      <Dialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{confirm === "approve" ? "Approve this campaign?" : "Reject this campaign?"}</DialogTitle>
            <DialogDescription>
              {confirm === "approve"
                ? "Approval moves the campaign to payment: fixed-duration ads wait for verified gateway payment; CPC ads activate when the wallet covers a click. The vendor is notified."
                : `Reason: “${reason.trim()}”. The vendor is notified and can edit and resubmit.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConfirm(null)}>Cancel</Button>
            <Button variant={confirm === "reject" ? "destructive" : "default"} onClick={decide} disabled={reviewing}>
              {confirm === "approve" ? "Approve" : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
