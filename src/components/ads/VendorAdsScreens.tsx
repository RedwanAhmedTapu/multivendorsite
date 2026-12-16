"use client";

// Vendor "My Advertisements" screens — backed by the real /api/ads backend
// (features/adsApi). Vendor staff need the backend `adManagement` vendor
// permission; the owner always has it.

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, CreditCard, FileText, MessageSquare, Package, Pause, Play, Plus, Wallet, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { SectionCard } from "@/components/ui/section-card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { usePermissions } from "@/hooks/usePermissions";
import {
  useCancelVendorAdMutation,
  useGetVendorAdQuery,
  useGetVendorAdsQuery,
  useGetVendorPlacementsQuery,
  usePayVendorAdMutation,
  useWithdrawVendorAdMutation,
  type AdCampaign,
} from "@/features/adsApi";
import {
  adSummary,
  adToForm,
  canVendorCancel,
  canVendorEdit,
  canVendorPay,
  canVendorWithdraw,
  emptyAdForm,
  formatAdDate,
  formatAdDateTime,
  money,
  num,
  productsOf,
} from "@/lib/ads/ads-ui";
import { AccessNotice, AdCreativePreview, AdStatusBadge, CampaignFacts, ProductThumb, SummaryCards } from "./AdsShared";
import { AdsCampaignList } from "./AdsCampaignList";
import { VendorAdForm } from "./VendorAdForm";

/** Owner-only display gate (real enforcement is the backend's
 *  requireVendorPermission("adManagement")). */
function VendorAdsGate({ children }: { children: (storeName: string, vendorId?: string | null) => React.ReactNode }) {
  const { me, isLoading, role } = usePermissions();
  if (isLoading) return <Skeleton className="h-40 w-full" />;
  if (role !== "VENDOR") {
    return (
      <AccessNotice title="Advertisements are managed by the store owner">
        Staff access to advertisements requires the store owner to grant the advertising permission. Please ask the store owner.
      </AccessNotice>
    );
  }
  return <>{children(me?.name || "Your store", me?.vendorId)}</>;
}

export function VendorAdsListScreen() {
  return <VendorAdsGate>{(storeName) => <VendorAdsList storeName={storeName} />}</VendorAdsGate>;
}

function VendorAdsList({ storeName }: { storeName: string }) {
  const { data, isLoading, isError, refetch } = useGetVendorAdsQuery({ limit: 100 });
  const { data: placements } = useGetVendorPlacementsQuery();
  const campaigns = data?.items ?? [];
  const s = adSummary(campaigns);
  const create = (
    <Button asChild>
      <Link href="/vendor-dashboard/advertisements/create">
        <Plus className="mr-1.5 h-4 w-4" aria-hidden /> Create Advertisement
      </Link>
    </Button>
  );
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#0D1B2E]">My Advertisements</h1>
          <p className="text-[13px] text-[#7A90AB]">Promote your store, products or a banner on the homepage and category pages.</p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link href="/vendor-dashboard/advertisements/wallet">
              <Wallet className="mr-1.5 h-4 w-4" aria-hidden /> Ad Wallet
            </Link>
          </Button>
          {create}
        </div>
      </div>
      <SummaryCards
        items={[
          { label: "Total Campaigns", value: s.total },
          { label: "Pending Review", value: s.pendingReview, tone: "amber" },
          { label: "Active", value: s.active, tone: "green" },
          { label: "Payment Pending", value: s.paymentPending, tone: "blue" },
        ]}
      />
      <AdsCampaignList
        campaigns={campaigns}
        isLoading={isLoading}
        isError={isError}
        onRetry={() => refetch()}
        placements={placements}
        detailHref={(id) => `/vendor-dashboard/advertisements/${id}`}
        statusTabs={["DRAFT", "PENDING_REVIEW", "PAYMENT_PENDING", "ACTIVE", "PAUSED", "REJECTED", "ENDED"]}
        emptyTitle="You have no advertisement campaigns yet"
        emptyAction={create}
      />
    </div>
  );
}

function NotFound() {
  return (
    <div className="space-y-3 rounded-[14px] border-[1.5px] border-[#E5EAF2] bg-white p-8 text-center">
      <p className="text-[14px] font-semibold text-[#0D1B2E]">Campaign not found</p>
      <Button asChild variant="outline">
        <Link href="/vendor-dashboard/advertisements">Back to My Advertisements</Link>
      </Button>
    </div>
  );
}

export function VendorAdDetailsScreen({ id }: { id: string }) {
  return <VendorAdsGate>{(storeName) => <VendorAdDetails id={id} storeName={storeName} />}</VendorAdsGate>;
}

function VendorAdDetails({ id, storeName }: { id: string; storeName: string }) {
  const router = useRouter();
  const { data: c, isLoading, isError, refetch } = useGetVendorAdQuery(id);
  const { data: placements } = useGetVendorPlacementsQuery();
  const [payAd] = usePayVendorAdMutation();
  const [withdrawAd, { isLoading: withdrawing }] = useWithdrawVendorAdMutation();
  const [cancelAd, { isLoading: cancelling }] = useCancelVendorAdMutation();
  const [confirmCancel, setConfirmCancel] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  if (isLoading) return <Skeleton className="h-64 w-full" />;
  if (isError || !c) return <NotFound />;

  const products = productsOf(c);
  const latestPayment = c.purchasePayments?.[0];

  const startGateway = async (checkout: { redirectUrl?: string }) => {
    if (checkout.redirectUrl) {
      window.location.href = checkout.redirectUrl;
    } else {
      toast.error("The payment gateway did not return a checkout link. Please try again.");
    }
  };

  const pay = async () => {
    setBusy(true);
    try {
      const r = await payAd(c.id).unwrap();
      await startGateway(r);
    } catch (e: any) {
      toast.error(e?.data?.error || "Could not start payment");
      setBusy(false);
    }
  };

  const withdraw = async () => {
    try {
      await withdrawAd(c.id).unwrap();
      toast.success("Campaign moved back to drafts");
      refetch();
    } catch (e: any) {
      toast.error(e?.data?.error || "Could not withdraw");
    }
  };

  const cancel = async () => {
    try {
      await cancelAd(c.id).unwrap();
      toast.success("Campaign cancelled");
      setConfirmCancel(false);
      refetch();
    } catch (e: any) {
      toast.error(e?.data?.error || "Could not cancel");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link href="/vendor-dashboard/advertisements" className="text-[12.5px] font-medium text-[#1e40af] hover:underline">
            ← My Advertisements
          </Link>
          <h1 className="mt-1 flex flex-wrap items-center gap-2 text-xl font-bold text-[#0D1B2E]">
            {c.name} <AdStatusBadge status={c.status} />
          </h1>
          <p className="text-[12.5px] text-[#7A90AB]">
            Submitted {formatAdDate(c.submittedAt)} · last updated {formatAdDateTime(c.updatedAt)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canVendorEdit(c.status) && (
            <Button asChild variant="outline">
              <Link href={`/vendor-dashboard/advertisements/${c.id}/edit`}>Edit campaign</Link>
            </Button>
          )}
          {canVendorWithdraw(c.status) && (
            <Button variant="outline" onClick={withdraw} disabled={withdrawing}>
              <Pause className="mr-1.5 h-4 w-4" aria-hidden /> Withdraw
            </Button>
          )}
          {canVendorCancel(c.status) && (
            <Button variant="outline" onClick={() => setConfirmCancel(true)} disabled={cancelling}>
              <XCircle className="mr-1.5 h-4 w-4" aria-hidden /> Cancel ad
            </Button>
          )}
        </div>
      </div>

      {c.status === "REJECTED" && c.rejectionReason && (
        <div role="note" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800">
          <p className="font-semibold">Rejected on {formatAdDate(c.reviewedAt)}</p>
          <p className="mt-0.5">Reason: {c.rejectionReason}</p>
          <p className="mt-1 text-red-700">You can edit the campaign and submit it again.</p>
        </div>
      )}
      {c.status === "PAYMENT_PENDING" && c.billingModel === "FIXED_DURATION" && (
        <SectionCard icon={<CreditCard className="h-4 w-4" />} title="Payment" subtitle="Approved — payment activates the campaign">
          <p className="text-[13px] text-[#334155]">
            This campaign was approved{c.reviewedAt ? ` on ${formatAdDate(c.reviewedAt)}` : ""}. It goes live once the {c.package ? `${money(c.package.price)} package payment` : "package payment"} is verified by the payment gateway.
            {latestPayment && latestPayment.status === "PENDING" && " A payment attempt is already pending."}
          </p>
          <div className="mt-3">
            <Button onClick={pay} disabled={busy || latestPayment?.status === "PENDING"}>
              {busy ? "Redirecting…" : latestPayment?.status === "PENDING" ? "Payment pending" : "Pay now"}
            </Button>
          </div>
        </SectionCard>
      )}
      {c.status === "PAYMENT_PENDING" && c.billingModel === "CPC" && (
        <SectionCard icon={<Wallet className="h-4 w-4" />} title="Wallet top-up needed" subtitle="Cost-per-click campaign">
          <p className="text-[13px] text-[#334155]">
            CPC campaigns activate once your ad wallet covers at least one click ({money(c.bidCpc)}).{" "}
            <Link href="/vendor-dashboard/advertisements/wallet" className="font-medium text-[#1e40af] underline">
              Top up your wallet
            </Link>
            .
          </p>
        </SectionCard>
      )}
      {c.pausedReason && ["PAUSED", "SUSPENDED", "OUT_OF_BUDGET"].includes(c.status) && (
        <div role="note" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
          {c.pausedReason}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(320px,420px)]">
        <div className="space-y-4">
          <SectionCard icon={<FileText className="h-4 w-4" />} title="Campaign">
            <CampaignFacts campaign={c} placements={placements} />
          </SectionCard>
          {c.type === "PRODUCT" && (
            <SectionCard icon={<Package className="h-4 w-4" />} title="Selected products" subtitle={`${products.length} product${products.length === 1 ? "" : "s"}`}>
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
          {c.billingModel === "CPC" && (c.dailyStats?.length ?? 0) > 0 && (
            <SectionCard icon={<Wallet className="h-4 w-4" />} title="Last 30 days" subtitle="Daily spend and clicks">
              <ul className="divide-y divide-[#F0F4FA] text-[13px]">
                {c.dailyStats!.slice(0, 10).map((d) => (
                  <li key={d.date} className="flex justify-between py-1.5">
                    <span className="text-[#334155]">{new Date(d.date).toLocaleDateString()}</span>
                    <span className="text-[#7A90AB]">{d.clicks} clicks · {money(d.spend)}</span>
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}
          {c.purchasePayments && c.purchasePayments.length > 0 && (
            <SectionCard icon={<CreditCard className="h-4 w-4" />} title="Payments">
              <ul className="divide-y divide-[#F0F4FA] text-[13px]">
                {c.purchasePayments.map((p) => (
                  <li key={p.id} className="flex justify-between py-1.5">
                    <span className="text-[#334155]">{p.gateway} · {formatAdDateTime(p.createdAt ?? p.paidAt)}</span>
                    <span className={p.status === "PAID" ? "font-semibold text-[#12805A]" : "text-[#7A90AB]"}>
                      {money(p.amount)} · {p.status}
                    </span>
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}
        </div>
        <SectionCard icon={<Package className="h-4 w-4" />} title="Creative preview">
          <AdCreativePreview campaign={c} storeName={storeName} logoUrl={c.vendor?.logoUrl} />
        </SectionCard>
      </div>

      <Dialog open={confirmCancel} onOpenChange={setConfirmCancel}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel this advertisement?</DialogTitle>
            <DialogDescription>
              The campaign will end immediately and stop serving. This cannot be undone; create a new campaign to advertise again.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConfirmCancel(false)}>Keep it</Button>
            <Button variant="destructive" onClick={cancel} disabled={cancelling}>Cancel ad</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function VendorAdCreateScreen() {
  return <VendorAdsGate>{(storeName, vendorId) => <VendorAdForm mode="create" initial={emptyAdForm()} storeName={storeName} vendorId={vendorId} />}</VendorAdsGate>;
}

export function VendorAdEditScreen({ id }: { id: string }) {
  return <VendorAdsGate>{(storeName, vendorId) => <VendorAdEdit id={id} storeName={storeName} vendorId={vendorId} />}</VendorAdsGate>;
}

function VendorAdEdit({ id, storeName, vendorId }: { id: string; storeName: string; vendorId?: string | null }) {
  const { data: c, isLoading } = useGetVendorAdQuery(id);
  if (isLoading) return <Skeleton className="h-64 w-full" />;
  if (!c) return <NotFound />;
  if (!canVendorEdit(c.status)) {
    return (
      <AccessNotice title="This campaign can't be edited">
        Only drafts and rejected campaigns can be edited.{" "}
        <Link className="font-medium text-[#1e40af] underline" href={`/vendor-dashboard/advertisements/${c.id}`}>
          Back to the campaign
        </Link>
      </AccessNotice>
    );
  }
  const productNames = Object.fromEntries(productsOf(c).map((p) => [p.id, p.name]));
  return <VendorAdForm mode="edit" initial={adToForm(c)} campaignId={c.id} storeName={storeName} vendorId={vendorId} productNames={productNames} />;
}
