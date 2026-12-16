"use client";

// Shared draft lifecycle bar: source/timestamps, unsaved/saved-draft badges,
// preview/reload/save/publish/discard/reset/restore actions and notices.
// Used by the header and home editors; both edit the same draft.

import type { ReactNode } from "react";
import {
  AlertTriangle, CheckCircle2, Eye, Loader2, RefreshCw, RotateCcw, Save, Undo2, Upload, XCircle,
} from "lucide-react";
import type { StorefrontThemeDraftData } from "@/features/storefrontThemeApi";
import { ActionButton, CARD } from "./theme-editor-ui";
import { useStudioChrome } from "./studio-chrome";
import type { ThemeDraftEditor } from "./useThemeDraftEditor";

export const SOURCE_TEXT: Record<StorefrontThemeDraftData["source"], string> = {
  draft: "Editing the saved draft",
  published: "No draft yet — editing a copy of the live configuration",
  default: "Nothing published yet — editing the built-in defaults",
};

const formatTime = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : "—");
const formatShort = (iso: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");

export interface ThemePublishCopy {
  title: string;
  description: string;
  confirmLabel: string;
}

export default function ThemeLifecycleBar({ editor, publish, publishLines, onPreview, actions }: {
  editor: ThemeDraftEditor;
  publish: ThemePublishCopy;
  publishLines: string[];
  /** Omit when the page has no draft preview renderer (e.g. single product). */
  onPreview?: () => void;
  /** Optional extra toolbar controls (e.g. the Smart Linking toggle) rendered first in the action row. */
  actions?: ReactNode;
}) {
  const {
    baseline, dirty, remoteChanged, notice, setConfirm, busy, saving, publishing, discarding,
    resetting, restoring, handleSave, handleReload, runDiscard, runReset, runPublish, runRestore, why,
  } = editor;
  const { compactLifecycle } = useStudioChrome();

  if (!baseline) return null;

  // Design Studio inspector: the same lifecycle actions as one slim sticky
  // toolbar row — status dot + short timestamps + icon buttons — so the
  // editing controls below get the inspector's full height. All actions,
  // confirmations, busy states and notices are identical to the card variant.
  if (compactLifecycle) {
    const status = dirty
      ? { text: "Unsaved changes", cls: "border-amber-200 bg-amber-50 text-amber-700", dot: "bg-amber-500" }
      : baseline.meta.hasUnpublishedChanges
        ? { text: "Draft not live", cls: "border-primary/30 bg-primary-tint text-primary-hover", dot: "bg-primary" }
        : { text: "Live", cls: "border-[#A7E3C7] bg-[#E9F8F0] text-[#12805A]", dot: "bg-[#16A36A]" };
    return (
      <div
        data-testid="theme-lifecycle-sticky-bar"
        className="sticky top-0 z-30 -mx-3 border-b border-slate-200/80 bg-[#f8fafc]/95 px-3 py-1.5 backdrop-blur-sm sm:-mx-6 sm:px-6"
      >
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${status.cls}`}
            title={`${SOURCE_TEXT[baseline.source]} — draft saved ${formatTime(baseline.meta.draftUpdatedAt)}, live since ${formatTime(baseline.meta.publishedUpdatedAt)}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} aria-hidden="true" />
            {status.text}
            {remoteChanged && <AlertTriangle className="h-3 w-3" aria-label="Draft changed elsewhere" />}
          </span>
          <span className="hidden text-[10px] text-slate-400 xl:inline">
            Draft {formatShort(baseline.meta.draftUpdatedAt)} · Live {formatShort(baseline.meta.publishedUpdatedAt)}
          </span>
          <div className="ml-auto flex flex-wrap items-center gap-1">
            {actions}
            {onPreview && <CompactAction label="Preview" icon={Eye} reason={null} busy={false} onClick={onPreview} />}
            <CompactAction label="Reload" icon={RefreshCw} reason={null} busy={false} onClick={handleReload} />
            <CompactAction label="Save draft" icon={Save} reason={why("save")} busy={saving} onClick={handleSave} primary />
            <CompactAction
              label="Publish"
              icon={Upload}
              reason={why("publish")}
              busy={publishing}
              onClick={() => setConfirm({
                title: publish.title,
                description: publish.description,
                lines: publishLines,
                confirmLabel: publish.confirmLabel,
                run: runPublish,
              })}
            />
            <CompactAction
              label="Discard draft"
              icon={Undo2}
              reason={why("discard")}
              busy={discarding}
              onClick={() => setConfirm({
                title: "Discard the saved draft?",
                description: "The draft is replaced with the live configuration. Nothing on the storefront changes.",
                confirmLabel: "Discard draft",
                destructive: true,
                run: runDiscard,
              })}
            />
            <CompactAction
              label="Reset to defaults"
              icon={RotateCcw}
              reason={why("reset")}
              busy={resetting}
              onClick={() => setConfirm({
                title: "Reset the draft to the built-in defaults?",
                description: "The draft becomes the built-in defaults. The live storefront keeps its current configuration until you publish.",
                confirmLabel: "Reset draft",
                run: runReset,
              })}
            />
            <CompactAction
              label="Restore previous"
              icon={Undo2}
              reason={why("restore")}
              busy={restoring}
              onClick={() => setConfirm({
                title: "Restore the previously published configuration?",
                description: "The live configuration rolls back to the previous publish. The current one becomes the new restore point.",
                confirmLabel: "Restore",
                run: runRestore,
              })}
            />
          </div>
        </div>
        <LifecycleNotices notice={notice} baseline={baseline} onReload={handleReload} />
        {busy && <span className="sr-only" role="status">Saving storefront configuration…</span>}
      </div>
    );
  }

  return (
    <div
      data-testid="theme-lifecycle-sticky-bar"
      className="sticky top-0 z-30 -mx-3 border-b border-slate-200/80 bg-[#f8fafc]/95 px-3 py-2 backdrop-blur-sm sm:-mx-6 sm:px-6"
    >
      <div className={`${CARD} border-slate-200/95 bg-white/95 p-3 shadow-[0_4px_14px_-4px_rgba(15,23,42,0.08)] sm:p-3.5`}>
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[12.5px] font-semibold text-slate-900">{SOURCE_TEXT[baseline.source]}</p>
            {dirty && <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">Unsaved changes</span>}
            {!dirty && baseline.meta.hasUnpublishedChanges && (
              <span className="rounded-full border border-border-strong bg-primary-tint px-2 py-0.5 text-[10px] font-semibold text-primary-hover">Saved draft — not live</span>
            )}
            {remoteChanged && (
              <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">Draft changed elsewhere</span>
            )}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Draft saved {formatTime(baseline.meta.draftUpdatedAt)} · Live since {formatTime(baseline.meta.publishedUpdatedAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {actions}
          {onPreview && <ActionButton label="Preview" icon={Eye} reason={null} busy={false} onClick={onPreview} />}
          <ActionButton label="Reload" icon={RefreshCw} reason={null} busy={false} onClick={handleReload} />
          <ActionButton label="Save draft" icon={Save} reason={why("save")} busy={saving} onClick={handleSave} variant="primary" />
          <ActionButton
            label="Publish"
            icon={Upload}
            reason={why("publish")}
            busy={publishing}
            onClick={() => setConfirm({
              title: publish.title,
              description: publish.description,
              lines: publishLines,
              confirmLabel: publish.confirmLabel,
              run: runPublish,
            })}
          />
          <ActionButton
            label="Discard draft"
            icon={Undo2}
            reason={why("discard")}
            busy={discarding}
            onClick={() => setConfirm({
              title: "Discard the saved draft?",
              description: "The draft is replaced with the live configuration. Nothing on the storefront changes.",
              confirmLabel: "Discard draft",
              destructive: true,
              run: runDiscard,
            })}
          />
          <ActionButton
            label="Reset to defaults"
            icon={RotateCcw}
            reason={why("reset")}
            busy={resetting}
            onClick={() => setConfirm({
              title: "Reset the draft to the built-in defaults?",
              description: "The draft becomes the built-in defaults. The live storefront keeps its current configuration until you publish.",
              confirmLabel: "Reset draft",
              run: runReset,
            })}
          />
          <ActionButton
            label="Restore previous"
            icon={Undo2}
            reason={why("restore")}
            busy={restoring}
            onClick={() => setConfirm({
              title: "Restore the previously published configuration?",
              description: "The live configuration rolls back to the previous publish. The current one becomes the new restore point.",
              confirmLabel: "Restore",
              run: runRestore,
            })}
          />
        </div>
      </div>

      <LifecycleNotices notice={notice} baseline={baseline} onReload={handleReload} />
      {busy && <span className="sr-only" role="status">Saving storefront configuration…</span>}
      </div>
    </div>
  );
}

/** Icon-only lifecycle action for the compact studio toolbar. Same disabled/busy semantics as ActionButton. */
function CompactAction({ label, icon: Icon, reason, busy, onClick, primary = false }: {
  label: string;
  icon: typeof Save;
  reason: string | null;
  busy: boolean;
  onClick: () => void;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!!reason || busy}
      title={reason ?? label}
      aria-label={label}
      className={`inline-flex h-7 w-7 items-center justify-center rounded-md border transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        primary
          ? "border-primary bg-primary-tint text-primary hover:bg-primary-tint/70"
          : "border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-700"
      }`}
    >
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
    </button>
  );
}

/** Shared notice + invalid-config warnings rendered under both lifecycle variants. */
function LifecycleNotices({ notice, baseline, onReload }: {
  notice: ThemeDraftEditor["notice"];
  baseline: StorefrontThemeDraftData;
  onReload: () => void;
}) {
  return (
    <>
      {notice && (
        <div className={`mt-2 flex items-start gap-2 rounded border px-2.5 py-1.5 text-[11px] ${
          notice.tone === "success" ? "border-[#A7E3C7] bg-[#E9F8F0] text-[#12805A]"
            : notice.tone === "warning" ? "border-amber-200 bg-amber-50 text-amber-700"
              : notice.tone === "error" ? "border-rose-200 bg-rose-50 text-rose-700"
                : "border-slate-200 bg-slate-50 text-slate-600"
        }`}>
          {notice.tone === "error" ? <XCircle className="mt-0.5 h-3 w-3 flex-shrink-0" aria-hidden="true" /> : <CheckCircle2 className="mt-0.5 h-3 w-3 flex-shrink-0" aria-hidden="true" />}
          <span className="flex-1">{notice.message}</span>
          {(baseline.meta.storedDraftInvalid || baseline.meta.storedPublishedInvalid) && notice.tone === "error" && (
            <button type="button" onClick={onReload} className="font-semibold underline">Reload</button>
          )}
        </div>
      )}
      {(baseline.meta.storedDraftInvalid || baseline.meta.storedPublishedInvalid) && (
        <p className="mt-2 flex items-start gap-1.5 text-[11px] text-amber-700">
          <AlertTriangle className="mt-0.5 h-3 w-3 flex-shrink-0" aria-hidden="true" />
          {baseline.meta.storedPublishedInvalid
            ? "The stored live configuration is invalid; the storefront currently renders its defaults."
            : "The stored draft is invalid and was ignored; the editor loaded the live configuration instead."}
        </p>
      )}
    </>
  );
}
