"use client";
import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, ArrowUp, ArrowDown, Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { Sk } from "@/components/admin/ui/AdminSkeletons";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  useListBlogNavItemsQuery,
  useCreateBlogNavItemMutation,
  useUpdateBlogNavItemMutation,
  useDeleteBlogNavItemMutation,
  useReorderBlogNavItemsMutation,
  type BlogNavItem,
} from "@/features/blogApi";
import { BTN_PRIMARY, BTN_SECONDARY, FieldError, FieldLabel, ICON_BTN, INPUT, PANEL, SELECT } from "./ui";

interface FormState {
  id?: string;
  label: string;
  url: string;
  parentId: string;
  isVisible: boolean;
  openInNewTab: boolean;
}
const emptyForm: FormState = { label: "", url: "", parentId: "", isVisible: true, openInNewTab: false };

export default function NavMenuTab() {
  const { data, isLoading } = useListBlogNavItemsQuery();
  const [createItem, { isLoading: isCreating }] = useCreateBlogNavItemMutation();
  const [updateItem, { isLoading: isUpdating }] = useUpdateBlogNavItemMutation();
  const [deleteItem, { isLoading: isDeleting }] = useDeleteBlogNavItemMutation();
  const [reorderItems] = useReorderBlogNavItemsMutation();

  const flat: BlogNavItem[] = data?.data || [];
  const topLevel = useMemo(
    () => flat.filter((i) => !i.parentId).sort((a, b) => a.sortOrder - b.sortOrder),
    [flat]
  );
  const childrenOf = (parentId: string) =>
    flat.filter((i) => i.parentId === parentId).sort((a, b) => a.sortOrder - b.sortOrder);

  const [form, setForm] = useState<FormState | null>(null);
  const [labelError, setLabelError] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BlogNavItem | null>(null);
  const isSaving = isCreating || isUpdating;

  function startCreate(parentId?: string) {
    setForm({ ...emptyForm, parentId: parentId || "" });
    setLabelError(false);
  }
  function startEdit(item: BlogNavItem) {
    setForm({
      id: item.id,
      label: item.label,
      url: item.url || "",
      parentId: item.parentId || "",
      isVisible: item.isVisible,
      openInNewTab: item.openInNewTab,
    });
    setLabelError(false);
  }

  async function handleSave() {
    if (!form) return;
    if (!form.label.trim()) {
      setLabelError(true);
      return;
    }
    const payload = {
      label: form.label,
      url: form.url || undefined,
      parentId: form.parentId || null,
      isVisible: form.isVisible,
      openInNewTab: form.openInNewTab,
    };
    try {
      if (form.id) {
        await updateItem({ id: form.id, data: payload }).unwrap();
        toast.success("Nav item updated");
      } else {
        await createItem(payload).unwrap();
        toast.success("Nav item created");
      }
      setForm(null);
    } catch (err: any) {
      toast.error(err?.data?.message || "Failed to save nav item");
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const childCount = childrenOf(deleteTarget.id).length;
    try {
      await deleteItem(deleteTarget.id).unwrap();
      toast.success(childCount ? `Nav item and ${childCount} sub-item(s) deleted` : "Nav item deleted");
      setDeleteTarget(null);
    } catch (err: any) {
      toast.error(err?.data?.message || "Failed to delete nav item");
    }
  }

  async function toggleVisible(item: BlogNavItem) {
    try {
      await updateItem({ id: item.id, data: { isVisible: !item.isVisible } }).unwrap();
    } catch {
      toast.error("Failed to update visibility");
    }
  }

  async function move(list: BlogNavItem[], index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= list.length) return;
    const reordered = [...list];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    try {
      await reorderItems(reordered.map((i) => i.id)).unwrap();
    } catch {
      toast.error("Failed to reorder");
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[12px] text-slate-500">
          Two-level dropdown menu — top-level items with optional sub-items.
        </p>
        <button type="button" onClick={() => startCreate()} className={BTN_PRIMARY}>
          <Plus size={14} /> Top-level item
        </button>
      </div>

      <div className={cn(PANEL, "overflow-hidden")}>
        {isLoading ? (
          <div className="flex flex-col gap-2 p-4" aria-busy="true" aria-label="Loading nav menu">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2.5">
                <div className="flex items-center gap-2.5">
                  <Sk soft className="h-7 w-7 rounded-md" />
                  <Sk soft className="h-3.5 w-36" />
                </div>
                <div className="flex gap-1.5">
                  {Array.from({ length: 4 }).map((_, j) => (
                    <Sk key={j} soft className="h-7 w-7 rounded-md" />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : topLevel.length === 0 ? (
          <div className="flex flex-col items-center gap-1.5 px-4 py-12 text-center">
            <p className="text-[13px] font-semibold text-slate-700">No nav items yet</p>
            <p className="text-[12px] text-slate-500">Add items like “Discover” or “Electronics”.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5 p-3">
            {topLevel.map((item, idx) => {
              const children = childrenOf(item.id);
              return (
                <div key={item.id}>
                  <NavRow
                    item={item}
                    onEdit={() => startEdit(item)}
                    onDelete={() => setDeleteTarget(item)}
                    onToggleVisible={() => toggleVisible(item)}
                    onMoveUp={() => move(topLevel, idx, -1)}
                    onMoveDown={() => move(topLevel, idx, 1)}
                    onAddChild={() => startCreate(item.id)}
                    canMoveUp={idx > 0}
                    canMoveDown={idx < topLevel.length - 1}
                  />
                  {children.length > 0 && (
                    <div className="ml-7 mt-1.5 flex flex-col gap-1.5 border-l border-slate-200 pl-3">
                      {children.map((child, cidx) => (
                        <NavRow
                          key={child.id}
                          item={child}
                          isChild
                          onEdit={() => startEdit(child)}
                          onDelete={() => setDeleteTarget(child)}
                          onToggleVisible={() => toggleVisible(child)}
                          onMoveUp={() => move(children, cidx, -1)}
                          onMoveDown={() => move(children, cidx, 1)}
                          canMoveUp={cidx > 0}
                          canMoveDown={cidx < children.length - 1}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create / edit dialog */}
      <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{form?.id ? "Edit nav item" : "New nav item"}</DialogTitle>
            <DialogDescription>
              Menu entries shown in the blog header dropdown.
            </DialogDescription>
          </DialogHeader>
          {form && (
            <div className="flex flex-col gap-3.5">
              <div>
                <FieldLabel required>Label</FieldLabel>
                <input
                  value={form.label}
                  onChange={(e) => { setForm((f) => f && { ...f, label: e.target.value }); setLabelError(false); }}
                  className={cn(INPUT, labelError && "border-rose-300 focus:border-rose-400 focus:ring-rose-100")}
                  placeholder="e.g. Electronics"
                />
                <FieldError message={labelError ? "Label is required" : undefined} />
              </div>
              <div>
                <FieldLabel hint="Leave blank if this is just a dropdown parent">Link URL</FieldLabel>
                <input
                  value={form.url}
                  onChange={(e) => setForm((f) => f && { ...f, url: e.target.value })}
                  className={INPUT}
                  placeholder="/category/electronics"
                />
              </div>
              <div>
                <FieldLabel hint="Two levels only — a child can't have its own children">Parent item</FieldLabel>
                <select
                  value={form.parentId}
                  onChange={(e) => setForm((f) => f && { ...f, parentId: e.target.value })}
                  className={SELECT}
                >
                  <option value="">— Top level —</option>
                  {topLevel.filter((i) => i.id !== form.id).map((i) => (
                    <option key={i.id} value={i.id}>{i.label}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-5">
                <label className="flex items-center gap-2 text-[12.5px] font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.isVisible}
                    onChange={(e) => setForm((f) => f && { ...f, isVisible: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary/30"
                  />
                  Visible on site
                </label>
                <label className="flex items-center gap-2 text-[12.5px] font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.openInNewTab}
                    onChange={(e) => setForm((f) => f && { ...f, openInNewTab: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary/30"
                  />
                  Open in new tab
                </label>
              </div>
            </div>
          )}
          <DialogFooter>
            <button type="button" onClick={() => setForm(null)} className={BTN_SECONDARY} disabled={isSaving}>
              Cancel
            </button>
            <button type="button" onClick={handleSave} className={BTN_PRIMARY} disabled={isSaving}>
              {isSaving ? "Saving…" : form?.id ? "Update item" : "Create item"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete nav item</DialogTitle>
            <DialogDescription>
              Delete “{deleteTarget?.label}”
              {childrenOf(deleteTarget?.id || "").length > 0 &&
                ` and its ${childrenOf(deleteTarget?.id || "").length} sub-item(s)`}
              ? This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <button type="button" onClick={() => setDeleteTarget(null)} className={BTN_SECONDARY} disabled={isDeleting}>
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDelete}
              disabled={isDeleting}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-rose-600 px-4 text-[13px] font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
            >
              {isDeleting ? "Deleting…" : "Delete"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function NavRow({
  item, isChild, onEdit, onDelete, onToggleVisible, onMoveUp, onMoveDown, onAddChild, canMoveUp, canMoveDown,
}: {
  item: BlogNavItem; isChild?: boolean;
  onEdit: () => void; onDelete: () => void; onToggleVisible: () => void;
  onMoveUp: () => void; onMoveDown: () => void;
  onAddChild?: () => void; canMoveUp: boolean; canMoveDown: boolean;
}) {
  return (
    <div className={cn(
      "flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 transition hover:border-slate-300 hover:bg-slate-50/60",
      !item.isVisible && "opacity-60"
    )}>
      <div className="flex min-w-0 items-center gap-2">
        <span className={cn("truncate text-[13px] text-slate-800", isChild ? "font-medium" : "font-bold")}>
          {item.label}
        </span>
        {item.url && <span className="truncate text-[11px] text-slate-400">{item.url}</span>}
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        <button type="button" onClick={onMoveUp} disabled={!canMoveUp} className={ICON_BTN} title="Move up">
          <ArrowUp size={13} />
        </button>
        <button type="button" onClick={onMoveDown} disabled={!canMoveDown} className={ICON_BTN} title="Move down">
          <ArrowDown size={13} />
        </button>
        <button type="button" onClick={onToggleVisible} className={ICON_BTN} title={item.isVisible ? "Hide" : "Show"}>
          {item.isVisible ? <Eye size={13} /> : <EyeOff size={13} />}
        </button>
        {onAddChild && (
          <button type="button" onClick={onAddChild} className={ICON_BTN} title="Add sub-item">
            <Plus size={13} />
          </button>
        )}
        <button type="button" onClick={onEdit} className={ICON_BTN} title="Edit">
          <Pencil size={13} />
        </button>
        <button type="button" onClick={onDelete} className={cn(ICON_BTN, "text-rose-500 hover:bg-rose-50 hover:text-rose-600")} title="Delete">
          <Trash2 size={13} />
        </button>
      </div>
    </div>
  );
}
