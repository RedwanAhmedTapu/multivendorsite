// src/components/courier/hub/SyncRunDrawer.tsx
//
// Slide-over with the committed batch timeline for one sync run. Shows exactly
// which pages were committed, which page failed, and whether resuming will
// replay or continue — so an admin never has to guess where a failed sync
// stopped.

"use client";

import { useEffect } from "react";
import { AlertTriangle, CheckCircle2, Clock, RotateCcw, Square, X, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, EmptyState, Skeleton, cx } from "@/components/payouts/ui";
import { useCourierEnvironment } from "@/components/courier/CourierEnvironment";
import {
  useGetCourierSyncRunQuery,
  useRetryFailedCourierSyncRunMutation,
  type CourierSyncBatch,
  type CourierSyncRun,
} from "@/features/courierHubApi";

const fg = (n: number | undefined | null) => (n ?? 0).toLocaleString("en-US");
const when = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "—";

const BATCH_TONE = {
  COMPLETED: { tone: "green" as const, icon: <CheckCircle2 />, label: "Committed" },
  FAILED: { tone: "red" as const, icon: <XCircle />, label: "Failed" },
  RUNNING: { tone: "blue" as const, icon: <Clock />, label: "Running" },
};

function BatchRow({ batch }: { batch: CourierSyncBatch }) {
  const meta = BATCH_TONE[batch.status];
  return (
    <li className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[12px] font-semibold text-slate-800">Batch {batch.batchNumber}</p>
        <Badge tone={meta.tone} dot>
          <span className="inline-flex items-center gap-1 [&>svg]:h-3 [&>svg]:w-3">{meta.icon}{meta.label}</span>
        </Badge>
      </div>
      <p className="mt-1 text-[11px] text-slate-500">
        {fg(batch.fetchedCount)} fetched · {fg(batch.processedCount)} processed · {fg(batch.errorCount)} error{batch.errorCount === 1 ? "" : "s"}
      </p>
      <p className="text-[11px] text-slate-400">{when(batch.startedAt)} → {when(batch.completedAt)}</p>
      {batch.checkpointBefore !== undefined && batch.checkpointBefore !== null && (
        <p className="mt-1 truncate font-mono text-[10px] text-slate-400">from {JSON.stringify(batch.checkpointBefore)}</p>
      )}
      {batch.checkpointAfter !== undefined && batch.checkpointAfter !== null && (
        <p className="truncate font-mono text-[10px] text-slate-400">to {JSON.stringify(batch.checkpointAfter)}</p>
      )}
      {!!batch.errors?.length && (
        <ul className="mt-2 space-y-1 rounded border border-rose-100 bg-rose-50/60 p-2">
          {batch.errors.slice(0, 8).map((e, i) => (
            <li key={i} className="text-[11px] text-rose-700">
              {e.externalId ? <span className="font-mono">{e.externalId}</span> : <b>batch</b>}: {e.message}
            </li>
          ))}
          {batch.errors.length > 8 && (
            <li className="text-[11px] text-rose-600">…and {batch.errors.length - 8} more</li>
          )}
        </ul>
      )}
    </li>
  );
}

export function SyncRunDrawer({
  runId,
  providerName,
  onClose,
  onResume,
  onCancel,
  busy,
}: {
  runId: string | null;
  providerName?: string;
  onClose: () => void;
  onResume: (run: CourierSyncRun) => void | Promise<void>;
  onCancel: (run: CourierSyncRun) => void | Promise<void>;
  busy: boolean;
}) {
  const { environment, requestConfirm } = useCourierEnvironment();
  const { data, isLoading } = useGetCourierSyncRunQuery(runId ?? "", {
    skip: !runId,
    pollingInterval: 5000,
  });
  const [retryFailed] = useRetryFailedCourierSyncRunMutation();
  const run = data?.data;

  useEffect(() => {
    if (!runId) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [runId, onClose]);

  if (!runId) return null;

  const handleRetryFailed = async () => {
    if (!run) return;
    const confirmed = await requestConfirm({
      provider: providerName,
      action: "Retry the failed batches from the last committed checkpoint",
      detail: "Committed batches are never replayed. The provider is called again for the failed page.",
      confirmLabel: environment === "PRODUCTION" ? "Run in PRODUCTION" : "Retry failed",
    });
    if (!confirmed) return;
    try {
      await retryFailed({ runId: run.id, environment }).unwrap();
      toast.success("Retrying from the last committed batch");
    } catch (error: any) {
      toast.error("Could not retry failed batches", { description: error?.data?.message || "Please try again" });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Sync run details">
      <button className="absolute inset-0 bg-slate-900/30" aria-label="Close" onClick={onClose} />
      <aside className="relative flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-500">Sync run</p>
            <p className="truncate font-mono text-[12px] text-slate-700">{runId}</p>
          </div>
          <Button size="sm" variant="ghost" onClick={onClose} title="Close">
            <X className="h-4 w-4" />
          </Button>
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-3">
          {isLoading && !run ? (
            <Skeleton rows={5} />
          ) : !run ? (
            <EmptyState icon={<AlertTriangle />} title="Run not found" body="It may have been removed." />
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                {[
                  ["Fetched", run.totalFetched],
                  ["Created", run.totalCreated],
                  ["Updated", run.totalUpdated],
                  ["Unchanged", run.totalUnchanged],
                  ["Failed", run.totalFailed],
                  ["Deactivated", run.totalDeactivated],
                ].map(([label, value]) => (
                  <div key={String(label)} className="rounded border border-slate-200 bg-slate-50 px-2 py-1.5">
                    <p className="text-[10px] uppercase tracking-wide text-slate-500">{label}</p>
                    <p className={cx("text-[15px] font-semibold tabular-nums", label === "Failed" && Number(value) > 0 ? "text-rose-600" : "text-slate-900")}>
                      {fg(Number(value))}
                    </p>
                  </div>
                ))}
              </div>

              <dl className="mt-3 space-y-1 text-[12px]">
                <div className="flex justify-between gap-3"><dt className="text-slate-500">Status</dt><dd className="font-medium text-slate-800">{run.status}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-slate-500">Environment</dt><dd className="font-medium text-slate-800">{run.environment}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-slate-500">Started</dt><dd className="font-medium text-slate-800">{when(run.startedAt)}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-slate-500">Completed</dt><dd className="font-medium text-slate-800">{when(run.completedAt)}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-slate-500">Resumable</dt><dd className="font-medium text-slate-800">{run.resumable ? "Yes" : "No"}</dd></div>
              </dl>

              {run.lastError && (
                <div className="mt-3 rounded border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-700">
                  <b className="block">Last error</b>
                  {run.lastError}
                </div>
              )}

              <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.09em] text-slate-500">Batches</p>
              <ul className="mt-2 space-y-2">
                {run.batches.length ? (
                  run.batches.map((b) => <BatchRow key={b.id} batch={b} />)
                ) : (
                  <li className="text-[12px] text-slate-500">No batches recorded yet.</li>
                )}
              </ul>
            </>
          )}
        </div>

        {run && (
          <footer className="border-t border-slate-200 px-4 py-3">
            <div className="flex flex-wrap gap-2">
              {run.status === "RUNNING" && (
                <Button variant="danger" onClick={() => onCancel(run)} disabled={busy}>
                  <Square className="h-3.5 w-3.5" /> Cancel run
                </Button>
              )}
              {run.resumable && run.status !== "RUNNING" && (
                <Button onClick={() => onResume(run)} disabled={busy}>
                  <RotateCcw className="h-3.5 w-3.5" /> Resume from checkpoint
                </Button>
              )}
              {run.status === "PARTIAL" && (
                <Button variant="secondary" onClick={handleRetryFailed} disabled={busy}>
                  Retry failed batches
                </Button>
              )}
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              Resume re-reads the page that failed; committed batches are never replayed.
            </p>
          </footer>
        )}
      </aside>
    </div>
  );
}
