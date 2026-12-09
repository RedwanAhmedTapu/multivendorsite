// src/components/footer/FooterDesignTab.tsx
//
// Design tab for the EXISTING footer settings screen. It does not introduce a
// second management page or a second API: it reads the same
// GET /footer-settings row and writes back through the same PUT, so the
// footer design persists exactly like every other footer field.
//
// Responsibilities:
//   • pick the footer design (per layout, via the row's `variant`)
//   • upload/replace the footer logo
//   • enable/disable individual footer sections
"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Eye, EyeOff, Loader2, Save } from "lucide-react";
import type { FooterSettings } from "@/features/footerSettingsApi";
import { useUpdateFooterSettingsMutation } from "@/features/footerSettingsApi";
import {
  DEFAULT_DESIGN_BY_LAYOUT,
  FOOTER_DESIGNS,
  FOOTER_SECTIONS,
  encodeFooterVariant,
  resolveFooterDesign,
  type FooterDesignId,
  type FooterScope,
  type FooterSectionKey,
} from "./footer-designs";

const CARD = "rounded-[14px] border border-[#E5EAF2] bg-white";
const SECTION_HEAD =
  "flex items-start justify-between gap-3 border-b border-[#F0F4FA] bg-[#FAFBFD] px-4 py-3 rounded-t-[13px]";
const LABEL = "text-[11px] font-semibold uppercase tracking-wide text-[#7A90AB]";
const FIELD =
  "w-full rounded-[12px] border border-[#E5EAF2] bg-white px-3 py-2.5 text-[13px] text-[#0D1B2E] outline-none transition placeholder:text-[#9BAABB] focus:border-primary focus:ring-4 focus:ring-primary/10";
const PRIMARY =
  "inline-flex items-center justify-center gap-1.5 rounded-[11px] bg-gradient-to-br from-primary to-[#8B5CF6] px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-[#8B5CF6]/25 transition hover:brightness-105 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#8B5CF6]/25 disabled:cursor-not-allowed disabled:opacity-50";

const LAYOUTS = [
  { id: "layout_1", label: "Layout 1" },
  { id: "layout_2", label: "Layout 2" },
  { id: "layout_3", label: "Layout 3" },
] as const;

/** Miniature structural preview of each design (not a colour mock). */
function DesignPreview({ design }: { design: FooterDesignId }) {
  const bar = "rounded-full bg-slate-200";
  if (design === "editorial") {
    return (
      <div className="space-y-2 rounded-lg bg-slate-50 p-2.5">
        <div className="h-3 w-2/3 rounded bg-slate-400" />
        <div className={`h-1.5 w-1/2 ${bar}`} />
        <div className="mt-2 grid grid-cols-4 gap-1.5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className={`h-1 ${bar}`} />
          ))}
        </div>
      </div>
    );
  }
  if (design === "signature") {
    return (
      <div className="space-y-2 rounded-lg bg-slate-50 p-2.5">
        <div className="mx-auto h-3 w-1/2 rounded bg-slate-400" />
        <div className="mx-auto h-1.5 w-1/3 rounded-full bg-slate-200" />
        <div className="mx-auto h-4 w-3/5 rounded bg-primary-tint" />
        <div className="grid grid-cols-3 gap-1.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className={`h-1 ${bar}`} />
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-2 rounded-lg bg-slate-50 p-2.5">
      <div className="grid grid-cols-4 gap-1.5">
        <div className="space-y-1">
          <div className="h-2.5 w-full rounded bg-slate-400" />
          <div className={`h-1 w-full ${bar}`} />
          <div className={`h-1 w-2/3 ${bar}`} />
        </div>
        {Array.from({ length: 3 }).map((_, c) => (
          <div key={c} className="space-y-1">
            <div className="h-1.5 w-full rounded-full bg-slate-300" />
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className={`h-1 ${bar}`} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function FooterDesignTab({
  footerSettings,
  scope,
  onSaved,
}: {
  footerSettings: FooterSettings;
  /** Which footer configuration is being edited ("global" or a home layout). */
  scope: FooterScope;
  onSaved?: () => void;
}) {
  const [updateFooterSettings, { isLoading }] = useUpdateFooterSettingsMutation();

  // The layout whose default design applies when nothing is stored explicitly.
  // The global row keeps the historical "layout_1" fallback it always used.
  const designLayout = scope === "global" ? "layout_1" : scope;

  const [variant, setVariant] = useState<FooterDesignId>(
    resolveFooterDesign(footerSettings.variant, designLayout),
  );
  const [logoUrl, setLogoUrl] = useState<string>(footerSettings.logoUrl ?? "");
  const [visibility, setVisibility] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const s of FOOTER_SECTIONS) {
      initial[s.key] = footerSettings.sectionVisibility?.[s.key] !== false;
    }
    return initial;
  });
  const [saved, setSaved] = useState(false);

  // Re-sync when the row changes underneath (e.g. after another tab saves).
  useEffect(() => {
    setVariant(resolveFooterDesign(footerSettings.variant, designLayout));
    setLogoUrl(footerSettings.logoUrl ?? "");
    const next: Record<string, boolean> = {};
    for (const s of FOOTER_SECTIONS) {
      next[s.key] = footerSettings.sectionVisibility?.[s.key] !== false;
    }
    setVisibility(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [footerSettings.id, footerSettings.variant, footerSettings.logoUrl, footerSettings.sectionVisibility, scope]);

  const dirty = useMemo(() => {
    const storedVariant = resolveFooterDesign(footerSettings.variant, designLayout);
    if (variant !== storedVariant) return true;
    if ((footerSettings.logoUrl ?? "") !== logoUrl.trim()) return true;
    for (const s of FOOTER_SECTIONS) {
      const stored = footerSettings.sectionVisibility?.[s.key] !== false;
      if (stored !== visibility[s.key]) return true;
    }
    return false;
  }, [variant, logoUrl, visibility, footerSettings, designLayout]);

  async function handleSave() {
    try {
      await updateFooterSettings({
        scope,
        data: {
          // encodeFooterVariant stores "layout_N:<design>" for layout scopes
          // and the bare design id for the global row.
          variant: encodeFooterVariant(scope, variant),
          logoUrl: logoUrl.trim() || null,
          sectionVisibility: visibility,
        },
      }).unwrap();
      setSaved(true);
      setTimeout(() => setSaved(false), 2200);
      onSaved?.();
    } catch (err: any) {
      alert(err?.data?.error || err?.data?.message || "Failed to save footer design");
    }
  }

  return (
    <div className="space-y-4">
      {/* ── design picker ───────────────────────────────────────────────── */}
      <section className={CARD}>
        <div className={SECTION_HEAD}>
          <div>
            <h3 className="text-[13px] font-bold text-[#0D1B2E]">Footer design</h3>
            <p className="mt-0.5 text-[11.5px] text-[#7A90AB]">
              {scope === "global"
                ? "The default footer used by every layout without its own override. Pick any design — colours always follow the Global Color Palette."
                : `Design, logo and section visibility for ${scope} only. Other layouts keep their own footer.`}
            </p>
          </div>
        </div>
        {scope !== "global" && footerSettings.isGlobalFallback ? (
          <p className="border-b border-[#F0F4FA] bg-[#FFFBEB] px-4 py-2 text-[11px] font-medium text-[#92400E]">
            {scope} has no footer of its own yet — it currently uses the global default.
            Saving here creates a dedicated {scope} footer copied from the global one.
          </p>
        ) : null}
        <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
          {FOOTER_DESIGNS.map((design) => {
            const active = variant === design.id;
            return (
              <button
                key={design.id}
                type="button"
                onClick={() => setVariant(design.id)}
                aria-pressed={active}
                className={`rounded-xl border p-3 text-left transition ${
                  active
                    ? "border-primary bg-primary-tint/40 ring-2 ring-primary/25"
                    : "border-[#E5EAF2] bg-white hover:border-[#D5DEEC] hover:bg-[#FAFBFD]"
                }`}
              >
                <DesignPreview design={design.id} />
                <div className="mt-3 flex items-center gap-1.5">
                  <span className="text-[12.5px] font-bold text-[#0D1B2E]">{design.name}</span>
                  {active ? <Check size={13} className="text-primary" /> : null}
                </div>
                <p className="mt-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-[#7A90AB]">
                  {design.tagline}
                </p>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#5A6E86]">
                  {design.description}
                </p>
              </button>
            );
          })}
        </div>

        {/* Default mapping, so the admin understands the out-of-the-box state. */}
        <div className="border-t border-[#F0F4FA] px-4 py-3">
          <p className={LABEL}>Layout defaults</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {LAYOUTS.map((l) => {
              const defaultId = DEFAULT_DESIGN_BY_LAYOUT[l.id];
              const name = FOOTER_DESIGNS.find((d) => d.id === defaultId)?.name ?? defaultId;
              return (
                <span
                  key={l.id}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F7FB] px-2.5 py-1 text-[11px] font-semibold text-[#3D5068]"
                >
                  {l.label}
                  <span className="font-normal text-[#7A90AB]">{name}</span>
                </span>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── logo ────────────────────────────────────────────────────────── */}
      <section className={CARD}>
        <div className={SECTION_HEAD}>
          <div>
            <h3 className="text-[13px] font-bold text-[#0D1B2E]">Footer logo</h3>
            <p className="mt-0.5 text-[11.5px] text-[#7A90AB]">
              Optional. When empty the footer uses the company name as a wordmark.
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className={LABEL} htmlFor="footer-logo-url">
              Logo URL
            </label>
            <input
              id="footer-logo-url"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://…/logo.svg"
              className={`${FIELD} mt-1.5`}
            />
          </div>
          <div className="flex h-12 w-32 items-center justify-center rounded-lg border border-dashed border-[#E5EAF2] bg-[#FAFBFD] px-2">
            {logoUrl.trim() ? (
              <img src={logoUrl.trim()} alt="Footer logo preview" className="max-h-8 w-auto object-contain" />
            ) : (
              <span className="text-[10.5px] text-[#9BAABB]">No logo</span>
            )}
          </div>
        </div>
      </section>

      {/* ── sections ────────────────────────────────────────────────────── */}
      <section className={CARD}>
        <div className={SECTION_HEAD}>
          <div>
            <h3 className="text-[13px] font-bold text-[#0D1B2E]">Footer sections</h3>
            <p className="mt-0.5 text-[11.5px] text-[#7A90AB]">
              Turn individual blocks on or off. Layout adapts automatically.
            </p>
          </div>
        </div>
        <ul className="divide-y divide-[#F0F4FA]">
          {FOOTER_SECTIONS.map((section) => {
            const on = visibility[section.key] !== false;
            return (
              <li key={section.key} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <div className="flex items-center gap-2">
                  {on ? (
                    <Eye size={13} className="text-primary" />
                  ) : (
                    <EyeOff size={13} className="text-[#9BAABB]" />
                  )}
                  <span className="text-[12.5px] font-medium text-[#0D1B2E]">{section.label}</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={`Toggle ${section.label}`}
                  onClick={() =>
                    setVisibility((v) => ({ ...v, [section.key]: !(v[section.key] !== false) }))
                  }
                  className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
                    on ? "bg-primary" : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${
                      on ? "left-[18px]" : "left-0.5"
                    }`}
                  />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* ── save ────────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-end gap-2">
        {saved ? (
          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#16A36A]">
            <Check size={13} /> Saved
          </span>
        ) : null}
        <button
          type="button"
          onClick={handleSave}
          disabled={isLoading || !dirty}
          className={PRIMARY}
        >
          {isLoading ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
          Save design
        </button>
      </div>
    </div>
  );
}
