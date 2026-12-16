// src/components/courier/hub/RateLimitsPanel.tsx
//
// Per-(provider, environment) request limits for every courier call path.
//
// Two halves with different rights:
//   · limits (requests/minute, minimum gap, concurrent) are editable by an
//     ADMIN only, through the shared confirm modal that names the environment
//     in large text — the server enforces ADMIN on the PUT regardless.
//   · live state (requests in the last minute, in flight, queued, 429
//     cooldown) is read-only for everyone; it is polled, never edited.
//
// The shipped numbers are PLACEHOLDERS. Until a courier's documented limit is
// entered here, the panel says so instead of implying an official quota.

"use client";

import { useState } from "react";
import { Gauge, Hourglass, PencilLine, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Modal,
  Notice,
  Skeleton,
  cx,
  inputCls,
} from "@/components/payouts/ui";
import { useCourierEnvironment } from "@/components/courier/CourierEnvironment";
import { CourierProviderBrand } from "@/components/courier/CourierProviderLogo";
import { useGetMeQuery } from "@/features/authApi";
import {
  useGetCourierRateLimitsQuery,
  useUpdateCourierRateLimitsMutation,
  type CourierRateLimitView,
} from "@/features/courierHubApi";

type LimitsForm = {
  maxRequestsPerMinute: string;
  minGapMs: string;
  maxConcurrent: string;
};

const formOf = (view: CourierRateLimitView): LimitsForm => ({
  maxRequestsPerMinute: String(view.maxRequestsPerMinute),
  minGapMs: String(view.minGapMs),
  maxConcurrent: String(view.maxConcurrent),
});

/** Mirrors the server's bounds so the admin sees the problem before the PUT. */
function validate(form: LimitsForm): string | null {
  const whole = (raw: string, label: string) => {
    if (raw.trim() === "") return `${label} is required`;
    const n = Number(raw);
    if (!Number.isFinite(n) || !Number.isInteger(n)) return `${label} must be a whole number`;
    return null;
  };
  const checks: Array<[string, string, number, number]> = [
    ["Requests per minute", form.maxRequestsPerMinute, 1, 600],
    ["Minimum gap", form.minGapMs, 0, 600_000],
    ["Concurrent requests", form.maxConcurrent, 1, 10],
  ];
  for (const [label, raw, min, max] of checks) {
    const problem = whole(raw, label);
    if (problem) return problem;
    const n = Number(raw);
    if (n < min || n > max) return `${label} must be between ${min} and ${max}`;
  }
  return null;
}

const gapLabel = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(ms % 1000 ? 1 : 0)} s` : `${ms} ms`);

const cooldownLabel = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "medium" });

function StateLine({ view }: { view: CourierRateLimitView }) {
  return (
    <div className="mt-2 grid grid-cols-3 gap-2 rounded border border-slate-200 bg-slate-50 px-2.5 py-2 text-center">
      <div>
        <p className="text-[13px] font-semibold tabular-nums text-slate-800">
          {view.requestsLastMinute}/{view.maxRequestsPerMinute}
        </p>
        <p className="text-[10px] uppercase tracking-wide text-slate-500">Last minute</p>
      </div>
      <div>
        <p className="text-[13px] font-semibold tabular-nums text-slate-800">{view.inFlight}</p>
        <p className="text-[10px] uppercase tracking-wide text-slate-500">In flight</p>
      </div>
      <div>
        <p className="text-[13px] font-semibold tabular-nums text-slate-800">{view.queued}</p>
        <p className="text-[10px] uppercase tracking-wide text-slate-500">Queued</p>
      </div>
    </div>
  );
}

export function RateLimitsPanel() {
  const { environment, requestConfirm } = useCourierEnvironment();
  const { data: me } = useGetMeQuery();
  const isAdmin = me?.data?.role === "ADMIN";

  const { data, isLoading } = useGetCourierRateLimitsQuery(environment, {
    pollingInterval: 10_000,
  });
  const [updateLimits, { isLoading: isSaving }] = useUpdateCourierRateLimitsMutation();

  const views = data?.data ?? [];
  const [editing, setEditing] = useState<CourierRateLimitView | null>(null);
  const [form, setForm] = useState<LimitsForm>({
    maxRequestsPerMinute: "",
    minGapMs: "",
    maxConcurrent: "",
  });

  const openEdit = (view: CourierRateLimitView) => {
    setEditing(view);
    setForm(formOf(view));
  };

  const save = async () => {
    if (!editing) return;
    const problem = validate(form);
    if (problem) {
      toast.error(problem);
      return;
    }
    const confirmed = await requestConfirm({
      provider: editing.displayName,
      action: `change the ${environment} rate limits`,
      detail: `${form.maxRequestsPerMinute} requests/minute, a ${form.minGapMs} ms gap between calls and ${form.maxConcurrent} concurrent request${form.maxConcurrent === "1" ? "" : "s"}. This applies to every ${editing.displayName} call on this server immediately.`,
      confirmLabel: environment === "PRODUCTION" ? "Save PRODUCTION limits" : "Save limits",
    });
    if (!confirmed) return;

    try {
      await updateLimits({
        providerId: editing.providerId,
        environment,
        maxRequestsPerMinute: Number(form.maxRequestsPerMinute),
        minGapMs: Number(form.minGapMs),
        maxConcurrent: Number(form.maxConcurrent),
      }).unwrap();
      toast.success(`${editing.displayName} ${environment} rate limits saved`);
      setEditing(null);
    } catch (error: any) {
      toast.error("Could not save rate limits", {
        description: error?.data?.message || "Please try again",
      });
    }
  };

  if (isLoading) {
    return (
      <Card className="p-4">
        <Skeleton rows={3} />
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-semibold text-slate-800">Request limits</h2>
          <p className="text-[11px] text-slate-500">
            Shared by sync, connection tests, quotes, bookings, pickup and status calls for this
            environment. Bookings and pickups always queue ahead of quotes, tests and syncs.
          </p>
        </div>
        <Badge tone={environment === "PRODUCTION" ? "red" : "blue"} dot>
          {environment === "PRODUCTION" ? "Production limits" : "Sandbox limits"}
        </Badge>
      </div>

      <Notice tone="amber">
        <span className="flex items-start gap-2">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            The numbers below are conservative <b>placeholders</b>, not the couriers&apos; documented
            limits. Set the real values once the provider documentation is confirmed.
            {!isAdmin && " Only an administrator can change them."}
          </span>
        </span>
      </Notice>

      {views.length === 0 ? (
        <EmptyState
          icon={<Gauge />}
          title="No courier providers"
          body="Rate limits appear once a courier provider exists."
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {views.map((view) => {
            const cooling = !!view.cooldownUntil;
            return (
              <Card key={`${view.providerId}:${view.environment}`} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <CourierProviderBrand
                      name={view.slug}
                      displayName={view.displayName}
                      logo={view.logo}
                      size={32}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-slate-800">
                        {view.displayName}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500">{view.slug}</p>
                    </div>
                  </div>
                  <Badge tone={view.usingDefaults ? "amber" : "green"} dot>
                    {view.usingDefaults ? "Placeholder defaults" : "Admin set"}
                  </Badge>
                </div>

                <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center">
                  <div>
                    <dt className="text-[10px] uppercase tracking-wide text-slate-500">Per minute</dt>
                    <dd className="text-[15px] font-semibold tabular-nums text-slate-900">
                      {view.maxRequestsPerMinute}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-wide text-slate-500">Min gap</dt>
                    <dd className="text-[15px] font-semibold tabular-nums text-slate-900">
                      {gapLabel(view.minGapMs)}
                    </dd>
                    {view.gapMultiplier > 1 && (
                      <dd className="text-[10px] text-amber-700">
                        now {gapLabel(view.effectiveMinGapMs)} (429 back-off)
                      </dd>
                    )}
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-wide text-slate-500">Concurrent</dt>
                    <dd className="text-[15px] font-semibold tabular-nums text-slate-900">
                      {view.maxConcurrent}
                    </dd>
                  </div>
                </dl>

                <StateLine view={view} />

                {cooling && (
                  <p className="mt-2 flex items-center gap-1.5 rounded border border-amber-200 bg-amber-50 px-2 py-1.5 text-[11px] text-amber-800">
                    <Hourglass className="h-3.5 w-3.5 shrink-0" />
                    Rate limited, resumes at {cooldownLabel(view.cooldownUntil!)}
                  </p>
                )}

                <div className="mt-3 border-t border-slate-100 pt-3">
                  <Button
                    size="sm"
                    variant="secondary"
                    className="w-full"
                    disabled={!isAdmin}
                    title={isAdmin ? "Edit these limits" : "Only an administrator can change limits"}
                    onClick={() => openEdit(view)}
                  >
                    <PencilLine className="h-3.5 w-3.5" /> Edit limits
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={!!editing}
        title={`${editing?.displayName ?? "Provider"} — ${environment} request limits`}
        onClose={() => setEditing(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button loading={isSaving} onClick={save}>
              Save limits
            </Button>
          </>
        }
      >
        <p className="mb-3 text-[12px] leading-5 text-slate-600">
          These limits apply to every {editing?.displayName ?? "provider"} call in{" "}
          <b>{environment}</b>. The other environment keeps its own limits.
        </p>

        <div className="space-y-3">
          <Field
            label="Requests per minute"
            hint="The most calls this server may start in any rolling 60 seconds (1–600)."
          >
            <input
              className={inputCls}
              inputMode="numeric"
              value={form.maxRequestsPerMinute}
              onChange={(e) => setForm((f) => ({ ...f, maxRequestsPerMinute: e.target.value }))}
            />
          </Field>
          <Field
            label="Minimum gap (milliseconds)"
            hint="The shortest pause between two call starts (0–600000). 1000 ms = one second."
          >
            <input
              className={inputCls}
              inputMode="numeric"
              value={form.minGapMs}
              onChange={(e) => setForm((f) => ({ ...f, minGapMs: e.target.value }))}
            />
          </Field>
          <Field
            label="Concurrent requests"
            hint="How many calls may be in flight at once (1–10). Keep 1 unless the courier documents otherwise."
          >
            <input
              className={inputCls}
              inputMode="numeric"
              value={form.maxConcurrent}
              onChange={(e) => setForm((f) => ({ ...f, maxConcurrent: e.target.value }))}
            />
          </Field>
        </div>

        <p className={cx("mt-3 rounded border border-slate-200 bg-slate-50 px-2.5 py-2 text-[11px] leading-4 text-slate-600")}>
          A 429 from {editing?.displayName ?? "the provider"} pauses all calls for this environment
          until its Retry-After, and the minimum gap is doubled temporarily. A running sync shows
          &ldquo;Rate limited, resumes at …&rdquo; and continues on its own.
        </p>
      </Modal>
    </div>
  );
}
