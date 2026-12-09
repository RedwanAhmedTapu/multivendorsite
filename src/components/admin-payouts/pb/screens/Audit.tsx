"use client";

// Stage 2 Audit Log — read-only. Filters and the entity pills are preserved from
// the original section; a read-only drawer exposes the recorded before/after
// snapshot. Nothing here mutates the ledger or the audit trail.

import { useMemo, useState } from "react";
import { Eye, FileText, Info, ScrollText } from "lucide-react";
import { usePayoutAuditQuery } from "@/features/billingApi";
import {
  Badge,
  Button,
  Card,
  Drawer,
  EmptyState,
  FilterBar,
  KeyValue,
  PageHeader,
  PillTabs,
  SearchBox,
  Skeleton,
  dateTimeText,
  prettyStatus,
} from "@/components/admin-payouts/pb/atoms";

type Audit = {
  id: string;
  entity: string;
  entityId: string;
  action: string;
  before: unknown;
  after: unknown;
  actorName: string | null;
  createdAt: string;
};

export function AuditScreen() {
  const { data, isLoading } = usePayoutAuditQuery();
  const rows = (data?.data ?? []) as Audit[];
  const [q, setQ] = useState("");
  const [entity, setEntity] = useState("");
  const [detail, setDetail] = useState<Audit | null>(null);

  const entities = useMemo(() => {
    const m = new Map<string, number>();
    rows.forEach((r) => m.set(r.entity, (m.get(r.entity) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [rows]);

  const visible = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (!entity || r.entity === entity) &&
        (!s || `${r.action} ${r.entity} ${r.entityId} ${r.actorName ?? ""}`.toLowerCase().includes(s)),
    );
  }, [rows, entity, q]);

  const tabs = [{ key: "", label: "All", count: rows.length }, ...entities.map(([e, n]) => ({ key: e, label: e, count: n }))];

  return (
    <>
      <PageHeader
        title="Audit log"
        badge={<Badge tone="slate">{rows.length} entries</Badge>}
      />

      <Card flush>
        <div className="p-3 pb-0 sm:p-4 sm:pb-0">
          <FilterBar
            right={
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E2EAF1] bg-[#F6F9FC] px-2 py-1 text-[11px] text-[#647789]">
                <Info className="h-3.5 w-3.5" aria-hidden /> Append-only
              </span>
            }
          >
            <SearchBox value={q} onChange={setQ} placeholder="Search action, entity or actor" className="w-full sm:w-64" />
            <PillTabs options={tabs} value={entity} onChange={setEntity} />
          </FilterBar>
        </div>

        {isLoading ? (
          <div className="p-4"><Skeleton rows={7} /></div>
        ) : visible.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={<ScrollText />}
              title={q || entity ? "No entry matches those filters" : "No activity yet"}
              body={q || entity ? "Clear the filters to see the full log." : "Payout changes will be recorded here."}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-[13px]">
              <thead>
                <tr className="bg-[#F6F9FC] text-[11px] uppercase tracking-[0.06em] text-[#647789]">
                  <th className="h-9 px-3 font-semibold">When</th>
                  <th className="h-9 px-3 font-semibold">Action</th>
                  <th className="h-9 px-3 font-semibold">Entity</th>
                  <th className="h-9 px-3 font-semibold">Actor</th>
                  <th className="h-9 px-3 text-right font-semibold">View</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr key={r.id} className="border-t border-[#EFF4F9] hover:bg-[#F6F9FC]">
                    <td className="whitespace-nowrap px-3 py-2 text-[#647789]">{dateTimeText(r.createdAt)}</td>
                    <td className="px-3 py-2 font-medium text-[#172B3A]">{prettyStatus(r.action)}</td>
                    <td className="px-3 py-2">
                      <Badge tone="slate">{r.entity}</Badge>
                      <span className="ml-2 font-mono text-[10px] text-[#8AA0B2]">{r.entityId.slice(0, 12)}</span>
                    </td>
                    <td className="px-3 py-2 text-[#41566E]">{r.actorName ?? "System"}</td>
                    <td className="px-3 py-2 text-right">
                      <Button size="sm" variant="secondary" onClick={() => setDetail(r)} aria-label="View audit entry">
                        <Eye className="h-3.5 w-3.5" aria-hidden /> Open
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFF4F9] px-4 py-2.5 text-[11px] text-[#647789]">
          <span className="inline-flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5" aria-hidden /> {visible.length} of {rows.length} entries shown
          </span>
          <span>Read-only append-only trail</span>
        </div>
      </Card>

      <AuditDrawer entry={detail} onClose={() => setDetail(null)} />
    </>
  );
}

function AuditDrawer({ entry, onClose }: { entry: Audit | null; onClose: () => void }) {
  if (!entry) return null;
  return (
    <Drawer
      open={!!entry}
      onClose={onClose}
      title={prettyStatus(entry.action)}
      subtitle={`${entry.entity} · ${dateTimeText(entry.createdAt)}`}
      width="md"
    >
      <dl className="divide-y divide-[#EFF4F9]">
        <KeyValue label="Entity">{entry.entity}</KeyValue>
        <KeyValue label="Entity ID" mono>{entry.entityId}</KeyValue>
        <KeyValue label="Actor">{entry.actorName ?? "System"}</KeyValue>
        <KeyValue label="Recorded at">{dateTimeText(entry.createdAt)}</KeyValue>
      </dl>

      <section className="mt-3">
        <h4 className="mb-1 text-[12px] font-semibold text-[#172B3A]">Before</h4>
        <pre className="max-h-56 overflow-auto rounded-lg border border-[#E2EAF1] bg-[#F6F9FC] p-2.5 text-[11px] leading-5 text-[#33475B]">
{JSON.stringify(entry.before ?? null, null, 2)}
        </pre>
      </section>

      <section className="mt-3">
        <h4 className="mb-1 text-[12px] font-semibold text-[#172B3A]">After</h4>
        <pre className="max-h-56 overflow-auto rounded-lg border border-[#E2EAF1] bg-[#F6F9FC] p-2.5 text-[11px] leading-5 text-[#33475B]">
{JSON.stringify(entry.after ?? null, null, 2)}
        </pre>
      </section>

      <div className="mt-3 rounded-md border border-border-strong bg-primary-tint px-2.5 py-2 text-[11px] text-primary">
        Snapshot recorded at write time. This view cannot edit or delete audit entries.
      </div>
    </Drawer>
  );
}
