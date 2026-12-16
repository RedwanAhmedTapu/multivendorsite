"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft, Eye, RefreshCw, Save, Rocket, CalendarClock, Image as ImageIcon,
  Search, Trash2, Plus, X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Sk } from "@/components/admin/ui/AdminSkeletons";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import ProductDescriptionEditor from "@/components/productdescription/ProductDescriptionl";
import {
  useGetBlogPostQuery,
  useCreateBlogPostMutation,
  useUpdateBlogPostMutation,
  useListBlogCategoriesQuery,
  useUploadBlogImageMutation,
  BlogPostStatus,
  type BlogPostDetail,
  type BlogPostReference,
  type CreateBlogPostRequest,
} from "@/features/blogApi";
import {
  BTN_PRIMARY, BTN_SECONDARY, FieldError, FieldLabel, ICON_BTN, INPUT, PANEL,
  SELECT, SectionCard, StatusBadge, TEXTAREA,
} from "./ui";
import { BlogImageUploader, resolveBlogImageUrl } from "./BlogImageUploader";

const LIST_HREF = "/admin-dashboard/content/blogs";
const STATUS_OPTIONS: BlogPostStatus[] = [
  BlogPostStatus.DRAFT,
  BlogPostStatus.PUBLISHED,
  BlogPostStatus.SCHEDULED,
  BlogPostStatus.ARCHIVED,
];

interface FormState {
  title: string;
  excerpt: string;
  body: string;
  categoryId: string;
  featuredImage: string | null;
  featuredImageAlt: string;
  ogImage: string | null;
  tags: string;
  status: BlogPostStatus;
  scheduledAt: string; // datetime-local value
  metaTitle: string;
  metaDescription: string;
  references: BlogPostReference[];
}

const emptyForm: FormState = {
  title: "",
  excerpt: "",
  body: "",
  categoryId: "",
  featuredImage: null,
  featuredImageAlt: "",
  ogImage: null,
  tags: "",
  status: BlogPostStatus.DRAFT,
  scheduledAt: "",
  metaTitle: "",
  metaDescription: "",
  references: [],
};

/** Mirrors the backend slugify closely enough for a live preview. */
function slugifyPreview(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function toLocalInputValue(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function PostEditor({ postId }: { postId?: string }) {
  const router = useRouter();
  const isEdit = !!postId;

  const { data: existing, isLoading, isError: fetchFailed, refetch } =
    useGetBlogPostQuery(postId as string, { skip: !postId });
  const { data: categoriesData } = useListBlogCategoriesQuery();
  const [createPost, { isLoading: isCreating }] = useCreateBlogPostMutation();
  const [updatePost, { isLoading: isUpdating }] = useUpdateBlogPostMutation();
  const [uploadBlogImage] = useUploadBlogImageMutation();

  const [form, setForm] = useState<FormState>(emptyForm);
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [previewOpen, setPreviewOpen] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const snapshotRef = useRef<string>("");

  const categories = categoriesData?.data || [];
  const detail: BlogPostDetail | undefined = existing?.data;
  const isSaving = isCreating || isUpdating;

  // Populate the form once when the post detail arrives. Keyed on the post id
  // so a background refetch never clobbers in-progress edits.
  useEffect(() => {
    if (!detail || loadedFor === detail.id) return;
    setLoadedFor(detail.id);
    const next: FormState = {
      title: detail.title || "",
      excerpt: detail.excerpt || "",
      body: detail.body || "",
      categoryId: detail.category?.id || "",
      featuredImage: detail.featuredImage || null,
      featuredImageAlt: detail.featuredImageAlt || "",
      ogImage: detail.ogImage || null,
      tags: (detail.tags || []).join(", "),
      status: (detail.status as BlogPostStatus) || BlogPostStatus.DRAFT,
      scheduledAt: toLocalInputValue(detail.scheduledAt),
      metaTitle: detail.metaTitle || "",
      metaDescription: detail.metaDescription || "",
      references: detail.references?.length ? detail.references : [],
    };
    setForm(next);
    snapshotRef.current = JSON.stringify(next);
  }, [detail, loadedFor]);

  const dirty = useMemo(() => {
    if (!snapshotRef.current) return false;
    return JSON.stringify(form) !== snapshotRef.current;
  }, [form]);

  // Browser-close / refresh guard.
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((er) => ({ ...er, [key]: false }));
  }

  function requestLeave() {
    if (dirty && !isSaving) {
      setLeaveConfirmOpen(true);
      return;
    }
    router.push(LIST_HREF);
  }

  function addReference() {
    setForm((f) => ({ ...f, references: [...f.references, { label: "", url: "" }] }));
  }
  function updateReference(idx: number, field: keyof BlogPostReference, value: string) {
    setForm((f) => ({
      ...f,
      references: f.references.map((r, i) =>
        i === idx ? { ...r, [field]: field === "price" ? (Number(value) || undefined) : value } : r
      ),
    }));
  }
  function removeReference(idx: number) {
    setForm((f) => ({ ...f, references: f.references.filter((_, i) => i !== idx) }));
  }

  async function handleUploadImage(file: File, filename: string): Promise<string> {
    const fd = new FormData();
    fd.append("file", file, filename);
    const res = await uploadBlogImage(fd).unwrap();
    const key = res.file?.url;
    if (!key) throw new Error("Upload failed");
    return resolveBlogImageUrl(key) || key;
  }

  function validate(status: BlogPostStatus): boolean {
    const errs: Record<string, boolean> = {};
    if (!form.title.trim() || form.title.trim().length < 3) errs.title = true;
    if (!form.body || !form.body.replace(/<[^>]*>/g, "").trim()) errs.body = true;
    if (status === BlogPostStatus.SCHEDULED) {
      const t = form.scheduledAt ? new Date(form.scheduledAt) : null;
      if (!t || Number.isNaN(t.getTime())) errs.scheduledAt = true;
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit(statusOverride?: BlogPostStatus) {
    const status = statusOverride ?? form.status;
    if (!validate(status)) {
      toast.warning("Please fix the highlighted fields");
      return;
    }
    const payload: CreateBlogPostRequest = {
      title: form.title.trim(),
      body: form.body,
      excerpt: form.excerpt.trim() || undefined,
      categoryId: form.categoryId || undefined,
      featuredImage: form.featuredImage || undefined,
      featuredImageAlt: form.featuredImageAlt.trim() || undefined,
      ogImage: form.ogImage || undefined,
      tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
      status,
      scheduledAt:
        status === BlogPostStatus.SCHEDULED && form.scheduledAt
          ? new Date(form.scheduledAt).toISOString()
          : undefined,
      metaTitle: form.metaTitle.trim() || undefined,
      metaDescription: form.metaDescription.trim() || undefined,
      references: form.references.filter((r) => r.label.trim() && r.url.trim()),
    };
    try {
      if (isEdit && postId) {
        await updatePost({ id: postId, data: payload }).unwrap();
        toast.success("Post updated");
        snapshotRef.current = JSON.stringify(form);
      } else {
        const res = await createPost(payload).unwrap();
        toast.success(status === BlogPostStatus.PUBLISHED ? "Post published!" : "Post saved");
        const newId = res.data?.id;
        if (newId) {
          router.replace(`/admin-dashboard/content/blogs/${newId}`);
        } else {
          router.push(LIST_HREF);
        }
        return;
      }
    } catch (err: any) {
      toast.error(err?.data?.message || "Failed to save post");
    }
  }

  const pageTitle = isEdit ? detail?.title || "Edit post" : "New post";

  /* ── Loading / error gates for edit mode ─────────────────────────────── */
  if (isEdit && isLoading && !detail) {
    return (
      <div className="mx-auto w-full max-w-[1440px] px-3 py-4" aria-busy="true" aria-label="Loading post">
        <Sk className="h-4 w-32" />
        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className={cn(PANEL, "p-4")}>
                <Sk className="h-4 w-36" />
                <Sk soft className="mt-3 h-10 w-full rounded-lg" />
              </div>
            ))}
          </div>
          <div className={cn(PANEL, "h-64 p-4")}>
            <Sk className="h-4 w-28" />
          </div>
        </div>
      </div>
    );
  }

  if (isEdit && fetchFailed) {
    return (
      <div className="mx-auto w-full max-w-[1440px] px-3 py-10">
        <div className={cn(PANEL, "mx-auto max-w-md p-8 text-center")}>
          <p className="text-[14px] font-bold text-slate-800">Couldn’t load this post</p>
          <p className="mt-1 text-[12.5px] text-slate-500">
            The post may have been deleted, or the request failed. Nothing was changed.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <button type="button" onClick={() => refetch()} className={BTN_SECONDARY}>
              <RefreshCw size={14} /> Try again
            </button>
            <button type="button" onClick={requestLeave} className={BTN_PRIMARY}>
              <ArrowLeft size={14} /> Back to posts
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ── Editor ──────────────────────────────────────────────────────────── */
  return (
    <div className="mx-auto w-full max-w-[1440px] px-3 pb-24 pt-4">
      {/* Top bar */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button type="button" onClick={requestLeave} className={BTN_SECONDARY} disabled={isSaving}>
          <ArrowLeft size={14} /> Back to posts
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[15px] font-bold text-slate-900">{pageTitle}</h1>
        </div>
        {dirty && (
          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
            Unsaved changes
          </span>
        )}
        <StatusBadge status={form.status} />
        <button type="button" onClick={() => setPreviewOpen(true)} className={BTN_SECONDARY}>
          <Eye size={14} /> Preview
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* ── Main column ─────────────────────────────────────────────── */}
        <div className="flex min-w-0 flex-col gap-4">
          <SectionCard title="Post" subtitle="Title, summary and body">
            <div className="flex flex-col gap-4">
              <div>
                <FieldLabel required hint="At least 3 characters — used to generate the URL slug">
                  Title
                </FieldLabel>
                <input
                  value={form.title}
                  onChange={(e) => set("title", e.target.value)}
                  placeholder="How to Choose the Right Air Fryer"
                  className={cn(INPUT, errors.title && "border-rose-300 focus:border-rose-400 focus:ring-rose-100")}
                />
                <FieldError message={errors.title ? "Title is required (min 3 characters)" : undefined} />
                {form.title.trim() && (
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    Slug preview: <code className="rounded bg-slate-100 px-1 text-[10.5px] text-slate-600">/blog/{slugifyPreview(form.title) || "…"}</code>
                  </p>
                )}
              </div>

              <div>
                <FieldLabel hint="Shown on cards and search results, max ~300 characters">Excerpt</FieldLabel>
                <textarea
                  value={form.excerpt}
                  onChange={(e) => set("excerpt", e.target.value)}
                  placeholder="A short one- or two-sentence summary…"
                  rows={3}
                  className={TEXTAREA}
                />
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Content" subtitle="Rich text body — images upload to R2">
            {errors.body && (
              <p className="mb-2 flex items-center gap-1 text-[11.5px] text-rose-600">
                Post body is required
              </p>
            )}
            <ProductDescriptionEditor
              value={form.body}
              onChange={(v) => set("body", v)}
              onUploadImage={handleUploadImage}
              label="Post body"
            />
          </SectionCard>

          <SectionCard
            title="Compare & Sources"
            subtitle="Price comparisons or links to other sites, rendered as cards on the post"
            right={
              <button type="button" onClick={addReference} className={BTN_SECONDARY}>
                <Plus size={13} /> Add reference
              </button>
            }
          >
            {form.references.length === 0 ? (
              <p className="text-[12.5px] text-slate-400">No reference links added.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {form.references.map((ref, idx) => (
                  <div key={idx} className="grid grid-cols-1 gap-2 rounded-lg border border-slate-100 bg-slate-50/60 p-2.5 sm:grid-cols-[2fr_2fr_1fr_1fr_auto]">
                    <input
                      value={ref.label}
                      onChange={(e) => updateReference(idx, "label", e.target.value)}
                      placeholder="Label, e.g. Philips HD9252"
                      className={INPUT}
                    />
                    <input
                      value={ref.url}
                      onChange={(e) => updateReference(idx, "url", e.target.value)}
                      placeholder="https://…"
                      className={INPUT}
                    />
                    <input
                      type="number"
                      value={ref.price ?? ""}
                      onChange={(e) => updateReference(idx, "price", e.target.value)}
                      placeholder="Price ৳"
                      className={INPUT}
                    />
                    <input
                      value={ref.source || ""}
                      onChange={(e) => updateReference(idx, "source", e.target.value)}
                      placeholder="Source"
                      className={INPUT}
                    />
                    <button
                      type="button"
                      onClick={() => removeReference(idx)}
                      className={ICON_BTN}
                      title="Remove reference"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>

        {/* ── Side panel ───────────────────────────────────────────────── */}
        <div className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <SectionCard title="Publishing">
            <div className="flex flex-col gap-3.5">
              <div>
                <FieldLabel>Status</FieldLabel>
                <select
                  value={form.status}
                  onChange={(e) => set("status", e.target.value as BlogPostStatus)}
                  className={SELECT}
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>
                  ))}
                </select>
              </div>

              {form.status === BlogPostStatus.SCHEDULED && (
                <div>
                  <FieldLabel required hint="When the post should go live">
                    <span className="inline-flex items-center gap-1"><CalendarClock size={11} /> Publish at</span>
                  </FieldLabel>
                  <input
                    type="datetime-local"
                    value={form.scheduledAt}
                    onChange={(e) => set("scheduledAt", e.target.value)}
                    className={cn(INPUT, errors.scheduledAt && "border-rose-300 focus:border-rose-400 focus:ring-rose-100")}
                  />
                  <FieldError message={errors.scheduledAt ? "A valid publish date & time is required for scheduled posts" : undefined} />
                </div>
              )}

              <div>
                <FieldLabel>Category</FieldLabel>
                <select
                  value={form.categoryId}
                  onChange={(e) => set("categoryId", e.target.value)}
                  className={SELECT}
                >
                  <option value="">— Uncategorized —</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <FieldLabel hint="Comma-separated, max 15">Tags</FieldLabel>
                <input
                  value={form.tags}
                  onChange={(e) => set("tags", e.target.value)}
                  placeholder="electronics, kitchen, buying-guide"
                  className={INPUT}
                />
              </div>
            </div>
          </SectionCard>

          <SectionCard
            title="Featured image"
            right={<ImageIcon size={14} className="text-slate-400" />}
          >
            <BlogImageUploader
              value={form.featuredImage}
              onChange={(key) => set("featuredImage", key)}
              aspect="16 / 9"
            />
            <div className="mt-3">
              <FieldLabel hint="Alt text for accessibility & SEO">Image alt text</FieldLabel>
              <input
                value={form.featuredImageAlt}
                onChange={(e) => set("featuredImageAlt", e.target.value)}
                placeholder="e.g. Air fryer comparison chart"
                className={INPUT}
              />
            </div>
          </SectionCard>

          <SectionCard
            title="SEO"
            right={<Search size={14} className="text-slate-400" />}
          >
            <div className="flex flex-col gap-3.5">
              <div>
                <FieldLabel hint="Max 60 characters — defaults to the title">Meta title</FieldLabel>
                <input
                  value={form.metaTitle}
                  onChange={(e) => set("metaTitle", e.target.value)}
                  maxLength={60}
                  className={INPUT}
                />
              </div>
              <div>
                <FieldLabel hint="Max 160 characters — defaults to the excerpt">Meta description</FieldLabel>
                <textarea
                  value={form.metaDescription}
                  onChange={(e) => set("metaDescription", e.target.value)}
                  maxLength={160}
                  rows={3}
                  className={TEXTAREA}
                />
              </div>
              <div>
                <FieldLabel hint="Optional override for social sharing — defaults to the featured image">
                  Social share image (og:image)
                </FieldLabel>
                <BlogImageUploader
                  value={form.ogImage}
                  onChange={(key) => set("ogImage", key)}
                  aspect="1.91 / 1"
                />
              </div>
            </div>
          </SectionCard>
        </div>
      </div>

      {/* Sticky save bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-[1440px] items-center gap-2 px-3 py-2.5">
          <span className="hidden text-[11.5px] text-slate-500 sm:inline">
            {dirty ? "You have unsaved changes" : isEdit ? "All changes saved" : "New post — not saved yet"}
          </span>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleSubmit(BlogPostStatus.DRAFT)}
              disabled={isSaving}
              className={BTN_SECONDARY}
            >
              <Save size={14} /> Save draft
            </button>
            <button
              type="button"
              onClick={() => handleSubmit(form.status === BlogPostStatus.PUBLISHED ? BlogPostStatus.PUBLISHED : form.status)}
              disabled={isSaving}
              className={BTN_PRIMARY}
            >
              {isSaving ? (
                "Saving…"
              ) : form.status === BlogPostStatus.PUBLISHED ? (
                <><Rocket size={14} /> {isEdit ? "Update & publish" : "Publish"}</>
              ) : form.status === BlogPostStatus.SCHEDULED ? (
                <><CalendarClock size={14} /> Schedule post</>
              ) : (
                <><Save size={14} /> {isEdit ? "Update post" : "Save post"}</>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Preview modal */}
      <BlogPreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        form={form}
        categoryName={categories.find((c) => c.id === form.categoryId)?.name}
        authorName={detail?.author?.name}
        dirty={dirty}
      />

      {/* Unsaved-changes guard */}
      <Dialog open={leaveConfirmOpen} onOpenChange={setLeaveConfirmOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Discard unsaved changes?</DialogTitle>
            <DialogDescription>
              This post has changes that haven’t been saved. Leaving now will lose them.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <button type="button" onClick={() => setLeaveConfirmOpen(false)} className={BTN_SECONDARY}>
              Keep editing
            </button>
            <button
              type="button"
              onClick={() => { setLeaveConfirmOpen(false); router.push(LIST_HREF); }}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-rose-600 px-4 text-[13px] font-semibold text-white transition hover:bg-rose-700"
            >
              Discard changes
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ─── Preview modal — mirrors the public blog post layout ────────────────── */

function BlogPreviewModal({
  open,
  onClose,
  form,
  categoryName,
  authorName,
  dirty,
}: {
  open: boolean;
  onClose: () => void;
  form: FormState;
  categoryName?: string;
  authorName?: string | null;
  dirty: boolean;
}) {
  const heroUrl = resolveBlogImageUrl(form.featuredImage);
  const tags = form.tags.split(",").map((t) => t.trim()).filter(Boolean);
  const references = form.references.filter((r) => r.label.trim() && r.url.trim());

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex h-[92vh] max-w-4xl flex-col gap-0 overflow-hidden p-0">
        <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-2.5">
          <Eye size={15} className="text-primary" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-bold text-slate-800">Post preview</p>
            <p className="text-[11px] text-slate-500">
              {dirty ? "Shows unsaved changes" : "Shows saved content"} · blog.finixmart.com.bd/blog/{slugifyPreview(form.title) || "…"}
            </p>
          </div>
          {dirty && (
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-700">
              Unsaved
            </span>
          )}
          <button type="button" onClick={onClose} className={ICON_BTN} title="Close preview">
            <X size={15} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-slate-100">
          <article className="mx-auto my-6 w-[calc(100%-2rem)] max-w-3xl rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="px-6 pb-8 pt-7 sm:px-10">
              <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-slate-500">
                {categoryName && (
                  <span className="rounded-full bg-primary-tint px-2.5 py-0.5 text-[11px] font-bold text-primary">
                    {categoryName}
                  </span>
                )}
                {authorName && <span>By {authorName}</span>}
                <span className="ml-auto">{form.status.toLowerCase()}</span>
              </div>
              <h1 className="mt-3 text-2xl font-extrabold leading-tight text-slate-900 sm:text-3xl">
                {form.title || "Untitled post"}
              </h1>
              {form.excerpt && (
                <p className="mt-3 text-[14.5px] leading-relaxed text-slate-600">{form.excerpt}</p>
              )}

              {heroUrl && (
                 
                <img
                  src={heroUrl}
                  alt={form.featuredImageAlt || form.title}
                  className="mt-5 aspect-[16/9] w-full rounded-lg object-cover"
                />
              )}

              <div
                className="blog-preview-body mt-6 text-[15px] leading-7 text-slate-700 [&_a]:text-primary [&_a]:underline [&_blockquote]:border-l-4 [&_blockquote]:border-slate-200 [&_blockquote]:pl-4 [&_blockquote]:italic [&_h1]:mb-3 [&_h1]:mt-6 [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:mb-2.5 [&_h2]:mt-6 [&_h2]:text-xl [&_h2]:font-bold [&_h3]:mb-2 [&_h3]:mt-5 [&_h3]:text-lg [&_h3]:font-semibold [&_img]:my-4 [&_img]:max-w-full [&_img]:rounded-lg [&_li]:my-1 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-3 [&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-slate-200 [&_td]:px-3 [&_td]:py-1.5 [&_th]:border [&_th]:border-slate-200 [&_th]:bg-slate-50 [&_th]:px-3 [&_th]:py-1.5 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-6"
                dangerouslySetInnerHTML={{ __html: form.body || "<p><em>No content yet.</em></p>" }}
              />

              {references.length > 0 && (
                <div className="mt-8">
                  <h2 className="text-[15px] font-bold text-slate-800">Compare & sources</h2>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {references.map((r, i) => (
                      <a
                        key={i}
                        href={r.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3.5 py-2.5 text-[13px] transition hover:border-primary/40 hover:bg-primary-tint/40"
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-slate-800">{r.label}</span>
                          {r.source && <span className="block text-[11px] text-slate-500">{r.source}</span>}
                        </span>
                        {r.price != null && (
                          <span className="shrink-0 font-bold text-primary">৳{r.price.toLocaleString()}</span>
                        )}
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {tags.length > 0 && (
                <div className="mt-8 flex flex-wrap gap-2 border-t border-slate-100 pt-5">
                  {tags.map((t) => (
                    <span key={t} className="rounded-full border border-slate-200 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                      #{t}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </article>
        </div>
      </DialogContent>
    </Dialog>
  );
}
