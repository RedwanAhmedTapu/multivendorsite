"use client";

import { toast } from "sonner";

// Styled .xlsx export for accounting reports — follows the same
// xlsx-js-style manual-cell pattern as commission-template.ts.

export interface ExportColumn {
  header: string;
  width?: number;
  align?: "left" | "right" | "center";
}

export type ExportRowKind = "normal" | "group" | "subtotal" | "total" | "note";

export interface ExportRow {
  cells: (string | number | null | undefined)[];
  kind?: ExportRowKind;
}

export interface ExportSheetSpec {
  name: string;
  title: string;
  /** Merged line under the title (report meta: account, period, filters…). */
  subtitle?: string;
  /** Extra merged meta lines (printed date, entity…). */
  meta?: string[];
  columns: ExportColumn[];
  rows: ExportRow[];
  /** Merged note at the bottom (totals check, missing fields…). */
  footerNote?: string;
}

export interface StyledExportSpec {
  filename: string;
  sheets: ExportSheetSpec[];
}

// Palette — brand green family, print-friendly.
const C = {
  titleFill: "14532D",
  titleFont: "FFFFFF",
  subFill: "ECFDF5",
  subFont: "166534",
  colHeaderFill: "12805A",
  colHeaderFont: "FFFFFF",
  bandFill: "F8FAF9",
  groupFill: "E5E7EB",
  groupFont: "374151",
  subtotalFill: "F0FDF4",
  totalFill: "DCFCE7",
  totalFont: "14532D",
  noteFont: "6B7280",
  border: "D1D5DB",
  strongBorder: "9CA3AF",
  bodyFont: "1F2937",
};

const rgb = (hex: string) => ({ rgb: hex });
const solid = (hex: string) => ({ patternType: "solid", fgColor: rgb(hex) });
const edge = (hex: string, style: "thin" | "medium" = "thin") => ({ style, color: rgb(hex) });
const thinBox = { top: edge(C.border), bottom: edge(C.border), left: edge(C.border), right: edge(C.border) };

function baseFont(sz = 10, opts: { bold?: boolean; color?: string; italic?: boolean } = {}) {
  return { name: "Calibri", sz, bold: opts.bold ?? false, italic: opts.italic ?? false, color: rgb(opts.color ?? C.bodyFont) };
}

export async function exportStyledWorkbook(spec: StyledExportSpec) {
  try {
    const mod: any = await import("xlsx-js-style");
    const XLSX: any = mod.default ?? mod;

    const book = XLSX.utils.book_new();
    book.Props = { Title: spec.filename.replace(/\.xlsx$/i, ""), Author: "FinixMart" };

    for (const sheet of spec.sheets) {
      const ws = buildSheet(XLSX, sheet);
      XLSX.utils.book_append_sheet(book, ws, sheet.name.slice(0, 31) || "Report");
    }

    const file = spec.filename.endsWith(".xlsx") ? spec.filename : `${spec.filename}.xlsx`;
    XLSX.writeFile(book, file);
    toast.success("Export downloaded");
  } catch {
    toast.error("Export failed");
  }
}

function buildSheet(XLSX: any, sheet: ExportSheetSpec) {
  const ncol = Math.max(sheet.columns.length, 1);
  const ws: any = {};
  const at = (r: number, c: number) => XLSX.utils.encode_cell({ r, c });
  const put = (r: number, c: number, v: unknown, s: any, t = "s") => {
    ws[at(r, c)] = { t, v, s };
  };
  const mergeRow = (r: number) => ({ s: { r, c: 0 }, e: { r, c: ncol - 1 } });

  let r = 0;
  const merges: any[] = [];
  const rowHeights: { hpt: number }[] = [];

  // ── Title ──────────────────────────────────────────────
  put(r, 0, sheet.title, {
    font: { name: "Calibri", sz: 15, bold: true, color: rgb(C.titleFont) },
    fill: solid(C.titleFill),
    alignment: { horizontal: "left", vertical: "center", indent: 1 },
  });
  for (let c = 1; c < ncol; c++) {
    put(r, c, "", { fill: solid(C.titleFill) });
  }
  merges.push(mergeRow(r));
  rowHeights.push({ hpt: 32 });
  r++;

  // ── Subtitle + meta lines ──────────────────────────────
  const metaLines = [sheet.subtitle, ...(sheet.meta ?? [])].filter(Boolean) as string[];
  for (const line of metaLines) {
    put(r, 0, line, {
      font: { name: "Calibri", sz: 10, italic: true, color: rgb(C.subFont) },
      fill: solid(C.subFill),
      alignment: { vertical: "center", indent: 1, wrapText: true },
    });
    for (let c = 1; c < ncol; c++) put(r, c, "", { fill: solid(C.subFill) });
    merges.push(mergeRow(r));
    rowHeights.push({ hpt: 18 });
    r++;
  }

  // ── Column headers ─────────────────────────────────────
  const headerRow = r;
  sheet.columns.forEach((col, c) => {
    put(r, c, col.header, {
      font: { name: "Calibri", sz: 11, bold: true, color: rgb(C.colHeaderFont) },
      fill: solid(C.colHeaderFill),
      alignment: { horizontal: col.align ?? "left", vertical: "center", wrapText: true },
      border: { ...thinBox, bottom: edge(C.strongBorder, "medium") },
    });
  });
  rowHeights.push({ hpt: 24 });
  r++;

  // ── Data rows ──────────────────────────────────────────
  sheet.rows.forEach((row, i) => {
    const kind = row.kind ?? "normal";
    const zebra = i % 2 === 1;

    const fill =
      kind === "group" ? C.groupFill
      : kind === "subtotal" ? C.subtotalFill
      : kind === "total" ? C.totalFill
      : kind === "note" ? C.bandFill
      : zebra ? C.bandFill
      : "FFFFFF";

    const font =
      kind === "group" ? baseFont(10, { bold: true, color: C.groupFont })
      : kind === "subtotal" || kind === "total" ? baseFont(10, { bold: true, color: C.totalFont })
      : kind === "note" ? { name: "Calibri", sz: 9, italic: true, color: rgb(C.noteFont) }
      : baseFont(10);

    const border =
      kind === "total"
        ? { top: edge(C.strongBorder, "medium"), bottom: edge(C.border), left: edge(C.border), right: edge(C.border) }
        : kind === "subtotal"
          ? { top: edge(C.border), bottom: edge(C.border), left: edge(C.border), right: edge(C.border) }
          : thinBox;

    for (let c = 0; c < ncol; c++) {
      const raw = row.cells[c];
      const col = sheet.columns[c];
      const isNum = typeof raw === "number";
      const align = col?.align ?? (isNum ? "right" : "left");
      put(
        r,
        c,
        raw === null || raw === undefined ? "" : raw,
        {
          font,
          fill: solid(fill),
          alignment: { horizontal: align, vertical: "center", wrapText: !isNum },
          border,
          ...(isNum ? { numFmt: "#,##0.00" } : {}),
        },
        isNum ? "n" : "s",
      );
    }
    rowHeights.push({ hpt: kind === "group" ? 18 : 17 });
    r++;
  });

  // ── Footer note ────────────────────────────────────────
  if (sheet.footerNote) {
    put(r, 0, sheet.footerNote, {
      font: { name: "Calibri", sz: 9, italic: true, color: rgb(C.noteFont) },
      alignment: { vertical: "center", indent: 1, wrapText: true },
    });
    merges.push(mergeRow(r));
    rowHeights.push({ hpt: 16 });
    r++;
  }

  const lastRow = Math.max(0, r - 1);
  ws["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: lastRow, c: ncol - 1 } });
  ws["!merges"] = merges;
  ws["!cols"] = sheet.columns.map((col, c) => {
    const maxLen = Math.max(
      col.header.length,
      ...sheet.rows.map((row) => String(row.cells[c] ?? "").length),
    );
    return { wch: col.width ?? Math.min(50, Math.max(10, maxLen + 3)) };
  });
  ws["!rows"] = rowHeights;
  ws["!sheetViews"] = [{ showGridLines: false }];
  return ws;
}
