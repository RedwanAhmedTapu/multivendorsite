"use client";

import { useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Download, History, Pencil, Upload, X } from "lucide-react";
import { toast } from "sonner";
import {
  useApplyExcelMutation,
  useGetCategoryRatesQuery,
  useGetCommissionSettingsQuery,
  useLazyGetExcelTemplateQuery,
  usePreviewExcelMutation,
  useSetCategoryRateMutation,
  useUpdateCommissionSettingMutation,
  type CategoryRateNode,
  type ExcelPreview,
} from "@/features/commissionApi";
import {
  flattenTree,
  fmtDate,
  fmtDelta,
  fmtPercent,
  isExcelFile,
  parseCommissionExcel,
  type ExcelUploadRow,
} from "./commission-helpers";
import { Sk } from "@/components/admin/ui/AdminSkeletons";
import {
  Badge, Button, Card, Modal, SearchBox, tableCls, tdCls, thCls, type ChipTone,
} from "@/components/payouts/ui";
import { downloadCommissionTemplate } from "./commission-template";
import RateHistoryDrawer from "./RateHistoryDrawer";

const STATUS_TONE: Record<string, ChipTone> = {
  OK: "green",
  UNCHANGED: "slate",
  SKIPPED: "blue",
  NOT_FOUND: "red",
  AMBIGUOUS: "amber",
  NOT_LEAF: "amber",
  INVALID: "red",
  DUPLICATE: "amber",
};

export default function GlobalTab() {
  const categories = useGetCategoryRatesQuery();
  const settings = useGetCommissionSettingsQuery();
  const [setCategoryRate, { isLoading: savingRate }] = useSetCategoryRateMutation();
  const [saveSetting, { isLoading: savingSetting }] = useUpdateCommissionSettingMutation();
  const [previewExcel, { isLoading: previewing }] = usePreviewExcelMutation();
  const [applyExcel, { isLoading: applying }] = useApplyExcelMutation();
  const [loadTemplate] = useLazyGetExcelTemplateQuery();

  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [rateInput, setRateInput] = useState("");
  const [defaultInput, setDefaultInput] = useState("");
  const [editingDefault, setEditingDefault] = useState(false);
  const [vatInput, setVatInput] = useState("");
  const [editingVat, setEditingVat] = useState(false);
  const [history, setHistory] = useState<{ title: string; categoryId?: string; scope?: string } | null>(null);
  const [preview, setPreview] = useState<ExcelPreview | null>(null);
  const [pendingRows, setPendingRows] = useState<ExcelUploadRow[]>([]);
  const [applyToDescendants, setApplyToDescendants] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const tree = categories.data?.tree ?? [];
  const matches = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return null;
    return flattenTree(tree).filter((node) => node.isLeaf && node.path.toLowerCase().includes(term));
  }, [search, tree]);

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const saveCategory = async (node: CategoryRateNode) => {
    try {
      await setCategoryRate({ categoryId: node.id, rate: Number(rateInput) }).unwrap();
      toast.success(`${node.name} set to ${fmtPercent(Number(rateInput))}`);
      setEditing(null);
    } catch (err: any) {
      toast.error(err?.data?.message || "Could not save the category rate");
    }
  };

  const saveDefault = async () => {
    try {
      await saveSetting({ key: "default", value: Number(defaultInput) }).unwrap();
      toast.success(`Global default set to ${fmtPercent(Number(defaultInput))}`);
      setEditingDefault(false);
    } catch (err: any) {
      toast.error(err?.data?.message || "Could not save the global default");
    }
  };

  const saveVat = async () => {
    const raw = vatInput.trim();
    if (!raw) {
      toast.error("Enter a VAT percent or 'same_as_line_tax'");
      return;
    }
    try {
      await saveSetting({ key: "vat", value: raw }).unwrap();
      toast.success("Commission VAT setting saved");
      setEditingVat(false);
    } catch (err: any) {
      toast.error(err?.data?.message || "Could not save the VAT setting");
    }
  };

  const downloadTemplate = async () => {
    try {
      const data = await loadTemplate().unwrap();
      await downloadCommissionTemplate(data.rows, "commission-template.xlsx");
    } catch (err: any) {
      toast.error(err?.data?.message || "Could not build the template");
    }
  };

  const runPreview = async (rows: ExcelUploadRow[], toDescendants = applyToDescendants) => {
    try {
      const data = await previewExcel({ rows, applyToDescendants: toDescendants }).unwrap();
      setPendingRows(rows);
      setPreview(data);
    } catch (err: any) {
      toast.error(err?.data?.message || "Could not preview the file");
    }
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (!isExcelFile(file)) {
      toast.error("Upload an .xlsx, .xls or .csv file");
      return;
    }
    try {
      const rows = await parseCommissionExcel(file);
      if (!rows.length) {
        toast.error("No rows found — use the template columns: Category Path, Commission %");
        return;
      }
      await runPreview(rows);
    } catch {
      toast.error("Could not read the file");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const apply = async () => {
    if (!preview) return;
    try {
      const result = await applyExcel({ rows: pendingRows, applyToDescendants, batchId: preview.batchId }).unwrap();
      toast.success(`${result.applied} category rate(s) updated`);
      setPreview(null);
      categories.refetch();
    } catch (err: any) {
      toast.error(err?.data?.message || "Could not apply the file");
    }
  };

  const renderRow = (node: CategoryRateNode) => {
    if (search.trim() && !node.isLeaf && !flattenTree([node]).some((n) => n.isLeaf && n.path.toLowerCase().includes(search.trim().toLowerCase()))) {
      return null;
    }
    const open = expanded.has(node.id) || Boolean(search.trim());
    const delta = fmtDelta(node.lastChange?.delta);
    return (
      <tr key={node.id} className="hover:bg-[#EFF4FF]">
        <td className={tdCls}>
          <div className="flex items-center" style={{ paddingLeft: node.depth * 14 }}>
            {node.children.length > 0 ? (
              <button type="button" onClick={() => toggle(node.id)} className="mr-1 rounded p-0.5 text-[#64748B] hover:text-[#0b1c30]" aria-label={open ? "Collapse" : "Expand"}>
                {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              </button>
            ) : (
              <span className="mr-1 inline-block w-[17px]" />
            )}
            <span className={`text-[13px] ${node.isLeaf ? "text-[#0b1c30]" : "font-semibold text-[#334155]"}`}>{node.name}</span>
            <span className="ml-1 text-[10px] text-[#94A3B8]">{node.isLeaf ? "" : `(${node.children.length})`}</span>
          </div>
        </td>
        <td className={`${tdCls} max-w-[320px] truncate text-[11px] text-[#94A3B8]`} title={node.path}>
          {node.path}
        </td>
        <td className={`${tdCls} text-right`}>
          {editing === node.id ? (
            <span className="inline-flex items-center gap-1">
              <input
                autoFocus
                value={rateInput}
                onChange={(e) => setRateInput(e.target.value)}
                inputMode="decimal"
                className="h-7 w-16 rounded border border-primary px-1.5 text-right text-[12px] text-[#0b1c30] outline-none focus:ring-2 focus:ring-primary/25 tabular-nums"
                onKeyDown={(e) => {
                  if (e.key === "Enter") saveCategory(node);
                  if (e.key === "Escape") setEditing(null);
                }}
              />
              <button type="button" disabled={savingRate} onClick={() => saveCategory(node)} className="rounded bg-primary px-1.5 py-1 text-[10px] font-semibold text-white hover:bg-primary-hover disabled:opacity-50">
                Save
              </button>
              <button type="button" onClick={() => setEditing(null)} className="text-[#94A3B8] hover:text-[#0b1c30]" aria-label="Cancel">
                <X size={12} />
              </button>
            </span>
          ) : (
            <span className="inline-flex items-center justify-end gap-1">
              <span className="text-[13px] font-semibold text-[#0b1c30] tabular-nums">{fmtPercent(node.currentRate)}</span>
              {node.isLeaf && node.inherited && (
                <Badge tone="slate" title={`Inherited from ${node.inheritedFrom ?? "parent"}`}>
                  inherited
                </Badge>
              )}
              {node.isLeaf && (
                <button
                  type="button"
                  onClick={() => {
                    setEditing(node.id);
                    setRateInput(String(node.currentRate ?? ""));
                  }}
                  className="rounded p-0.5 text-[#94A3B8] hover:text-primary"
                  aria-label={`Edit ${node.name} rate`}
                >
                  <Pencil size={11} />
                </button>
              )}
            </span>
          )}
        </td>
        <td className={`${tdCls} text-right text-[11px]`}>
          {node.lastChange ? (
            <span>
              <span className={`font-semibold tabular-nums ${delta.tone}`}>{delta.text}</span>{" "}
              <span className="text-[#94A3B8]">{fmtDate(node.lastChange.at)}</span>
            </span>
          ) : (
            <span className="text-[#CBD5E1]">—</span>
          )}
        </td>
        <td className={`${tdCls} text-right`}>
          <button
            type="button"
            onClick={() => setHistory({ title: `${node.name} rate history`, scope: "CATEGORY", categoryId: node.id })}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
          >
            <History size={12} /> History
          </button>
        </td>
      </tr>
    );
  };

  if (categories.isError) {
    return <Card><p className="text-[12px] text-[#C03B3B]">Could not load category rates. Apply the commission migration and retry.</p></Card>;
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_1fr]">
        <Card>
          <p className="payout-code text-[10px] font-medium uppercase tracking-[0.08em] text-[#565e74]">Global default rate</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            {editingDefault ? (
              <>
                <input
                  autoFocus
                  value={defaultInput}
                  onChange={(e) => setDefaultInput(e.target.value)}
                  inputMode="decimal"
                  className="h-8 w-24 rounded border border-primary px-2 text-[14px] text-[#0b1c30] outline-none focus:ring-2 focus:ring-primary/25 tabular-nums"
                />
                <Button size="sm" disabled={savingSetting} onClick={saveDefault}>
                  Save
                </Button>
                <button type="button" onClick={() => setEditingDefault(false)} className="text-[12px] text-[#64748B] hover:text-[#0b1c30]">
                  Cancel
                </button>
              </>
            ) : (
              <>
                <p className="text-[24px] font-bold leading-8 text-[#0b1c30] tabular-nums">{fmtPercent(settings.data?.defaultRate)}</p>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setEditingDefault(true);
                    setDefaultInput(String(settings.data?.defaultRate ?? ""));
                  }}
                >
                  <Pencil size={11} /> Edit
                </Button>
              </>
            )}
            <button
              type="button"
              onClick={() => setHistory({ title: "Global default rate history", scope: "GLOBAL_DEFAULT" })}
              className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
            >
              <History size={12} /> History
            </button>
          </div>
          <p className="mt-1 text-[11px] leading-4 text-[#64748B]">Used when no category, vendor or badge rule applies. Missing key refuses orders rather than charging 0%.</p>
          <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-[#F1F5F9] pt-2">
            <span className="text-[11px] font-semibold text-[#565e74]">Commission VAT</span>
            {editingVat ? (
              <>
                <input
                  autoFocus
                  value={vatInput}
                  onChange={(e) => setVatInput(e.target.value)}
                  placeholder="number or same_as_line_tax"
                  className="h-8 w-40 rounded border border-primary px-2 text-[12px] text-[#0b1c30] outline-none focus:ring-2 focus:ring-primary/25"
                />
                <Button size="sm" disabled={savingSetting} onClick={saveVat}>
                  Save
                </Button>
                <button type="button" onClick={() => setEditingVat(false)} className="text-[11px] text-[#64748B] hover:text-[#0b1c30]">
                  Cancel
                </button>
              </>
            ) : (
              <>
                <span className="text-[13px] font-semibold text-[#0b1c30] tabular-nums">{settings.data?.vatRate ?? "—"}</span>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setEditingVat(true);
                    setVatInput(settings.data?.vatRate ?? "");
                  }}
                >
                  <Pencil size={10} /> Edit
                </Button>
                <span className="text-[10px] text-[#94A3B8]">number = VAT %, or same_as_line_tax</span>
              </>
            )}
          </div>
        </Card>

        <Card>
          <p className="payout-code text-[10px] font-medium uppercase tracking-[0.08em] text-[#565e74]">Excel rates</p>
          <p className="mt-1 text-[11px] leading-4 text-[#64748B]">Template pre-fills every leaf category path. Upload is dry-run first — nothing is written until you confirm.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={downloadTemplate}>
              <Download size={12} /> Download template
            </Button>
            <Button disabled={previewing} onClick={() => fileRef.current?.click()}>
              <Upload size={12} /> {previewing ? "Checking…" : "Upload file"}
            </Button>
            <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          </div>
        </Card>
      </div>

      <Card
        title="Category rates"
        action={<SearchBox value={search} onChange={setSearch} placeholder="Search category path…" className="w-full sm:w-64" />}
        flush
      >
        <div className="max-h-[60vh] overflow-auto">
          <table className={tableCls}>
            <thead className="sticky top-0 z-10">
              <tr>
                <th className={thCls}>Category</th>
                <th className={thCls}>Path</th>
                <th className={`${thCls} text-right`}>Current %</th>
                <th className={`${thCls} text-right`}>Last change</th>
                <th className={`${thCls} text-right`}>History</th>
              </tr>
            </thead>
            <tbody>
              {search.trim()
                ? matches?.map((node) => renderRow({ ...node, depth: 0, children: [] }))
                : tree.map(renderRow)}
              {categories.isLoading &&
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={`sk-${i}`}>
                    <td className={tdCls}>
                      <div className="flex items-center gap-1.5" style={{ paddingLeft: (i % 3) * 14 }}>
                        {(i % 3) === 0 ? <Sk soft className="h-3 w-3 rounded" /> : null}
                        <Sk className="h-3 w-28" />
                      </div>
                    </td>
                    <td className={tdCls}><Sk soft className="h-3 w-40" /></td>
                    <td className={`${tdCls} text-right`}><Sk className="ml-auto h-3 w-10" /></td>
                    <td className={`${tdCls} text-right`}><Sk soft className="ml-auto h-3 w-16" /></td>
                    <td className={`${tdCls} text-right`}><Sk soft className="ml-auto h-3 w-10" /></td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        <footer className="border-t border-[#F1F5F9] px-3 py-2 text-[11px] text-[#94A3B8]">
          Parent rows are read-only; leaves may inherit from the nearest ancestor. {categories.data ? `${flattenTree(tree).length} categories` : ""}
        </footer>
      </Card>

      {history && <RateHistoryDrawer {...history} onClose={() => setHistory(null)} />}

      <Modal
        open={Boolean(preview)}
        title="Dry-run preview"
        onClose={() => setPreview(null)}
        wide
        footer={
          <>
            <Button variant="secondary" onClick={() => setPreview(null)}>
              Cancel
            </Button>
            <Button
              disabled={applying || (preview?.summary.OK ?? 0) === 0}
              loading={applying}
              onClick={apply}
            >
              {applying ? "Applying…" : `Apply ${preview?.summary.OK ?? 0} row(s)`}
            </Button>
          </>
        }
      >
        {preview && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] leading-4 text-[#64748B]">
                OK rows are written only when you press Apply. Errors are skipped. Batch {preview.batchId.slice(0, 8)}.
              </p>
              <label className="flex items-center gap-2 text-[11px] font-semibold text-[#565e74]">
                <input
                  type="checkbox"
                  checked={applyToDescendants}
                  onChange={(e) => {
                    setApplyToDescendants(e.target.checked);
                    runPreview(pendingRows, e.target.checked);
                  }}
                />
                Apply parent rows to all leaf descendants
              </label>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {Object.entries(preview.summary).map(([status, count]) => (
                <Badge key={status} tone={STATUS_TONE[status] ?? "slate"} code>
                  {status} {count}
                </Badge>
              ))}
            </div>
            <div className="mt-3 overflow-x-auto rounded border border-[#E2E8F0]">
              <table className={tableCls}>
                <thead>
                  <tr>
                    <th className={thCls}>Row</th>
                    <th className={thCls}>Path</th>
                    <th className={thCls}>Matched</th>
                    <th className={`${thCls} text-right`}>Old %</th>
                    <th className={`${thCls} text-right`}>New %</th>
                    <th className={`${thCls} text-right`}>Delta</th>
                    <th className={thCls}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.map((row) => {
                    const delta = fmtDelta(row.delta);
                    return (
                      <tr key={`${row.row}-${row.path}`} className="hover:bg-[#EFF4FF]">
                        <td className={`${tdCls} text-[#94A3B8] tabular-nums`}>{row.row}</td>
                        <td className={`${tdCls} max-w-[240px] truncate`} title={row.path}>
                          {row.path}
                        </td>
                        <td className={`${tdCls} max-w-[200px] truncate`} title={row.matchedPath}>
                          {row.matchedPath ?? "—"}
                        </td>
                        <td className={`${tdCls} text-right tabular-nums`}>{fmtPercent(row.oldRate)}</td>
                        <td className={`${tdCls} text-right font-semibold text-[#0b1c30] tabular-nums`}>{fmtPercent(row.newRate)}</td>
                        <td className={`${tdCls} text-right font-semibold tabular-nums ${delta.tone}`}>{delta.text}</td>
                        <td className={tdCls}>
                          <Badge tone={STATUS_TONE[row.status] ?? "slate"} title={row.message}>
                            {row.status}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
