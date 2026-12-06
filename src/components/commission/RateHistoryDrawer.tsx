"use client";

import { useGetRateHistoryQuery } from "@/features/commissionApi";
import { Drawer } from "@/components/payouts/ui";
import { Sk } from "@/components/admin/ui/AdminSkeletons";
import { fmtDateTime, fmtDelta, fmtPercent, scopeLabel } from "./commission-helpers";

type Props = {
  title: string;
  scope?: string;
  categoryId?: string;
  vendorId?: string;
  badgeId?: string;
  onClose: () => void;
};

export default function RateHistoryDrawer({ title, scope, categoryId, vendorId, badgeId, onClose }: Props) {
  const { data, isLoading, isError } = useGetRateHistoryQuery(
    { scope, categoryId, vendorId, badgeId, limit: 50 },
    { skip: !scope && !categoryId && !vendorId && !badgeId },
  );
  const rows = data?.rows ?? [];

  return (
    <Drawer open title={title} subtitle="Append-only rate changes (↑ increase, ↓ decrease)" onClose={onClose} width="sm">
      {isLoading && (
        <ul aria-busy="true" aria-label="Loading history" className="divide-y divide-[#F1F5F9]">
          {Array.from({ length: 6 }).map((_, i) => (
            <li key={i} className="py-3">
              <div className="flex items-center justify-between gap-2">
                <Sk soft className="h-2.5 w-28" />
                <Sk className="h-3 w-12" />
              </div>
              <Sk className="mt-2 h-3.5 w-40" />
              <div className="mt-2 flex gap-2">
                <Sk soft className="h-2 w-24" />
                <Sk soft className="h-2 w-16" />
              </div>
            </li>
          ))}
        </ul>
      )}
      {isError && <p className="py-4 text-[12px] text-[#C03B3B]">Could not load history (is the commission migration applied?).</p>}
      {!isLoading && !isError && rows.length === 0 && <p className="py-4 text-[12px] text-[#64748B]">No rate changes recorded yet.</p>}
      <ul className="divide-y divide-[#F1F5F9]">
        {rows.map((row) => {
          const delta = fmtDelta(row.delta);
          return (
            <li key={row.id} className="py-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#565e74]">{scopeLabel(row.scope)}</span>
                <span className={`text-[12px] font-semibold tabular-nums ${delta.tone}`}>{delta.text}</span>
              </div>
              <div className="mt-1 text-[13px] text-[#0b1c30] tabular-nums">
                {fmtPercent(row.oldRate)} → <span className="font-semibold">{fmtPercent(row.newRate)}</span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-[#94A3B8]">
                <span>{fmtDateTime(row.createdAt)}</span>
                <span>· {row.source}</span>
                {row.batchId && <span className="payout-code">· batch {row.batchId.slice(0, 8)}</span>}
              </div>
              {row.note && <p className="mt-1 text-[11px] text-[#64748B]">{row.note}</p>}
            </li>
          );
        })}
      </ul>
    </Drawer>
  );
}
