"use client";

// components/admin/theme-manager/useThemeDraftEditor.ts
//
// Shared draft → save → publish → restore lifecycle for every storefront theme
// editor (header, home sections). Extracted verbatim from the Phase 1 header
// editor so both editors cannot drift. Edits stay local until "Save draft";
// "Publish" promotes the SAVED draft with the version this editor last saw.
// Nothing here writes live data.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "react-redux";
import { toast } from "sonner";
import {
  useDiscardStorefrontThemeDraftMutation,
  useGetStorefrontThemeDraftQuery,
  usePublishStorefrontThemeMutation,
  useResetStorefrontThemeDraftMutation,
  useRestorePreviousStorefrontThemeMutation,
  useSaveStorefrontThemeDraftMutation,
  type StorefrontThemeDraftData,
} from "@/features/storefrontThemeApi";
import type { StorefrontThemeConfig } from "@/lib/storefront-theme/model";
import { expireStorefrontThemeCaches } from "@/lib/storefront-theme/refresh";
import { validateStorefrontThemeConfig } from "@/lib/storefront-theme/schema";
import type { RootState } from "@/store/store";
import {
  draftThemeActionWorkflow,
  issuesToFieldErrors,
  publishThemeWorkflow,
  restoreThemeWorkflow,
  sameThemeConfig,
  saveThemeDraftWorkflow,
  type ThemeFieldErrors,
  type ThemeOutcome,
} from "@/lib/storefront-theme/editor";

export type ThemeNotice = { tone: "success" | "warning" | "info" | "error"; message: string };

export type ThemeConfirmState = {
  title: string;
  description: string;
  lines?: string[];
  confirmLabel: string;
  destructive?: boolean;
  run: () => Promise<void>;
};

export type ThemeAction = "save" | "publish" | "discard" | "reset" | "restore";

export interface ThemeDraftEditorOptions {
  /** Idempotent config repair applied on load and after every edit. */
  repair?: (config: StorefrontThemeConfig) => StorefrontThemeConfig;
  /** Friendly rewording for specific field error paths (keys unchanged). */
  relabelErrors?: (errors: ThemeFieldErrors, config: StorefrontThemeConfig) => ThemeFieldErrors;
  discardMessage?: string;
  resetMessage?: string;
}

export interface ThemeDraftEditor {
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  baseline: StorefrontThemeDraftData | null;
  local: StorefrontThemeConfig | null;
  dirty: boolean;
  remoteChanged: boolean;
  notice: ThemeNotice | null;
  confirm: ThemeConfirmState | null;
  setConfirm: (confirm: ThemeConfirmState | null) => void;
  busy: boolean;
  saving: boolean;
  publishing: boolean;
  discarding: boolean;
  resetting: boolean;
  restoring: boolean;
  fieldErrors: ThemeFieldErrors;
  hasFieldErrors: boolean;
  update: (fn: (config: StorefrontThemeConfig) => void) => void;
  handleSave: () => Promise<void>;
  handleReload: () => Promise<void>;
  runDiscard: () => Promise<void>;
  runReset: () => Promise<void>;
  runPublish: () => Promise<void>;
  runRestore: () => Promise<void>;
  why: (action: ThemeAction) => string | null;
}

export function useThemeDraftEditor(options: ThemeDraftEditorOptions = {}): ThemeDraftEditor {
  const { repair, relabelErrors, discardMessage, resetMessage } = options;
  // Callbacks are read through refs so the adoption effect and `update` stay
  // stable even when the editor passes inline functions.
  const repairRef = useRef(repair);
  repairRef.current = repair;
  const relabelRef = useRef(relabelErrors);
  relabelRef.current = relabelErrors;
  const store = useStore<RootState>();
  // The route re-verifies this ADMIN bearer token; no secret lives in the client.
  const refreshCaches = useCallback(
    () => expireStorefrontThemeCaches(store.getState().auth.accessToken ?? null),
    [store],
  );
  const draftQuery = useGetStorefrontThemeDraftQuery();
  const [saveDraft, saveState] = useSaveStorefrontThemeDraftMutation();
  const [discardDraft, discardState] = useDiscardStorefrontThemeDraftMutation();
  const [resetDraft, resetState] = useResetStorefrontThemeDraftMutation();
  const [publish, publishState] = usePublishStorefrontThemeMutation();
  const [restorePrevious, restoreState] = useRestorePreviousStorefrontThemeMutation();
  const busy = saveState.isLoading || discardState.isLoading || resetState.isLoading || publishState.isLoading || restoreState.isLoading;

  const [baseline, setBaseline] = useState<StorefrontThemeDraftData | null>(null);
  const [local, setLocal] = useState<StorefrontThemeConfig | null>(null);
  const [serverFieldErrors, setServerFieldErrors] = useState<ThemeFieldErrors>({});
  const [notice, setNotice] = useState<ThemeNotice | null>(null);
  const [remoteChanged, setRemoteChanged] = useState(false);
  const [confirm, setConfirm] = useState<ThemeConfirmState | null>(null);
  const adoptNext = useRef(false);

  const dirty = !!(baseline && local && !sameThemeConfig(local, baseline.config));
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  const serverData = draftQuery.data?.data;
  const baselineRef = useRef(baseline);
  baselineRef.current = baseline;
  useEffect(() => {
    if (!serverData) return;
    const current = baselineRef.current;
    if (!current || !dirtyRef.current || adoptNext.current) {
      adoptNext.current = false;
      setBaseline(serverData);
      setLocal(repairRef.current ? repairRef.current(serverData.config) : serverData.config);
      setRemoteChanged(false);
    } else if (serverData.meta.draftUpdatedAt !== current.meta.draftUpdatedAt) {
      setRemoteChanged(true);
    }
  }, [serverData]);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const clientValidation = useMemo(() => (local ? validateStorefrontThemeConfig(local) : null), [local]);
  const fieldErrors: ThemeFieldErrors = useMemo(() => {
    const merged: ThemeFieldErrors = {
      ...serverFieldErrors,
      ...(clientValidation && !clientValidation.ok ? issuesToFieldErrors(clientValidation.issues) : {}),
    };
    return relabelRef.current && local ? relabelRef.current(merged, local) : merged;
  }, [serverFieldErrors, clientValidation, local]);
  const hasFieldErrors = Object.keys(fieldErrors).length > 0;

  const update = useCallback((fn: (config: StorefrontThemeConfig) => void) => {
    adoptNext.current = false;
    setLocal((config) => {
      if (!config) return config;
      const next = structuredClone(config);
      fn(next);
      return repairRef.current ? repairRef.current(next) : next;
    });
  }, []);

  const report = useCallback(<T,>(outcome: ThemeOutcome<T>) => {
    if (outcome.ok) {
      setNotice({ tone: outcome.tone, message: outcome.message });
      if (outcome.tone === "success") toast.success(outcome.message);
      else if (outcome.tone === "warning") toast.warning(outcome.message);
      else toast.info(outcome.message);
      return;
    }
    if (outcome.error.kind === "validation") setServerFieldErrors(outcome.error.fieldErrors);
    setNotice({ tone: "error", message: outcome.error.message });
    toast.error(outcome.error.message);
  }, []);

  const handleSave = async () => {
    if (!baseline || !local) return;
    const outcome = await saveThemeDraftWorkflow((body) => saveDraft(body).unwrap(), local, baseline.meta.draftUpdatedAt);
    if (outcome.ok && outcome.data) {
      const saved = outcome.data;
      setServerFieldErrors({});
      setLocal(saved.config);
      setBaseline((b) => b ? {
        ...b,
        config: saved.config,
        source: "draft",
        meta: { ...b.meta, draftUpdatedAt: saved.updatedAt, hasUnpublishedChanges: true },
      } : b);
      adoptNext.current = true;
    }
    report(outcome);
  };

  const runDiscard = async () => {
    adoptNext.current = true;
    report(await draftThemeActionWorkflow(
      () => discardDraft().unwrap(),
      discardMessage ?? "Draft discarded — the editor now matches the live configuration.",
    ));
  };

  const runReset = async () => {
    adoptNext.current = true;
    report(await draftThemeActionWorkflow(
      () => resetDraft().unwrap(),
      resetMessage ?? "Draft reset to the built-in default. Publish it to make it live.",
    ));
  };

  const runPublish = async () => {
    if (!baseline) return;
    const outcome = await publishThemeWorkflow((body) => publish(body).unwrap(), baseline.meta.draftUpdatedAt, refreshCaches);
    if (outcome.ok && outcome.data) {
      const published = outcome.data;
      setBaseline((b) => b ? {
        ...b,
        meta: {
          ...b.meta,
          publishedUpdatedAt: published.publishedAt,
          previousAvailable: true,
          hasUnpublishedChanges: false,
        },
      } : b);
    }
    report(outcome);
  };

  const runRestore = async () => {
    const outcome = await restoreThemeWorkflow(() => restorePrevious().unwrap(), refreshCaches);
    if (outcome.ok) adoptNext.current = true;
    report(outcome);
  };

  const handleReload = async () => {
    if (dirty && !window.confirm("Reloading replaces your unsaved changes with the latest saved draft. Continue?")) return;
    adoptNext.current = true;
    await draftQuery.refetch();
  };

  const why = (action: ThemeAction): string | null => {
    if (!baseline || !local) return "Loading…";
    if (action === "save" && hasFieldErrors) return "Fix the highlighted settings first.";
    if (action === "publish") {
      if (dirty) return "Save the draft first.";
      if (!baseline.meta.draftUpdatedAt) return "Save a draft first.";
    }
    if (action === "discard" && baseline.source !== "draft") return "No saved draft to discard.";
    if (action === "restore") {
      if (dirty) return "Save or reload the draft first.";
      if (!baseline.meta.previousAvailable) return "No previously published configuration to restore.";
    }
    return null;
  };

  return {
    isLoading: draftQuery.isLoading,
    isError: draftQuery.isError,
    refetch: () => { void draftQuery.refetch(); },
    baseline,
    local,
    dirty,
    remoteChanged,
    notice,
    confirm,
    setConfirm,
    busy,
    saving: saveState.isLoading,
    publishing: publishState.isLoading,
    discarding: discardState.isLoading,
    resetting: resetState.isLoading,
    restoring: restoreState.isLoading,
    fieldErrors,
    hasFieldErrors,
    update,
    handleSave,
    handleReload,
    runDiscard,
    runReset,
    runPublish,
    runRestore,
    why,
  };
}
