// components/vendor-performance/VendorPerformancePage.tsx
//
// Admin vendor-performance surface (Phase 2 redesign). Three tabs:
//   Scoreboard   — per-vendor latest snapshot, compact table + split drawer
//   KYC queue    — documents needing expiry attention
//   Score config — form editor with live preview + version history
//
// Shadow mode: the score is report-only. The badge reflects the server flag
// VENDOR_PERFORMANCE_VISIBLE_TO_VENDORS; nothing here talks to vendor APIs.

"use client";

import * as React from "react";
import { BarChart3, RefreshCw, RotateCcw } from "lucide-react";
import { useDispatch } from "react-redux";
import { toast } from "sonner";
import {
  Badge,
  Button,
  cx,
  Modal,
  PageHeader,
  PillTabs,
} from "@/components/payouts/ui";
import {
  useGetVendorPerformanceConfigQuery,
  useRunAllVendorPerformanceSnapshotsMutation,
  vendorPerformanceApi,
} from "@/features/vendorPerformanceApi";
import type { ScoreConfig } from "./types";
import { Scoreboard } from "./Scoreboard";
import { ExpiryQueue } from "./ExpiryQueue";
import { ScoreConfigPanel } from "./ScoreConfigPanel";

const TABS = [
  { key: "scoreboard", label: "Scoreboard" },
  { key: "kyc", label: "KYC queue" },
  { key: "config", label: "Score config" },
];

export default function VendorPerformancePage() {
  const dispatch = useDispatch();
  const [tab, setTab] = React.useState("scoreboard");
  const [confirmAll, setConfirmAll] = React.useState(false);
  const configQuery = useGetVendorPerformanceConfigQuery();
  const scoreConfig: ScoreConfig | null = configQuery.data?.config ?? null;
  const [runAll, { isLoading: runningAll }] = useRunAllVendorPerformanceSnapshotsMutation();

  const refresh = () => {
    dispatch(vendorPerformanceApi.util.invalidateTags(["VendorPerformance", "VendorDocument"]));
  };

  // Sticky header: gains a blurred background + border once scrolled past.
  const sentinelRef = React.useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = React.useState(false);
  React.useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      ([entry]) => setStuck(!entry.isIntersecting),
      { threshold: 0 },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  async function runAllNow() {
    try {
      const result = await runAll().unwrap();
      toast.success(
        `Snapshot run finished — ${result.processed} processed, ${result.failed} failed.`,
      );
      setConfirmAll(false);
    } catch (error: any) {
      toast.error(error?.data?.message ?? "The run-all request failed.");
      setConfirmAll(false);
    }
  }

  return (
    <div>
      <div ref={sentinelRef} className="h-px" aria-hidden />
      <div
        className={cx(
          "sticky top-0 z-20 -mx-1 rounded-b-xl px-1 transition-all duration-300 ease-in-out motion-reduce:transition-none",
          stuck
            ? "border-b border-[#E2EAF1] bg-white/85 py-1.5 shadow-[0_8px_24px_-16px_rgba(21,50,75,0.35)] backdrop-blur"
            : "py-2.5",
        )}
      >
        <PageHeader
          title="Vendor performance"
          icon={<BarChart3 />}
          badge={
            <Badge
              tone="slate"
              title="Report-only — scores do not affect commission, payouts or visibility"
            >
              Shadow: report only
            </Badge>
          }
          actions={
            <>
              <Button size="sm" variant="secondary" onClick={refresh}>
                <RefreshCw className="h-3 w-3" /> Refresh
              </Button>
              <Button size="sm" onClick={() => setConfirmAll(true)}>
                <RotateCcw className="h-3 w-3" /> Recalculate all
              </Button>
            </>
          }
        />
      </div>

      <div className="mb-3">
        <PillTabs options={TABS} value={tab} onChange={setTab} />
      </div>

      {tab === "scoreboard" && <Scoreboard config={scoreConfig} />}
      {tab === "kyc" && <ExpiryQueue />}
      {tab === "config" && <ScoreConfigPanel />}

      <Modal
        open={confirmAll}
        title="Recalculate all vendors?"
        onClose={() => setConfirmAll(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmAll(false)} disabled={runningAll}>
              Cancel
            </Button>
            <Button onClick={runAllNow} loading={runningAll}>
              Run for all vendors
            </Button>
          </>
        }
      >
        <p className="text-[12px] leading-5 text-[#4A6478]">
          Recomputes and saves a fresh snapshot for every vendor using the nightly job code path.
          This can take a while on large catalogs.
        </p>
      </Modal>
    </div>
  );
}
