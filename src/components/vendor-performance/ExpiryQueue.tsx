// components/vendor-performance/ExpiryQueue.tsx
//
// "KYC queue" tab — every expiry-bearing document's best state per vendor,
// sorted by urgency (expired → expiring soon → unknown → valid). Replaces the
// old missing-expiry-only list; the same Set-expiry dialog is reused.

"use client";

import * as React from "react";
import { ShieldAlert } from "lucide-react";
import {
  Badge,
  Card,
  cx,
  EmptyState,
  FilterBar,
  inputCls,
  Pager,
  tableCls,
  tdCls,
  thCls,
} from "@/components/payouts/ui";
import { useGetVendorPerformanceKycQueueQuery } from "@/features/vendorPerformanceApi";
import type { KycQueueItem } from "./types";
import { apiErrorText, docStateMeta, formatDay, isNum } from "./format";
import { chipTone } from "./Scoreboard";
import { SetExpiryDialog, type ExpiryTarget } from "./shared";

const STATE_FILTERS: { key: string; label: string }[] = [
  { key: "", label: "All states" },
  { key: "EXPIRED", label: "Expired" },
  { key: "EXPIRING_SOON", label: "Expiring soon" },
  { key: "EXPIRY_UNKNOWN", label: "Unknown" },
  { key: "VALID", label: "Valid" },
];

const PAGE_SIZE = 20;

export function ExpiryQueue() {
  const [page, setPage] = React.useState(1);
  const [state, setState] = React.useState("");
  const [expiryTarget, setExpiryTarget] = React.useState<ExpiryTarget | null>(null);

  const query = useGetVendorPerformanceKycQueueQuery({
    page,
    limit: PAGE_SIZE,
    state: state || undefined,
  });

  const items = query.data?.items ?? [];
  const total = query.data?.total ?? 0;

  return (
    <Card flush>
      <FilterBar
        className="px-4 pt-3"
        right={
          query.data ? (
            <span className="text-[11px] text-[#647789]">{total} document{total === 1 ? "" : "s"}</span>
          ) : null
        }
      >
        <select
          className={cx(inputCls, "h-9 w-[150px]")}
          value={state}
          onChange={(event) => {
            setState(event.target.value);
            setPage(1);
          }}
          aria-label="KYC state filter"
        >
          {STATE_FILTERS.map((option) => (
            <option key={option.key} value={option.key}>
              {option.label}
            </option>
          ))}
        </select>
      </FilterBar>

      {query.isLoading ? (
        <div className="space-y-2 px-4 pb-4">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="h-11 animate-pulse rounded bg-[#E4EFF9]" />
          ))}
        </div>
      ) : query.isError ? (
        <div className="px-4 pb-4">
          <EmptyState
            title="Could not load the KYC queue"
            body={apiErrorText(query.error, "The queue request failed.").message}
            action={
              <button
                className="text-[12px] font-semibold text-primary hover:underline"
                onClick={() => query.refetch()}
              >
                Retry
              </button>
            }
          />
        </div>
      ) : items.length === 0 ? (
        <div className="px-4 pb-4">
          <EmptyState
            icon={<ShieldAlert />}
            title={total ? "No documents match this filter" : "KYC queue is clear"}
            body={
              total
                ? "Try a different state filter."
                : "No expiry-bearing documents need attention right now."
            }
          />
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className={tableCls}>
              <thead>
                <tr>
                  <th className={thCls}>Vendor</th>
                  <th className={thCls}>Document</th>
                  <th className={thCls}>State</th>
                  <th className={thCls}>Expires</th>
                  <th className={thCls}>Days left</th>
                  <th className={thCls} aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <QueueRow key={`${item.vendor.id}:${item.document.id}`} item={item} onSetExpiry={setExpiryTarget} />
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-[#EFF4F9] px-4 py-2.5">
            <Pager
              page={query.data?.page ?? page}
              pages={query.data?.totalPages ?? 1}
              onPage={setPage}
              total={total}
              pageSize={PAGE_SIZE}
            />
          </div>
        </>
      )}

      <SetExpiryDialog target={expiryTarget} onClose={() => setExpiryTarget(null)} />
    </Card>
  );
}

function QueueRow({
  item,
  onSetExpiry,
}: {
  item: KycQueueItem;
  onSetExpiry: (target: ExpiryTarget) => void;
}) {
  const meta = docStateMeta(item.state);
  const daysLeft = item.daysLeft;
  const urgent = item.state === "EXPIRED" || item.state === "EXPIRING_SOON";

  return (
    <tr>
      <td className={tdCls}>
        <p className="font-medium text-[#172B3A]">{item.vendor.storeName}</p>
        <p className="text-[11px] text-[#647789]">{item.vendor.status}</p>
      </td>
      <td className={tdCls}>
        <p className="text-[13px] text-[#33475B]">{item.document.typeLabel}</p>
        <p className="text-[10px] uppercase tracking-wide text-[#8AA0B2]">
          {item.document.status}
        </p>
      </td>
      <td className={tdCls}>
        <Badge tone={chipTone(meta.tone)}>{meta.label}</Badge>
      </td>
      <td className={cx(tdCls, "text-[12px]")}>
        {item.document.expiresAt ? formatDay(item.document.expiresAt) : "Not recorded"}
      </td>
      <td className={cx(tdCls, "tabular-nums")}>
        {isNum(daysLeft) ? (
          <Badge tone={urgent ? "red" : daysLeft <= 30 ? "amber" : "slate"}>
            {daysLeft > 0 ? `${daysLeft}d` : daysLeft === 0 ? "today" : `${Math.abs(daysLeft)}d ago`}
          </Badge>
        ) : (
          <span className="text-[#8AA0B2]">—</span>
        )}
      </td>
      <td className={tdCls}>
        <button
          className="rounded-md border border-[#C9D6E2] bg-white px-2 py-1 text-[11px] font-semibold text-[#15324B] hover:bg-[#F6F9FC]"
          onClick={() =>
            onSetExpiry({
              documentId: item.document.id,
              label: `${item.document.typeLabel} — ${item.vendor.storeName}`,
              storeName: item.vendor.storeName,
              expiresAt: item.document.expiresAt,
            })
          }
        >
          Set expiry
        </button>
      </td>
    </tr>
  );
}
