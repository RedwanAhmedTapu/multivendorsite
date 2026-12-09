"use client";

// Transactions — ledger view over /admin/payouts/items.
// Filters (search, status, paid-date range, page size), pagination and the
// client-side CSV export of the current page are preserved; no status change
// or payment action is wired. Columns the ledger does not track (order gross,
// fee/AIT debits, gateway fee) render as "Not tracked" rather than zero.

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  Info,
  ReceiptText,
  Store,
} from "lucide-react";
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
  KeyValue,
  MethodIcon,
  PageHeader,
  Pager,
  SearchBox,
  Skeleton,
  StatCard,
  StatusChip,
  Unavailable,
  dateText,
  dateTimeText,
  inputCls,
  money,
  prettyStatus,
  taka,
  INSTRUMENT_LABEL,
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
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [detail, setDetail] = useState<Item | null>(null);

  const { data: listRes, isFetching, isLoading } = usePayoutItemsQuery({
    status: status || undefined,
    search: query.trim() || undefined,
    from: from || undefined,
    to: to || undefined,
    page,
    pageSize,
  });

  // One cheap count query per status keeps the KPI cards honest without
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

  const changeStatus = (key: string) => {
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
        badge={<Badge tone="slate">{counts.all} entries</Badge>}
        actions={
          <Button variant="secondary" onClick={exportCsv} disabled={!rows.length}>
            <Download className="h-3.5 w-3.5" aria-hidden /> Export page CSV
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Ledger entries" value={counts.all} hint="All recorded payout items" icon={<ReceiptText />} accent="indigo" />
        <StatCard label="Paid" value={counts.paid} hint="Transfers confirmed" icon={<CheckCircle2 />} accent="green" />
        <StatCard label="Pending / approved" value={counts.pending} hint="Not yet settled" icon={<Clock />} accent="amber" />
        <StatCard label="Failed / reversed" value={counts.failed + counts.reversed} hint="Exception entries" icon={<AlertTriangle />} accent="rose" />
      </div>

      <Card className="mt-4" flush>
        <div className="px-3 pt-3 sm:px-4 sm:pt-4">
          <div className="mb-3 flex flex-wrap items-center gap-2 border-b border-[#EFF4F9] pb-3 md:flex-nowrap">
            <SearchBox
              value={query}
              onChange={(v) => { setQuery(v); setPage(1); }}
              placeholder="Search account / reference"
              className="w-full min-w-[180px] flex-1 sm:max-w-[300px]"
            />
            <select
              className={inputCls + " w-[148px]! shrink-0"}
              value={status}
              onChange={(e) => changeStatus(e.target.value)}
              aria-label="Filter by status"
            >
              {STATUS_FILTERS.map((s) => (
                <option key={s.value || "all"} value={s.value}>{s.label}</option>
              ))}
            </select>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#8AA0B2]">Paid</span>
              <input
                type="date"
                className={inputCls + " w-[132px]! shrink-0"}
                value={from}
                max={to || undefined}
                onChange={(e) => { setFrom(e.target.value); setPage(1); }}
                aria-label="Paid from date"
                title="Paid from"
              />
              <span className="text-[11px] text-[#8AA0B2]" aria-hidden>–</span>
              <input
                type="date"
                className={inputCls + " w-[132px]! shrink-0"}
                value={to}
                min={from || undefined}
                onChange={(e) => { setTo(e.target.value); setPage(1); }}
                aria-label="Paid to date"
                title="Paid to"
              />
            </div>
            <select
              className={inputCls + " w-[112px]! shrink-0"}
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
              aria-label="Rows per page"
            >
              {PAGE_SIZES.map((n) => <option key={n} value={n}>{n} / page</option>)}
            </select>
          </div>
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
                    <tr
                      key={r.id}
                      onClick={(e) => {
                        if ((e.target as HTMLElement).closest("button, a, input, select, textarea")) return;
                        setDetail(r);
                      }}
                      className="cursor-pointer border-t border-[#EFF4F9] hover:bg-[#F6F9FC]"
                    >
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

const STATUS_TONE: Record<string, string> = {
  PAID: "border-[#A7E3C7] bg-[#E9F8F0] text-[#12805A]",
  FAILED: "border-[#F2C4C4] bg-[#FDECEC] text-[#C03B3B]",
  REVERSED: "border-[#E2EAF1] bg-[#EFF4F9] text-[#4A6478]",
  HELD: "border-[#F6DFAF] bg-[#FFF6E5] text-[#9A6A0F]",
  APPROVED: "border-border-strong bg-primary-tint text-primary",
};

function TransactionDrawer({ item, onClose }: { item: Item | null; onClose: () => void }) {
  const { data: proofsRes, isFetching } = usePayoutItemProofsQuery(item?.id ?? "", { skip: !item });
  const proofs = proofsRes?.data ?? [];
  if (!item) return null;

  const paid = item.status === "PAID";
  const negative = item.status === "REVERSED" || item.status === "FAILED";
  const tone = STATUS_TONE[item.status] ?? "border-[#E2EAF1] bg-[#F6F9FC] text-[#4A6478]";

  const timeline = [
    { label: "Recorded", at: item.createdAt, done: true },
    { label: "Payout scheduled", at: item.batch?.scheduledFor ?? null, done: Boolean(item.batch) },
    { label: paid ? "Paid" : item.status === "FAILED" ? "Failed" : "Settled", at: item.paidAt, done: paid || item.status === "FAILED" || item.status === "REVERSED" },
  ];

  return (
    <Drawer
      open={!!item}
      onClose={onClose}
      title={`TXN-${item.id.slice(-8).toUpperCase()}`}
      subtitle={`${item.vendor?.storeName ?? item.vendorId} · ${dateTimeText(item.createdAt)}`}
      width="md"
    >
      {/* Restrained colored header band */}
      <div className={"-mx-4 -mt-3.5 mb-3 border-b px-4 pb-4 pt-3 " + tone.split(" ").slice(0, 2).join(" ")}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <StatusChip kind="item" status={item.status} dot />
              {item.paidWithoutProof ? <Badge tone="amber">No proof</Badge> : null}
            </div>
            <p className="mt-2 text-[10px] font-semibold uppercase tracking-[0.08em] opacity-80">Net amount</p>
            <p className={"text-[26px] font-bold leading-8 tabular-nums " + (paid ? "text-[#12805A]" : negative ? "text-[#C03B3B]" : "text-[#172B3A]")}>
              {paid ? "+" : negative ? "−" : ""}{taka(item.amount)}
            </p>
            <p className="mt-0.5 text-[11px] opacity-75">{item.method ? INSTRUMENT_LABEL[item.method] ?? item.method : "Method not recorded"}{item.paidAt ? ` · paid ${dateText(item.paidAt)}` : ""}</p>
          </div>
          <Avatar name={item.vendor?.storeName ?? "Vendor"} />
        </div>
      </div>

      <section className="mb-3 rounded-lg border border-[#EFF4F9] bg-[#F6F9FC] p-3">
        <div className="flex items-center gap-2 text-[12px] font-semibold text-[#172B3A]">
          <Store className="h-3.5 w-3.5 text-primary" aria-hidden /> Vendor
        </div>
        <p className="mt-1.5 text-[13px] font-medium text-[#172B3A]">{item.vendor?.storeName ?? "Vendor"}</p>
        <p className="font-mono text-[11px] text-[#8AA0B2]">{item.vendorId}</p>
        <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-[#E2EAF1] pt-2.5">
          <KeyValue label="Entry type">{paid ? "Disbursement" : negative ? "Reversal" : prettyStatus(item.status)}</KeyValue>
          <KeyValue label="Channel">{item.method ? <MethodIcon method={item.method} /> : <Unavailable />}</KeyValue>
          <KeyValue label="Reference" mono>{item.reference ?? <Unavailable />}</KeyValue>
          <KeyValue label="Voucher" mono>{item.voucherId ?? <Unavailable />}</KeyValue>
        </dl>
      </section>

      <section className="mb-3">
        <h4 className="text-[12px] font-semibold text-[#172B3A]">Amounts</h4>
        <dl className="mt-1 divide-y divide-[#EFF4F9] rounded-lg border border-[#EFF4F9]">
          <KeyValue label="Order gross"><Unavailable /></KeyValue>
          <KeyValue label="Commission + AIT"><Unavailable /></KeyValue>
          <KeyValue label="Net transferred">{money(item.amount)} BDT</KeyValue>
          <KeyValue label="Gateway fee"><Unavailable /></KeyValue>
        </dl>
        <p className="mt-1 text-[11px] leading-4 text-[#8AA0B2]">
          A manual payout records a single net transfer line; commission, withholding and gateway-fee breakdowns are not part of the payout ledger.
        </p>
      </section>

      <section className="mb-3">
        <h4 className="text-[12px] font-semibold text-[#172B3A]">Timeline</h4>
        <ol className="mt-1.5 space-y-2">
          {timeline.map((t, i) => (
            <li key={t.label} className="flex items-center gap-2.5">
              <span className={"grid h-5 w-5 shrink-0 place-items-center rounded-full border " + (t.done ? "border-[#A7E3C7] bg-[#E9F8F0] text-[#12805A]" : "border-[#E2EAF1] bg-white text-[#8AA0B2]")}>
                {t.done ? <CheckCircle2 className="h-3 w-3" aria-hidden /> : <span className="h-1.5 w-1.5 rounded-full bg-[#C9D6E2]" />}
              </span>
              <span className={"text-[12px] " + (t.done ? "font-medium text-[#172B3A]" : "text-[#8AA0B2]")}>{t.label}</span>
              {t.at ? <span className="ml-auto text-[11px] tabular-nums text-[#647789]">{dateText(t.at)}</span> : null}
            </li>
          ))}
        </ol>
      </section>

      <section className="mb-3">
        <div className="flex items-center justify-between">
          <h4 className="text-[12px] font-semibold text-[#172B3A]">Transfer details</h4>
          {item.batch ? (
            <Link
              href={`/admin-dashboard/payouts?tab=batches`}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary-hover hover:underline"
            >
              Open batches <ExternalLink className="h-3 w-3" aria-hidden />
            </Link>
          ) : null}
        </div>
        <dl className="mt-1 divide-y divide-[#EFF4F9]">
          <KeyValue label="Method">{item.method ? <MethodIcon method={item.method} /> : <Unavailable />}</KeyValue>
          <KeyValue label="Reference" mono>{item.reference ?? <Unavailable />}</KeyValue>
          <KeyValue label="Batch" mono>{item.batch?.batchNumber ?? item.batchId}</KeyValue>
          <KeyValue label="Held reason">{item.heldReason ?? "—"}</KeyValue>
          <KeyValue label="Paid without proof">{item.paidWithoutProof ? (item.paidWithoutProofReason ?? "Yes") : "No"}</KeyValue>
        </dl>
      </section>

      <section>
        <h4 className="text-[12px] font-semibold text-[#172B3A]">Proofs ({proofs.length})</h4>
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
