"use client";

import { useState } from "react";
import { BadgeCheck, History, Percent, Users } from "lucide-react";
import { useGetCommissionOverviewQuery, useListCommissionVendorsQuery } from "@/features/commissionApi";
import { fmtDateTime, fmtDelta, fmtPercent, scopeLabel } from "./commission-helpers";
import { PanelSkeleton, Sk, StatsSkeleton } from "@/components/admin/ui/AdminSkeletons";
import { Button, Card, SearchBox, StatCard, tableCls, tdCls, thCls } from "@/components/payouts/ui";
import RateHistoryDrawer from "./RateHistoryDrawer";

const SOURCE_LABEL: Record<string, string> = {
  VENDOR_CATEGORY: "Vendor × category",
  VENDOR: "Vendor override / adjustment",
  BADGE_CATEGORY: "Badge × category",
  BADGE: "Badge rule",
  CATEGORY: "Category rate",
  GLOBAL_DEFAULT: "Global default",
};

export default function OverviewTab() {
  const { data, isLoading, isError, refetch } = useGetCommissionOverviewQuery();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [historyVendor, setHistoryVendor] = useState<string | null>(null);
  const vendors = useListCommissionVendorsQuery({ search: search || undefined, page, limit: 10 });

  if (isLoading) {
    return (
      <div aria-busy="true" aria-label="Loading commission overview" className="space-y-4">
        <StatsSkeleton count={4} />
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.35fr_1fr]">
          <PanelSkeleton rows={6} cols={5} />
          <PanelSkeleton rows={5} cols={1} />
        </div>
      </div>
    );
  }
  if (isError || !data) {
    return (
      <Card>
        <div className="mx-auto max-w-md py-4 text-center">
          <p className="text-[13px] font-semibold text-[#C03B3B]">
            Could not load the overview. The commission migration may not be applied yet.
          </p>
          <Button className="mt-3" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      </Card>
    );
  }

  const kpis = [
    { label: "Effective avg rate", value: fmtPercent(data.effectiveAverageRate), note: `${data.vendorCount} vendors`, icon: <Percent size={15} />, accent: "indigo" as const },
    { label: "Vendor overrides", value: String(data.vendorOverrideCount), note: "Vendors with category overrides", icon: <Users size={15} />, accent: "violet" as const },
    { label: "Badge rules", value: String(data.badgeRuleCount), note: "Active rules", icon: <BadgeCheck size={15} />, accent: "cyan" as const },
    { label: "Last rate change", value: data.lastChangeAt ? fmtDateTime(data.lastChangeAt) : "—", note: "Append-only history", icon: <History size={15} />, accent: "amber" as const },
  ];

  return (
    <div className="space-y-4">
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <StatCard key={kpi.label} label={kpi.label} value={kpi.value} hint={kpi.note} icon={kpi.icon} accent={kpi.accent} />
        ))}
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.35fr_1fr]">
        <Card
          title="Vendor effective rates"
          action={<SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search vendor…" className="w-full sm:w-56" />}
          flush
        >
          <div className="overflow-x-auto">
            <table className={tableCls}>
              <thead>
                <tr>
                  <th className={thCls}>Vendor</th>
                  <th className={thCls}>Badge</th>
                  <th className={thCls}>Source</th>
                  <th className={`${thCls} text-right`}>Effective</th>
                  <th className={`${thCls} text-right`}>History</th>
                </tr>
              </thead>
              <tbody>
                {vendors.isLoading &&
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={`sk-${i}`}>
                      <td className={tdCls}>
                        <Sk soft className="h-3 w-32" />
                        <Sk soft className="mt-1.5 h-2 w-20" />
                      </td>
                      <td className={tdCls}><Sk soft className="h-3 w-16" /></td>
                      <td className={tdCls}><Sk soft className="h-3 w-24" /></td>
                      <td className={`${tdCls} text-right`}><Sk className="ml-auto h-3 w-12" /></td>
                      <td className={`${tdCls} text-right`}><Sk soft className="ml-auto h-3 w-10" /></td>
                    </tr>
                  ))}
                {(vendors.data?.rows ?? []).map((row) => (
                  <tr key={row.id} className="hover:bg-[#EFF4FF]">
                    <td className={tdCls}>
                      <p className="font-semibold text-[#0b1c30]">{row.storeName}</p>
                      <p className="text-[10px] text-[#94A3B8]">{row.overrideCount} override(s)</p>
                    </td>
                    <td className={tdCls}>{row.badge?.name ?? "—"}</td>
                    <td className={tdCls}>{SOURCE_LABEL[row.source] ?? row.source}</td>
                    <td className={`${tdCls} text-right font-semibold text-[#0b1c30] tabular-nums`}>{fmtPercent(row.effectiveRate)}</td>
                    <td className={`${tdCls} text-right`}>
                      <button
                        type="button"
                        onClick={() => setHistoryVendor(row.id)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
                      >
                        <History size={12} /> View
                      </button>
                    </td>
                  </tr>
                ))}
                {!vendors.isLoading && (vendors.data?.rows ?? []).length === 0 && (
                  <tr>
                    <td colSpan={5} className={`${tdCls} py-8 text-center text-[#64748B]`}>
                      No vendors match.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <footer className="flex items-center justify-between border-t border-[#F1F5F9] px-3 py-2 text-[11px] text-[#64748B]">
            <span className="tabular-nums">
              Page {page} of {Math.max(vendors.data?.pages ?? 0, 1)}
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Prev
              </Button>
              <Button size="sm" variant="secondary" disabled={page >= (vendors.data?.pages ?? 1)} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </footer>
        </Card>

        <Card title="Recent rate changes" flush>
          <ul className="divide-y divide-[#F1F5F9] px-4">
            {(data.recentChanges ?? []).map((change: any) => {
              const delta = fmtDelta(change.delta);
              return (
                <li key={change.id} className="py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#565e74]">{scopeLabel(change.scope)}</span>
                    <span className={`text-[12px] font-semibold tabular-nums ${delta.tone}`}>{delta.text}</span>
                  </div>
                  <p className="mt-0.5 text-[13px] text-[#334155] tabular-nums">
                    {fmtPercent(change.oldRate)} → <span className="font-semibold text-[#0b1c30]">{fmtPercent(change.newRate)}</span>
                  </p>
                  <p className="text-[10px] text-[#94A3B8]">
                    {fmtDateTime(change.createdAt)} · {change.source}
                  </p>
                </li>
              );
            })}
            {(data.recentChanges ?? []).length === 0 && (
              <li className="py-8 text-center text-[12px] text-[#64748B]">No rate changes yet.</li>
            )}
          </ul>
        </Card>
      </div>

      {historyVendor && (
        <RateHistoryDrawer title="Vendor rate history" vendorId={historyVendor} onClose={() => setHistoryVendor(null)} />
      )}
    </div>
  );
}
