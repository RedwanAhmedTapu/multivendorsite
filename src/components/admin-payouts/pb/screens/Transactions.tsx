"use client";

// Stage 2 Transactions — read-only ledger view over /admin/payouts/items.
// Filters, pagination and the client-side CSV export of the current page are
// preserved; no status change or payment action is wired. Columns the ledger
// does not track (order gross, fee/AIT debits, gateway fee) render as
// "Not tracked" rather than zero.

import { useMemo, useState } from "react";
import Link from "next/link";
import { Download, ExternalLink, Eye, Info, ReceiptText } from "lucide-react";
import { downloadBlob } from "@/lib/billing/format";
import {
  usePayoutItemProofsQuery,
  usePayoutItemsQuery,
} from "@/features/billingApi";
import {
  Avatar,
  Badge,
  Button,
  Card,
  Dot,
  Drawer,
  EmptyState,
  FilterBar,
  KeyValue,
  MiniStat,
  MethodIcon,
  PageHeader,
  Pager,
  PillTabs,
  SearchBox,
  Skeleton,
  StatusChip,
  Unavailable,
  dateText,
  dateTimeText,
  inputCls,
  money,
  prettyStatus,
  taka,
} from "@/components/admin-payouts/pb/atoms";

const PAGE_SIZES = [8, 20, 50, 100];

const STATUS_FILTERS = [
  { value: "", label: "All statuses" },
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "HELD", label: "Held" },
  { value: "PAID", label: "Paid / settled" },
  { value: "FAILED", label: "Failed" },
  { value: "REVERSED", label: "Reversed" },
  { value: "CANCELLED", label: "Cancelled" },
];

type Item = {
  id: string;
  batchId: string;
  vendorId: string;
  amount: string;
  status: string;
  method: string | null;
  reference: string | null;
  voucherId: string | null;
  paidAt: string | null;
  heldReason: string | null;
  createdAt: string;
  updatedAt: string;
  paidWithoutProof?: boolean;
  paidWithoutProofReason?: string | null;
  vendor?: { id: string; storeName: string };
  batch?: { id: string; batchNumber: string; status: string; scheduledFor: string };
};

export function TransactionsScreen() {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [detail, setDetail] = useState<Item | null>(null);

  const { data: listRes, isFetching, isLoading } = usePayoutItemsQuery({
    status: status || undefined,
    search: query.trim() || undefined,
    page,
    pageSize,
  });

  // One cheap count query per status keeps the filter tabs honest without
  // fetching the rows themselves.
  const { data: allCount } = usePayoutItemsQuery({ pageSize: 1 });
  const { data: paidCount } = usePayoutItemsQuery({ status: "PAID", pageSize: 1 });
  const { data: pendingCount } = usePayoutItemsQuery({ status: "PENDING", pageSize: 1 });
  const { data: failedCount } = usePayoutItemsQuery({ status: "FAILED", pageSize: 1 });
  const { data: reversedCount } = usePayoutItemsQuery({ status: "REVERSED", pageSize: 1 });

  const rows = (listRes?.data?.items ?? []) as Item[];
  const total = listRes?.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));

  const counts = {
    all: allCount?.data?.total ?? 0,
    paid: paidCount?.data?.total ?? 0,
    pending: pendingCount?.data?.total ?? 0,
    failed: failedCount?.data?.total ?? 0,
    reversed: reversedCount?.data?.total ?? 0,
  };

  const tabs = useMemo(
    () => [
      { key: "", label: "All", count: counts.all },
      { key: "PAID", label: "Paid", count: counts.paid },
      { key: "PENDING", label: "Pending", count: counts.pending },
      { key: "FAILED", label: "Failed", count: counts.failed },
      { key: "REVERSED", label: "Reversed", count: counts.reversed },
    ],
    [counts.all, counts.paid, counts.pending, counts.failed, counts.reversed],
  );

  const range = useMemo(() => {
    if (!rows.length) return "No rows on this page";
    const times = rows.map((r) => new Date(r.createdAt).getTime()).filter(Number.isFinite);
    if (!times.length) return "—";
    return `${dateText(new Date(Math.min(...times)).toISOString())} – ${dateText(new Date(Math.max(...times)).toISOString())}`;
  }, [rows]);

  const changeTab = (key: string) => {
    setStatus(key);
    setPage(1);
  };

  const exportCsv = () => {
    const head = ["Txn", "Created", "Vendor", "Vendor ID", "Status", "Amount", "Method", "Reference", "Voucher", "Batch", "Paid at"];
    const lines = rows.map((r) => [
      `TXN-${r.id.slice(-8).toUpperCase()}`,
      r.createdAt,
      r.vendor?.storeName ?? r.vendorId,
      r.vendorId,
      r.status,
      r.amount,
      r.method ?? "",
      r.reference ?? "",
      r.voucherId ?? "",
      r.batch?.batchNumber ?? "",
      r.paidAt ?? "",
    ]);
    const csv = [head, ...lines]
      .map((line) => line.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\r\n");
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), "payout-ledger.csv");
  };

  return (
    <>
      <PageHeader
        title="Transactions"
        subtitle="Every recorded marketplace payout item — its batch, status, destination account and reference. Gross, commission, AIT and gateway-fee splits are not recorded against a manual transfer."
        badge={<Badge tone="slate">{counts.all} entries</Badge>}
        actions={
          <Button variant="secondary" onClick={exportCsv} disabled={!rows.length}>
            <Download className="h-3.5 w-3.5" aria-hidden /> Export page CSV
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MiniStat label="Ledger entries" value={String(counts.all)} hint="All recorded payout items" />
        <MiniStat label="Paid" value={String(counts.paid)} hint="Transfers confirmed" />
        <MiniStat label="Pending / approved" value={String(counts.pending)} hint="Not yet settled" />
        <MiniStat label="Failed / reversed" value={String(counts.failed + counts.reversed)} hint="Exception entries" />
      </div>

      <Card className="mt-4" flush>
        <div className="p-3 pb-0 sm:p-4 sm:pb-0">
          <FilterBar
            right={
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E2EAF1] bg-[#F6F9FC] px-2 py-1 text-[11px] tabular-nums text-[#647789]">
                <ReceiptText className="h-3.5 w-3.5" aria-hidden /> {range}
              </span>
            }
          >
            <SearchBox value={query} onChange={(v) => { setQuery(v); setPage(1); }} placeholder="Search reference or account" className="w-full sm:w-60" />
            <select
              className={inputCls + " w-auto"}
              value={status}
              onChange={(e) => changeTab(e.target.value)}
              aria-label="Filter by status"
            >
              {STATUS_FILTERS.map((s) => (
                <option key={s.value || "all"} value={s.value}>{s.label}</option>
              ))}
            </select>
            <select
              className={inputCls + " w-auto"}
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
              aria-label="Rows per page"
            >
              {PAGE_SIZES.map((n) => <option key={n} value={n}>{n} / page</option>)}
            </select>
            <PillTabs options={tabs} value={status} onChange={changeTab} />
          </FilterBar>
        </div>

        {isLoading ? (
          <div className="p-4"><Skeleton rows={7} /></div>
        ) : rows.length === 0 ? (
          <div className="p-4"><EmptyState title="No ledger entries match this view" body="Clear the search or pick a different status filter." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1080px] text-left text-[13px]">
              <thead>
                <tr className="bg-[#F6F9FC] text-[11px] uppercase tracking-[0.06em] text-[#647789]">
                  <th className="h-9 px-3 font-semibold">Txn / created</th>
                  <th className="h-9 px-3 font-semibold">Vendor</th>
                  <th className="h-9 px-3 font-semibold">Entry type</th>
                  <th className="h-9 px-3 font-semibold">Channel / destination</th>
                  <th className="h-9 px-3 text-right font-semibold">Order gross</th>
                  <th className="h-9 px-3 text-right font-semibold">Fee + AIT</th>
                  <th className="h-9 px-3 text-right font-semibold">Net amount</th>
                  <th className="h-9 px-3 text-right font-semibold">GW fee</th>
                  <th className="h-9 px-3 font-semibold">Status</th>
                  <th className="h-9 px-3 text-right font-semibold">View</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const paid = r.status === "PAID";
                  const negative = r.status === "REVERSED" || r.status === "FAILED";
                  return (
                    <tr key={r.id} className="border-t border-[#EFF4F9] hover:bg-[#F6F9FC]">
                      <td className="px-3 py-2">
                        <div className="font-mono text-[11px] font-semibold text-[#172B3A]">TXN-{r.id.slice(-8).toUpperCase()}</div>
                        <div className="text-[10px] text-[#8AA0B2]">{dateTimeText(r.createdAt)}</div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <Avatar name={r.vendor?.storeName ?? "Vendor"} />
                          <div className="min-w-0">
                            <div className="truncate font-medium text-[#172B3A]">{r.vendor?.storeName ?? "Vendor"}</div>
                            <div className="font-mono text-[10px] text-[#8AA0B2]">#{r.vendorId.slice(0, 8).toUpperCase()}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <Badge tone={paid ? "green" : negative ? "red" : r.status === "HELD" ? "amber" : "slate"} dot>
                          {paid ? "Disbursement" : negative ? "Reversal" : prettyStatus(r.status)}
                        </Badge>
                      </td>
                      <td className="px-3 py-2">
                        {r.method ? (
                          <div>
                            <MethodIcon method={r.method} />
                            <div className="mt-0.5 text-[10px] text-[#8AA0B2]">
                              {r.reference ? <span className="font-mono">Ref {r.reference}</span> : "Reference not recorded"}
                            </div>
                          </div>
                        ) : (
                          <Unavailable hint="This item was created before an account snapshot was stored; open the batch detail to check." />
                        )}
                      </td>
                      <td className="px-3 py-2 text-right"><Unavailable /></td>
                      <td className="px-3 py-2 text-right"><Unavailable /></td>
                      <td className="px-3 py-2 text-right">
                        <span className={"font-semibold tabular-nums " + (paid ? "text-[#12805A]" : negative ? "text-[#DC5252]" : "text-[#172B3A]")}>
                          {paid ? "+" : negative ? "−" : ""}{money(r.amount)}
                        </span>
                        <span className="block text-[10px] text-[#8AA0B2]">BDT</span>
                      </td>
                      <td className="px-3 py-2 text-right"><Unavailable /></td>
                      <td className="px-3 py-2"><StatusChip kind="item" status={r.status} dot /></td>
                      <td className="px-3 py-2 text-right">
                        <Button size="sm" variant="secondary" onClick={() => setDetail(r)} aria-label={`Open transaction ${r.id.slice(-8)}`}>
                          <Eye className="h-3.5 w-3.5" aria-hidden /> Open
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="px-3 pb-3 sm:px-4 sm:pb-4">
          <Pager page={Math.min(page, pages)} pages={pages} onPage={setPage} total={total} pageSize={pageSize} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFF4F9] px-4 py-2.5 text-[11px] text-[#647789]">
          <span className="inline-flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5" aria-hidden /> Read-only ledger. No status change or payment action is wired in this stage.
          </span>
          {isFetching ? <span className="inline-flex items-center gap-1.5"><Dot tone="indigo" /> Refreshing…</span> : null}
        </div>
      </Card>

      <TransactionDrawer item={detail} onClose={() => setDetail(null)} />
    </>
  );
}

function TransactionDrawer({ item, onClose }: { item: Item | null; onClose: () => void }) {
  const { data: proofsRes, isFetching } = usePayoutItemProofsQuery(item?.id ?? "", { skip: !item });
  const proofs = proofsRes?.data ?? [];
  if (!item) return null;

  return (
    <Drawer
      open={!!item}
      onClose={onClose}
      title={`TXN-${item.id.slice(-8).toUpperCase()}`}
      subtitle={`${item.vendor?.storeName ?? item.vendorId} · ${dateTimeText(item.createdAt)}`}
      width="md"
    >
      <div className="grid grid-cols-2 gap-2">
        <MiniStat label="Amount" value={taka(item.amount)} hint="BDT" />
        <MiniStat label="Status" value={<StatusChip kind="item" status={item.status} dot />} />
        <MiniStat label="Paid at" value={item.paidAt ? dateText(item.paidAt) : "Not paid"} />
        <MiniStat label="Batch" value={item.batch?.batchNumber ?? "—"} hint={item.batch ? prettyStatus(item.batch.status) : undefined} />
      </div>

      <section className="mt-3">
        <h4 className="text-[12px] font-semibold text-[#172B3A]">Transfer</h4>
        <dl className="mt-1 divide-y divide-[#EFF4F9]">
          <KeyValue label="Method">{item.method ? <MethodIcon method={item.method} /> : <Unavailable />}</KeyValue>
          <KeyValue label="Reference" mono>{item.reference ?? <Unavailable />}</KeyValue>
          <KeyValue label="Voucher" mono>{item.voucherId ?? <Unavailable />}</KeyValue>
          <KeyValue label="Batch" mono>{item.batch?.batchNumber ?? item.batchId}</KeyValue>
          <KeyValue label="Held reason">{item.heldReason ?? "—"}</KeyValue>
          <KeyValue label="Paid without proof">{item.paidWithoutProof ? (item.paidWithoutProofReason ?? "Yes") : "No"}</KeyValue>
        </dl>
      </section>

      <section className="mt-3">
        <h4 className="text-[12px] font-semibold text-[#172B3A]">Ledger splits</h4>
        <dl className="mt-1 divide-y divide-[#EFF4F9]">
          <KeyValue label="Order gross"><Unavailable /></KeyValue>
          <KeyValue label="Commission + AIT"><Unavailable /></KeyValue>
          <KeyValue label="Gateway fee"><Unavailable /></KeyValue>
        </dl>
        <p className="mt-1 text-[11px] leading-4 text-[#8AA0B2]">
          A manual payout records a single net transfer line; commission, withholding and gateway-fee breakdowns are not part of the payout ledger.
        </p>
      </section>

      <section className="mt-3">
        <div className="flex items-center justify-between">
          <h4 className="text-[12px] font-semibold text-[#172B3A]">Proofs ({proofs.length})</h4>
          {item.batch ? (
            <Link
              href={`/admin-dashboard/payouts?tab=batches`}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary-hover hover:underline"
            >
              Open batches <ExternalLink className="h-3 w-3" aria-hidden />
            </Link>
          ) : null}
        </div>
        {isFetching ? (
          <div className="mt-1"><Skeleton rows={2} /></div>
        ) : proofs.length === 0 ? (
          <p className="mt-1 text-[11px] text-[#8AA0B2]">No proof files recorded for this item.</p>
        ) : (
          <ul className="mt-1 divide-y divide-[#EFF4F9]">
            {proofs.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 py-1.5">
                <div className="min-w-0">
                  <div className="font-mono text-[11px] text-[#172B3A]">{p.trxId ?? p.type}</div>
                  <div className="truncate text-[10px] text-[#8AA0B2]">
                    {p.note ?? p.mimeType ?? "Proof"} · {p.uploadedAt ? dateTimeText(p.uploadedAt) : "—"}
                  </div>
                </div>
                <Badge tone={p.hasFile ? "green" : "slate"} dot>{p.hasFile ? "File" : "No file"}</Badge>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-3 rounded-md border border-border-strong bg-primary-tint px-2.5 py-2 text-[11px] text-primary">
        Read-only detail. Retrying, reversing or marking a transfer paid is out of scope for this stage.
      </div>
    </Drawer>
  );
}
