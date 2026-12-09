"use client";

// Vendor › Subscription: the store's plan at a glance, the plans on sale and
// every payment. Plans, prices and features come from the API — nothing is
// hardcoded. Choosing a plan opens the gateway the admin activated; the plan
// starts the moment the gateway verifies the payment. A failed redirect is not
// the final word: "Refresh" re-checks unfinished payments with the gateway.

import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  CreditCard,
  Crown,
  Gift,
  Info,
  Layers,
  Lock,
  Minus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  apiError,
  useVendorCheckoutPlanMutation,
  useVendorCurrentQuery,
  useVendorPlansQuery,
  useVendorSubPaymentsQuery,
  useVendorSyncPaymentsMutation,
  type Entitlement,
  type SubPayment,
  type SubState,
  type VendorCurrent,
  type VendorPlan,
} from "@/features/billingApi";
import {
  STATE_LABEL,
  STATE_TONE,
  dateText,
  limitText,
  monthlyEquivalent,
  offerValueText,
  perCycle,
  taka,
  takaShort,
} from "@/lib/billing/format";
import { safeGatewayUrl } from "@/lib/pos/subscription-view";
import { useTryOnVendorWalletQuery, useTryOnVendorUsageQuery } from "@/features/tryOnApi";
import {
  Badge,
  Breadcrumb,
  Button,
  Card,
  EmptyState,
  Modal,
  Notice,
  PageHeader,
  PayoutShell,
  PillTabs,
  Skeleton,
  cx,
  tdCls,
  thCls,
} from "@/components/payouts/ui";

const HERO = "linear-gradient(120deg,#1682D4 0%,#6D28D9 48%,#9333EA 100%)";
type Msg = { tone: "green" | "red" | "violet"; text: string };
type PlanPick = { plan: VendorPlan; cycleId: string };

export default function VendorSubscriptionPage() {
  const { data: curRes, isLoading: loadingCur, isError, refetch } = useVendorCurrentQuery();
  const { data: plansRes, isLoading: loadingPlans } = useVendorPlansQuery();
  const { data: payRes } = useVendorSubPaymentsQuery();
  const [syncPayments, syncState] = useVendorSyncPaymentsMutation();
  const [cycleId, setCycleId] = useState<string | null>(null);
  const [pick, setPick] = useState<PlanPick | null>(null);
  const [msg, setMsg] = useState<Msg | null>(null);
  const plansRef = useRef<HTMLDivElement>(null);

  const cycles = plansRes?.data.cycles ?? [];
  const plans = plansRes?.data.plans ?? [];
  const cycle = cycles.find((x) => x.id === cycleId) ?? cycles[0] ?? null;
  const cur = curRes?.data;
  const state = cur?.evaluation.state ?? "NONE";
  const payments = payRes?.data ?? [];
  const pending = payments.filter((p) => p.status === "PENDING").length;

  const scrollToPlans = () => plansRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  async function refreshPayments() {
    setMsg(null);
    try {
      const r = await syncPayments().unwrap();
      if (r.data.applied > 0) setMsg({ tone: "green", text: `${r.data.applied} payment${r.data.applied === 1 ? "" : "s"} verified — your plan is updated.` });
      else if (r.data.checked > 0) setMsg({ tone: "violet", text: "The gateway is still confirming your payment. Try again in a minute." });
      else setMsg({ tone: "violet", text: "No unfinished payments to check." });
    } catch (e) {
      setMsg({ tone: "red", text: apiError(e) });
    }
  }

  if (loadingCur || loadingPlans) {
    return (
      <PayoutShell>
        <div aria-busy="true" aria-label="Loading subscription" className="space-y-3">
          <div className="h-28 animate-pulse rounded-xl bg-slate-200/70" />
          <Skeleton rows={6} />
        </div>
      </PayoutShell>
    );
  }

  if (isError) {
    return (
      <PayoutShell>
        <Breadcrumb items={["FinixMart", "Vendor", "Subscription"]} />
        <PageHeader title="Subscription" icon={<Crown aria-hidden />} subtitle="Your store's plan and payments." />
        <Notice tone="red">
          Could not load your subscription.{" "}
          <button type="button" onClick={() => void refetch()} className="font-semibold underline">Try again</button>
        </Notice>
      </PayoutShell>
    );
  }

  return (
    <PayoutShell>
      <Breadcrumb items={["FinixMart", "Vendor", "Subscription"]} />
      <PageHeader
        title="Subscription"
        icon={<Crown aria-hidden />}
        badge={<Badge tone={STATE_TONE[state] ?? "slate"} dot>{STATE_LABEL[state] ?? state}</Badge>}
        subtitle="Your store's plan, what it includes and what you have paid."
        actions={
          <Button variant="secondary" onClick={scrollToPlans}>
            {state === "NONE" ? "Choose a plan" : "Change plan"}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Button>
        }
      />

      <Suspense fallback={null}><CheckoutResultBanner /></Suspense>
      {msg && <div className="mt-3"><Notice tone={msg.tone}>{msg.text}</Notice></div>}

      <div className="mt-3"><Hero cur={cur} state={state} onChoose={scrollToPlans} /></div>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div ref={plansRef} className="scroll-mt-4">
            <Card
              title="Plans"
              subtitle={cycle ? `Prices in Taka · ${cycle.name} billing · switch any time.` : undefined}
              action={cycles.length > 1 ? (
                <PillTabs options={cycles.map((c) => ({ key: c.id, label: c.name }))} value={cycle?.id ?? ""} onChange={setCycleId} />
              ) : undefined}
            >
              {plans.length === 0 ? (
                <EmptyState title="No plans on sale yet" body="Plans appear here as soon as the platform publishes them." />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {plans.map((p) => (
                    <PlanCard key={p.id} plan={p} cycle={cycle} cur={cur} state={state} onChoose={setPick} />
                  ))}
                </div>
              )}
              <ComparePlans plans={plans} />
            </Card>
          </div>
          <IncludedCard cur={cur} onUpgrade={scrollToPlans} />
        </div>

        <div className="space-y-4">
          <TryOnCreditsCard />
          <PaymentsCard
            payments={payments}
            pending={pending}
            refreshing={syncState.isLoading}
            onRefresh={() => void refreshPayments()}
          />
          <OffersCard offers={cur?.offers ?? []} />
          <HowItWorks />
        </div>
      </div>

      <ChooseModal pick={pick} onClose={() => setPick(null)} onDone={setMsg} />
    </PayoutShell>
  );
}

// ─── hero ───────────────────────────────────────────────────────────────────

function stateLine(cur: VendorCurrent | undefined, state: SubState): string {
  const end = cur?.evaluation.expiresAt ?? null;
  const grace = cur?.evaluation.graceEndsAt ?? null;
  const days = cur?.evaluation.daysLeft ?? null;
  const trial = cur?.subscription?.source === "TRIAL";
  switch (state) {
    case "NONE": return "Pick a plan to unlock your store features — the plan starts as soon as payment is verified.";
    case "PENDING": return "Your payment is being confirmed by the gateway. This usually takes a moment.";
    case "ACTIVE": return end
      ? `${trial ? "Free trial" : "Active"}${days !== null ? ` · ${days} day${days === 1 ? "" : "s"} left` : ""} · ${trial ? "ends" : "renews"} ${dateText(end)}${trial ? " — upgrade any time to keep your features." : "."}`
      : (trial ? "Free trial with no end date." : "Active with no expiry date.");
    case "GRACE": return `Ended ${dateText(end)} — features stay on until ${dateText(grace)}. Renew to avoid interruption.`;
    case "EXPIRED": return `Ended ${dateText(end)}. Renew to restore your store features.`;
    case "CANCELLED": return "Your subscription was cancelled. Choose a plan to start again.";
    case "SUSPENDED": return "Your subscription is suspended. Contact support to restore it.";
    default: return "";
  }
}

function Hero({ cur, state, onChoose }: { cur: VendorCurrent | undefined; state: SubState; onChoose: () => void }) {
  const planName = cur?.package?.name ?? (state === "NONE" ? "No plan yet" : "Subscription");
  const days = cur?.evaluation.daysLeft ?? null;
  const total = cur?.entitlements.length ?? 0;
  const granted = cur?.entitlements.filter((e) => e.granted).length ?? 0;
  const paid = cur?.subscription?.amountPaid ?? null;
  const trial = cur?.subscription?.source === "TRIAL";
  const ends = cur?.evaluation.expiresAt ?? null;

  const tile = (label: string, value: ReactNode) => (
    <div key={label} className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-2">
      <dt className="text-[9px] font-semibold uppercase tracking-[0.1em] text-white/65">{label}</dt>
      <dd className="mt-0.5 text-[15px] font-semibold tabular-nums">{value}</dd>
    </div>
  );

  return (
    <section className="relative overflow-hidden rounded-xl p-4 text-white shadow-[0_8px_24px_-16px_rgba(67,56,202,0.8)] sm:p-5" style={{ background: HERO }}>
      <div aria-hidden className="pointer-events-none absolute -right-14 -top-24 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/70">
            <Sparkles className="h-3 w-3" aria-hidden />
            {trial ? "Free trial" : state === "NONE" ? "Get started" : "Current plan"}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h2 className="truncate text-xl font-semibold tracking-tight sm:text-2xl">{planName}</h2>
            <span className="rounded border border-white/25 bg-white/15 px-1.5 py-0.5 text-[11px] font-medium">{STATE_LABEL[state] ?? state}</span>
            {trial && <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">Trial</span>}
          </div>
          <p className="mt-1 max-w-xl text-[12.5px] leading-5 text-white/80">{stateLine(cur, state)}</p>
          <button
            type="button"
            onClick={onChoose}
            className="mt-3 inline-flex h-8 items-center gap-1.5 rounded bg-white px-3 text-[12px] font-semibold text-primary transition-colors hover:bg-primary-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            {state === "NONE" ? "Choose a plan" : trial ? "Upgrade now" : "Change plan"}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>
        <dl className="grid grid-cols-3 gap-2 sm:w-[290px] sm:shrink-0">
          {tile("Days left", days === null ? "∞" : days)}
          {tile("Features", total > 0 ? `${granted}/${total}` : "—")}
          {tile(trial ? "Trial ends" : "Last paid", trial ? (ends ? dateText(ends) : "—") : paid === null ? "—" : takaShort(paid))}
        </dl>
      </div>
    </section>
  );
}

// ─── plans ──────────────────────────────────────────────────────────────────

function PlanCard({ plan, cycle, cur, state, onChoose }: {
  plan: VendorPlan; cycle: { id: string; name: string; months: number } | null; cur: VendorCurrent | undefined; state: SubState; onChoose: (p: PlanPick) => void;
}) {
  const price = cycle ? plan.prices.find((p) => p.cycleId === cycle.id) ?? plan.prices.find((p) => p.months === cycle.months) : undefined;
  const isCurrent = cur?.package?.id === plan.id && (state === "ACTIVE" || state === "GRACE" || state === "PENDING");
  const free = price ? Number(price.finalPrice) === 0 : false;
  const saved = price ? Number(price.listPrice) - Number(price.finalPrice) : 0;

  return (
    <article
      className={cx(
        "relative flex flex-col overflow-hidden rounded-lg border bg-white transition-shadow",
        isCurrent ? "border-primary shadow-[0_0_0_1px_#1682D4]" : "border-slate-200 hover:shadow-[0_4px_14px_-8px_rgba(15,23,42,0.2)]",
      )}
    >
      <span aria-hidden className="h-1 w-full" style={{ background: `linear-gradient(90deg,${plan.color ?? "#1682D4"},#1682D4)` }} />
      <div className="flex flex-1 flex-col gap-2.5 p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="flex flex-wrap items-center gap-1.5 text-[14px] font-semibold text-slate-900">
              {plan.name}
              {plan.isPopular && <span className="rounded bg-primary-tint px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-primary">Popular</span>}
            </h3>
            {plan.description && <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-4 text-slate-500">{plan.description}</p>}
          </div>
          {isCurrent && <Badge tone="green" dot>Current</Badge>}
        </div>

        {price ? (
          <div>
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
              <span className="text-[22px] font-semibold tracking-tight text-slate-900 tabular-nums">{free ? "Free" : takaShort(price.finalPrice)}</span>
              {!free && <span className="text-[11px] text-slate-500">{perCycle(price.months)}</span>}
              {saved > 0 && <span className="text-[11px] text-slate-400 line-through tabular-nums">{takaShort(price.listPrice)}</span>}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10.5px] text-slate-500">
              {price.months > 1 && !free && <span>≈ {takaShort(monthlyEquivalent(price.finalPrice, price.months))} / month</span>}
              {price.offerKind && <Badge tone="violet">Offer price</Badge>}
              {plan.trialDays ? <span>{plan.trialDays}-day trial</span> : null}
            </div>
            {plan.freeUntil && (
              <p className="mt-1 flex items-center gap-1 text-[10.5px] font-medium text-[#12805A]">
                <Gift className="h-3 w-3" aria-hidden /> Free for you until {dateText(plan.freeUntil)}
              </p>
            )}
          </div>
        ) : (
          <p className="text-[12px] text-slate-400">Not sold for this billing cycle.</p>
        )}

        <ul className="space-y-1">
          {plan.features.slice(0, 3).map((f) => (
            <li key={f.key} className="flex items-start gap-1.5 text-[11.5px] leading-4 text-slate-600">
              <Check className="mt-0.5 h-3 w-3 shrink-0 text-[#12805A]" aria-hidden />
              <span className="min-w-0 truncate">{f.name}</span>
            </li>
          ))}
          {plan.features.length > 3 && <li className="text-[10.5px] text-slate-400">+{plan.features.length - 3} more</li>}
        </ul>

        <Button
          size="sm"
          className="mt-auto w-full"
          variant={isCurrent ? "secondary" : plan.isPopular ? "primary" : "secondary"}
          disabled={isCurrent || !price}
          onClick={() => price && onChoose({ plan, cycleId: price.cycleId })}
        >
          {isCurrent ? (
            <><Check className="h-3.5 w-3.5" aria-hidden /> Your plan</>
          ) : (
            <>Choose<ArrowRight className="h-3.5 w-3.5" aria-hidden /></>
          )}
        </Button>
      </div>
    </article>
  );
}

function ComparePlans({ plans }: { plans: VendorPlan[] }) {
  const features = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of plans) for (const f of p.features) if (!m.has(f.key)) m.set(f.key, f.name);
    return [...m].map(([key, name]) => ({ key, name }));
  }, [plans]);

  if (plans.length < 2 || features.length === 0) return null;

  return (
    <details className="group mt-4 rounded-lg border border-slate-200">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-[11.5px] font-medium text-slate-600 hover:bg-slate-50">
        Compare all {features.length} features
        <span aria-hidden className="text-slate-400 transition-transform group-open:rotate-180">▾</span>
      </summary>
      <div className="overflow-x-auto border-t border-slate-200">
        <table className="w-full min-w-[520px] border-collapse text-left text-[11.5px]">
          <thead>
            <tr>
              <th className={thCls}>Feature</th>
              {plans.map((p) => <th key={p.id} className={cx(thCls, "text-center")}>{p.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {features.map((f) => (
              <tr key={f.key}>
                <td className={tdCls}>{f.name}</td>
                {plans.map((p) => {
                  const inPlan = p.features.some((x) => x.key === f.key);
                  return (
                    <td key={p.id} className={cx(tdCls, "text-center")}>
                      {inPlan
                        ? <Check className="mx-auto h-3.5 w-3.5 text-[#12805A]" aria-label="Included" />
                        : <Minus className="mx-auto h-3.5 w-3.5 text-slate-300" aria-label="Not included" />}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

// ─── what's included ────────────────────────────────────────────────────────

function usageText(e: Entitlement): string {
  if (!e.limitDefs.length) return "Included";
  return e.limitDefs.map((d) => {
    const cap = e.limits[d.key];
    if (d.type === "number" && typeof cap === "number") {
      const used = e.usage.find((u) => u.key === d.key)?.used;
      const amount = typeof used === "number" ? `${used.toLocaleString("en-BD")} / ${cap.toLocaleString("en-BD")}` : limitText(d.type, cap, d.unit, d.period);
      return `${d.label}: ${amount}${d.period === "MONTH" ? " this month" : ""}`;
    }
    return `${d.label}: ${limitText(d.type, cap, d.unit, d.period)}`;
  }).join(" · ");
}

function IncludedCard({ cur, onUpgrade }: { cur: VendorCurrent | undefined; onUpgrade: () => void }) {
  const [all, setAll] = useState(false);
  const ents = cur?.entitlements ?? [];
  const granted = ents.filter((e) => e.granted);
  const locked = ents.filter((e) => !e.granted);
  const shown = all ? granted : granted.slice(0, 6);

  return (
    <Card
      title={<span className="flex items-center gap-1.5"><Layers className="h-3.5 w-3.5 text-primary" aria-hidden />What&apos;s included</span>}
      subtitle={ents.length > 0 ? `${granted.length} of ${ents.length} features unlocked` : undefined}
    >
      {ents.length === 0 ? (
        <EmptyState title="No features yet" body="Features appear here once the platform adds them to your plan." />
      ) : (
        <>
          {granted.length === 0 ? (
            <Notice tone="slate">Your current plan does not include any features yet.</Notice>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {shown.map((e) => (
                <li key={e.key} className="flex items-start gap-2 rounded-lg border border-slate-100 bg-slate-50/60 px-2.5 py-2">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded bg-white text-[#12805A] shadow-sm">
                    <Check className="h-3 w-3" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11.5px] font-medium text-slate-800">{e.name}</p>
                    <p className="mt-0.5 truncate text-[10.5px] text-slate-500" title={usageText(e)}>{usageText(e)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {granted.length > 6 && (
            <button type="button" onClick={() => setAll((v) => !v)} className="mt-2.5 text-[11px] font-semibold text-primary hover:underline">
              {all ? "Show less" : `Show all ${granted.length}`}
            </button>
          )}
          {locked.length > 0 && (
            <div className="mt-3 rounded-lg border border-dashed border-violet-200 bg-violet-50/40 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-800">
                  <Lock className="h-3 w-3 text-primary" aria-hidden />
                  {locked.length} feature{locked.length === 1 ? "" : "s"} locked by your plan
                </p>
                <Button size="sm" onClick={onUpgrade}>
                  Upgrade to unlock<ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </Button>
              </div>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {locked.map((e) => (
                  <li key={e.key} className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10.5px] text-slate-500">{e.name}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </Card>
  );
}

// ─── try-on credits ────────────────────────────────────────────────────────

function TryOnCreditsCard() {
  const { data, isLoading, isError } = useTryOnVendorWalletQuery();
  const { data: usage } = useTryOnVendorUsageQuery();
  const w = data?.data;
  const title = <span className="flex items-center gap-1.5"><Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden />Virtual try-on</span>;
  if (isLoading) {
    return (
      <Card title={title}>
        <div aria-busy="true" className="h-14 animate-pulse rounded-lg bg-[#E4EFF9]" />
      </Card>
    );
  }
  if (isError || !w) {
    return (
      <Card title={title}>
        <p className="text-[12px] text-[#647789]">Try-on credits are unavailable right now.</p>
      </Card>
    );
  }
  const pools = [
    { label: "Plan", p: w.plan },
    { label: "Granted", p: w.wallet },
    { label: "Available", p: { ledger: (w.plan?.ledger ?? 0) + (w.wallet?.ledger ?? 0), held: (w.plan?.held ?? 0) + (w.wallet?.held ?? 0), available: (w.plan?.available ?? 0) + (w.wallet?.available ?? 0) } },
  ];
  const u = usage?.data;
  return (
    <Card title={title} subtitle={u ? `${u.total} try${u.total === 1 ? "" : "s"} this month` : undefined}>
      <div className="grid grid-cols-3 gap-2">
        {pools.map((x) => (
          <div key={x.label} className="flex h-14 flex-col justify-center rounded-lg border border-[#E2EAF1] px-2.5 transition-colors duration-150 hover:border-primary/40">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#647789]">{x.label}</p>
            <p className="text-[18px] font-bold leading-6 tabular-nums text-[#172B3A]">{x.p?.available ?? 0}</p>
            {(x.p?.held ?? 0) > 0 && <p className="text-[10px] text-[#647789]">{x.p!.held} in progress</p>}
          </div>
        ))}
      </div>
      {!!u?.recent?.length && (
        <ul className="mt-3 divide-y divide-[#EFF4F9] border-t border-[#EFF4F9]">
          {u.recent.slice(0, 5).map((r) => (
            <li key={r.id} className="flex h-8 items-center justify-between text-[11.5px] text-[#647789]">
              <span>{r.tryOnType.toLowerCase()} · {dateText(r.heldAt)}</span>
              <Badge tone={r.status === "CONFIRMED" ? "green" : r.status === "REFUNDED" || r.status === "EXPIRED" ? "amber" : "slate"}>{r.status.toLowerCase()}</Badge>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// ─── payments / offers / help ───────────────────────────────────────────────

function PaymentsCard({ payments, pending, refreshing, onRefresh }: {
  payments: SubPayment[]; pending: number; refreshing: boolean; onRefresh: () => void;
}) {
  const [all, setAll] = useState(false);
  const shown = all ? payments : payments.slice(0, 5);

  return (
    <Card
      title={<span className="flex items-center gap-1.5"><CreditCard className="h-3.5 w-3.5 text-primary" aria-hidden />Payments</span>}
      subtitle={pending > 0 ? `${pending} waiting for the gateway` : "All settled"}
      action={
        <Button size="sm" variant="ghost" loading={refreshing} onClick={onRefresh} title="Check unfinished payments with the gateway">
          <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Refresh
        </Button>
      }
      flush
    >
      {payments.length === 0 ? (
        <div className="p-4"><EmptyState title="No payments yet" body="Plan payments will appear here." /></div>
      ) : (
        <>
          <ul className="divide-y divide-slate-100">
            {shown.map((p) => (
              <li key={p.id} className="flex items-start justify-between gap-2 px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-[12px] font-medium text-slate-800">
                    {p.package?.name ?? "Plan"}{p.cycle?.name ? ` · ${p.cycle.name}` : ""}
                  </p>
                  <p className="mt-0.5 text-[10.5px] text-slate-500">
                    {dateText(p.createdAt)}{p.method ? ` · ${p.method}` : ""}{p.status === "PENDING" ? " · waiting for gateway" : ""}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[12px] font-semibold text-slate-800 tabular-nums">{taka(p.amount)}</p>
                  <div className="mt-1 flex justify-end">
                    <Badge tone={STATE_TONE[p.status] ?? "slate"}>{STATE_LABEL[p.status] ?? p.status}</Badge>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {payments.length > 5 && (
            <button type="button" onClick={() => setAll((v) => !v)} className="w-full border-t border-slate-100 px-3.5 py-2 text-left text-[11px] font-semibold text-primary hover:bg-slate-50">
              {all ? "Show less" : `View all ${payments.length}`}
            </button>
          )}
        </>
      )}
    </Card>
  );
}

function OffersCard({ offers }: { offers: VendorCurrent["offers"] }) {
  const live = offers.filter((o) => o.live);
  if (live.length === 0) return null;
  return (
    <Card title={<span className="flex items-center gap-1.5"><Gift className="h-3.5 w-3.5 text-primary" aria-hidden />Your offers</span>} subtitle="Applied automatically at checkout">
      <ul className="space-y-2">
        {live.map((o) => (
          <li key={o.id} className="flex items-start gap-2 rounded-lg border border-primary-tint bg-primary-tint/50 px-2.5 py-2">
            <Gift className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
            <div className="min-w-0">
              <p className="text-[11.5px] font-medium text-slate-800">{offerValueText(o.kind, o.value)}</p>
              <p className="text-[10.5px] text-slate-500">
                {[o.planName ?? o.featureName, o.endsAt ? `until ${dateText(o.endsAt)}` : null].filter(Boolean).join(" · ")}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function HowItWorks() {
  const steps = [
    "Pick a plan and pay through the gateway the platform has activated.",
    "Your plan starts the moment the gateway confirms the payment.",
    "Page said failed but money left your account? Press Refresh — the gateway is checked again.",
  ];
  return (
    <Card title={<span className="flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden />How it works</span>}>
      <ol className="space-y-2">
        {steps.map((t, i) => (
          <li key={t} className="flex items-start gap-2 text-[11.5px] leading-5 text-slate-600">
            <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary-tint text-[10px] font-bold text-primary">{i + 1}</span>
            {t}
          </li>
        ))}
      </ol>
    </Card>
  );
}

// ─── gateway result ─────────────────────────────────────────────────────────

function CheckoutResultBanner() {
  const params = useSearchParams();
  const result = params.get("result");
  const ref = params.get("ref");
  const [sync] = useVendorSyncPaymentsMutation();
  const [applied, setApplied] = useState(0);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current || !result || (result !== "failed" && result !== "pending")) return;
    ran.current = true;
    sync().unwrap().then((r) => setApplied(r.data.applied)).catch(() => {});
  }, [result, sync]);

  if (!result) return null;
  const effective = applied > 0 ? "paid" : result;
  const views: Record<string, { tone: "green" | "violet" | "amber" | "red"; icon: typeof Info; title: string; body: string }> = {
    paid: { tone: "green", icon: CheckCircle2, title: "Payment received — your plan is active.", body: "Everything is unlocked. You can switch plans any time." },
    pending: { tone: "violet", icon: RefreshCw, title: "Waiting for the gateway.", body: "The gateway has not confirmed the payment yet. Press Refresh in Payments once you have paid — the plan activates the moment it confirms." },
    failed: { tone: "amber", icon: Info, title: "The gateway has not confirmed this payment.", body: "Nothing is marked as paid yet. If money left your account, press Refresh in Payments — the gateway is checked again and the plan activates as soon as it confirms." },
    cancelled: { tone: "red", icon: Info, title: "Payment cancelled.", body: "Nothing was charged. You can try again whenever you like." },
  };
  const view = views[effective];
  if (!view) return null;
  const Icon = view.icon;

  return (
    <div className="mt-3">
      <Notice tone={view.tone}>
        <div className="flex items-start gap-2">
          <Icon className={cx("mt-0.5 h-3.5 w-3.5 shrink-0", effective === "pending" && "animate-spin")} aria-hidden />
          <div>
            <p className="font-semibold">{view.title}</p>
            <p className="mt-0.5">{view.body}</p>
            {ref && <p className="mt-1 font-mono text-[10.5px] opacity-75">Ref {ref}</p>}
          </div>
        </div>
      </Notice>
    </div>
  );
}

// ─── choose modal ───────────────────────────────────────────────────────────

function ChooseModal({ pick, onClose, onDone }: { pick: PlanPick | null; onClose: () => void; onDone: (m: Msg) => void }) {
  const [checkout, { isLoading }] = useVendorCheckoutPlanMutation();
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (pick) setErr(null);
  }, [pick]);

  if (!pick) return null;
  const { plan, cycleId } = pick;
  const price = plan.prices.find((p) => p.cycleId === cycleId) ?? plan.prices[0];
  if (!price) return null;
  const free = Number(price.finalPrice) === 0 || Boolean(plan.freeUntil);
  const saved = Number(price.listPrice) - Number(price.finalPrice);

  async function pay() {
    setErr(null);
    try {
      const r = await checkout({ packageId: plan.id, cycleId }).unwrap();
      const d = r.data;
      if (d.status === "ACTIVE") {
        onDone({ tone: "green", text: `${plan.name} is active — welcome aboard!` });
        onClose();
        return;
      }
      const url = safeGatewayUrl(d.redirectUrl);
      if (!url) {
        setErr("The gateway returned an invalid address. Please try again.");
        return;
      }
      window.location.assign(url);
    } catch (e) {
      setErr(apiError(e));
    }
  }

  return (
    <Modal
      open
      title={`${plan.name} · ${price.cycleName}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Back</Button>
          <Button loading={isLoading} onClick={() => void pay()}>
            {free ? "Activate plan" : `Pay ${taka(price.finalPrice)}`}
          </Button>
        </>
      }
    >
      <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-[12px] text-slate-700">
        <div className="flex items-baseline justify-between gap-2">
          <span>You pay</span>
          <span className="text-[17px] font-semibold text-slate-900 tabular-nums">{free ? "Free" : taka(price.finalPrice)}</span>
        </div>
        {saved > 0 && <p className="mt-0.5 text-right text-[10.5px] font-medium text-[#12805A]">You save {taka(saved)}</p>}
      </div>
      <ul className="mt-3 space-y-1.5 text-[11.5px] leading-5 text-slate-600">
        <li className="flex items-start gap-1.5"><Check className="mt-1 h-3 w-3 shrink-0 text-[#12805A]" aria-hidden />{plan.features.length} feature{plan.features.length === 1 ? "" : "s"} included</li>
        <li className="flex items-start gap-1.5"><CalendarClock className="mt-1 h-3 w-3 shrink-0 text-slate-400" aria-hidden />Valid for {perCycle(price.months)}</li>
        <li className="flex items-start gap-1.5"><ShieldCheck className="mt-1 h-3 w-3 shrink-0 text-slate-400" aria-hidden />The plan starts only after the gateway verifies your payment</li>
      </ul>
      {err && <div className="mt-3"><Notice tone="red">{err}</Notice></div>}
    </Modal>
  );
}
