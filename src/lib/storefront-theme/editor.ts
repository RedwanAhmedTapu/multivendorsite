// lib/storefront-theme/editor.ts
//
// Pure logic behind the ADMIN storefront header editor: draft diffing, API
// error mapping, save/publish/restore/discard workflows, the "what goes live"
// publish summary and suggestion→nav-item conversion. React-free so the rules
// are unit tested with mocked API calls.

import { validateStorefrontThemeConfig } from "./schema";
import { normalizeItemId } from "./ids";
import { normalizeHeightPreset } from "./header";
import type { NavItem, StorefrontThemeConfig } from "./model";

export type ThemeFieldErrors = Record<string, string>;

export type ThemeEditorErrorKind =
  | "auth" | "forbidden" | "conflict" | "validation" | "noDraft" | "noPrevious" | "network" | "server";

export interface ThemeEditorError {
  kind: ThemeEditorErrorKind;
  status: number | null;
  code: string | null;
  message: string;
  fieldErrors: ThemeFieldErrors;
}

/** Any RTK Query / fetch error → one user-facing editor error. Never throws. */
export function describeThemeApiError(error: unknown): ThemeEditorError {
  const e = (error && typeof error === "object" ? error : {}) as { status?: unknown; data?: unknown };
  const status = typeof e.status === "number" ? e.status : null;
  const data = (e.data && typeof e.data === "object" ? e.data : {}) as {
    error?: unknown; message?: unknown; code?: unknown; issues?: unknown;
  };
  const code = typeof data.code === "string" ? data.code : null;
  const serverMessage = typeof data.error === "string" ? data.error : typeof data.message === "string" ? data.message : null;
  const make = (kind: ThemeEditorErrorKind, message: string, fieldErrors: ThemeFieldErrors = {}): ThemeEditorError =>
    ({ kind, status, code, message, fieldErrors });

  if (status === null) return make("network", "Could not reach the server. Check your connection and try again.");
  if (status === 401) return make("auth", "Your session has expired. Please sign in again.");
  if (status === 403) return make("forbidden", "Only administrators can change the storefront header.");
  if (status === 409 && code === "DRAFT_CONFLICT") {
    return make("conflict", "Another admin changed the draft since you loaded it. Reload the editor to see the latest draft before saving or publishing.");
  }
  if (status === 409 && code === "NO_DRAFT") return make("noDraft", "There is no saved draft to publish. Save a draft first.");
  if (status === 404 && code === "NO_PREVIOUS") return make("noPrevious", "There is no previously published header to restore.");
  if (status === 400 || status === 422) {
    return make(
      "validation",
      serverMessage ? `The header was rejected: ${serverMessage}` : "Some header settings are invalid.",
      issuesToFieldErrors(data.issues),
    );
  }
  return make("server", serverMessage ?? "Something went wrong on the server. Nothing was changed.");
}

export function issuesToFieldErrors(issues: unknown): ThemeFieldErrors {
  const out: ThemeFieldErrors = {};
  if (!Array.isArray(issues)) return out;
  for (const issue of issues) {
    if (!issue || typeof issue !== "object") continue;
    const { path, message } = issue as { path?: unknown; message?: unknown };
    const key = Array.isArray(path) ? path.join(".") : typeof path === "string" ? path : "";
    if (key && typeof message === "string" && !(key in out)) out[key] = message;
  }
  return out;
}

/** Cheap structural comparison for draft dirty checks. */
export function sameThemeConfig(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

// ── workflows (the API call must reject on non-2xx, like RTK's .unwrap()) ──

export type ThemeOutcome<T = undefined> =
  | { ok: true; tone: "success" | "warning" | "info"; message: string; data: T }
  | { ok: false; error: ThemeEditorError };

interface Envelope<T> { data: T }

/** Validate locally first; only a valid config reaches the API. */
export async function saveThemeDraftWorkflow<R extends { config: StorefrontThemeConfig; updatedAt: string }>(
  save: (body: { config: StorefrontThemeConfig; expectedUpdatedAt: string | null }) => Promise<Envelope<R>>,
  config: StorefrontThemeConfig,
  expectedUpdatedAt: string | null,
): Promise<ThemeOutcome<R | undefined>> {
  const validation = validateStorefrontThemeConfig(config);
  if (!validation.ok || !validation.config) {
    return {
      ok: false,
      error: {
        kind: "validation",
        status: null,
        code: "CLIENT_VALIDATION",
        message: "Fix the highlighted settings before saving.",
        fieldErrors: issuesToFieldErrors(validation.issues),
      },
    };
  }
  try {
    const res = await save({ config: validation.config, expectedUpdatedAt });
    return { ok: true, tone: "success", message: "Draft saved. The storefront header is unchanged until you publish.", data: res.data };
  } catch (error) {
    return { ok: false, error: describeThemeApiError(error) };
  }
}

const LIVE_NOW = "Live now — published. The storefront shows the new configuration on the next request.";
const CACHE_WINDOW = "Saved. The storefront may take up to 5 minutes to update.";
const RESTORE_LIVE_NOW = "Live now — previous configuration restored.";
const RESTORE_CACHE_WINDOW = "Previous configuration restored. The storefront may take up to 5 minutes to update.";

/**
 * Publish the SAVED draft with the version the editor last saw, then expire
 * the storefront cache tags. A failed refresh is not a failed publish: the
 * 5-minute safety net still applies, so the message says so.
 */
export async function publishThemeWorkflow<R extends { unchanged: boolean }>(
  publish: (body: { expectedDraftUpdatedAt: string | null }) => Promise<Envelope<R>>,
  expectedDraftUpdatedAt: string | null,
  refreshCaches?: () => Promise<boolean>,
): Promise<ThemeOutcome<R | undefined>> {
  try {
    const res = await publish({ expectedDraftUpdatedAt });
    if (res.data.unchanged) {
      return { ok: true, tone: "info", message: "The draft matches the live storefront — nothing was published.", data: res.data };
    }
    const live = refreshCaches ? await refreshCaches() : false;
    return { ok: true, tone: live ? "success" : "warning", message: live ? LIVE_NOW : CACHE_WINDOW, data: res.data };
  } catch (error) {
    return { ok: false, error: describeThemeApiError(error) };
  }
}

export async function restoreThemeWorkflow<R>(
  restore: () => Promise<Envelope<R>>,
  refreshCaches?: () => Promise<boolean>,
): Promise<ThemeOutcome<R | undefined>> {
  try {
    const res = await restore();
    const live = refreshCaches ? await refreshCaches() : false;
    return { ok: true, tone: live ? "success" : "warning", message: live ? RESTORE_LIVE_NOW : RESTORE_CACHE_WINDOW, data: res.data };
  } catch (error) {
    return { ok: false, error: describeThemeApiError(error) };
  }
}

/** Discard / reset-defaults: draft-only server actions (nothing goes live). */
export async function draftThemeActionWorkflow<T>(
  action: () => Promise<Envelope<T>>,
  successMessage: string,
): Promise<ThemeOutcome<T | undefined>> {
  try {
    const res = await action();
    return { ok: true, tone: "success", message: successMessage, data: res.data };
  } catch (error) {
    return { ok: false, error: describeThemeApiError(error) };
  }
}

// ── labels + publish summary ───────────────────────────────────────────────

export const NAVBAR_VARIANT_LABEL: Record<StorefrontThemeConfig["header"]["navbar"]["variant"], string> = {
  modern: "Modern (dark)",
  default: "Default (white)",
  minimal: "Minimal (slim)",
};

export const TOPBAR_VARIANT_LABEL: Record<StorefrontThemeConfig["header"]["topbar"]["variant"], string> = {
  classic: "Classic (links + language)",
  announcement: "Announcement band",
  contact: "Contact strip",
};

export const DRAWER_VARIANT_LABEL: Record<StorefrontThemeConfig["header"]["drawer"]["variant"], string> = {
  slide: "Slide-in from right",
  fullscreen: "Fullscreen",
  accordion: "Accordion (from left)",
};

/** Human lines naming exactly what a publish would change on the storefront. */
export function describeHeaderForPublish(config: StorefrontThemeConfig): string[] {
  const { header, navigation } = config;
  const lines = [
    `Navbar: ${NAVBAR_VARIANT_LABEL[header.navbar.variant]} · ${header.navbar.sticky ? "sticky" : "static"}`,
  ];
  lines.push(
    header.topbar.enabled
      ? `Top bar: ${TOPBAR_VARIANT_LABEL[header.topbar.variant]}${header.topbar.message ? ` — “${header.topbar.message}”` : ""}`
      : "Top bar: off",
  );
  lines.push(
    `Mobile drawer: ${DRAWER_VARIANT_LABEL[header.drawer.variant]} · first ${header.drawer.maxItems} links, then “Show all”`,
  );
  const labels = navigation.items.map((item) => item.label.trim() || "(untitled)");
  lines.push(
    labels.length
      ? `Links (${labels.length}): ${labels.join(", ")}`
      : "Links (0): no header links",
  );
  const topbarHeight = header.topbar.enabled
    ? normalizeHeightPreset(header.topbar.height)
    : "off";
  lines.push(
    `Header heights: navbar ${normalizeHeightPreset(header.navbar.height)} · top bar ${topbarHeight}`,
  );
  return lines;
}

// ── suggestion → nav item ──────────────────────────────────────────────────

export interface SuggestionLike {
  id: string;
  kind: NavItem["kind"];
  label: string;
  href: string;
}

/** Suggestion keys (`cat:<cuid>`, `brand:<cuid>`) → contract-valid nav ids. */
export const normalizeNavItemId = normalizeItemId;

/**
 * Repair ids already sitting in a draft (e.g. a `cat:<cuid>` key added before
 * the normaliser existed) so the admin can just save instead of re-adding.
 * Unchanged items keep their object identity; only the id fields are touched.
 */
export function repairNavigationIds(items: NavItem[]): NavItem[] {
  const taken = new Set<string>();
  return items.map((item) => {
    const id = normalizeNavItemId(item.id, taken);
    taken.add(id);
    let childrenChanged = false;
    const children = (item.children ?? []).map((child) => {
      const childId = normalizeNavItemId(child.id, taken);
      taken.add(childId);
      if (childId === child.id) return child;
      childrenChanged = true;
      return { ...child, id: childId };
    });
    return id === item.id && !childrenChanged ? item : { ...item, id, children };
  });
}

/** Append picked suggestions, skipping links that already exist (by href). */
export function addSuggestionsToNav(items: NavItem[], suggestions: SuggestionLike[]): NavItem[] {
  const seen = new Set(items.map((item) => item.href));
  const taken = new Set<string>();
  for (const item of items) {
    taken.add(item.id);
    for (const child of item.children ?? []) taken.add(child.id);
  }
  const added: NavItem[] = [];
  for (const suggestion of suggestions) {
    if (seen.has(suggestion.href)) continue;
    seen.add(suggestion.href);
    const id = normalizeNavItemId(suggestion.id, taken);
    taken.add(id);
    added.push({
      id,
      label: suggestion.label,
      href: suggestion.href,
      kind: suggestion.kind,
      badge: null,
      children: [],
    });
  }
  return [...items, ...added];
}

// ── friendly field errors ──────────────────────────────────────────────────

const NAV_ID_ERROR_PATH = /^navigation\.items\.(\d+)\.(?:children\.(\d+)\.)?id$/;

/**
 * The id error path is meaningless to an admin (and ids are not editable), so
 * name the link instead: "Link 'Laptops': internal id is invalid". Keys stay
 * unchanged so the item card can still be highlighted.
 */
export function relabelNavigationIdErrors(errors: ThemeFieldErrors, items: NavItem[]): ThemeFieldErrors {
  let out: ThemeFieldErrors | null = null;
  for (const path of Object.keys(errors)) {
    const match = NAV_ID_ERROR_PATH.exec(path);
    if (!match) continue;
    const item = items[Number(match[1])];
    let friendly: string;
    if (match[2] === undefined) {
      friendly = `Link '${item?.label.trim() || "Untitled link"}': internal id is invalid`;
    } else {
      const child = item?.children?.[Number(match[2])];
      const owner = item?.label.trim() ? ` under '${item.label.trim()}'` : "";
      friendly = `Dropdown link '${child?.label.trim() || "Untitled link"}'${owner}: internal id is invalid`;
    }
    out = out ?? { ...errors };
    out[path] = friendly;
  }
  return out ?? errors;
}
