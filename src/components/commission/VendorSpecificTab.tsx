"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { History, Percent, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  useApplyBulkCommissionMutation,
  useDeleteVendorAdjustmentMutation,
  useDeleteVendorRateMutation,
  useGetCategoryRatesQuery,
  useGetVendorCommissionQuery,
  useLazyListCommissionVendorsQuery,
  useListCommissionVendorsQuery,
  usePreviewBulkCommissionMutation,
  useSetVendorCommissionMutation,
  type CommissionVendorDetail,
} from "@/features/commissionApi";
import { ModalSkeleton, Sk } from "@/components/admin/ui/AdminSkeletons";
import {
  Button, Card, Drawer, Modal, SearchBox, tableCls, tdCls, thCls, inputCls,
} from "@/components/payouts/ui";
import { flattenTree, fmtAdjustment, fmtDelta, fmtPercent, rateSourceLabel } from "./commission-helpers";
import RateHistoryDrawer from "./RateHistoryDrawer";

const MODES = [
  { value: "FIXED", label: "Fixed %" },
  { value: "DELTA_POINTS", label: "Global ± points" },
  { value: "DELTA_PERCENT", label: "Global ± % of rate" },
] as const;

export default function VendorSpecificTab() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [selectAllFiltered, setSelectAllFiltered] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);

  // Deep link from the vendor directory's "Configure commission" action:
  // /admin-dashboard/commission?tab=vendor&vendor=<id> opens that vendor's
  // rate drawer directly. The param is read once on mount; tab state is owned
  // by the URL, so this never fights the tab switcher.
  const searchParams = useSearchParams();
  const vendorParam = searchParams.get("vendor");
  useEffect(() => {
    if (vendorParam) setDetailId(vendorParam);
  }, [vendorParam]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
      setSelectAllFiltered(false);
      setSelected([]);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const list = useListCommissionVendorsQuery({ search: search || undefined, page, limit: 10 });
  const [loadAll] = useLazyListCommissionVendorsQuery();
  const categories = useGetCategoryRatesQuery();
  const leafCategories = useMemo(() => flattenTree(categories.data?.tree ?? []).filter((n) => n.isLeaf), [categories.data]);

  const rows = list.data?.rows ?? [];
  const allPageSelected = rows.length > 0 && rows.every((r) => selected.includes(r.id));

  const toggleRow = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]));
    setSelectAllFiltered(false);
  };

  const selectAll = async () => {
    if (selectAllFiltered || selected.length) {
      setSelected([]);
      setSelectAllFiltered(false);
      return;
    }
    const ids: string[] = [];
    let p = 1;
    let pages = 1;
    do {
      const res = await loadAll({ search: search || undefined, page: p, limit: 100 }).unwrap();
      ids.push(...res.rows.map((r) => r.id));
      pages = res.pages;
      p += 1;
    } while (p <= pages && p <= 10);
    setSelected(ids);
    setSelectAllFiltered(true);
  };

  return (
    <div className="space-y-3">
      <Card flush>
        <header className="flex flex-wrap items-center gap-2 border-b border-[#F1F5F9] px-3 py-2.5">
          <SearchBox value={searchInput} onChange={setSearchInput} placeholder="Search vendor…" className="w-full sm:w-56" />
          <span className="text-[11px] text-[#64748B]">
            {selectAllFiltered ? `All ${selected.length} filtered vendors selected` : `${selected.length} selected`}
          </span>
          <button type="button" onClick={selectAll} className="text-[11px] font-semibold text-primary hover:underline">
            {selected.length ? "Clear selection" : "Select all filtered"}
          </button>
          <Button className="ml-auto" disabled={!selected.length} onClick={() => setBulkOpen(true)}>
            <Percent size={12} /> Bulk apply
          </Button>
        </header>
        <div className="overflow-x-auto">
          <table className={tableCls}>
            <thead>
              <tr>
                <th className={`${thCls} w-8`}>
                  <input type="checkbox" checked={allPageSelected} onChange={() => (allPageSelected ? setSelected([]) : setSelected(rows.map((r) => r.id)))} aria-label="Select page" />
                </th>
                <th className={thCls}>Vendor</th>
                <th className={thCls}>Badge</th>
                <th className={thCls}>Rate source</th>
                <th className={`${thCls} text-right`}>Overrides</th>
                <th className={`${thCls} text-right`}>Effective %</th>
                <th className={`${thCls} text-right`}>Manage</th>
              </tr>
            </thead>
            <tbody>
              {list.isLoading &&
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={`sk-${i}`}>
                    <td className={tdCls}><Sk soft className="h-4 w-4 rounded" /></td>
                    <td className={tdCls}>
                      <Sk soft className="h-3 w-32" />
                      <Sk soft className="mt-1.5 h-2 w-24" />
                    </td>
                    <td className={tdCls}><Sk soft className="h-3 w-16" /></td>
                    <td className={tdCls}><Sk soft className="h-3 w-24" /></td>
                    <td className={`${tdCls} text-right`}><Sk soft className="ml-auto h-3 w-6" /></td>
                    <td className={`${tdCls} text-right`}><Sk className="ml-auto h-3 w-12" /></td>
                    <td className={`${tdCls} text-right`}><Sk soft className="ml-auto h-3 w-10" /></td>
                  </tr>
                ))}
              {rows.map((row) => (
                <tr key={row.id} className={`hover:bg-[#EFF4FF] ${selected.includes(row.id) ? "bg-primary-tint" : ""}`}>
                  <td className={tdCls}>
                    <input type="checkbox" checked={selected.includes(row.id)} onChange={() => toggleRow(row.id)} aria-label={`Select ${row.storeName}`} />
                  </td>
                  <td className={tdCls}>
                    <p className="font-semibold text-[#0b1c30]">{row.storeName}</p>
                    <p className="text-[10px] text-[#94A3B8]">{row.email ?? row.id.slice(0, 10)}</p>
                  </td>
                  <td className={tdCls}>{row.badge?.name ?? "—"}</td>
                  <td className={tdCls}>
                    <p className="text-[12px] text-[#0b1c30]">{rateSourceLabel(row.source)}</p>
                    {row.source === "VENDOR" && row.adjustment && (
                      <p className="text-[10px] text-[#64748B] tabular-nums">{fmtAdjustment(row.adjustment, row.baseRate)}</p>
                    )}
                  </td>
                  <td className={`${tdCls} text-right tabular-nums`}>{row.overrideCount}</td>
                  <td className={`${tdCls} text-right font-semibold text-[#0b1c30] tabular-nums`}>{fmtPercent(row.effectiveRate)}</td>
                  <td className={`${tdCls} text-right`}>
                    <button type="button" onClick={() => setDetailId(row.id)} className="text-[11px] font-semibold text-primary hover:underline">
                      Open
                    </button>
                  </td>
                </tr>
              ))}
              {!list.isLoading && rows.length === 0 && (
                <tr>
                  <td colSpan={7} className={`${tdCls} py-10 text-center text-[#64748B]`}>
                    No vendors match.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F5F9] px-3 py-2 text-[11px] text-[#64748B]">
          <span className="inline-flex items-center gap-2 tabular-nums">
            {list.data ? (
              `Showing ${rows.length} of ${list.data.total}`
            ) : (
              <Sk soft className="h-2.5 w-40" />
            )}
            <span>· Page {page} of {Math.max(list.data?.pages ?? 1, 1)}</span>
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Prev
            </Button>
            <Button size="sm" variant="secondary" disabled={page >= (list.data?.pages ?? 1)} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        </footer>
      </Card>

      {detailId && <VendorDetailDrawer vendorId={detailId} leaves={leafCategories} onClose={() => setDetailId(null)} />}
      {bulkOpen && (
        <BulkDialog
          vendorIds={selected}
          leaves={leafCategories}
          onClose={() => setBulkOpen(false)}
          onApplied={() => {
            setBulkOpen(false);
            setSelected([]);
            setSelectAllFiltered(false);
            list.refetch();
          }}
        />
      )}
    </div>
  );
}

function VendorDetailDrawer({
  vendorId,
  leaves,
  onClose,
}: {
  vendorId: string;
  leaves: { id: string; path: string; currentRate: number | null }[];
  onClose: () => void;
}) {
  const { data, isLoading, refetch } = useGetVendorCommissionQuery(vendorId);
  const [saveRate, { isLoading: saving }] = useSetVendorCommissionMutation();
  const [deleteRate] = useDeleteVendorRateMutation();
  const [deleteAdjustment] = useDeleteVendorAdjustmentMutation();
  const [mode, setMode] = useState<"DELTA_POINTS" | "DELTA_PERCENT">("DELTA_POINTS");
  const [adjustmentValue, setAdjustmentValue] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [rate, setRate] = useState("");
  const [showHistory, setShowHistory] = useState(false);

  const detail: CommissionVendorDetail | undefined = data;

  const submitOverride = async () => {
    try {
      await saveRate({ vendorId, categoryId: categoryId || null, rate: Number(rate) }).unwrap();
      toast.success("Vendor rate saved");
      setRate("");
      setCategoryId("");
      refetch();
    } catch (err: any) {
      toast.error(err?.data?.message || "Could not save the rate");
    }
  };

  const submitAdjustment = async () => {
    try {
      await saveRate({ vendorId, mode, value: Number(adjustmentValue) }).unwrap();
      toast.success("Adjustment applied");
      setAdjustmentValue("");
      refetch();
    } catch (err: any) {
      toast.error(err?.data?.message || "Could not set the adjustment");
    }
  };

  return (
    <>
      <Drawer
        open
        width="md"
        title={detail?.vendor.storeName ?? "Vendor"}
        subtitle={
          detail
            ? `Effective ${fmtPercent(detail.effectiveRate)} · ${rateSourceLabel(detail.source)}${detail.badge ? ` · ${detail.badge.name}` : ""}`
            : "Loading vendor commission…"
        }
        onClose={onClose}
      >
        <div className="space-y-4">
          {isLoading && (
            <div aria-busy="true" aria-label="Loading vendor commission" className="space-y-4">
              <div className="rounded border border-[#E2E8F0] p-3">
                <div className="flex items-center justify-between">
                  <Sk className="h-3 w-40" />
                  <Sk soft className="h-3 w-14" />
                </div>
                <Sk soft className="mt-2 h-2.5 w-full" />
                <div className="mt-3 flex gap-2">
                  <Sk className="h-8 w-28 rounded" />
                  <Sk className="h-8 w-24 rounded" />
                  <Sk className="h-8 w-16 rounded bg-[#CBD5E1]/70" />
                </div>
              </div>
              <ModalSkeleton rows={4} />
            </div>
          )}

          {detail && (
            <>
              <section className="rounded border border-[#E2E8F0] p-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[12px] font-semibold text-[#0b1c30]">Vendor-wide adjustment</h3>
                  <button type="button" onClick={() => setShowHistory(true)} className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline">
                    <History size={12} /> History
                  </button>
                </div>
                <p className="mt-1 text-[11px] leading-4 text-[#64748B]">Applied on top of the global/badge/category base at runtime — global changes stay in sync.</p>
                {detail.adjustment ? (
                  <div className="mt-2 flex items-center justify-between rounded bg-[#F8FAFC] px-2.5 py-2 text-[12px]">
                    <span className="tabular-nums">
                      {fmtAdjustment(detail.adjustment, detail.breakdown?.afterBadge ?? detail.breakdown?.baseRate)}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm("Remove the vendor-wide adjustment? The change is kept in history.")) return;
                        try {
                          await deleteAdjustment(vendorId).unwrap();
                          toast.success("Adjustment removed");
                          refetch();
                        } catch (err: any) {
                          toast.error(err?.data?.message || "Could not remove the adjustment");
                        }
                      }}
                      className="text-[#DC5252]"
                      aria-label="Remove adjustment"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ) : (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <div className="w-[150px]">
                      <select value={mode} onChange={(e) => setMode(e.target.value as any)} className={inputCls}>
                        <option value="DELTA_POINTS">± points</option>
                        <option value="DELTA_PERCENT">± % of base</option>
                      </select>
                    </div>
                    <div className="w-24">
                      <input value={adjustmentValue} onChange={(e) => setAdjustmentValue(e.target.value)} placeholder="e.g. -1.5" inputMode="decimal" className={inputCls} />
                    </div>
                    <Button size="sm" disabled={saving || adjustmentValue === ""} onClick={submitAdjustment}>
                      Apply
                    </Button>
                  </div>
                )}
              </section>

              <section className="rounded border border-[#E2E8F0] p-3">
                <h3 className="text-[12px] font-semibold text-[#0b1c30]">Overrides</h3>
                {detail.overrides.length === 0 && <p className="mt-1 text-[11px] text-[#94A3B8]">No vendor-specific rows. The effective rate follows the badge/category/global chain.</p>}
                <ul className="mt-2 divide-y divide-[#F1F5F9]">
                  {detail.overrides.map((o) => (
                    <li key={o.id} className="flex items-center justify-between py-1.5 text-[12px]">
                      <span className="truncate pr-2" title={o.categoryPath}>
                        {o.categoryPath}
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="font-semibold text-[#0b1c30] tabular-nums">{fmtPercent(o.rate)}</span>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm(`Remove the ${o.categoryPath} override? The change is kept in history.`)) return;
                            try {
                              await deleteRate({ vendorId, categoryId: o.categoryId }).unwrap();
                              toast.success("Override removed (kept in history)");
                              refetch();
                            } catch (err: any) {
                              toast.error(err?.data?.message || "Could not remove the override");
                            }
                          }}
                          className="text-[#DC5252]"
                          aria-label="Remove override"
                        >
                          <Trash2 size={13} />
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#F1F5F9] pt-3">
                  <div className="w-full max-w-[240px]">
                    <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={inputCls}>
                      <option value="">Vendor-wide fixed %</option>
                      {leaves.map((leaf) => (
                        <option key={leaf.id} value={leaf.id}>
                          {leaf.path}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="w-24">
                    <input value={rate} onChange={(e) => setRate(e.target.value)} placeholder="Rate %" inputMode="decimal" className={inputCls} />
                  </div>
                  <Button size="sm" disabled={saving || rate === ""} onClick={submitOverride}>
                    Save
                  </Button>
                </div>
              </section>
            </>
          )}
        </div>
      </Drawer>

      {showHistory && <RateHistoryDrawer title="Vendor rate history" vendorId={vendorId} onClose={() => setShowHistory(false)} />}
    </>
  );
}

function BulkDialog({
  vendorIds,
  leaves,
  onClose,
  onApplied,
}: {
  vendorIds: string[];
  leaves: { id: string; path: string }[];
  onClose: () => void;
  onApplied: () => void;
}) {
  const [preview, { isLoading: previewing }] = usePreviewBulkCommissionMutation();
  const [applyBulk, { isLoading: applying }] = useApplyBulkCommissionMutation();
  const [target, setTarget] = useState<"ALL" | "CATEGORIES">("ALL");
  const [mode, setMode] = useState<"FIXED" | "DELTA_POINTS" | "DELTA_PERCENT">("DELTA_POINTS");
  const [value, setValue] = useState("");
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [sample, setSample] = useState<any[] | null>(null);
  const [batchId, setBatchId] = useState<string | null>(null);

  const input = () => ({
    vendorIds,
    target,
    categoryIds: target === "CATEGORIES" ? categoryIds : undefined,
    mode,
    value: Number(value),
  });

  const runPreview = async () => {
    try {
      const result = await preview(input()).unwrap();
      setSample(result.sample);
      setBatchId(result.batchId);
    } catch (err: any) {
      toast.error(err?.data?.message || "Could not preview");
    }
  };

  const apply = async () => {
    try {
      const result = await applyBulk(input()).unwrap();
      toast.success(`${result.updated} rate(s) updated`);
      onApplied();
    } catch (err: any) {
      toast.error(err?.data?.message || "Could not apply");
    }
  };

  return (
    <Modal
      open
      wide
      title={`Bulk commission — ${vendorIds.length} vendor(s)`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!sample || applying} loading={applying} onClick={apply}>
            {applying ? "Applying…" : "Apply"}
          </Button>
        </>
      }
    >
      <p className="text-[11px] leading-4 text-[#64748B]">Preview first. DELTA modes stay relative to the global/badge base.</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <div className="w-[220px]">
          <select value={target} onChange={(e) => setTarget(e.target.value as any)} className={inputCls}>
            <option value="ALL">All categories (vendor-wide)</option>
            <option value="CATEGORIES">Selected categories</option>
          </select>
        </div>
        <div className="w-[180px]">
          <select value={mode} onChange={(e) => setMode(e.target.value as any)} className={inputCls}>
            {MODES.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
        <div className="w-24">
          <input value={value} onChange={(e) => setValue(e.target.value)} placeholder="Value" inputMode="decimal" className={inputCls} />
        </div>
        <Button disabled={previewing || value === "" || (target === "CATEGORIES" && !categoryIds.length)} onClick={runPreview}>
          {previewing ? "Checking…" : "Preview"}
        </Button>
      </div>

      {target === "CATEGORIES" && (
        <div className="mt-3 max-h-40 overflow-auto rounded border border-[#E2E8F0] p-2">
          {leaves.map((leaf) => (
            <label key={leaf.id} className="flex items-center gap-2 py-0.5 text-[11px] text-[#334155]">
              <input
                type="checkbox"
                checked={categoryIds.includes(leaf.id)}
                onChange={() =>
                  setCategoryIds((prev) => (prev.includes(leaf.id) ? prev.filter((id) => id !== leaf.id) : [...prev, leaf.id]))
                }
              />
              <span className="truncate">{leaf.path}</span>
            </label>
          ))}
        </div>
      )}

      {sample && (
        <div className="mt-3 overflow-x-auto rounded border border-[#E2E8F0]">
          <table className={tableCls}>
            <thead>
              <tr>
                <th className={thCls}>Vendor</th>
                <th className={thCls}>Category</th>
                <th className={`${thCls} text-right`}>Old %</th>
                <th className={`${thCls} text-right`}>New %</th>
                <th className={`${thCls} text-right`}>Delta</th>
              </tr>
            </thead>
            <tbody>
              {sample.map((row, i) => {
                const delta = fmtDelta(row.delta);
                return (
                  <tr key={i} className="hover:bg-[#EFF4FF]">
                    <td className={tdCls}>{row.vendorName}</td>
                    <td className={tdCls}>{row.categoryPath}</td>
                    <td className={`${tdCls} text-right tabular-nums`}>{fmtPercent(row.oldRate)}</td>
                    <td className={`${tdCls} text-right font-semibold text-[#0b1c30] tabular-nums`}>{fmtPercent(row.newRate)}</td>
                    <td className={`${tdCls} text-right font-semibold tabular-nums ${delta.tone}`}>{delta.text}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {batchId && <p className="mt-2 text-[10px] text-[#94A3B8]">Batch {batchId.slice(0, 8)} will be recorded in history with source=BULK.</p>}
    </Modal>
  );
}
