"use client";

// Vendor › Storage: quota at a glance plus paid storage plans. Plans,
// prices and purchase state all come from the API — checkout goes through
// the platform's active payment gateway and quota is granted only after the
// gateway verifies the payment (same rule as subscription billing).

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  CloudUpload,
  Crown,
  Database,
  FileText,
  HardDrive,
  Image as ImageIcon,
  RefreshCw,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";
import {
  useGetStoragePlansQuery,
  useGetStorageStatsQuery,
  useCheckoutStoragePlanMutation,
  useSyncStoragePaymentsMutation,
  type StoragePlan,
  type StoragePurchase,
} from "@/features/vendorManageApi";
import { taka, takaShort } from "@/lib/billing/format";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Notice,
  PageHeader,
  PayoutShell,
  Skeleton,
  cx,
  tdCls,
  thCls,
} from "@/components/payouts/ui";
import { useSelector } from "react-redux";
import { RootState } from "@/store/store";

const PAYOUT_STATUS: Record<string, { tone: "green" | "red" | "amber" | "slate" | "blue" | "violet"; label: string }> = {
  PENDING: { tone: "amber", label: "Pending" },
  PAID: { tone: "green", label: "Paid" },
  FAILED: { tone: "red", label: "Failed" },
  CANCELLED: { tone: "slate", label: "Cancelled" },
};

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card className="p-3.5">
      <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-500">{label}</p>
      <p className="mt-1 text-[20px] font-semibold tracking-tight tabular-nums text-slate-900">{value}</p>
      {sub && <p className="mt-0.5 text-[11px] text-slate-500">{sub}</p>}
    </Card>
  );
}

export default function StorageDashboard() {
  const { user } = useSelector((state: RootState) => state.auth);
  const vendorId = user?.vendorId;

  const statsQuery = useGetStorageStatsQuery(vendorId || "", {
    skip: !vendorId,
    refetchOnMountOrArgChange: true,
  });
  const plansQuery = useGetStoragePlansQuery(undefined, { refetchOnMountOrArgChange: true });
  const [checkout, checkoutState] = useCheckoutStoragePlanMutation();
  const [syncPayments, syncState] = useSyncStoragePaymentsMutation();
  const [buying, setBuying] = useState<string | null>(null);

  const stats = statsQuery.data;
  const overview = plansQuery.data;
  const plans = overview?.plans ?? [];
  const purchases = overview?.purchases ?? [];
  const pendingPurchase = purchases.find((p) => p.status === "PENDING");

  const usagePercent = stats ? Number(stats.usagePercent) : 0;
  const isNearLimit = usagePercent > 80;
  const isCritical = usagePercent > 95;

  async function handleBuy(plan: StoragePlan) {
    setBuying(plan.key);
    try {
      const res = await checkout({ planKey: plan.key }).unwrap();
      if (res.redirectUrl) {
        window.location.href = res.redirectUrl;
        return;
      }
      toast.error("The payment gateway did not return a checkout URL");
    } catch (e: any) {
      toast.error(e?.data?.message || "Could not start checkout");
    } finally {
      setBuying(null);
    }
  }

  async function handleSync() {
    try {
      const r = await syncPayments().unwrap();
      if (r.applied > 0) {
        toast.success(`${r.applied} payment${r.applied === 1 ? "" : "s"} verified — storage added to your quota.`);
        void statsQuery.refetch();
        void plansQuery.refetch();
      } else {
        toast.info(r.checked ? "The gateway is still confirming your payment." : "No unfinished payments to check.");
      }
    } catch (e: any) {
      toast.error(e?.data?.message || "Could not check payments");
    }
  }

  if (statsQuery.isLoading || plansQuery.isLoading) {
    return (
      <PayoutShell>
        <div aria-busy="true" aria-label="Loading storage">
          <Skeleton rows={6} />
        </div>
      </PayoutShell>
    );
  }

  if (statsQuery.isError || plansQuery.isError) {
    return (
      <PayoutShell>
        <PageHeader title="Vendor storage" icon={<HardDrive aria-hidden />} subtitle="Your file storage quota and plans." />
        <Notice tone="red">
          Could not load storage data.{" "}
          <button type="button" className="font-semibold underline" onClick={() => { void statsQuery.refetch(); void plansQuery.refetch(); }}>
            Try again
          </button>
        </Notice>
      </PayoutShell>
    );
  }

  return (
    <PayoutShell>
      <Suspense fallback={null}><PaymentReturnBanner onPaid={() => { void statsQuery.refetch(); void plansQuery.refetch(); }} /></Suspense>

      <PageHeader
        title="Vendor storage"
        icon={<HardDrive aria-hidden />}
        subtitle="Monitor your storage usage and add capacity with a one-time purchase."
        actions={
          <Button variant="secondary" size="sm" onClick={() => { void statsQuery.refetch(); void plansQuery.refetch(); }}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
        }
      />

      {pendingPurchase && (
        <div className="mt-3">
          <Notice tone="amber">
            <span className="flex flex-wrap items-center justify-between gap-2">
              <span>
                A payment for <b>{pendingPurchase.planName}</b> is still pending
                {pendingPurchase.tranId ? ` (ref ${pendingPurchase.tranId})` : ""}.
              </span>
              <Button size="sm" variant="secondary" onClick={() => void handleSync()} disabled={syncState.isLoading}>
                {syncState.isLoading ? "Checking…" : "Check payment status"}
              </Button>
            </span>
          </Notice>
        </div>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Storage used" value={stats ? `${stats.usedSize} ${stats.usedUnit}` : "—"} sub={stats ? `of ${Number(stats.totalGB).toFixed(1)} GB total` : undefined} />
        <Stat label="Free quota" value={stats ? `${stats.freeQuotaGB} GB` : "—"} sub="Included with your account" />
        <Stat label="Paid quota" value={stats ? `+${Number(stats.paidQuotaGB).toFixed(1)} GB` : "—"} sub="Purchased capacity" />
        <Stat label="Files" value={stats ? String(stats.totalFiles) : "—"} sub={stats ? `${stats.imageFiles} images · ${stats.documentFiles} docs` : undefined} />
      </div>

      <Card className="mt-4" title="Usage" subtitle={stats ? `${usagePercent.toFixed(1)}% of total quota used` : undefined}>
        <div className="space-y-3">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-medium text-slate-700">{stats?.usedSize} {stats?.usedUnit} used</span>
            <span className={cx("font-semibold", isCritical ? "text-rose-600" : isNearLimit ? "text-amber-600" : "text-[#12805A]")}>
              {usagePercent.toFixed(1)}%
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className={cx("h-full rounded-full transition-all", isCritical ? "bg-rose-500" : isNearLimit ? "bg-amber-500" : "bg-[#12805A]")}
              style={{ width: `${Math.min(100, usagePercent)}%` }}
            />
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1"><HardDrive className="h-3 w-3" /> {stats?.freeQuotaGB} GB free</span>
            {(stats?.paidQuotaGB ?? 0) > 0 && <span className="inline-flex items-center gap-1"><Crown className="h-3 w-3" /> +{Number(stats?.paidQuotaGB).toFixed(1)} GB paid</span>}
            <span className="inline-flex items-center gap-1"><ImageIcon className="h-3 w-3" /> {stats?.imageFiles} images</span>
            <span className="inline-flex items-center gap-1"><FileText className="h-3 w-3" /> {stats?.documentFiles} docs</span>
          </div>
        </div>
        {isCritical && (
          <Notice tone="red">
            <span className="inline-flex items-center gap-1.5"><TriangleAlert className="h-3.5 w-3.5" /> Critical: {usagePercent.toFixed(0)}% used — uploads will fail soon. Add storage below.</span>
          </Notice>
        )}
        {isNearLimit && !isCritical && (
          <Notice tone="amber">
            <span className="inline-flex items-center gap-1.5"><TriangleAlert className="h-3.5 w-3.5" /> Approaching your limit ({usagePercent.toFixed(0)}% used).</span>
          </Notice>
        )}
      </Card>

      <Card
        className="mt-4"
        title="Add storage"
        subtitle="One-time purchase — the GB is added to your quota permanently once the payment is verified."
        flush
      >
        {plans.length === 0 ? (
          <EmptyState icon={<Database />} title="No storage plans" body="Storage plans are not published yet." />
        ) : (
          <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
            {plans.map((plan) => (
              <PlanCard
                key={plan.key}
                plan={plan}
                disabled={Boolean(pendingPurchase) || !vendorId}
                buying={buying === plan.key}
                checkoutLoading={checkoutState.isLoading}
                onBuy={() => void handleBuy(plan)}
              />
            ))}
          </div>
        )}
      </Card>

      {purchases.length > 0 && (
        <Card className="mt-4" title="Purchase history" subtitle="Verified payments add GB to your quota automatically" flush>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[12px]">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className={thCls}>Plan</th>
                  <th className={thCls}>Amount</th>
                  <th className={thCls}>Status</th>
                  <th className={thCls}>Date</th>
                </tr>
              </thead>
              <tbody>
                {purchases.slice(0, 10).map((p) => (
                  <tr key={p.id} className="border-b border-slate-50 last:border-0">
                    <td className={tdCls}>
                      <span className="font-medium text-slate-800">{p.planName}</span>
                      <span className="ml-1.5 text-[11px] text-slate-500">+{p.storageGb} GB</span>
                    </td>
                    <td className={tdCls}>{taka(p.amount)}</td>
                    <td className={tdCls}>
                      <Badge tone={PAYOUT_STATUS[p.status]?.tone ?? "slate"} dot>
                        {PAYOUT_STATUS[p.status]?.label ?? p.status}
                      </Badge>
                      {p.status === "FAILED" && p.failureReason && (
                        <p className="mt-0.5 max-w-[220px] truncate text-[10px] text-slate-400" title={p.failureReason}>{p.failureReason}</p>
                      )}
                    </td>
                    <td className={cx(tdCls, "whitespace-nowrap text-[11px] text-slate-500")}>
                      {new Date(p.paidAt ?? p.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </PayoutShell>
  );
}

function PlanCard({
  plan,
  disabled,
  buying,
  checkoutLoading,
  onBuy,
}: {
  plan: StoragePlan;
  disabled: boolean;
  buying: boolean;
  checkoutLoading: boolean;
  onBuy: () => void;
}) {
  return (
    <div
      className={cx(
        "relative flex flex-col rounded-lg border p-4 transition-colors",
        plan.popular ? "border-primary/50 bg-primary-tint/40" : "border-slate-200 bg-white hover:border-slate-300",
      )}
    >
      {plan.popular && (
        <span className="absolute -top-2.5 left-3">
          <Badge tone="violet"><Crown className="h-3 w-3" /> Popular</Badge>
        </span>
      )}
      <div className="flex items-center justify-between gap-2">
        <p className="text-[15px] font-semibold text-slate-900">{plan.name}</p>
        <CloudUpload className="h-4 w-4 text-slate-400" />
      </div>
      <p className="mt-1 text-[22px] font-bold tracking-tight text-slate-900">
        {plan.gb} <span className="text-[12px] font-medium text-slate-500">GB</span>
      </p>
      <p className="mt-0.5 text-[13px] font-semibold text-primary">{takaShort(plan.price)} <span className="text-[11px] font-normal text-slate-500">one-time</span></p>
      {plan.description && <p className="mt-1.5 text-[11px] leading-4 text-slate-500">{plan.description}</p>}
      {plan.features && plan.features.length > 0 && (
        <ul className="mt-2 space-y-1">
          {plan.features.map((f) => (
            <li key={f} className="flex items-center gap-1.5 text-[11px] text-slate-600">
              <CheckCircle2 className="h-3 w-3 text-[#12805A]" /> {f}
            </li>
          ))}
        </ul>
      )}
      <Button
        size="sm"
        className="mt-3 w-full"
        disabled={disabled || buying || checkoutLoading}
        onClick={onBuy}
      >
        {buying ? "Redirecting…" : `Buy ${plan.gb} GB`}
      </Button>
    </div>
  );
}

/** Reads ?payment= from the gateway return redirect, shows the outcome and
 *  re-checks unfinished payments once. Display only — the server decided. */
function PaymentReturnBanner({ onPaid }: { onPaid: () => void }) {
  const params = useSearchParams();
  const result = params.get("payment");
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!result || checked) return;
    setChecked(true);
    if (result === "success" || result === "pending") onPaid();
  }, [result]);

  if (!result) return null;
  const map: Record<string, { tone: "green" | "red" | "amber" | "violet"; text: string }> = {
    success: { tone: "green", text: "Payment confirmed — your storage has been added to your quota." },
    pending: { tone: "amber", text: "We're still confirming your payment with the gateway. Use “Check payment status” above in a moment." },
    failed: { tone: "red", text: "The payment didn't go through. If money left your account, contact support with the reference shown." },
    cancelled: { tone: "amber", text: "The payment was cancelled." },
  };
  const m = map[result];
  if (!m) return null;
  return (
    <div className="mt-3">
      <Notice tone={m.tone}>{m.text}</Notice>
    </div>
  );
}
