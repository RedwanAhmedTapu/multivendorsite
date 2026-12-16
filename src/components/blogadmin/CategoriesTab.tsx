"use client";
import React, { useState } from "react";
import { toast } from "sonner";
import { FolderTree, Plus, Pencil, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Sk } from "@/components/admin/ui/AdminSkeletons";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  useListBlogCategoriesQuery,
  useCreateBlogCategoryMutation,
  useUpdateBlogCategoryMutation,
  useDeleteBlogCategoryMutation,
  type BlogCategory,
} from "@/features/blogApi";
import { BTN_PRIMARY, BTN_SECONDARY, FieldError, FieldLabel, ICON_BTN, INPUT, PANEL, SELECT, SectionCard, TEXTAREA } from "./ui";
import { BlogImageUploader } from "./BlogImageUploader";

interface FormState {
  id?: string;
  name: string;
  description: string;
  image: string | null;
  parentId: string;
  sortOrder: number;
  isActive: boolean;
}

const emptyForm: FormState = { name: "", description: "", image: null, parentId: "", sortOrder: 0, isActive: true };

export default function CategoriesTab() {
  const { data, isLoading } = useListBlogCategoriesQuery();
  const [createCategory, { isLoading: isCreating }] = useCreateBlogCategoryMutation();
  const [updateCategory, { isLoading: isUpdating }] = useUpdateBlogCategoryMutation();
  const [deleteCategory, { isLoading: isDeleting }] = useDeleteBlogCategoryMutation();

  const categories = data?.data || [];
  const topLevel = categories.filter((c) => !c.parentId);

  const [form, setForm] = useState<FormState | null>(null);
  const [nameError, setNameError] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BlogCategory | null>(null);

  const isSaving = isCreating || isUpdating;

  function startCreate(parentId?: string) {
    setForm({ ...emptyForm, parentId: parentId || "" });
    setNameError(false);
  }

  function startEdit(cat: BlogCategory) {
    setForm({
      id: cat.id,
      name: cat.name,
      description: cat.description || "",
      image: cat.image || null,
      parentId: cat.parentId || "",
      sortOrder: cat.sortOrder,
      isActive: cat.isActive,
    });
    setNameError(false);
  }

  async function handleSave() {
    if (!form) return;
    if (!form.name.trim()) {
      setNameError(true);
      return;
    }
    const payload = {
      name: form.name,
      description: form.description || undefined,
      image: form.image || undefined,
      parentId: form.parentId || undefined,
      sortOrder: form.sortOrder,
    };
    try {
      if (form.id) {
        await updateCategory({ id: form.id, data: { ...payload, isActive: form.isActive } }).unwrap();
        toast.success("Category updated");
      } else {
        await createCategory(payload).unwrap();
        toast.success("Category created");
      }
      setForm(null);
    } catch (err: any) {
      toast.error(err?.data?.message || "Failed to save category");
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await deleteCategory(deleteTarget.id).unwrap();
      toast.success("Category deleted");
      setDeleteTarget(null);
    } catch (err: any) {
      toast.error(err?.data?.message || "Failed to delete category");
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[12px] text-slate-500">
          Used in the navbar dropdown and to organize posts.
        </p>
        <button type="button" onClick={() => startCreate()} className={BTN_PRIMARY}>
          <Plus size={14} /> New category
        </button>
      </div>

      <div className={cn(PANEL, "overflow-hidden")}>
        {isLoading ? (
          <div className="flex flex-col gap-2 p-4" aria-busy="true" aria-label="Loading categories">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2.5">
                <div className="flex items-center gap-2.5">
                  <Sk soft className="h-7 w-7 rounded-md" />
                  <Sk soft className="h-3.5 w-40" />
                </div>
                <div className="flex gap-1.5">
                  <Sk soft className="h-7 w-7 rounded-md" />
                  <Sk soft className="h-7 w-7 rounded-md" />
                </div>
              </div>
            ))}
          </div>
        ) : topLevel.length === 0 ? (
          <div className="flex flex-col items-center gap-1.5 px-4 py-12 text-center">
            <FolderTree size={24} className="text-slate-300" />
            <p className="text-[13px] font-semibold text-slate-700">No categories yet</p>
            <p className="text-[12px] text-slate-500">Add your first category to organize posts.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5 p-3">
            {topLevel.map((cat) => (
              <div key={cat.id}>
                <CategoryRow cat={cat} onEdit={() => startEdit(cat)} onDelete={() => setDeleteTarget(cat)} onAddChild={() => startCreate(cat.id)} />
                {(cat.children || []).map((child) => (
                  <div key={child.id} className="ml-7 border-l border-slate-200 pl-3">
                    <CategoryRow cat={child} onEdit={() => startEdit(child)} onDelete={() => setDeleteTarget(child)} />
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create / edit dialog */}
      <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{form?.id ? "Edit category" : "New category"}</DialogTitle>
            <DialogDescription>
              Categories organize posts and drive the navbar dropdown.
            </DialogDescription>
          </DialogHeader>
          {form && (
            <div className="flex max-h-[65vh] flex-col gap-3.5 overflow-y-auto pr-1">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2 sm:col-span-1">
                  <FieldLabel required>Name</FieldLabel>
                  <input
                    value={form.name}
                    onChange={(e) => { setForm((f) => f && { ...f, name: e.target.value }); setNameError(false); }}
                    className={cn(INPUT, nameError && "border-rose-300 focus:border-rose-400 focus:ring-rose-100")}
                    placeholder="e.g. Electronics"
                  />
                  <FieldError message={nameError ? "Category name is required" : undefined} />
                </div>
                <div>
                  <FieldLabel hint="Lower = appears first">Sort order</FieldLabel>
                  <input
                    type="number"
                    value={form.sortOrder}
                    onChange={(e) => setForm((f) => f && { ...f, sortOrder: Number(e.target.value) || 0 })}
                    className={INPUT}
                  />
                </div>
              </div>

              <div>
                <FieldLabel hint="Optional, shown on category listing pages">Description</FieldLabel>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm((f) => f && { ...f, description: e.target.value })}
                  placeholder="Short description of this category…"
                  rows={2}
                  className={TEXTAREA}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <FieldLabel hint="Nest under another category">Parent category</FieldLabel>
                  <select
                    value={form.parentId}
                    onChange={(e) => setForm((f) => f && { ...f, parentId: e.target.value })}
                    className={SELECT}
                  >
                    <option value="">— Top level —</option>
                    {topLevel.filter((c) => c.id !== form.id).map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                {form.id && (
                  <div className="flex items-end pb-1">
                    <label className="flex items-center gap-2 text-[12.5px] font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={form.isActive}
                        onChange={(e) => setForm((f) => f && { ...f, isActive: e.target.checked })}
                        className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary/30"
                      />
                      Active
                    </label>
                  </div>
                )}
              </div>

              <div>
                <FieldLabel>Category image</FieldLabel>
                <BlogImageUploader
                  value={form.image}
                  onChange={(key) => setForm((f) => f && { ...f, image: key })}
                  aspect="2 / 1"
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <button type="button" onClick={() => setForm(null)} className={BTN_SECONDARY} disabled={isSaving}>
              Cancel
            </button>
            <button type="button" onClick={handleSave} className={BTN_PRIMARY} disabled={isSaving}>
              {isSaving ? "Saving…" : form?.id ? "Update category" : "Create category"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete category</DialogTitle>
            <DialogDescription>
              Delete “{deleteTarget?.name}”? Posts in this category will become uncategorized — they are not deleted.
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

function CategoryRow({
  cat, onEdit, onDelete, onAddChild,
}: {
  cat: BlogCategory;
  onEdit: () => void;
  onDelete: () => void;
  onAddChild?: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 transition hover:border-slate-300 hover:bg-slate-50/60">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="truncate text-[13px] font-semibold text-slate-800">{cat.name}</span>
        {!cat.isActive && (
          <span className="shrink-0 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rose-600">
            Inactive
          </span>
        )}
        {typeof cat._count?.posts === "number" && (
          <span className="shrink-0 text-[11px] text-slate-400">
            {cat._count.posts} post{cat._count.posts === 1 ? "" : "s"}
          </span>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        {onAddChild && (
          <button type="button" onClick={onAddChild} className={ICON_BTN} title="Add subcategory">
            <Plus size={14} />
          </button>
        )}
        <button type="button" onClick={onEdit} className={ICON_BTN} title="Edit category">
          <Pencil size={14} />
        </button>
        <button type="button" onClick={onDelete} className={cn(ICON_BTN, "text-rose-500 hover:bg-rose-50 hover:text-rose-600")} title="Delete category">
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );
}
