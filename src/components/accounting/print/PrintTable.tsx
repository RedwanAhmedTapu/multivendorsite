"use client";

import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useGetMeQuery } from "@/features/authApi";
import { useGetPrintProfileQuery, type PrintProfile } from "@/features/accountingApi";
import "./print.css";

export interface PrintRow {
  key: string;
  /** Must render exactly one <tr> element (print classes only, no screen UI). */
  node: ReactNode;
}

export interface PrintTableProps {
  title: string;
  /** Extra lines under the title — account name, date range, voucher meta… */
  meta?: ReactNode;
  orientation?: "portrait" | "landscape";
  /** A single <tr> of <th> cells rendered inside <thead> on every page. */
  head: ReactNode;
  /** Body rows; each node must be one <tr>. */
  rows: PrintRow[];
  /** <tfoot> content — rendered on the LAST page only. */
  foot?: ReactNode;
  /** Totals-check line rendered at the top of every page footer. */
  footerSummary?: ReactNode;
  /** Shown under the printed-by line on the first page only. */
  footerNote?: string | null;
  emptyText?: string;
}

// A4 @ 96dpi: 297mm ≈ 1123px tall; @page margin 10mm top+bottom → ~1044px usable.
const PAGE_PX = 1035;
const SAFETY_PX = 42;

// body.acc-print-active is reference-counted so overlapping print documents
// (e.g. voucher modal over a report) never strip the class early.
let printDocCount = 0;
function acquirePrintMode() {
  printDocCount += 1;
  if (printDocCount === 1) document.body.classList.add("acc-print-active");
  return () => {
    printDocCount = Math.max(0, printDocCount - 1);
    if (printDocCount === 0) document.body.classList.remove("acc-print-active");
  };
}

function assetUrl(u?: string | null): string | null {
  if (!u) return null;
  if (/^https?:\/\//i.test(u) || u.startsWith("data:")) return u;
  const api = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";
  const origin = api.replace(/\/api\/?$/, "");
  return u.startsWith("/") ? origin + u : `${origin}/${u}`;
}

function dhakaNow(): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Dhaka",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(new Date());
  } catch {
    return new Date().toLocaleString();
  }
}

interface PartyView {
  name?: string | null;
  legalName?: string | null;
  logoUrl?: string | null;
  lines: string[];
}

function partyView(p: PrintProfile["entity"], kind: "entity"): PartyView | null;
function partyView(p: PrintProfile["platform"], kind: "platform"): PartyView | null;
function partyView(p: PrintProfile["entity"] | PrintProfile["platform"] | null, kind: "entity" | "platform"): PartyView | null {
  if (!p) return null;
  const lines: string[] = [];
  if (p.address) lines.push(p.address);
  const contact: string[] = [];
  if (p.phone) contact.push(`Tel: ${p.phone}`);
  if (p.email) contact.push(p.email);
  if (contact.length) lines.push(contact.join("  ·  "));
  if (kind === "entity") {
    const e = p as NonNullable<PrintProfile["entity"]>;
    if (e.taxId) lines.push(`BIN/TIN: ${e.taxId}`);
    if (e.registrationNo) lines.push(`Reg No: ${e.registrationNo}`);
  } else {
    const pl = p as NonNullable<PrintProfile["platform"]>;
    if (pl.dbidNumber) lines.push(`BIN/DBID: ${pl.dbidNumber}`);
    if (pl.tradeLicense) lines.push(`Trade License: ${pl.tradeLicense}`);
  }
  const name = p.name ?? null;
  if (!name && lines.length === 0) return null;
  return { name, legalName: (p as { legalName?: string | null }).legalName ?? null, logoUrl: p.logoUrl, lines };
}

function BrandBlock({ view, mini }: { view: PartyView | null; mini?: boolean }) {
  if (!view) return null;
  const logo = assetUrl(view.logoUrl);
  if (mini) {
    return (
      <div className="acc-print-party-mini">
        {logo && <img src={logo} alt="" className="acc-print-logo-sm" />}
        <span className="acc-print-party-name">{view.name}</span>
      </div>
    );
  }
  return (
    <div className="acc-print-brand">
      {logo && <img src={logo} alt="" className="acc-print-logo" />}
      <div style={{ minWidth: 0 }}>
        <div className="acc-print-party-name">{view.name}</div>
        {view.legalName && <div className="acc-print-party-legal">{view.legalName}</div>}
        {view.lines.length > 0 && (
          <div className="acc-print-party-lines">
            {view.lines.map((l, i) => (
              <div key={i}>{l}</div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function PrintHead({
  title,
  meta,
  primary,
  secondary,
  printedBy,
  page,
  total,
  missingNote,
}: {
  title: string;
  meta?: ReactNode;
  primary: PartyView | null;
  secondary: PartyView | null;
  printedBy: string;
  page: number;
  total: number;
  missingNote?: string | null;
}) {
  return (
    <div className="acc-print-head">
      <div className="acc-print-headrow">
        <BrandBlock view={primary} />
        <div style={{ flex: 1, minWidth: 0 }} />
        {secondary && <BrandBlock view={secondary} mini />}
      </div>
      <div className="acc-print-title">
        <h1>{title}</h1>
        {meta && <div className="acc-print-meta">{meta}</div>}
        <div className="acc-print-meta acc-print-printed">
          Printed: {dhakaNow()} (Asia/Dhaka) · By: {printedBy || "—"} · Page {page} of {total}
          {missingNote && <div className="acc-print-missing">{missingNote}</div>}
        </div>
      </div>
    </div>
  );
}

function PrintFoot({
  summary,
  platformName,
  page,
  total,
}: {
  summary?: ReactNode;
  platformName?: string | null;
  page: number;
  total: number;
}) {
  return (
    <div className="acc-print-foot">
      {summary && <div className="acc-print-summary">{summary}</div>}
      <div className="acc-print-sigs">
        <div className="acc-print-sig">
          <div className="acc-print-sig-line">Prepared by</div>
        </div>
        <div className="acc-print-sig">
          <div className="acc-print-sig-line">Checked by</div>
        </div>
        <div className="acc-print-sig">
          <div className="acc-print-sig-line">Approved by</div>
        </div>
      </div>
      <div className="acc-print-pageno">
        <span>{platformName ? `Powered by ${platformName}` : ""}</span>
        <span>Page {page} of {total}</span>
      </div>
    </div>
  );
}

export function PrintTable({
  title,
  meta,
  orientation = "portrait",
  head,
  rows,
  foot,
  footerSummary,
  footerNote,
  emptyText = "No records to print.",
}: PrintTableProps) {
  const { data: profileRes } = useGetPrintProfileQuery();
  const { data: meRes } = useGetMeQuery();
  const profile: PrintProfile | null = profileRes?.data ?? null;
  const printedBy = meRes?.data?.name || meRes?.data?.email || "";

  const measureRef = useRef<HTMLDivElement>(null);
  const [slices, setSlices] = useState<number[][]>([]);

  // Mark print mode while mounted so @media print hides the app chrome.
  useEffect(() => acquirePrintMode(), []);

  const isVendor = profile?.entityType === "VENDOR" && !!profile.entity;
  const primary = isVendor
    ? partyView(profile!.entity, "entity")
    : partyView(profile?.platform ?? null, "platform");
  const secondary = isVendor ? partyView(profile?.platform ?? null, "platform") : null;

  // Fields expected on the letterhead; blanks are hidden in the document and
  // listed once (first page) so the reader knows data is missing.
  const autoMissingNote = (() => {
    if (!profile) return null;
    const target = isVendor ? profile.entity : profile.platform;
    if (!target) return null;
    const labels: string[] = [];
    const t = target as Record<string, unknown>;
    const check = (v: unknown, label: string) => {
      if (!v) labels.push(label);
    };
    check(t.address, "address");
    check(t.phone, "phone");
    check(t.email, "email");
    if (isVendor) {
      check(t.taxId, "BIN/TIN");
      check(t.registrationNo, "Reg No");
    } else {
      check(t.dbidNumber, "BIN/DBID");
      check(t.tradeLicense, "trade license");
    }
    if (!labels.length) return null;
    return `${isVendor ? "Store" : "Platform"} details not on file: ${labels.join(", ")}.`;
  })();
  const missingNote = footerNote !== undefined ? footerNote : autoMissingNote;

  const platformName = profile?.platform?.name ?? null;

  useLayoutEffect(() => {
    const root = measureRef.current;
    if (!root) return;

    const headEl = root.querySelector<HTMLElement>(".acc-print-head");
    const footEl = root.querySelector<HTMLElement>(".acc-print-foot");
    const theadEl = root.querySelector<HTMLElement>(".acc-print-table thead");
    const trs = Array.from(root.querySelectorAll<HTMLElement>(".acc-print-table tbody > tr"));

    const headH = headEl?.offsetHeight ?? 0;
    const footH = footEl?.offsetHeight ?? 0;
    const theadH = theadEl?.offsetHeight ?? 0;
    const heights = trs.map((tr) => tr.offsetHeight);
    const budget = PAGE_PX - headH - footH - theadH - SAFETY_PX;

    const next: number[][] = [];
    let cur: number[] = [];
    let used = 0;
    heights.forEach((h, i) => {
      if (cur.length > 0 && used + h > budget) {
        next.push(cur);
        cur = [];
        used = 0;
      }
      cur.push(i);
      used += h;
    });
    if (cur.length > 0 || next.length === 0) next.push(cur);

    setSlices((prev) =>
      prev.length === next.length &&
      prev.every((p, i) => p.length === next[i].length && p.every((v, j) => v === next[i][j]))
        ? prev
        : next,
    );
  }, [rows, head, meta, title, orientation, profile]);

  const bodyRows: PrintRow[] = rows.length
    ? rows
    : [{ key: "__empty", node: <tr className="acc-print-tr acc-print-empty"><td colSpan={99}>{emptyText}</td></tr> }];

  // `slices` is measured state from the PREVIOUS rows array — when `rows`
  // shrinks (filter/search change) stale indices can point past the end of
  // bodyRows and crash the render before the layout effect remeasures. Clamp
  // indices to the current row count and drop emptied pages.
  const safeSlices = slices
    .map((s) => s.filter((i) => i >= 0 && i < bodyRows.length))
    .filter((s) => s.length > 0);
  const pageSlices = safeSlices.length ? safeSlices : [[]];
  const totalPages = pageSlices.length;

  if (typeof document === "undefined") return null;

  const renderRows = (idxs: number[]) =>
    idxs.map((idx) => {
      const r = bodyRows[idx];
      return r ? <Fragment key={r.key}>{r.node}</Fragment> : null;
    });

  return createPortal(
    <div className={orientation === "landscape" ? "acc-print-root acc-print-landscape" : "acc-print-root"}>
      <style>{`@page{size:A4 ${orientation === "landscape" ? "landscape" : "portrait"};margin:10mm}`}</style>

      {/* Off-screen measurement tree — identical layout, all rows at once. */}
      <div ref={measureRef} className="acc-print-measure" aria-hidden="true">
        <PrintHead title={title} meta={meta} primary={primary} secondary={secondary} printedBy={printedBy} page={1} total={1} missingNote={null} />
        <table className="acc-print-table">
          <thead>{head}</thead>
          <tbody>{renderRows(bodyRows.map((_, i) => i))}</tbody>
        </table>
        <PrintFoot summary={footerSummary} platformName={platformName} page={1} total={1} />
      </div>

      {pageSlices.map((slice, i) => {
        const last = i === totalPages - 1;
        return (
          <section className="acc-print-sheet" key={i}>
            <PrintHead
              title={title}
              meta={meta}
              primary={primary}
              secondary={secondary}
              printedBy={printedBy}
              page={i + 1}
              total={totalPages}
              missingNote={i === 0 ? missingNote : null}
            />
            <table className="acc-print-table">
              <thead>{head}</thead>
              <tbody>{renderRows(slice)}</tbody>
              {last && foot && <tfoot>{foot}</tfoot>}
            </table>
            <PrintFoot summary={footerSummary} platformName={platformName} page={i + 1} total={totalPages} />
          </section>
        );
      })}
    </div>,
    document.body,
  );
}
