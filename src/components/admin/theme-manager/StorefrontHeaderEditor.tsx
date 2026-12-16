"use client";

// components/admin/theme-manager/StorefrontHeaderEditor.tsx
//
// ADMIN editor for the storefront header (Phase 1g). Edits stay local until
// "Save draft"; "Publish" promotes the SAVED draft with the version this
// editor last saw (409 if another admin changed it). The header only reaches
// the storefront through the publish endpoint — nothing here writes live data.
// The draft lifecycle is shared with the home editor (useThemeDraftEditor);
// rules (validation, error mapping, workflows, publish summary) live in
// lib/storefront-theme/editor.ts and are unit tested.

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, ArrowDown, ArrowUp, Info, Link2, Plus, RefreshCw, Trash2 } from "lucide-react";
import type {
  DrawerConfig, HomeLayout, NavbarConfig, NavItem, SimpleLink, StorefrontThemeConfig, TopbarConfig,
} from "@/lib/storefront-theme/model";
import {
  HEIGHT_PRESETS, HOME_LAYOUTS, NAVBAR_VARIANTS, NAV_ITEM_KINDS, TOPBAR_VARIANTS, DRAWER_VARIANTS,
  type HeightPreset,
} from "@/lib/storefront-theme/registry";
import { resolveHeaderForLayout } from "@/lib/storefront-theme/plan";
import { useGetActiveHomeLayoutQuery } from "@/features/storefrontThemeApi";
import { analyzeStorefrontRisks } from "@/lib/storefront-theme/risks";
import {
  addSuggestionsToNav, describeHeaderForPublish, relabelNavigationIdErrors, repairNavigationIds,
} from "@/lib/storefront-theme/editor";
import { describeHomeForPublish } from "@/lib/storefront-home/trust";
import { analyzeNavBudget } from "@/lib/storefront-theme/nav-budget";
import LayoutTargetBar, { LAYOUT_LABELS, type EditScope } from "./LayoutTargetBar";
import SmartLinkingPanel, { type SmartLinkTarget } from "./SmartLinkingPanel";
import StorefrontPreviewModal from "./StorefrontPreviewModal";
import ThemeConfirmDialog from "./ThemeConfirmDialog";
import ThemeLifecycleBar from "./ThemeLifecycleBar";
import {
  BTN_PRIMARY, BTN_SECONDARY, CheckRow, CARD, Field, INPUT, OptionCards, PresetPicker, RiskWarnings,
  SectionCard, SELECT,
} from "./theme-editor-ui";
import { useThemeDraftEditor } from "./useThemeDraftEditor";

function ensureHeaderOverride(c: StorefrontThemeConfig, layout: HomeLayout) {
  c.layoutOverrides = c.layoutOverrides ?? {};
  c.layoutOverrides[layout] = c.layoutOverrides[layout] ?? {};
  c.layoutOverrides[layout]!.header = c.layoutOverrides[layout]!.header ?? {};
  return c.layoutOverrides[layout]!.header!;
}

// ─── editor ────────────────────────────────────────────────────────────────

export default function StorefrontHeaderEditor() {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [editScope, setEditScope] = useState<EditScope>("global");
  const [previewLayout, setPreviewLayout] = useState<HomeLayout>("layout_1");
  const [activeLinkTarget, setActiveLinkTarget] = useState<string | null>(null);
  const [smartLinkOpen, setSmartLinkOpen] = useState(false);
  const layoutInitialized = useRef(false);
  const idCounter = useRef(0);
  const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${++idCounter.current}`;

  const activeLayoutQuery = useGetActiveHomeLayoutQuery();
  const activeLayoutId = ((activeLayoutQuery.data?.data?.layoutType ?? "layout_1") as HomeLayout);

  useEffect(() => {
    if (layoutInitialized.current) return;
    if (typeof window !== "undefined") {
      const param = new URLSearchParams(window.location.search).get("layout");
      if (param && (HOME_LAYOUTS as readonly string[]).includes(param)) {
        const picked = param as HomeLayout;
        setEditScope(picked);
        setPreviewLayout(picked);
        layoutInitialized.current = true;
        return;
      }
    }
    if (activeLayoutQuery.isSuccess || activeLayoutQuery.isError) {
      setPreviewLayout(activeLayoutId);
      layoutInitialized.current = true;
    }
  }, [activeLayoutId, activeLayoutQuery.isSuccess, activeLayoutQuery.isError]);

  useEffect(() => {
    if (!smartLinkOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSmartLinkOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [smartLinkOpen]);

  // Picking a link target from any card opens the Smart Linking drawer so the
  // admin immediately sees the destination picker.
  const selectLinkTarget = (targetId: string | null) => {
    setActiveLinkTarget(targetId);
    if (targetId) setSmartLinkOpen(true);
  };

  const editor = useThemeDraftEditor({
    // Drafts saved before the suggestion normaliser can hold ids like
    // `cat:<id>`. Repairing them locally makes the draft dirty instead of
    // blocking save, so the admin only has to save (no remove/re-add).
    repair: (config) => {
      const items = config.navigation.items;
      const repaired = repairNavigationIds(items);
      if (repaired.every((item, i) => item === items[i])) return config;
      return { ...config, navigation: { ...config.navigation, items: repaired } };
    },
    relabelErrors: (errors, config) => relabelNavigationIdErrors(errors, config.navigation.items),
    discardMessage: "Draft discarded — the editor now matches the live header.",
    resetMessage: "Draft reset to the default header. Publish it to make it live.",
  });
  const {
    isLoading, isError, refetch, baseline, local, dirty, confirm, setConfirm,
    busy, fieldErrors, hasFieldErrors, update, handleReload,
  } = editor;
  const navIdErrorPaths = useMemo(
    () => new Set(Object.keys(fieldErrors).filter((path) => /^navigation\.items\.\d+\.(?:children\.\d+\.)?id$/.test(path))),
    [fieldErrors],
  );

  if (isLoading && !baseline) {
    return (
      <div className="px-6 py-5" aria-busy="true" aria-label="Loading storefront header draft">
        <div className="animate-pulse space-y-3">
          {[0, 1, 2].map((i) => <div key={i} className="h-28 rounded-lg border border-slate-200 bg-white" />)}
        </div>
      </div>
    );
  }

  if (isError || !local || !baseline) {
    return (
      <div className="px-6 py-5">
        <div className={`${CARD} p-8 text-center`}>
          <AlertTriangle className="mx-auto h-5 w-5 text-rose-500" aria-hidden="true" />
          <h2 className="mt-2 text-sm font-semibold text-slate-800">Couldn&apos;t load the header draft</h2>
          <p className="mt-1 text-xs text-slate-500">The draft service didn&apos;t respond. Try again.</p>
          <button type="button" onClick={refetch} className={`${BTN_SECONDARY} mt-4`}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Retry
          </button>
        </div>
      </div>
    );
  }

  const resolvedForScope = editScope === "global" ? null : resolveHeaderForLayout(local, editScope);
  const header = resolvedForScope
    ? { topbar: resolvedForScope.topbar, navbar: resolvedForScope.navbar, drawer: resolvedForScope.drawer }
    : local.header;
  const navItems = local.navigation.items;
  const headerErrorPrefix = editScope === "global" ? "header." : `layoutOverrides.${editScope}.header.`;
  const scopeOverride = editScope === "global" ? null : local.layoutOverrides?.[editScope]?.header;
  const scopeBadge = (overridden: boolean) =>
    editScope === "global" ? (
      <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
        Global default
      </span>
    ) : overridden ? (
      <span className="rounded-full border border-border-strong bg-primary-tint px-2 py-0.5 text-[10px] font-semibold text-primary">
        Overridden for {LAYOUT_LABELS[editScope].name}
      </span>
    ) : (
      <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
        Inherited ({LAYOUT_LABELS[editScope].name})
      </span>
    );

  const patchNavbar = (fn: (navbar: NavbarConfig) => void) => update((c) => {
    if (editScope === "global") {
      fn(c.header.navbar);
    } else {
      const resolved = resolveHeaderForLayout(c, editScope);
      const ov = ensureHeaderOverride(c, editScope);
      ov.navbar = ov.navbar ?? { ...resolved.navbar };
      fn(ov.navbar);
    }
  });

  const patchTopbar = (fn: (topbar: TopbarConfig) => void) => update((c) => {
    if (editScope === "global") {
      fn(c.header.topbar);
    } else {
      const resolved = resolveHeaderForLayout(c, editScope);
      const ov = ensureHeaderOverride(c, editScope);
      ov.topbar = ov.topbar ?? { ...resolved.topbar, leftLinks: [...resolved.topbar.leftLinks], rightLinks: [...resolved.topbar.rightLinks] };
      fn(ov.topbar);
    }
  });

  const patchDrawer = (fn: (drawer: DrawerConfig) => void) => update((c) => {
    if (editScope === "global") {
      fn(c.header.drawer);
    } else {
      const resolved = resolveHeaderForLayout(c, editScope);
      const ov = ensureHeaderOverride(c, editScope);
      ov.drawer = ov.drawer ?? { ...resolved.drawer };
      fn(ov.drawer);
    }
  });

  const resetHeaderOverride = (layout: HomeLayout) => update((c) => {
    if (!c.layoutOverrides?.[layout]?.header) return;
    delete c.layoutOverrides[layout]!.header;
    if (!c.layoutOverrides[layout]!.home && !c.layoutOverrides[layout]!.product) delete c.layoutOverrides[layout];
    if (Object.keys(c.layoutOverrides).length === 0) delete c.layoutOverrides;
  });

  const publishLines = [...describeHeaderForPublish(local), ...describeHomeForPublish(local)];
  const budgetWarnings = analyzeNavBudget(navItems.map((i) => i.label)).flatMap((b) => b.warnings);
  const risks = editScope === "global"
    ? analyzeStorefrontRisks(local, navItems.map((item) => item.label))
    : analyzeStorefrontRisks({ ...local, header }, navItems.map((item) => item.label));

  const linkTargets: SmartLinkTarget[] = [
    ...header.topbar.leftLinks.map((link, i) => ({
      id: `topbar-left-${link.id}`,
      label: `Topbar Left #${i + 1}${link.label ? ` · ${link.label}` : ""}`,
      currentLabel: link.label,
      currentHref: link.href,
    })),
    ...header.topbar.rightLinks.map((link, i) => ({
      id: `topbar-right-${link.id}`,
      label: `Topbar Right #${i + 1}${link.label ? ` · ${link.label}` : ""}`,
      currentLabel: link.label,
      currentHref: link.href,
    })),
    ...navItems.flatMap((item, i) => [
      {
        id: `nav-${item.id}`,
        label: `Nav #${i + 1}${item.label ? ` · ${item.label}` : ""}`,
        currentLabel: item.label,
        currentHref: item.href,
      },
      ...item.children.map((child, ci) => ({
        id: `nav-child-${item.id}-${child.id}`,
        label: `Dropdown (${item.label || `Nav #${i + 1}`}) #${ci + 1}${child.label ? ` · ${child.label}` : ""}`,
        currentLabel: child.label,
        currentHref: child.href,
      })),
    ]),
  ];

  const applyToActiveTarget = (dest: { label: string; href: string; kind: NavItem["kind"] }) => {
    if (!activeLinkTarget) return;

    if (activeLinkTarget.startsWith("topbar-left-")) {
      const targetId = activeLinkTarget.replace(/^topbar-left-/, "");
      patchTopbar((tb) => {
        tb.leftLinks = tb.leftLinks.map((l) =>
          l.id === targetId ? { ...l, href: dest.href, label: l.label.trim() ? l.label : dest.label } : l,
        );
      });
      return;
    }

    if (activeLinkTarget.startsWith("topbar-right-")) {
      const targetId = activeLinkTarget.replace(/^topbar-right-/, "");
      patchTopbar((tb) => {
        tb.rightLinks = tb.rightLinks.map((l) =>
          l.id === targetId ? { ...l, href: dest.href, label: l.label.trim() ? l.label : dest.label } : l,
        );
      });
      return;
    }

    if (activeLinkTarget.startsWith("nav-child-")) {
      update((c) => {
        for (const item of c.navigation.items) {
          for (const child of item.children) {
            if (`nav-child-${item.id}-${child.id}` === activeLinkTarget) {
              child.href = dest.href;
              if (!child.label.trim()) child.label = dest.label;
              return;
            }
          }
        }
      });
      return;
    }

    if (activeLinkTarget.startsWith("nav-")) {
      const targetId = activeLinkTarget.replace(/^nav-/, "");
      update((c) => {
        const item = c.navigation.items.find((n) => n.id === targetId);
        if (!item) return;
        item.href = dest.href;
        item.kind = dest.kind;
        if (!item.label.trim()) item.label = dest.label;
      });
    }
  };

  return (
    <div className="space-y-4 px-3 pb-10 sm:px-6">
      <ThemeLifecycleBar
        editor={editor}
        publish={{
          title: "Publish this storefront header?",
          description: "This replaces the live storefront header for every visitor. The current live header is kept as the restore point.",
          confirmLabel: "Publish header",
        }}
        publishLines={publishLines}
        onPreview={() => setPreviewOpen(true)}
        actions={
          <button
            type="button"
            onClick={() => setSmartLinkOpen((open) => !open)}
            aria-pressed={smartLinkOpen}
            title="Browse live destinations and copy verified storefront routes"
            className={smartLinkOpen ? BTN_PRIMARY : BTN_SECONDARY}
          >
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" /> Smart Linking
          </button>
        }
      />

      <LayoutTargetBar
        editScope={editScope}
        onEditScopeChange={setEditScope}
        previewLayout={previewLayout}
        onPreviewLayoutChange={setPreviewLayout}
        activeLayout={activeLayoutId}
        draft={local}
        area="header"
        onResetOverride={resetHeaderOverride}
      />

      <div className="space-y-4">
        <div className="min-w-0 space-y-4">
          {hasFieldErrors && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[11px] text-rose-700">
              <p className="font-semibold">Fix these settings before saving:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                {Object.entries(fieldErrors).slice(0, 6).map(([path, message]) => (
                  <li key={path}>
                    {navIdErrorPaths.has(path) ? message : <><span className="font-medium">{path}</span>: {message}</>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <SectionCard
            title="Navbar"
            description="The main header bar for every storefront page."
            badge={scopeBadge(Boolean(scopeOverride?.navbar))}
          >
            <OptionCards
              label="Navbar variant"
              value={header.navbar.variant}
              columns={3}
              hoverPreview
              options={NAVBAR_VARIANTS.map((variant) => ({
                value: variant,
                label: variant,
                description: NAVBAR_COPY[variant],
                preview: <NavbarMock variant={variant} height={header.navbar.height ?? "normal"} />,
              }))}
              onChange={(variant) => patchNavbar((nav) => { nav.variant = variant; })}
            />
            <PresetPicker
              label="Navbar height"
              hint="Normal keeps today's 64 / 80px bar. Sizes are presets only — no raw values."
              value={header.navbar.height ?? "normal"}
              options={HEIGHT_PRESETS.map((preset) => ({
                value: preset,
                label: preset,
                preview: <HeightMock preset={preset} slim={header.navbar.variant === "minimal"} />,
              }))}
              onChange={(preset: HeightPreset) => update((c) => {
                if (editScope === "global") {
                  c.header.navbar.height = preset;
                } else {
                  const resolved = resolveHeaderForLayout(c, editScope);
                  const ov = ensureHeaderOverride(c, editScope);
                  ov.navbar = ov.navbar ?? { ...resolved.navbar };
                  ov.navbar.height = preset;
                }
              })}
            />
            <div className="grid gap-2 sm:grid-cols-3">
              <CheckRow label="Sticky after scrolling" checked={header.navbar.sticky} onChange={(v) => patchNavbar((nav) => { nav.sticky = v; })} />
              <CheckRow label="Show search" checked={header.navbar.showSearch} onChange={(v) => patchNavbar((nav) => { nav.showSearch = v; })} />
              <CheckRow label="Show category menu" checked={header.navbar.showCategoryMenu} onChange={(v) => patchNavbar((nav) => { nav.showCategoryMenu = v; })} />
            </div>
          </SectionCard>

          <SectionCard
            title="Top bar"
            description="Optional announcement and quick-links strip above the navbar."
            badge={scopeBadge(Boolean(scopeOverride?.topbar))}
          >
            <CheckRow label="Enable top bar" checked={header.topbar.enabled} onChange={(v) => patchTopbar((tb) => { tb.enabled = v; })} />
            {header.topbar.enabled && (
              <>
                <OptionCards
                  label="Top bar variant"
                  value={header.topbar.variant}
                  columns={3}
                  hoverPreview
                  options={TOPBAR_VARIANTS.map((variant) => ({
                    value: variant,
                    label: variant,
                    description: TOPBAR_COPY[variant],
                    preview: <TopbarMock variant={variant} />,
                  }))}
                  onChange={(variant) => patchTopbar((tb) => { tb.variant = variant; })}
                />
                <PresetPicker
                  label="Top bar height"
                  value={header.topbar.height ?? "normal"}
                  options={HEIGHT_PRESETS.map((preset) => ({
                    value: preset,
                    label: preset,
                    preview: <TopbarHeightMock preset={preset} />,
                  }))}
                  onChange={(preset: HeightPreset) => update((c) => {
                    if (editScope === "global") {
                      c.header.topbar.height = preset;
                    } else {
                      const resolved = resolveHeaderForLayout(c, editScope);
                      const ov = ensureHeaderOverride(c, editScope);
                      ov.topbar = ov.topbar ?? { ...resolved.topbar, leftLinks: [...resolved.topbar.leftLinks], rightLinks: [...resolved.topbar.rightLinks] };
                      ov.topbar.height = preset;
                    }
                  })}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Phone" hint="Shown as a tap-to-call link.">
                    <input className={INPUT} value={header.topbar.phone ?? ""} onChange={(e) => patchTopbar((tb) => { tb.phone = e.target.value.trim() || null; })} placeholder="+880 1XXX-XXXXXX" />
                  </Field>
                  <Field label="Message" error={fieldErrors[`${headerErrorPrefix}topbar.message`]}>
                    <input className={INPUT} value={header.topbar.message ?? ""} onChange={(e) => patchTopbar((tb) => { tb.message = e.target.value.trim() || null; })} placeholder="Free delivery over ৳2,000" />
                  </Field>
                </div>
                <CheckRow label="Show language selector" checked={header.topbar.showLanguage} onChange={(v) => patchTopbar((tb) => { tb.showLanguage = v; })} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <SimpleLinksEditor
                    title="Left links"
                    links={header.topbar.leftLinks}
                    errorFor={(i, field) => fieldErrors[`${headerErrorPrefix}topbar.leftLinks.${i}.${field}`]}
                    onChange={(links) => patchTopbar((tb) => { tb.leftLinks = links; })}
                    activeTargetId={activeLinkTarget}
                    targetPrefix="topbar-left-"
                    onSelectTarget={selectLinkTarget}
                    newId={newId}
                  />
                  <SimpleLinksEditor
                    title="Right links"
                    links={header.topbar.rightLinks}
                    errorFor={(i, field) => fieldErrors[`${headerErrorPrefix}topbar.rightLinks.${i}.${field}`]}
                    onChange={(links) => patchTopbar((tb) => { tb.rightLinks = links; })}
                    activeTargetId={activeLinkTarget}
                    targetPrefix="topbar-right-"
                    onSelectTarget={selectLinkTarget}
                    newId={newId}
                  />
                </div>
              </>
            )}
          </SectionCard>

          <SectionCard
            title="Mobile drawer"
            description="Menu opened by the hamburger below the lg breakpoint."
            badge={scopeBadge(Boolean(scopeOverride?.drawer))}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Variant">
                <select
                  className={SELECT}
                  value={header.drawer.variant}
                  onChange={(e) => patchDrawer((dr) => { dr.variant = e.target.value as typeof dr.variant; })}
                >
                  {DRAWER_VARIANTS.map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              </Field>
              <Field label="Links before “Show all”" error={fieldErrors[`${headerErrorPrefix}drawer.maxItems`]}>
                <input
                  type="number"
                  min={1}
                  max={50}
                  className={INPUT}
                  value={header.drawer.maxItems}
                  onChange={(e) => patchDrawer((dr) => { dr.maxItems = Number(e.target.value); })}
                />
              </Field>
            </div>
          </SectionCard>

          <SectionCard
            title={`Navigation links (${navItems.length})`}
            description="Ordered links for the desktop navbar; the mobile drawer reuses the same list."
            badge={
              <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                Shared across all layouts
              </span>
            }
          >
            {navItems.length === 0 && <p className="text-[11px] text-slate-500">No links yet. Add one below, or pick suggestions on the right.</p>}
            {navItems.map((item, index) => {
              const prefix = `navigation.items.${index}.`;
              return (
                <NavItemCard
                  key={item.id}
                  item={item}
                  index={index}
                  count={navItems.length}
                  highlighted={Object.keys(fieldErrors).some((path) => path.startsWith(prefix))}
                  idError={fieldErrors[`${prefix}id`]}
                  errorFor={(suffix) => fieldErrors[`${prefix}${suffix}`]}
                  childErrorFor={(childIndex, suffix) => fieldErrors[`${prefix}children.${childIndex}.${suffix}`]}
                  onChange={(patch) => update((c) => { Object.assign(c.navigation.items[index], patch); })}
                  onChildrenChange={(children) => update((c) => { c.navigation.items[index].children = children; })}
                  onMove={(dir) => update((c) => {
                    const target = index + dir;
                    const arr = c.navigation.items;
                    if (target < 0 || target >= arr.length) return;
                    [arr[index], arr[target]] = [arr[target], arr[index]];
                  })}
                  onRemove={() => update((c) => { c.navigation.items.splice(index, 1); })}
                  activeTargetId={activeLinkTarget}
                  onSelectTarget={selectLinkTarget}
                  newId={newId}
                />
              );
            })}
            <button
              type="button"
              onClick={() => update((c) => { c.navigation.items.push({ id: newId("nav"), label: "", href: "/", kind: "page", badge: null, children: [] }); })}
              className={BTN_SECONDARY}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add link
            </button>
          </SectionCard>
        </div>

        <div className="min-w-0 space-y-4">
          <section className={`${CARD} p-4`}>
            <h2 className="text-[12px] font-semibold text-slate-900">Crowding check</h2>
            <p className="mt-0.5 text-[11px] leading-4 text-slate-500">
              Predicted from the current presets and link labels at 390 / 768 / 1440. Nothing is measured or live.
            </p>
            <RiskWarnings className="mt-2" risks={risks} />
          </section>

          <section className={`${CARD} p-4`}>
            <h2 className="text-[12px] font-semibold text-slate-900">What goes live when you publish</h2>
            <ul className="mt-2 space-y-1 text-[11px] leading-4 text-slate-600">
              {publishLines.map((line) => (
                <li key={line} className="flex items-start gap-1.5">
                  <span aria-hidden="true" className="mt-1.5 h-1 w-1 flex-shrink-0 rounded-full bg-primary" />
                  {line}
                </li>
              ))}
            </ul>
            {budgetWarnings.length > 0 && (
              <div className="mt-2 space-y-1">
                {budgetWarnings.map((warning) => (
                  <p key={warning} className="flex items-start gap-1.5 text-[11px] leading-4 text-amber-700">
                    <AlertTriangle className="mt-0.5 h-3 w-3 flex-shrink-0" aria-hidden="true" /> {warning}
                  </p>
                ))}
              </div>
            )}
            {dirty && <p className="mt-2 text-[10px] font-medium text-amber-700">Publishing uses the SAVED draft — save your edits first.</p>}
          </section>

          <section className={`${CARD} p-4`}>
            <h2 className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-900">
              <Info className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" /> Editor scope
            </h2>
            <p className="mt-1 text-[11px] leading-4 text-slate-500">
              Global edits apply across layouts unless you switch the Editing scope above to override a single layout. Home sections share this same draft, so publishing here also publishes saved home edits.
            </p>
          </section>
        </div>
      </div>

      {smartLinkOpen && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Smart linking">
          <div className="absolute inset-0 bg-slate-900/30" onClick={() => setSmartLinkOpen(false)} aria-hidden="true" />
          <div className="absolute inset-y-0 right-0 flex w-full max-w-[400px] flex-col border-l border-slate-200 bg-slate-50 shadow-2xl">
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              <SmartLinkingPanel
                mode="navigation"
                targets={linkTargets}
                activeTargetId={activeLinkTarget}
                onSelectTarget={selectLinkTarget}
                onApplyToTarget={applyToActiveTarget}
                addDisabled={hasFieldErrors}
                onAddNavItems={(suggestions) => {
                  update((c) => { c.navigation.items = addSuggestionsToNav(c.navigation.items, suggestions); });
                }}
                onClose={() => setSmartLinkOpen(false)}
              />
            </div>
          </div>
        </div>
      )}

      {local && (
        <StorefrontPreviewModal
          open={previewOpen}
          onClose={() => setPreviewOpen(false)}
          draft={local}
          layoutType={previewLayout}
          onLayoutChange={setPreviewLayout}
        />
      )}

      <ThemeConfirmDialog confirm={confirm} busy={busy} onClose={() => setConfirm(null)} />
    </div>
  );
}

// ─── static option previews ────────────────────────────────────────────────

const NAVBAR_COPY: Record<(typeof NAVBAR_VARIANTS)[number], string> = {
  modern: "Dark bar with search and icon actions",
  default: "White bar, logo left, links centre",
  minimal: "Slim, logo and links only",
};

const TOPBAR_COPY: Record<(typeof TOPBAR_VARIANTS)[number], string> = {
  announcement: "Centred announcement band",
  classic: "Links left, language right",
  contact: "Phone / contact strip",
};

const MOCK_HEIGHT = { compact: "h-5", normal: "h-7", comfortable: "h-9" } as const;
const MOCK_TOPBAR_HEIGHT = { compact: "h-1", normal: "h-1.5", comfortable: "h-2" } as const;

function NavbarMock({ variant, height }: { variant: (typeof NAVBAR_VARIANTS)[number]; height: HeightPreset }) {
  const dark = variant === "modern";
  const bar = dark ? "bg-slate-800" : "border border-slate-200 bg-white";
  const text = dark ? "bg-white/45" : "bg-slate-300";
  const accent = dark ? "bg-white/70" : "bg-slate-400";
  return (
    <span aria-hidden="true" className="block rounded bg-slate-100 p-1">
      <span className={`flex items-center gap-1 rounded px-1 ${bar} ${MOCK_HEIGHT[height]}`}>
        <span className={`h-2 w-4 rounded-sm ${accent}`} />
        {variant !== "minimal" && <span className={`ml-1 h-1 w-4 rounded-full ${text}`} />}
        <span className={`h-1 w-5 rounded-full ${text}`} />
        <span className={`h-1 w-4 rounded-full ${text}`} />
        <span className="ml-auto flex items-center gap-1">
          {variant !== "minimal" && <span className={`h-1.5 w-8 rounded-full ${text}`} />}
          <span className={`h-2 w-2 rounded-full ${accent}`} />
          <span className={`h-2 w-2 rounded-full ${accent}`} />
        </span>
      </span>
    </span>
  );
}

function TopbarMock({ variant }: { variant: (typeof TOPBAR_VARIANTS)[number] }) {
  return (
    <span aria-hidden="true" className="block rounded bg-slate-100 p-1">
      <span className="flex h-3 items-center gap-1 rounded bg-slate-700 px-1">
        {variant === "announcement" ? (
          <span className="mx-auto h-1 w-12 rounded-full bg-white/70" />
        ) : variant === "contact" ? (
          <>
            <span className="h-1 w-5 rounded-full bg-white/40" />
            <span className="ml-auto h-1 w-7 rounded-full bg-white/70" />
          </>
        ) : (
          <>
            <span className="h-1 w-4 rounded-full bg-white/50" />
            <span className="h-1 w-3 rounded-full bg-white/50" />
            <span className="ml-auto h-1 w-6 rounded-full bg-white/70" />
          </>
        )}
      </span>
    </span>
  );
}

function TopbarHeightMock({ preset }: { preset: HeightPreset }) {
  return (
    <span aria-hidden="true" className={`block rounded bg-slate-700 ${MOCK_TOPBAR_HEIGHT[preset]}`} />
  );
}

function HeightMock({ preset, slim }: { preset: HeightPreset; slim: boolean }) {
  const bar = slim ? "bg-slate-300" : "bg-slate-400";
  return (
    <span aria-hidden="true" className="flex h-10 items-end justify-center rounded bg-slate-100 px-2 pb-1">
      <span className={`w-full rounded-sm ${bar} ${MOCK_HEIGHT[preset]}`} />
    </span>
  );
}

// ─── sub-editors ───────────────────────────────────────────────────────────

function SimpleLinksEditor({ title, links, onChange, errorFor, activeTargetId, targetPrefix, onSelectTarget, newId }: {
  title: string;
  links: SimpleLink[];
  onChange: (links: SimpleLink[]) => void;
  errorFor: (index: number, field: "label" | "href") => string | undefined;
  activeTargetId?: string | null;
  targetPrefix: string;
  onSelectTarget?: (targetId: string | null) => void;
  newId: (prefix: string) => string;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-[11px] font-semibold text-slate-600">{title}</p>
      {links.map((link, index) => {
        const targetId = `${targetPrefix}${link.id}`;
        const isTargeting = activeTargetId === targetId;
        return (
        <div key={link.id} className="space-y-1">
          <div className="flex items-center gap-1.5">
            <input
              className={INPUT}
              value={link.label}
              aria-label={`${title} label ${index + 1}`}
              placeholder="Label"
              onChange={(e) => onChange(links.map((l, i) => i === index ? { ...l, label: e.target.value } : l))}
            />
            <input
              className={INPUT}
              value={link.href}
              aria-label={`${title} link ${index + 1}`}
              placeholder="/path"
              onChange={(e) => onChange(links.map((l, i) => i === index ? { ...l, href: e.target.value } : l))}
            />
            <button
              type="button"
              onClick={() => onSelectTarget?.(isTargeting ? null : targetId)}
              title="Pick destination in Smart Linking"
              aria-label={`Pick link for ${title} ${index + 1}`}
              aria-pressed={isTargeting}
              className={`rounded border p-1 transition-colors ${
                isTargeting
                  ? "border-primary bg-primary-tint text-primary"
                  : "border-slate-200 text-slate-400 hover:bg-slate-50 hover:text-primary"
              }`}
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => onChange(links.filter((_, i) => i !== index))} aria-label={`Remove ${title} ${index + 1}`} className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          {(errorFor(index, "label") || errorFor(index, "href")) && (
            <p className="text-[10px] font-medium text-rose-600">{errorFor(index, "label") ?? errorFor(index, "href")}</p>
          )}
        </div>
        );
      })}
      <button type="button" onClick={() => onChange([...links, { id: newId("topbar-link"), label: "", href: "/" }])} className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline">
        <Plus className="h-3 w-3" aria-hidden="true" /> Add {title.toLowerCase()}
      </button>
    </div>
  );
}

function NavItemCard({ item, index, count, highlighted, idError, errorFor, childErrorFor, onChange, onChildrenChange, onMove, onRemove, activeTargetId, onSelectTarget, newId }: {
  item: NavItem;
  index: number;
  count: number;
  highlighted?: boolean;
  idError?: string;
  errorFor: (suffix: string) => string | undefined;
  childErrorFor: (childIndex: number, suffix: string) => string | undefined;
  onChange: (patch: Partial<NavItem>) => void;
  onChildrenChange: (children: SimpleLink[]) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
  activeTargetId?: string | null;
  onSelectTarget?: (targetId: string | null) => void;
  newId: (prefix: string) => string;
}) {
  const mainTargetId = `nav-${item.id}`;
  const isMainTargeting = activeTargetId === mainTargetId;
  return (
    <div className={`rounded-md border p-2.5 ${highlighted ? "border-rose-300 ring-1 ring-rose-200" : isMainTargeting ? "border-primary ring-1 ring-primary/30" : "border-slate-200"}`}>
      <div className="flex items-start gap-1.5">
        <div className="grid flex-1 gap-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_96px_88px]">
          <Field label="Label" error={errorFor("label")}>
            <input className={INPUT} value={item.label} onChange={(e) => onChange({ label: e.target.value })} placeholder="Electronics" />
          </Field>
          <Field label="Link" error={errorFor("href")}>
            <div className="flex items-center gap-1">
              <input className={INPUT} value={item.href} onChange={(e) => onChange({ href: e.target.value.trim() })} placeholder="/category/electronics" />
              <button
                type="button"
                onClick={() => onSelectTarget?.(isMainTargeting ? null : mainTargetId)}
                title="Pick destination in Smart Linking"
                aria-label={`Pick link for ${item.label || `Nav #${index + 1}`}`}
                aria-pressed={isMainTargeting}
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded border transition-colors ${
                  isMainTargeting
                    ? "border-primary bg-primary-tint text-primary"
                    : "border-slate-200 text-slate-400 hover:bg-slate-50 hover:text-primary"
                }`}
              >
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </Field>
          <Field label="Kind">
            <select className={SELECT} value={item.kind} onChange={(e) => onChange({ kind: e.target.value as NavItem["kind"] })}>
              {NAV_ITEM_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
          </Field>
          <Field label="Badge">
            <input className={INPUT} value={item.badge ?? ""} onChange={(e) => onChange({ badge: e.target.value.trim() || null })} placeholder="New" />
          </Field>
        </div>
        <div className="flex flex-col gap-1 pt-4">
          <button type="button" onClick={() => onMove(-1)} disabled={index === 0} aria-label={`Move ${item.label || "link"} up`} className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30">
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => onMove(1)} disabled={index === count - 1} aria-label={`Move ${item.label || "link"} down`} className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30">
            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button type="button" onClick={onRemove} aria-label={`Remove ${item.label || "link"}`} className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {idError && <p className="mt-1.5 text-[10px] font-medium text-rose-600">{idError}</p>}

      <div className="mt-2 space-y-1 border-t border-slate-100 pt-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Dropdown links</p>
        {item.children.map((child, childIndex) => {
          const childTargetId = `nav-child-${item.id}-${child.id}`;
          const isChildTargeting = activeTargetId === childTargetId;
          return (
          <div key={child.id} className="space-y-1">
            <div className="flex items-center gap-1.5">
              <input
                className={INPUT}
                value={child.label}
                aria-label={`${item.label || "Link"} child label ${childIndex + 1}`}
                placeholder="Label"
                onChange={(e) => onChildrenChange(item.children.map((l, i) => i === childIndex ? { ...l, label: e.target.value } : l))}
              />
              <input
                className={INPUT}
                value={child.href}
                aria-label={`${item.label || "Link"} child link ${childIndex + 1}`}
                placeholder="/path"
                onChange={(e) => onChildrenChange(item.children.map((l, i) => i === childIndex ? { ...l, href: e.target.value } : l))}
              />
              <button
                type="button"
                onClick={() => onSelectTarget?.(isChildTargeting ? null : childTargetId)}
                title="Pick destination in Smart Linking"
                aria-label={`Pick link for ${item.label || "Link"} child ${childIndex + 1}`}
                aria-pressed={isChildTargeting}
                className={`rounded border p-1 transition-colors ${
                  isChildTargeting
                    ? "border-primary bg-primary-tint text-primary"
                    : "border-slate-200 text-slate-400 hover:bg-slate-50 hover:text-primary"
                }`}
              >
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => onChildrenChange(item.children.filter((_, i) => i !== childIndex))} aria-label={`Remove child ${childIndex + 1}`} className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            {(childErrorFor(childIndex, "label") || childErrorFor(childIndex, "href")) && (
              <p className="text-[10px] font-medium text-rose-600">{childErrorFor(childIndex, "label") ?? childErrorFor(childIndex, "href")}</p>
            )}
          </div>
          );
        })}
        <button type="button" onClick={() => onChildrenChange([...item.children, { id: newId("nav-child"), label: "", href: "/" }])} className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline">
          <Plus className="h-3 w-3" aria-hidden="true" /> Add dropdown link
        </button>
      </div>
    </div>
  );
}
