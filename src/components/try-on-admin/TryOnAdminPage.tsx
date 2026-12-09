"use client";

// Admin › Try-On console. Visual language matches the payout /
// vendor-performance consoles: payouts/ui kit tokens, hairline borders,
// h-9 controls, compact tables, right-side edit panels.
// Logic and API surface are unchanged from the billing/ui version.

import { useState, type ReactNode } from "react";
import { useGetMeQuery } from "@/features/authApi";
import {
  Badge, Button, EmptyState, Notice, PageHeader, PageTabs, Skeleton, Toggle,
  cx, inputCls,
} from "@/components/payouts/ui";
import { apiError } from "@/features/billingApi";
import {
  useTryOnProvidersQuery, useTryOnSaveProviderMutation, useTryOnDeleteProviderMutation,
  useTryOnSaveCredentialsMutation, useTryOnTestProviderMutation,
  useTryOnCategoriesQuery, useTryOnSaveCategoryMutation,
  useTryOnSettingsQuery, useTryOnSaveSettingsMutation, useTryOnAuditHistoryQuery,
  useTryOnGrantMutation, useTryOnAdminWalletQuery, useTryOnUsageQuery, useTryOnAdminReservationsQuery,
  type TryOnProvider, type TryOnDefaults, type TryOnCategory,
} from "@/features/tryOnApi";
import { Copy, Info, Play, Plus, Trash2, Wallet, X } from "lucide-react";

const TABS = [
  { key: "providers", label: "Providers" },
  { key: "settings", label: "Settings" },
  { key: "categories", label: "Categories" },
  { key: "wallet", label: "Wallet" },
  { key: "usage", label: "Usage" },
];
const TYPES = ["APPAREL", "BEAUTY", "SURFACE"];

// ─── local primitives (spec: compact rows, tooltip hints, id cells) ────────

const th = "h-8 whitespace-nowrap border-b border-[#E2EAF1] px-2.5 py-1.5 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-[#647789]";
const td = "h-9 border-b border-[#EFF4F9] px-2.5 py-1.5 align-middle text-[12.5px] text-[#33475B]";
const tbl = "w-full min-w-[640px] border-collapse text-left text-[12.5px]";

function Kpi({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="flex h-16 items-center justify-between gap-3 rounded-lg border border-[#E2EAF1] bg-white px-3.5 transition-colors duration-150 hover:border-primary/40">
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#647789]">{label}</p>
        <p className="mt-0.5 truncate text-[19px] font-bold leading-6 tabular-nums text-[#172B3A]">{value}</p>
      </div>
      {sub && <div className="shrink-0 text-right text-[11px] text-[#647789]">{sub}</div>}
    </div>
  );
}

function Hint({ text }: { text: string }) {
  return (
    <span className="group relative ml-1 inline-flex align-middle">
      <Info className="h-3 w-3 cursor-help text-[#8AA0B2]" />
      <span className="pointer-events-none absolute left-1/2 top-full z-30 mt-1 hidden w-56 -translate-x-1/2 rounded-md border border-[#E2EAF1] bg-[#15324B] px-2 py-1.5 text-[11px] font-normal leading-4 text-white shadow-lg group-hover:block">
        {text}
      </span>
    </span>
  );
}

function F({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx("block", className)}>
      <span className="mb-1 flex items-center text-[11px] font-semibold text-[#4A6478]">
        {label}{hint && <Hint text={hint} />}
      </span>
      {children}
    </label>
  );
}

function IdCell({ id }: { id: string }) {
  const short = id.length > 14 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id;
  return (
    <span className="inline-flex items-center gap-1">
      <code className="text-[11px] text-[#647789]" title={id}>{short}</code>
      <button
        type="button"
        aria-label="Copy id"
        className="rounded p-0.5 text-[#8AA0B2] hover:bg-[#EFF4F9] hover:text-[#15324B]"
        onClick={() => void navigator.clipboard?.writeText(id)}
      ><Copy className="h-3 w-3" /></button>
    </span>
  );
}

/** Right split-panel ≥1024px, bottom sheet below; 300ms ease-in-out, reduced-motion safe. */
function Panel({ open, title, subtitle, onClose, children, footer, wide }: {
  open: boolean; title: string; subtitle?: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100]">
      <div className="absolute inset-0 bg-[#15324B]/45 backdrop-blur-[2px] transition-opacity duration-300 motion-reduce:transition-none" onClick={onClose} />
      <div
        role="dialog" aria-modal="true" aria-label={title}
        className={cx(
          "absolute flex flex-col bg-white shadow-[-8px_0_24px_-12px_rgba(21,50,75,0.18)]",
          "inset-x-0 bottom-0 max-h-[85vh] rounded-t-2xl transition-transform duration-300 ease-in-out motion-reduce:transition-none lg:inset-y-0 lg:left-auto lg:right-0 lg:max-h-none lg:rounded-none lg:rounded-l-xl",
          wide ? "lg:w-[560px]" : "lg:w-[440px]",
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E2EAF1] px-4 py-3">
          <div className="min-w-0">
            <h2 className="truncate text-[14px] font-semibold text-[#172B3A]">{title}</h2>
            {subtitle && <p className="mt-0.5 truncate text-[11px] text-[#647789]">{subtitle}</p>}
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded p-1 text-[#647789] hover:bg-[#EFF4F9] hover:text-[#172B3A]"><X className="h-4 w-4" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-3.5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-[#E2EAF1] px-4 py-2.5">{footer}</div>}
      </div>
    </div>
  );
}

function Err({ text }: { text: string }) { return <Notice tone="red">{text}</Notice>; }

/** Spec card: 8px radius, hairline border, no shadow, 12-14px padding, no nesting. */
function Section({ children, className, title, action, flush }: {
  children: ReactNode; className?: string; title?: ReactNode; action?: ReactNode; flush?: boolean;
}) {
  return (
    <section className={cx("rounded-lg border border-[#E2EAF1] bg-white", className)}>
      {(title || action) && (
        <div className="flex min-h-10 flex-wrap items-center justify-between gap-2 border-b border-[#EFF4F9] px-3.5 py-2">
          <div className="min-w-0">{title && <h2 className="text-[13px] font-semibold text-[#172B3A]">{title}</h2>}</div>
          {action}
        </div>
      )}
      <div className={flush ? "" : "p-3.5"}>{children}</div>
    </section>
  );
}

// ─── page ──────────────────────────────────────────────────────────────────

export default function TryOnAdminPage() {
  const { data: me, isLoading } = useGetMeQuery();
  const [tab, setTab] = useState("providers");
  if (isLoading) {
    return (
      <div className="min-h-full rounded-xl bg-[#F6F9FC] p-3 sm:p-5 lg:p-6">
        <Skeleton rows={6} />
      </div>
    );
  }
  if (me?.data?.role !== "ADMIN") {
    return (
      <div className="min-h-full rounded-xl bg-[#F6F9FC] p-3 sm:p-5 lg:p-6">
        <Section><p className="text-[13px] text-[#4A6478]">Try-On admin is available to FinixMart administrators only.</p></Section>
      </div>
    );
  }
  return (
    <div className="min-h-full rounded-xl bg-[#F6F9FC] p-3 sm:p-4 lg:p-5">
      <PageHeader title="Virtual Try-On" icon={<Wallet className="h-4 w-4" />} />
      <PageTabs items={TABS} active={tab} onChange={setTab} label="Try-On sections" />
      {tab === "providers" && <ProvidersTab />}
      {tab === "settings" && <SettingsTab />}
      {tab === "categories" && <CategoriesTab />}
      {tab === "wallet" && <WalletTab />}
      {tab === "usage" && <UsageTab />}
    </div>
  );
}

// ─── Providers ─────────────────────────────────────────────────────────────

function ProvidersTab() {
  const { data, isLoading, isError, refetch } = useTryOnProvidersQuery();
  const [save, { isLoading: saving }] = useTryOnSaveProviderMutation();
  const [del] = useTryOnDeleteProviderMutation();
  const [test] = useTryOnTestProviderMutation();
  const [credsFor, setCredsFor] = useState<TryOnProvider | null>(null);
  const [editing, setEditing] = useState<Partial<TryOnProvider> | null>(null);
  const [msg, setMsg] = useState<{ tone: "green" | "red"; text: string } | null>(null);
  const [testResult, setTestResult] = useState<Record<string, string>>({});
  const providers = data?.data ?? [];

  const act = async (fn: () => Promise<unknown>, okText: string) => {
    setMsg(null);
    try { await fn(); setMsg({ tone: "green", text: okText }); } catch (e) { setMsg({ tone: "red", text: apiError(e) }); }
  };
  const blank = { kind: "MOCK" as const, isActive: true, supportedTypes: ["APPAREL"], priority: 100, timeoutMs: 30000, authType: "NONE" };

  return (
    <Section
      title="Providers"
      action={<Button size="sm" onClick={() => setEditing(blank)}><Plus className="h-3.5 w-3.5" />New</Button>}
    >
      {msg && <div className="mb-3"><Notice tone={msg.tone as any}>{msg.text}</Notice></div>}
      {isLoading ? <Skeleton rows={3} /> : isError ? (
        <EmptyState title="Couldn't load providers" body="The try-on providers endpoint didn't respond." action={<Button size="sm" variant="secondary" onClick={() => refetch()}>Retry</Button>} />
      ) : !providers.length ? (
        <EmptyState title="No providers yet" body="Add the mock provider first — it powers development and admin test renders." action={<Button size="sm" onClick={() => setEditing(blank)}>Add mock provider</Button>} />
      ) : (
        <div className="overflow-x-auto">
          <table className={tbl}>
            <thead><tr>{["Provider", "Kind", "Types", "Prio", "Status", ""].map((h, i) => <th key={i} className={th}>{h}</th>)}</tr></thead>
            <tbody>
              {providers.map((p) => (
                <tr key={p.id} className="group">
                  <td className={td}>
                    <div className="font-medium text-[#172B3A]">{p.name}</div>
                    <div className="flex items-center gap-1.5 text-[11px] text-[#647789]"><code>{p.key}</code>{p.baseUrl && <span className="truncate">· {p.baseUrl}</span>}</div>
                  </td>
                  <td className={td}><Badge tone={p.kind === "MOCK" ? "violet" : "blue"}>{p.kind}</Badge></td>
                  <td className={td}><span className="text-[11.5px]">{(p.supportedTypes ?? []).join(", ") || "—"}</span></td>
                  <td className={td}><span className="tabular-nums">{p.priority}</span></td>
                  <td className={td}><Badge tone={p.isActive ? "green" : "slate"} dot>{p.isActive ? "Active" : "Off"}</Badge></td>
                  <td className={cx(td, "whitespace-nowrap text-right")}>
                    <div className="flex items-center justify-end gap-0.5">
                      <Button size="sm" variant="ghost" title="Test provider" onClick={async () => {
                        setTestResult((m) => ({ ...m, [p.id]: "…" }));
                        try { const r = await test(p.id).unwrap(); setTestResult((m) => ({ ...m, [p.id]: r.data.ok ? `✓ ${r.data.latencyMs}ms` : `✗ ${r.data.detail ?? "failed"}` })); }
                        catch (e) { setTestResult((m) => ({ ...m, [p.id]: `✗ ${apiError(e)}` })); }
                      }}><Play className="h-3 w-3" /></Button>
                      {testResult[p.id] && <span className="px-1 text-[10.5px] text-[#647789]">{testResult[p.id]}</span>}
                      <Button size="sm" variant="ghost" title="Credentials" onClick={() => setCredsFor(p)}>Key</Button>
                      <Button size="sm" variant="ghost" title="Edit" onClick={() => setEditing(p)}>Edit</Button>
                      <Button size="sm" variant="ghost" title="Delete" onClick={() => act(() => del(p.id).unwrap(), "Provider removed.")}><Trash2 className="h-3 w-3" /></Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ProviderPanel provider={editing} providers={providers} saving={saving}
        onClose={() => setEditing(null)}
        onSave={async (body) => { await act(() => save({ id: editing?.id, body }).unwrap(), "Provider saved."); setEditing(null); }} />
      <CredentialsPanel provider={credsFor} onClose={() => setCredsFor(null)} />
    </Section>
  );
}

function ProviderPanel({ provider, providers, saving, onClose, onSave }: {
  provider: Partial<TryOnProvider> | null; providers: TryOnProvider[]; saving: boolean;
  onClose: () => void; onSave: (body: Record<string, unknown>) => Promise<void>;
}) {
  const [f, setF] = useState<Partial<TryOnProvider> | null>(provider);
  const [err, setErr] = useState<string | null>(null);
  const [types, setTypes] = useState<string[]>(provider?.supportedTypes ?? ["APPAREL"]);
  const [mock, setMock] = useState({ delayMs: "", failEvery: "", failMessage: "" });
  // re-seed local state whenever a different provider is opened
  const key = provider?.id ?? "new";
  const [seen, setSeen] = useState(key);
  if (seen !== key) { setSeen(key); setF(provider); setTypes(provider?.supportedTypes ?? ["APPAREL"]); setErr(null); }
  if (!provider || !f) return null;
  const toggleType = (t: string) => setTypes((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));
  const submit = async () => {
    setErr(null);
    try {
      const body: Record<string, unknown> = {
        name: f.name, kind: f.kind, baseUrl: f.baseUrl || null, authType: f.authType ?? "NONE",
        supportedTypes: types, priority: Number(f.priority ?? 100), isActive: f.isActive !== false,
        fallbackProviderId: f.fallbackProviderId || null, timeoutMs: Number(f.timeoutMs ?? 30000),
      };
      if (f.kind === "MOCK") {
        body.mockConfig = {
          ...(mock.delayMs ? { delayMs: Number(mock.delayMs) } : {}),
          ...(mock.failEvery ? { failEvery: Number(mock.failEvery) } : {}),
          ...(mock.failMessage ? { failMessage: mock.failMessage } : {}),
        };
      }
      await onSave(body);
    } catch (e) { setErr(apiError(e)); }
  };
  return (
    <Panel open title={provider.id ? `Edit ${provider.name}` : "New provider"} subtitle={provider.id ?? undefined} onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit} loading={saving}>Save</Button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <F label="Name"><input className={inputCls} value={f.name ?? ""} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Mock provider" /></F>
        <F label="Key" hint="Stable identifier; can't be changed."><input className={inputCls} value={f.key ?? ""} disabled={!!provider.id} onChange={(e) => setF({ ...f, key: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, "-") })} placeholder="mock" /></F>
        <F label="Kind">
          <select className={inputCls} value={f.kind ?? "MOCK"} onChange={(e) => setF({ ...f, kind: e.target.value as TryOnProvider["kind"] })}>
            <option value="MOCK">MOCK</option><option value="HTTP_API">HTTP_API</option><option value="SELF_HOSTED">SELF_HOSTED</option>
          </select>
        </F>
        <F label="Auth">
          <select className={inputCls} value={f.authType ?? "NONE"} onChange={(e) => setF({ ...f, authType: e.target.value })}>
            <option value="NONE">None</option><option value="API_KEY">API key</option><option value="BEARER">Bearer</option><option value="CUSTOM_HEADER">Custom header</option>
          </select>
        </F>
        <F label="Base URL" hint="HTTP_API / SELF_HOSTED only."><input className={inputCls} value={f.baseUrl ?? ""} onChange={(e) => setF({ ...f, baseUrl: e.target.value })} placeholder="https://…" /></F>
        <F label="Timeout (ms)"><input type="number" className={inputCls} value={f.timeoutMs ?? 30000} onChange={(e) => setF({ ...f, timeoutMs: Number(e.target.value) })} /></F>
        <F label="Priority" hint="Lower wins when several providers fit."><input type="number" className={inputCls} value={f.priority ?? 100} onChange={(e) => setF({ ...f, priority: Number(e.target.value) })} /></F>
        <F label="Fallback">
          <select className={inputCls} value={f.fallbackProviderId ?? ""} onChange={(e) => setF({ ...f, fallbackProviderId: e.target.value || null })}>
            <option value="">None</option>
            {providers.filter((p) => p.id !== provider.id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </F>
      </div>
      <div className="mt-4">
        <p className="mb-1.5 text-[11px] font-semibold text-[#4A6478]">Types</p>
        <div className="flex flex-wrap gap-1.5">
          {TYPES.map((t) => (
            <button key={t} type="button" onClick={() => toggleType(t)}
              className={cx("h-7 rounded-md border px-2.5 text-[11px] font-semibold transition-colors", types.includes(t) ? "border-primary bg-primary-tint text-primary" : "border-[#C9D6E2] bg-white text-[#647789] hover:border-[#8AA0B2]")}>
              {t}
            </button>
          ))}
        </div>
      </div>
      {f.kind === "MOCK" && (
        <div className="mt-4 grid gap-3 rounded-lg border border-[#E2EAF1] bg-[#F6F9FC] p-3 sm:grid-cols-3">
          <F label="Delay (ms)"><input type="number" className={inputCls} value={mock.delayMs} onChange={(e) => setMock({ ...mock, delayMs: e.target.value })} placeholder="0" /></F>
          <F label="Fail every N"><input type="number" className={inputCls} value={mock.failEvery} onChange={(e) => setMock({ ...mock, failEvery: e.target.value })} placeholder="0" /></F>
          <F label="Fail msg"><input className={inputCls} value={mock.failMessage} onChange={(e) => setMock({ ...mock, failMessage: e.target.value })} placeholder="mock failure" /></F>
        </div>
      )}
      <div className="mt-4"><Toggle checked={f.isActive !== false} onChange={(v) => setF({ ...f, isActive: v })} label="Active" /></div>
      {err && <div className="mt-3"><Err text={err} /></div>}
    </Panel>
  );
}

function CredentialsPanel({ provider, onClose }: { provider: TryOnProvider | null; onClose: () => void }) {
  const [save, { isLoading }] = useTryOnSaveCredentialsMutation();
  const [f, setF] = useState({ apiKey: "", apiSecret: "", headerName: "", isActive: true });
  const [msg, setMsg] = useState<{ tone: "green" | "red"; text: string } | null>(null);
  const [seen, setSeen] = useState<string | null>(null);
  if (provider && seen !== provider.id) {
    setSeen(provider.id);
    setF({ apiKey: "", apiSecret: "", headerName: provider.credential?.headerName ?? "", isActive: provider.credential?.isActive !== false });
    setMsg(null);
  }
  if (!provider) return null;
  const submit = async () => {
    setMsg(null);
    try {
      await save({ id: provider.id, body: { apiKey: f.apiKey || undefined, apiSecret: f.apiSecret || undefined, headerName: f.headerName || null, isActive: f.isActive } }).unwrap();
      setMsg({ tone: "green", text: "Saved — AES-256-GCM at rest." });
      setF({ apiKey: "", apiSecret: "", headerName: f.headerName, isActive: f.isActive });
    } catch (e) { setMsg({ tone: "red", text: apiError(e) }); }
  };
  return (
    <Panel open title={`Credentials — ${provider.name}`} onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>Close</Button><Button onClick={submit} loading={isLoading}>Save</Button></>}>
      <div className="space-y-3">
        <F label="API key" hint={provider.credential?.apiKey ? `Stored: ${provider.credential.apiKey}` : "Not set"}>
          <input className={inputCls} type="password" autoComplete="new-password" value={f.apiKey} onChange={(e) => setF({ ...f, apiKey: e.target.value })} placeholder="••••••••" />
        </F>
        <F label="API secret" hint={provider.credential?.apiSecret ? "Stored (masked)" : "Not set"}>
          <input className={inputCls} type="password" autoComplete="new-password" value={f.apiSecret} onChange={(e) => setF({ ...f, apiSecret: e.target.value })} placeholder="••••••••" />
        </F>
        <F label="Header name" hint="CUSTOM_HEADER auth only."><input className={inputCls} value={f.headerName} onChange={(e) => setF({ ...f, headerName: e.target.value })} placeholder="X-Api-Key" /></F>
        <Toggle checked={f.isActive} onChange={(v) => setF({ ...f, isActive: v })} label="Active" />
        {msg && <Notice tone={msg.tone as any}>{msg.text}</Notice>}
      </div>
    </Panel>
  );
}

// ─── Settings ──────────────────────────────────────────────────────────────

function SettingsTab() {
  const { data, isLoading, isError, refetch } = useTryOnSettingsQuery();
  const [save, { isLoading: saving }] = useTryOnSaveSettingsMutation();
  const { data: history } = useTryOnAuditHistoryQuery();
  const [d, setD] = useState<Partial<TryOnDefaults> | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [msg, setMsg] = useState<{ tone: "green" | "red"; text: string } | null>(null);
  const cur = d ?? data?.data?.defaults;
  const dirty = !!d;

  const set = (patch: Partial<TryOnDefaults>) => setD({ ...(cur as TryOnDefaults), ...patch });
  const setCost = (t: string, v: string) => set({ costs: { ...(cur?.costs ?? {}), [t]: Number(v) } });
  const setRl = (k: keyof TryOnDefaults["rateLimits"], v: string) => set({ rateLimits: { ...(cur?.rateLimits ?? {} as any), [k]: Number(v) } as any });

  const submit = async () => {
    setMsg(null);
    try {
      await save({ defaults: cur as TryOnDefaults }).unwrap();
      setMsg({ tone: "green", text: "Saved — audit-logged." });
      setD(null);
    } catch (e) { setMsg({ tone: "red", text: apiError(e) }); }
  };

  if (isLoading) return <Section><Skeleton rows={6} /></Section>;
  if (isError || !cur) return <Section><EmptyState title="Couldn't load settings" action={<Button size="sm" variant="secondary" onClick={() => refetch()}>Retry</Button>} /></Section>;

  const num = (v: number | undefined, setV: (n: number) => void, min = 0) => (
    <input type="number" min={min} className={inputCls} value={v ?? ""} onChange={(e) => setV(Number(e.target.value))} />
  );

  return (
    <div className="space-y-3">
      {msg && <Notice tone={msg.tone as any}>{msg.text}</Notice>}
      <Section title="Defaults" action={
        <div className="flex items-center gap-2">
          {dirty && <Badge tone="amber">Unsaved</Badge>}
          <Button size="sm" variant="secondary" onClick={() => setShowHistory(!showHistory)}>History</Button>
          <Button size="sm" onClick={submit} loading={saving} disabled={!dirty}>Save</Button>
        </div>
      }>
        <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
          <div className="sm:col-span-2 xl:col-span-3">
            <div className="mb-1.5 flex items-center gap-2">
              <span className="text-[11px] font-semibold text-[#4A6478]">Enabled types</span>
              <Hint text="Types shoppers can try on; per-category config picks the provider." />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {TYPES.map((t) => {
                const on = (cur.enabledTypes ?? []).includes(t);
                return (
                  <button key={t} type="button" onClick={() => set({ enabledTypes: on ? (cur.enabledTypes ?? []).filter((x) => x !== t) : [...(cur.enabledTypes ?? []), t] })}
                    className={cx("h-7 rounded-md border px-2.5 text-[11px] font-semibold transition-colors", on ? "border-primary bg-primary-tint text-primary" : "border-[#C9D6E2] bg-white text-[#647789] hover:border-[#8AA0B2]")}>
                    {t}
                  </button>
                );
              })}
            </div>
            <div className="mt-2.5 grid gap-3 sm:grid-cols-3">
              {TYPES.map((t) => (
                <F key={t} label={`Cost · ${t}`}><input type="number" min={0} className={inputCls} value={cur.costs?.[t] ?? 0} onChange={(e) => setCost(t, e.target.value)} /></F>
              ))}
            </div>
          </div>
          <Toggle checked={cur.userFreeEnabled !== false} onChange={(v) => set({ userFreeEnabled: v })} label="User free tries" />
          <F label="Free / user / mo">{num(cur.userFreePerMonth, (v) => set({ userFreePerMonth: v }))}</F>
          <F label="Budget / mo" hint="Platform-funded tries stop at this cap. 0 = unlimited.">{num(cur.platformMonthlyBudgetCredits, (v) => set({ platformMonthlyBudgetCredits: v }))}</F>
          <F label="Photo TTL (h)">{num(cur.photoRetentionHours, (v) => set({ photoRetentionHours: v }), 1)}</F>
          <F label="Result TTL (h)">{num(cur.resultRetentionHours, (v) => set({ resultRetentionHours: v }), 1)}</F>
          <F label="Hold TTL (min)">{num(cur.reservationTtlMinutes, (v) => set({ reservationTtlMinutes: v }), 1)}</F>
          <F label="Render timeout (ms)">{num(cur.renderTimeoutMs, (v) => set({ renderTimeoutMs: v }), 1000)}</F>
          <Toggle checked={cur.planCreditRollover === true} onChange={(v) => set({ planCreditRollover: v })} label="Plan rollover" />
          <F label="Consent ver"><input className={inputCls} value={cur.consentVersion ?? ""} onChange={(e) => set({ consentVersion: e.target.value })} /></F>
        </div>
        <div className="mt-4 border-t border-[#EFF4F9] pt-3">
          <p className="mb-2 text-[11px] font-semibold text-[#4A6478]">Rate limits</p>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <F label="Cfg/min/IP">{num(cur.rateLimits?.configPerMinPerIp, (v) => setRl("configPerMinPerIp", String(v)), 1)}</F>
            <F label="Photos/h/user">{num(cur.rateLimits?.photosPerHourPerUser, (v) => setRl("photosPerHourPerUser", String(v)), 1)}</F>
            <F label="Photos/h/IP">{num(cur.rateLimits?.photosPerHourPerIp, (v) => setRl("photosPerHourPerIp", String(v)), 1)}</F>
            <F label="Tries/h/user">{num(cur.rateLimits?.reservationsPerHourPerUser, (v) => setRl("reservationsPerHourPerUser", String(v)), 1)}</F>
            <F label="Tries/h/IP">{num(cur.rateLimits?.reservationsPerHourPerIp, (v) => setRl("reservationsPerHourPerIp", String(v)), 1)}</F>
          </div>
        </div>
      </Section>
      {showHistory && (
        <Section title="Settings history" flush>
          <HistoryList rows={(history?.data ?? []).filter((r) => r.entity === "TryOnSetting")} />
        </Section>
      )}
    </div>
  );
}

function HistoryList({ rows }: { rows: { id: string; action: string; createdAt: string; user?: { name?: string | null; email?: string | null } | null; oldData?: unknown; newData?: unknown }[] }) {
  if (!rows.length) return <p className="px-4 py-6 text-center text-[12px] text-[#647789]">No settings changes recorded yet.</p>;
  return (
    <div className="overflow-x-auto">
      <table className={tbl}>
        <thead><tr><th className={th}>When</th><th className={th}>Who</th><th className={th}>Change</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className={td}>{new Date(r.createdAt).toLocaleString()}</td>
              <td className={td}>{r.user?.name ?? r.user?.email ?? "—"}</td>
              <td className={cx(td, "max-w-[420px]")}>
                <code className="block truncate text-[11px]" title={`${r.action} ${JSON.stringify(r.oldData ?? {})} → ${JSON.stringify(r.newData ?? {})}`}>
                  {r.action} · {JSON.stringify(r.oldData ?? {})} → {JSON.stringify(r.newData ?? {})}
                </code>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Categories ────────────────────────────────────────────────────────────

function CategoriesTab() {
  const { data, isLoading, isError, refetch } = useTryOnCategoriesQuery();
  const { data: provRes } = useTryOnProvidersQuery();
  const providers = provRes?.data ?? [];
  const [filter, setFilter] = useState("");
  const [onlyOn, setOnlyOn] = useState(false);
  const [editing, setEditing] = useState<TryOnCategory | null>(null);
  const cats = (data?.data ?? []).filter((c) => {
    if (onlyOn && !c.tryOn?.enabled) return false;
    if (filter && !c.name.toLowerCase().includes(filter.toLowerCase())) return false;
    return true;
  });
  return (
    <Section title="Categories" flush
      action={
        <div className="flex items-center gap-1.5">
          <input className={cx(inputCls, "h-9 w-40 text-[12px]")} placeholder="Search…" value={filter} onChange={(e) => setFilter(e.target.value)} />
          <Button size="sm" variant={onlyOn ? "primary" : "secondary"} onClick={() => setOnlyOn(!onlyOn)}>On</Button>
        </div>
      }>
      {isLoading ? <div className="p-4"><Skeleton rows={5} /></div> : isError ? (
        <div className="p-4"><EmptyState title="Couldn't load categories" action={<Button size="sm" variant="secondary" onClick={() => refetch()}>Retry</Button>} /></div>
      ) : !cats.length ? (
        <div className="p-4"><EmptyState title="No categories match" body="Try clearing the filter." /></div>
      ) : (
        <div className="overflow-x-auto">
          <table className={tbl}>
            <thead><tr><th className={th}>Category</th><th className={th}>Type</th><th className={th}>Provider</th><th className={th}>Free/mo</th><th className={th}>Status</th><th className={th} /></tr></thead>
            <tbody>
              {cats.map((c) => (
                <CategoryRow key={c.id} cat={c} providers={providers} onEdit={() => setEditing(c)} />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <CategoryPanel cat={editing} providers={providers} onClose={() => setEditing(null)} />
    </Section>
  );
}

function CategoryRow({ cat, providers, onEdit }: { cat: TryOnCategory; providers: TryOnProvider[]; onEdit: () => void }) {
  const t = cat.tryOn;
  const prov = providers.find((p) => p.id === t?.providerId);
  return (
    <tr>
      <td className={td}><span className="font-medium text-[#172B3A]" style={{ paddingLeft: cat.parentId ? 14 : 0 }}>{cat.name}</span></td>
      <td className={td}>{t?.tryOnType ?? "—"}</td>
      <td className={td}>{prov?.name ?? (t?.providerId ? <IdCell id={t.providerId} /> : "—")}</td>
      <td className={td}><span className="tabular-nums">{t?.freeTriesPerMonth ?? "—"}</span></td>
      <td className={td}><Badge tone={t?.enabled ? "green" : "slate"} dot>{t?.enabled ? "On" : "Off"}</Badge></td>
      <td className={cx(td, "text-right")}><Button size="sm" variant="ghost" onClick={onEdit}>Edit</Button></td>
    </tr>
  );
}

function CategoryPanel({ cat, providers, onClose }: { cat: TryOnCategory | null; providers: TryOnProvider[]; onClose: () => void }) {
  const [save, { isLoading }] = useTryOnSaveCategoryMutation();
  const activeProviders = providers.filter((p) => p.isActive);
  const t = cat?.tryOn;
  const [f, setF] = useState({ enabled: false, tryOnType: "APPAREL", providerId: "", fallbackProviderId: "", freeTriesPerMonth: "", assetPolicy: "GARMENT_IMAGE" });
  const [err, setErr] = useState<string | null>(null);
  const [seen, setSeen] = useState<string | null>(null);
  if (cat && seen !== cat.id) {
    setSeen(cat.id);
    setF({
      enabled: t?.enabled ?? false,
      tryOnType: t?.tryOnType ?? "APPAREL",
      providerId: t?.providerId ?? "",
      fallbackProviderId: t?.fallbackProviderId ?? "",
      freeTriesPerMonth: t?.freeTriesPerMonth != null ? String(t.freeTriesPerMonth) : "",
      assetPolicy: (t?.assetPolicy?.required ?? ["GARMENT_IMAGE"]).join(","),
    });
    setErr(null);
  }
  if (!cat) return null;
  const submit = async () => {
    setErr(null);
    try {
      await save({
        categoryId: cat.id,
        body: {
          enabled: f.enabled, tryOnType: f.tryOnType,
          providerId: f.providerId || null, fallbackProviderId: f.fallbackProviderId || null,
          freeTriesPerMonth: f.freeTriesPerMonth === "" ? null : Number(f.freeTriesPerMonth),
          assetPolicy: { required: f.assetPolicy.split(",").map((s) => s.trim()).filter(Boolean) },
        },
      }).unwrap();
      onClose();
    } catch (e) { setErr(apiError(e)); }
  };
  return (
    <Panel open title={cat.name} subtitle="Try-on config" onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit} loading={isLoading}>Save</Button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><Toggle checked={f.enabled} onChange={(v) => setF({ ...f, enabled: v })} label="Enabled" /></div>
        <F label="Type">
          <select className={inputCls} value={f.tryOnType} onChange={(e) => setF({ ...f, tryOnType: e.target.value })}>
            {TYPES.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </F>
        <F label="Provider">
          <select className={inputCls} value={f.providerId} onChange={(e) => setF({ ...f, providerId: e.target.value })}>
            <option value="">None</option>
            {activeProviders.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.kind})</option>)}
          </select>
        </F>
        <F label="Fallback">
          <select className={inputCls} value={f.fallbackProviderId} onChange={(e) => setF({ ...f, fallbackProviderId: e.target.value })}>
            <option value="">None</option>
            {activeProviders.filter((p) => p.id !== f.providerId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </F>
        <F label="Free tries/mo" hint="Empty = inherit global."><input type="number" min={0} className={inputCls} value={f.freeTriesPerMonth} onChange={(e) => setF({ ...f, freeTriesPerMonth: e.target.value })} placeholder="inherit" /></F>
        <F label="Assets" hint="Comma-separated, e.g. GARMENT_IMAGE"><input className={inputCls} value={f.assetPolicy} onChange={(e) => setF({ ...f, assetPolicy: e.target.value })} /></F>
      </div>
      {err && <div className="mt-3"><Err text={err} /></div>}
    </Panel>
  );
}

// ─── Wallet / Grant ────────────────────────────────────────────────────────

function WalletTab() {
  const [vendorId, setVendorId] = useState("");
  const { data, isLoading, isError } = useTryOnAdminWalletQuery(vendorId, { skip: !vendorId });
  const w = data?.data;
  return (
    <div className="space-y-3">
      <Section title="Vendor wallet" action={
        <input className={cx(inputCls, "h-9 w-56 text-[12px]")} placeholder="Vendor ID…" value={vendorId} onChange={(e) => setVendorId(e.target.value)} />
      }>
        {!vendorId ? (
          <EmptyState title="Enter a vendor ID" body="Balances are derived from the credit ledger." />
        ) : isLoading ? <Skeleton rows={2} /> : isError ? (
          <EmptyState title="Vendor not found" />
        ) : w ? (
          <div>
            <p className="mb-2 text-[12px] font-semibold text-[#172B3A]">{w.vendor?.storeName ?? vendorId} <IdCell id={vendorId} /></p>
            <div className="grid gap-2 sm:grid-cols-3">
              <Kpi label="Plan / mo" value={w.plan?.available ?? 0} sub={`held ${w.plan?.held ?? 0}`} />
              <Kpi label="Wallet" value={w.wallet?.available ?? 0} sub={`held ${w.wallet?.held ?? 0}`} />
              <Kpi label="Test pool" value={w.test?.available ?? 0} sub={`held ${w.test?.held ?? 0}`} />
            </div>
            {!!w.recentEntries?.length && (
              <div className="mt-3 overflow-x-auto">
                <table className={tbl}>
                  <thead><tr><th className={th}>When</th><th className={th}>Pool</th><th className={th}>Reason</th><th className={th}>Δ</th><th className={th}>Note</th></tr></thead>
                  <tbody>
                    {w.recentEntries.slice(0, 15).map((l: any) => (
                      <tr key={l.id}>
                        <td className={td}>{new Date(l.createdAt).toLocaleString()}</td>
                        <td className={td}><Badge tone="blue">{l.pool}</Badge></td>
                        <td className={td}>{l.reason}</td>
                        <td className={cx(td, "font-semibold tabular-nums", l.delta < 0 ? "text-[#C03B3B]" : "text-[#12805A]")}>{l.delta > 0 ? `+${l.delta}` : l.delta}</td>
                        <td className={cx(td, "max-w-[200px]")}><span className="block truncate" title={l.note ?? ""}>{l.note ?? "—"}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}
      </Section>
      <GrantCard initialVendor={vendorId} />
    </div>
  );
}

function GrantCard({ initialVendor }: { initialVendor: string }) {
  const [grant] = useTryOnGrantMutation();
  const [open, setOpen] = useState(false);
  const [vendorId, setVendorId] = useState(initialVendor);
  const [form, setForm] = useState({ credits: "", note: "", pool: "WALLET" as "WALLET" | "TEST" });
  const [msg, setMsg] = useState<{ tone: "green" | "red"; text: string } | null>(null);
  const submit = async () => {
    setMsg(null);
    try {
      await grant({ vendorId, credits: Number(form.credits), note: form.note, pool: form.pool, idempotencyKey: `grant:${vendorId}:${form.pool}:${Date.now()}` }).unwrap();
      setMsg({ tone: "green", text: "Granted — ledger entry written." });
      setForm({ credits: "", note: "", pool: form.pool });
    } catch (e) { setMsg({ tone: "red", text: apiError(e) }); }
  };
  return (
    <>
      <Section title="Grant credits" action={<Button size="sm" onClick={() => setOpen(true)}><Plus className="h-3.5 w-3.5" />Grant</Button>}>
        <p className="text-[12px] text-[#647789]">Idempotent GRANT ledger entries — balances are derived, never stored counters.</p>
      </Section>
      <Panel open={open} title="Grant credits" subtitle={vendorId || undefined} onClose={() => setOpen(false)}
        footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={submit} disabled={!vendorId || !form.credits || !form.note}>Grant</Button></>}>
        <div className="grid gap-3">
          <F label="Pool">
            <select className={inputCls} value={form.pool} onChange={(e) => setForm({ ...form, pool: e.target.value as "WALLET" | "TEST" })}>
              <option value="WALLET">Vendor wallet</option><option value="TEST">Admin test pool</option>
            </select>
          </F>
          <F label="Vendor ID"><input className={inputCls} value={vendorId} onChange={(e) => setVendorId(e.target.value)} placeholder="required" /></F>
          <F label="Credits"><input type="number" min={1} className={inputCls} value={form.credits} onChange={(e) => setForm({ ...form, credits: e.target.value })} /></F>
          <F label="Note" hint="Required — written to the audit trail."><input className={inputCls} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="why this grant" /></F>
          {msg && <Notice tone={msg.tone as any}>{msg.text}</Notice>}
        </div>
      </Panel>
    </>
  );
}

// ─── Usage ─────────────────────────────────────────────────────────────────

function UsageTab() {
  const [groupBy, setGroupBy] = useState("day");
  const { data, isLoading, isError, refetch } = useTryOnUsageQuery({ groupBy });
  const { data: resData } = useTryOnAdminReservationsQuery();
  const u = data?.data;
  const reservations = resData?.data ?? [];
  const statusEntries = u ? Object.entries(u.byStatus) : [];
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Kpi label="Tries" value={u?.totals.reservations ?? "—"} />
        <Kpi label="Credits" value={u?.totals.credits ?? "—"} />
        {statusEntries.slice(0, 2).map(([k, v]) => <Kpi key={k} label={k.toLowerCase()} value={v} />)}
      </div>
      <Section title="Usage" flush action={
        <select className={cx(inputCls, "h-9 w-32 text-[12px]")} value={groupBy} onChange={(e) => setGroupBy(e.target.value)}>
          <option value="day">Day</option><option value="vendor">Vendor</option><option value="type">Type</option><option value="pool">Pool</option>
        </select>
      }>
        {isLoading ? <div className="p-4"><Skeleton rows={4} /></div> : isError ? (
          <div className="p-4"><EmptyState title="Couldn't load usage" action={<Button size="sm" variant="secondary" onClick={() => refetch()}>Retry</Button>} /></div>
        ) : u && Object.keys(u.grouped).length > 0 ? (
          <div className="overflow-x-auto">
            <table className={tbl}>
              <thead><tr><th className={th}>{groupBy === "day" ? "Day" : groupBy === "vendor" ? "Vendor" : groupBy === "type" ? "Type" : "Pool"}</th><th className={th}>Tries</th><th className={th}>Credits</th></tr></thead>
              <tbody>
                {Object.entries(u.grouped).slice(0, 60).map(([k, v]) => (
                  <tr key={k}><td className={td}>{k}</td><td className={td}><span className="tabular-nums">{v.count}</span></td><td className={td}><span className="tabular-nums">{v.credits}</span></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="p-4"><EmptyState title="No usage yet" /></div>}
      </Section>
      <Section title="Reservations" flush>
        {!reservations.length ? <div className="p-4"><EmptyState title="No reservations yet" /></div> : (
          <div className="overflow-x-auto">
            <table className={tbl}>
              <thead><tr><th className={th}>When</th><th className={th}>User</th><th className={th}>Vendor</th><th className={th}>Type</th><th className={th}>Pool</th><th className={th}>Cr</th><th className={th}>Status</th></tr></thead>
              <tbody>
                {reservations.slice(0, 50).map((r) => (
                  <tr key={r.id}>
                    <td className={td}>{new Date(r.heldAt).toLocaleString()}</td>
                    <td className={td}><IdCell id={r.userId} /></td>
                    <td className={td}><IdCell id={r.vendorId} /></td>
                    <td className={td}>{r.tryOnType}</td>
                    <td className={td}><Badge tone="blue">{r.pool}</Badge></td>
                    <td className={cx(td, "tabular-nums")}>{r.credits}</td>
                    <td className={td}><Badge tone={r.status === "CONFIRMED" ? "green" : r.status === "REFUNDED" || r.status === "EXPIRED" ? "amber" : "slate"}>{r.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </div>
  );
}
