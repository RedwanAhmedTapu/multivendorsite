"use client";

// Vendor ad wallet — balance, top-up via the real payment gateway, and the
// wallet transaction ledger. Backed by /api/ads/vendor/wallet*.
// Settlement is verified server-side; the gateway redirect is never trusted.

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowDownLeft, ArrowUpRight, CreditCard, RefreshCw, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SectionCard } from "@/components/ui/section-card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useGetVendorWalletQuery, useTopupWalletMutation } from "@/features/adsApi";
import { formatAdDateTime, money, num } from "@/lib/ads/ads-ui";
import { usePermissions } from "@/hooks/usePermissions";
import { AccessNotice } from "./AdsShared";

const TXN_LABEL: Record<string, string> = {
  TOPUP: "Top-up",
  AD_SPEND: "Ad spend",
  REFUND: "Refund",
  ADJUSTMENT: "Adjustment",
};

export function VendorWalletScreen() {
  const { isLoading, role } = usePermissions();
  if (isLoading) return <Skeleton className="h-40 w-full" />;
  if (role !== "VENDOR") {
    return (
      <AccessNotice title="The ad wallet belongs to the store owner">
        CPC advertising is billed from the store's ad wallet. Ask the store owner for access.
      </AccessNotice>
    );
  }
  return <VendorWallet />;
}

function VendorWallet() {
  const { data, isLoading, isError, refetch } = useGetVendorWalletQuery();
  const [topup, { isLoading: starting }] = useTopupWalletMutation();
  const [amount, setAmount] = React.useState("");

  const balance = num(data?.wallet?.balance);
  const txns = data?.txns ?? [];
  const topups = data?.topups ?? [];

  const startTopup = async () => {
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0) {
      toast.error("Enter a valid top-up amount");
      return;
    }
    try {
      const r = await topup({ amount: n }).unwrap();
      if (r.redirectUrl) window.location.href = r.redirectUrl;
      else toast.error("The payment gateway did not return a checkout link");
    } catch (e: any) {
      toast.error(e?.data?.error || "Could not start the top-up");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-1">
        <Link href="/vendor-dashboard/advertisements" className="text-[12.5px] font-medium text-[#1e40af] hover:underline">
          ← My Advertisements
        </Link>
        <h1 className="text-xl font-bold text-[#0D1B2E]">Ad Wallet</h1>
        <p className="text-[13px] text-[#7A90AB]">Funds pay-per-click advertising. Top-ups are verified by the payment gateway before crediting.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(320px,420px)]">
        <div className="space-y-4">
          {isLoading ? (
            <Skeleton className="h-56 w-full" />
          ) : isError ? (
            <div role="alert" className="rounded-[14px] border-[1.5px] border-[#E5EAF2] bg-white p-8 text-center">
              <p className="text-[14px] font-semibold text-[#0D1B2E]">Wallet could not be loaded</p>
              <Button variant="outline" className="mt-3" onClick={() => refetch()}>Try again</Button>
            </div>
          ) : (
            <>
              <SectionCard icon={<Wallet className="h-4 w-4" />} title="Balance" subtitle="Available for click charges">
                <p className="text-3xl font-bold text-[#0D1B2E]">{money(balance)}</p>
                <p className="mt-1 text-[12px] text-[#7A90AB]">Clicks are charged automatically while CPC campaigns are active.</p>
              </SectionCard>

              <SectionCard icon={<ArrowDownLeft className="h-4 w-4" />} title="Top up" subtitle="Secure checkout via the configured payment gateway">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <Label htmlFor="topup-amount">Amount (৳)</Label>
                    <Input id="topup-amount" className="mt-1.5" type="number" min="1" step="1" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 1000" />
                  </div>
                  <Button onClick={startTopup} disabled={starting}>
                    <CreditCard className="mr-1.5 h-4 w-4" aria-hidden />
                    {starting ? "Redirecting…" : "Top up now"}
                  </Button>
                </div>
                {topups.length > 0 && (
                  <div className="mt-4">
                    <p className="mb-2 text-[12px] font-semibold text-[#334155]">Recent top-up attempts</p>
                    <ul className="divide-y divide-[#F0F4FA] text-[13px]">
                      {topups.slice(0, 5).map((t) => (
                        <li key={t.id} className="flex items-center justify-between py-1.5">
                          <span className="text-[#334155]">{money(t.amount)} · {t.gateway}</span>
                          <span className={t.status === "PAID" ? "font-semibold text-[#12805A]" : "text-[#7A90AB]"}>
                            {t.status}{t.paidAt ? ` · ${formatAdDateTime(t.paidAt)}` : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </SectionCard>

              <SectionCard
                icon={<RefreshCw className="h-4 w-4" />}
                title="Transactions"
                subtitle="Wallet ledger — newest first"
                actions={<Button variant="ghost" size="sm" onClick={() => refetch()}>Refresh</Button>}
              >
                {txns.length === 0 ? (
                  <p className="py-6 text-center text-[13px] text-[#7A90AB]">No wallet transactions yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead className="text-right">Amount</TableHead>
                          <TableHead className="text-right">Balance after</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {txns.map((t) => (
                          <TableRow key={t.id}>
                            <TableCell className="text-[13px]">{formatAdDateTime(t.createdAt)}</TableCell>
                            <TableCell className="text-[13px]">
                              <span className="inline-flex items-center gap-1">
                                {t.type === "TOPUP" || t.type === "REFUND" ? (
                                  <ArrowDownLeft className="h-3.5 w-3.5 text-[#12805A]" aria-hidden />
                                ) : (
                                  <ArrowUpRight className="h-3.5 w-3.5 text-[#B45309]" aria-hidden />
                                )}
                                {TXN_LABEL[t.type] ?? t.type}
                              </span>
                              {t.note && <span className="block text-[11px] text-[#7A90AB]">{t.note}</span>}
                            </TableCell>
                            <TableCell className={`text-right text-[13px] font-medium ${num(t.amount) >= 0 && (t.type === "TOPUP" || t.type === "REFUND") ? "text-[#12805A]" : "text-[#0D1B2E]"}`}>
                              {t.type === "TOPUP" || t.type === "REFUND" ? "+" : "−"}{money(t.amount)}
                            </TableCell>
                            <TableCell className="text-right text-[13px] text-[#7A90AB]">{money(t.balanceAfter)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </SectionCard>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
