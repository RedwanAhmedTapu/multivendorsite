"use client";

// Stage 2 Batches — read-only list + inspection drawer. No create, submit,
// approve, export, cancel or reversal action is exposed here.

import { useMemo, useState } from "react";
import { Eye, RefreshCw, ShieldCheck } from "lucide-react";
import {
  usePayoutAuditQuery,
  usePayoutBatchQuery,
  usePayoutBatchesQuery,
  usePayoutOverviewQuery,
  usePayoutPreviewQuery,
  type PayoutBatch,
} from "@/features/billingApi";
import {
  Badge,
  Button,
  Card,
  Drawer,
  EmptyState,
  FilterBar,
  KeyValue,
  MiniStat,
  PageHeader,
  PillTabs,
  SearchBox,
  Skeleton,
  StatusChip,
  SubHead,
  Unavailable,
  dateText,
  dateTimeText,
  money,
  statusMeta,
  taka,
} from "@/components/admin-payouts/pb/atoms";

const PROCESSING = ["PENDING_APPROVAL", "APPROVED", "EXPORTED"];
const COMPLETED = ["PAID", "PARTIALLY_PAID"];
const DRAFTS = ["DRAFT"];

type Tab = "all" | "processing" | "completed" | "exceptions" | "drafts";

export function BatchesScreen() {
  const { data: batchesRes, refetch, isFetching, isLoading } = usePayoutBatchesQuery({ pageSize: 100 });
  const { data: overviewRes } = usePayoutOverviewQuery();
  const { data: previewRes } = usePayoutPreviewQuery({ onlyDue: true });
  const rows = batchesRes?.data?.rows ?? [];
  const overview = overviewRes?.data;
  const preview = previewRes?.data;

  const [tab, setTab] = useState<Tab>("all");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((b) => {
      if (q && !b.batchNumber.toLowerCase().includes(q) && !(b.periodKey ?? "").toLowerCase().includes(q)) return false;
      if (tab === "processing") return PROCESSING.includes(b.status);
      if (tab === "completed") return COMPLETED.includes(b.status);
      if (tab === "exceptions") return b.status === "FAILED";
      if (tab === "drafts") return DRAFTS.includes(b.status);
      return true;
    });
  }, [rows, tab, query]);

  const sum = (statuses: string[]) => rows.filter((b) => statuses.includes(b.status)).reduce((s, b) => s + Number(b.totalAmount), 0);
  const count = (statuses: string[]) => rows.filter((b) => statuses.includes(b.status)).length;
  const inFlight = rows.filter((b) => PROCESSING.includes(b.status));

  const tabs = [
    { key: "all", label: "All", count: rows.length },
    { key: "processing", label: "Processing", count: count(PROCESSING) },
    { key: "completed", label: "Completed", count: count(COMPLETED) },
    { key: "exceptions", label: "Exceptions", count: count(["FAILED"]) },
    { key: "drafts", label: "Drafts", count: count(DRAFTS) },
  ];

  return (
    <>
      <PageHeader
        title="Payout batches"
        actions={
          <Button variant="secondary" onClick={() => refetch()} loading={isFetching}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Refresh
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MiniStat label="Paid out" value={money(sum(COMPLETED))} hint={`${count(COMPLETED)} completed batches`} />
        <MiniStat label="In clearing" value={money(sum(PROCESSING))} hint={`${inFlight.reduce((s, b) => s + b.vendorCount, 0)} vendors queued`} />
        <MiniStat label="Exceptions" value={money(sum(["FAILED"]))} hint={`${count(["FAILED"])} failed batch${count(["FAILED"]) === 1 ? "" : "es"}`} />
        <MiniStat label="Next auto-batch" value={dateText(overview?.nextPayoutDate)} hint={`Est. ${money(preview?.totals.payableNow)} across ${preview?.totals.payableVendors ?? 0} vendors`} />
      </div>

      <Card className="mt-4" flush>
        <div className="p-3 pb-0 sm:p-4 sm:pb-0">
          <FilterBar
            right={<span className="text-[11px] text-[#647789]">{filtered.length} of {rows.length} batches</span>}
          >
            <SearchBox value={query} onChange={setQuery} placeholder="Search batch ID or period key" className="w-full sm:w-72" />
            <PillTabs options={tabs} value={tab} onChange={(k) => setTab(k as Tab)} />
          </FilterBar>
        </div>

        {isLoading ? (
          <div className="p-4"><Skeleton rows={7} /></div>
        ) : filtered.length === 0 ? (
          <div className="p-4"><EmptyState title="No batches match this view" body="Adjust the filter or search term. Batches are created outside this UI stage." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] text-left text-[13px]">
              <thead>
                <tr className="bg-[#F6F9FC] text-[11px] uppercase tracking-[0.06em] text-[#647789]">
                  <th className="h-9 px-2 font-semibold">Batch / period</th>
                  <th className="h-9 px-2 font-semibold">Scheduled</th>
                  <th className="h-9 px-2 text-right font-semibold">Vendors</th>
                  <th className="h-9 px-2 text-right font-semibold">Total</th>
                  <th className="h-9 px-2 font-semibold">Created by</th>
                  <th className="h-9 px-2 font-semibold">Approved by</th>
                  <th className="h-9 px-2 font-semibold">Status</th>
                  <th className="h-9 px-2 text-right font-semibold">Inspect</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((b) => (
                  <tr
                    key={b.id}
                    onClick={() => setOpenId(b.id)}
                    className={"cursor-pointer border-t border-[#EFF4F9] hover:bg-[#F6F9FC] " + (b.status === "FAILED" ? "bg-[#FDECEC]/40" : "")}
                  >
                    <td className="px-2 py-2">
                      <div className="font-semibold text-[#172B3A]">{b.batchNumber}</div>
                      <div className="font-mono text-[10px] text-[#8AA0B2]">{b.periodKey ?? b.id.slice(0, 10)} · {b.systemCreated ? "auto" : "manual"}</div>
                    </td>
                    <td className="px-2 py-2 text-[12px] text-[#41566E]">{dateText(b.scheduledFor)}</td>
                    <td className="px-2 py-2 text-right tabular-nums text-[#172B3A]">{b.vendorCount}</td>
                    <td className="px-2 py-2 text-right font-semibold tabular-nums text-[#172B3A]">{money(b.totalAmount)}</td>
                    <td className="px-2 py-2"><span className="font-mono text-[11px] text-[#647789]" title={b.createdById ?? undefined}>{b.createdById ? `…${b.createdById.slice(-6)}` : "—"}</span></td>
                    <td className="px-2 py-2"><span className="font-mono text-[11px] text-[#647789]" title={b.approvedById ?? undefined}>{b.approvedById ? `…${b.approvedById.slice(-6)}` : "—"}</span></td>
                    <td className="px-2 py-2"><StatusChip kind="batch" status={b.status} dot /></td>
                    <td className="px-2 py-2 text-right">
                      <Button size="sm" variant="secondary" onClick={() => setOpenId(b.id)}>
                        <Eye className="h-3.5 w-3.5" aria-hidden /> View
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="border-t border-[#EFF4F9] px-4 py-2.5 text-[11px] text-[#647789]">
          Created by / approved by are user IDs — display names are not returned by the batch endpoint.
        </div>
      </Card>

      <BatchDrawer id={openId} onClose={() => setOpenId(null)} />
    </>
  );
}

function BatchDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { data: detailRes, isFetching } = usePayoutBatchQuery(id ?? "", { skip: !id });
  const { data: auditRes, isFetching: auditLoading } = usePayoutAuditQuery(
    { entity: "PayoutBatch", entityId: id ?? "" },
    { skip: !id },
  );
  const batch: PayoutBatch | null = detailRes?.data ?? null;
  const audit = auditRes?.data ?? [];
  if (!id) return null;

  const items = batch?.items ?? [];
  const paid = items.filter((i) => i.status === "PAID");
  const paidAmount = paid.reduce((s, i) => s + Number(i.amount), 0);
  const progress = items.length ? Math.round((paid.length / items.length) * 100) : 0;

  return (
    <Drawer
      open={!!id}
      onClose={onClose}
      width="lg"
      title={batch?.batchNumber ?? "Batch"}
      subtitle={batch ? `${statusMeta("batch", batch.status).label} · ${dateText(batch.scheduledFor)} · ${batch.vendorCount} vendors` : "Loading batch…"}
    >
      {isFetching && !batch ? (
        <Skeleton rows={8} />
      ) : !batch ? (
        <EmptyState title="Batch not found" body="The batch could not be loaded." />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <MiniStat label="Total" value={money(batch.totalAmount)} />
            <MiniStat label="Vendors" value={batch.vendorCount} hint={`${items.length} line items`} />
            <MiniStat label="Paid" value={money(paidAmount)} hint={`${paid.length}/${items.length} items`} />
            <MiniStat label="Progress" value={`${progress}%`} hint="Items marked paid" />
          </div>

          <section className="mt-3">
            <SubHead>Batch summary</SubHead>
            <dl className="divide-y divide-[#EFF4F9]">
              <KeyValue label="Status"><StatusChip kind="batch" status={batch.status} dot /></KeyValue>
              <KeyValue label="Cycle">{batch.cycle ?? "—"}</KeyValue>
              <KeyValue label="Period">{batch.periodKey ?? "—"}</KeyValue>
              <KeyValue label="Scheduled for">{dateText(batch.scheduledFor)}</KeyValue>
              <KeyValue label="Created">{dateTimeText(batch.createdAt)}</KeyValue>
              <KeyValue label="System created">{batch.systemCreated ? "Yes (auto)" : "No (manual)"}</KeyValue>
              {batch.failedReason ? <KeyValue label="Failure reason">{batch.failedReason}</KeyValue> : null}
              <KeyValue label="Note">{batch.note ?? "—"}</KeyValue>
            </dl>
          </section>

          <section className="mt-3">
            <SubHead>Lifecycle</SubHead>
            <ol className="space-y-2">
              <Step label="Created" at={batch.createdAt} done />
              <Step label="Pending approval" at={null} done={batch.status !== "DRAFT"} />
              <Step label="Approved" at={batch.approvedAt} done={!!batch.approvedAt} />
              <Step label="Exported" at={batch.exportedAt} done={!!batch.exportedAt} />
              <Step label="Paid" at={paid.length ? paid.map((p) => p.paidAt).filter(Boolean).sort().slice(-1)[0] ?? null : null} done={batch.status === "PAID"} />
            </ol>
          </section>

          <section className="mt-3">
            <SubHead right={<span className="text-[11px] text-[#8AA0B2]">Read-only</span>}>Vendor line items</SubHead>
            {items.length === 0 ? (
              <p className="text-[11px] text-[#8AA0B2]">No line items are attached to this batch.</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-[#EFF4F9]">
                <table className="w-full min-w-[640px] text-left text-[12px]">
                  <thead>
                    <tr className="bg-[#F6F9FC] text-[10px] uppercase tracking-[0.06em] text-[#647789]">
                      <th className="px-2 py-1.5 font-semibold">Vendor</th>
                      <th className="px-2 py-1.5 text-right font-semibold">Amount</th>
                      <th className="px-2 py-1.5 font-semibold">Status</th>
                      <th className="px-2 py-1.5 font-semibold">Account</th>
                      <th className="px-2 py-1.5 font-semibold">Reference</th>
                      <th className="px-2 py-1.5 font-semibold">Paid</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((it) => (
                      <tr key={it.id} className="border-t border-[#EFF4F9]">
                        <td className="px-2 py-1.5">
                          <div className="font-medium text-[#172B3A]">{it.vendor?.storeName ?? it.vendorId.slice(0, 10)}</div>
                          <div className="font-mono text-[10px] text-[#8AA0B2]">#{it.vendorId.slice(0, 8).toUpperCase()}</div>
                        </td>
                        <td className="px-2 py-1.5 text-right font-semibold tabular-nums text-[#172B3A]">{taka(it.amount)}</td>
                        <td className="px-2 py-1.5"><StatusChip kind="item" status={it.status} /></td>
                        <td className="px-2 py-1.5 text-[11px] text-[#647789]">
                          {it.paymentProviderName ?? it.paymentMethod ?? it.method ?? "—"}
                          {it.maskedNumberSnapshot ? <div className="font-mono text-[10px] text-[#8AA0B2]">{it.maskedNumberSnapshot}</div> : null}
                        </td>
                        <td className="px-2 py-1.5 font-mono text-[10px] text-[#647789]">{it.reference ?? "—"}</td>
                        <td className="px-2 py-1.5 text-[11px] text-[#647789]">{it.paidAt ? dateText(it.paidAt) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="mt-3">
            <SubHead>Approval & export history</SubHead>
            <dl className="divide-y divide-[#EFF4F9]">
              <KeyValue label="Created by" mono>{batch.createdById ? `…${batch.createdById.slice(-8)}` : "—"}</KeyValue>
              <KeyValue label="Approved by" mono>{batch.approvedById ? `…${batch.approvedById.slice(-8)}` : "—"}</KeyValue>
              <KeyValue label="Approved at">{batch.approvedAt ? dateTimeText(batch.approvedAt) : "—"}</KeyValue>
              <KeyValue label="Exported by" mono>{batch.exportedById ? `…${batch.exportedById.slice(-8)}` : "—"}</KeyValue>
              <KeyValue label="Exported at">{batch.exportedAt ? dateTimeText(batch.exportedAt) : "Not exported"}</KeyValue>
              <KeyValue label="Export format">{batch.exportFormat ?? "—"}</KeyValue>
              <KeyValue label="Export hash" mono>{batch.exportFileHash ? `${batch.exportFileHash.slice(0, 16)}…` : "—"}</KeyValue>
              <KeyValue label="Snapshot hash" mono>{batch.approvedSnapshotHash ? `${batch.approvedSnapshotHash.slice(0, 16)}…` : "—"}</KeyValue>
              <KeyValue label="Re-export history"><Unavailable label="Not tracked" hint="Only the latest export hash is stored." /></KeyValue>
            </dl>
          </section>

          <section className="mt-3">
            <SubHead right={<ShieldCheck className="h-3.5 w-3.5 text-[#16A36A]" aria-hidden />}>Audit events</SubHead>
            {auditLoading ? (
              <Skeleton rows={3} />
            ) : audit.length === 0 ? (
              <p className="text-[11px] text-[#8AA0B2]">No audit events recorded for this batch.</p>
            ) : (
              <ul className="divide-y divide-[#EFF4F9]">
                {audit.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2 py-1.5">
                    <div className="min-w-0">
                      <div className="truncate text-[12px] font-medium text-[#172B3A]">{a.action.replaceAll("_", " ").toLowerCase()}</div>
                      <div className="text-[10px] text-[#8AA0B2]">{dateTimeText(a.createdAt)}</div>
                    </div>
                    <span className="shrink-0 text-[11px] text-[#647789]">{a.actorName ?? "system"}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="mt-3 rounded-md border border-border-strong bg-primary-tint px-2.5 py-2 text-[11px] text-primary">
            Read-only inspection. Batch creation, approval, export, cancellation and reversal are not available in this stage.
          </div>
        </>
      )}
    </Drawer>
  );
}

function Step({ label, at, done }: { label: string; at: string | null | undefined; done: boolean }) {
  return (
    <li className="flex items-center gap-2.5">
      <span
        className={
          done
            ? "grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#16A36A] text-[10px] font-bold text-white"
            : "grid h-5 w-5 shrink-0 place-items-center rounded-full border border-[#C9D6E2] bg-white text-[10px] font-bold text-[#8AA0B2]"
        }
      >
        {done ? "✓" : ""}
      </span>
      <span className={done ? "text-[12px] font-medium text-[#172B3A]" : "text-[12px] text-[#8AA0B2]"}>{label}</span>
      <span className="ml-auto text-[11px] text-[#647789]">{at ? dateTimeText(at) : done ? "—" : "Pending"}</span>
    </li>
  );
}
