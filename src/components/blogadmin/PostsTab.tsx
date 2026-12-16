"use client";
import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Newspaper, Plus, Pencil, Trash2, Eye, Search, RefreshCw, ImageIcon, CalendarClock, X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  useListBlogPostsQuery,
  useListBlogCategoriesQuery,
  useDeleteBlogPostMutation,
  BlogPostStatus,
  type BlogPostCard,
} from "@/features/blogApi";
import { DataPagination } from "@/components/ui/data-pagination";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { BTN_PRIMARY, BTN_SECONDARY, ICON_BTN, INPUT, PANEL, SELECT, StatusBadge } from "./ui";
import { resolveBlogImageUrl } from "./BlogImageUploader";

const STATUS_OPTIONS: BlogPostStatus[] = [
  BlogPostStatus.DRAFT,
  BlogPostStatus.PUBLISHED,
  BlogPostStatus.SCHEDULED,
  BlogPostStatus.ARCHIVED,
];

const BLOG_PUBLIC_ORIGIN = "https://blog.finixmart.com.bd";
const FILTERS_KEY = "blog-admin-posts-filters";

function readSavedFilters(): { page: number; pageSize: number; status: string; category: string; search: string } {
  try {
    const raw = sessionStorage.getItem(FILTERS_KEY);
    if (!raw) throw new Error();
    return JSON.parse(raw);
  } catch {
    return { page: 1, pageSize: 12, status: "", category: "", search: "" };
  }
}

export default function PostsTab() {
  const router = useRouter();
  const saved = useMemo(readSavedFilters, []);
  const [page, setPage] = useState(saved.page);
  const [pageSize, setPageSize] = useState(saved.pageSize);
  const [statusFilter, setStatusFilter] = useState(saved.status);
  const [categoryFilter, setCategoryFilter] = useState(saved.category);
  // The admin list endpoint has no `search` param — this filters only the
  // currently loaded page (labelled in the UI) until backend support lands.
  const [search, setSearch] = useState(saved.search);
  const [deleteTarget, setDeleteTarget] = useState<BlogPostCard | null>(null);

  // Remember list position/filters so returning from the editor restores them.
  useEffect(() => {
    try {
      sessionStorage.setItem(FILTERS_KEY, JSON.stringify({ page, pageSize, status: statusFilter, category: categoryFilter, search }));
    } catch { /* storage unavailable — non-fatal */ }
  }, [page, pageSize, statusFilter, categoryFilter, search]);

  const { data, isLoading, isFetching, isError, refetch } = useListBlogPostsQuery({
    page,
    limit: pageSize,
    status: (statusFilter || undefined) as BlogPostStatus | undefined,
    category: categoryFilter || undefined,
  });
  const { data: categoriesData } = useListBlogCategoriesQuery();
  const [deletePost, { isLoading: isDeleting }] = useDeleteBlogPostMutation();

  const categories = categoriesData?.data || [];
  const pageData = data?.data;
  const posts = pageData?.items || [];

  const visiblePosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return posts;
    return posts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.excerpt || "").toLowerCase().includes(q) ||
        (p.category?.name || "").toLowerCase().includes(q)
    );
  }, [posts, search]);

  const hasActiveFilters = !!(statusFilter || categoryFilter || search.trim());

  function resetFilters() {
    setStatusFilter("");
    setCategoryFilter("");
    setSearch("");
    setPage(1);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await deletePost(deleteTarget.id).unwrap();
      toast.success("Post deleted");
      setDeleteTarget(null);
    } catch (err: any) {
      toast.error(err?.data?.message || "Failed to delete post");
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search this page…"
            className={cn(INPUT, "pl-8")}
            aria-label="Search posts on this page"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className={cn(SELECT, "w-auto min-w-[140px]")}
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>
          ))}
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}
          className={cn(SELECT, "w-auto min-w-[150px]")}
          aria-label="Filter by category"
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>{c.name}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className={BTN_SECONDARY}
          title="Refresh"
        >
          <RefreshCw size={14} className={cn(isFetching && "animate-spin")} />
          Refresh
        </button>
        {hasActiveFilters && (
          <button type="button" onClick={resetFilters} className={BTN_SECONDARY}>
            <X size={13} /> Clear
          </button>
        )}
        <div className="ml-auto">
          <button
            type="button"
            onClick={() => router.push("/admin-dashboard/content/blogs/new")}
            className={BTN_PRIMARY}
          >
            <Plus size={15} /> New Post
          </button>
        </div>
      </div>

      {/* Grid */}
      <div className={cn(PANEL, "overflow-hidden")}>
        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" aria-busy="true" aria-label="Loading posts">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="overflow-hidden rounded-lg border border-slate-100">
                <div className="aspect-[16/9] animate-pulse bg-slate-100" />
                <div className="space-y-2 p-3">
                  <div className="h-3.5 w-3/4 animate-pulse rounded bg-slate-100" />
                  <div className="h-2.5 w-1/2 animate-pulse rounded bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center gap-3 px-4 py-14 text-center">
            <p className="text-[13px] font-semibold text-slate-700">Couldn’t load posts</p>
            <p className="text-[12px] text-slate-500">Something went wrong while fetching the post list.</p>
            <button type="button" onClick={() => refetch()} className={BTN_SECONDARY}>
              <RefreshCw size={14} /> Try again
            </button>
          </div>
        ) : visiblePosts.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-14 text-center">
            <Newspaper size={26} className="text-slate-300" />
            {hasActiveFilters ? (
              <>
                <p className="text-[13px] font-semibold text-slate-700">No posts match your filters</p>
                <p className="text-[12px] text-slate-500">Try clearing the search or filters.</p>
                <button type="button" onClick={resetFilters} className={cn(BTN_SECONDARY, "mt-1")}>
                  Clear filters
                </button>
              </>
            ) : (
              <>
                <p className="text-[13px] font-semibold text-slate-700">No posts yet</p>
                <p className="text-[12px] text-slate-500">Create your first article to publish it on the blog.</p>
                <button
                  type="button"
                  onClick={() => router.push("/admin-dashboard/content/blogs/new")}
                  className={cn(BTN_PRIMARY, "mt-1")}
                >
                  <Plus size={14} /> New Post
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {visiblePosts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onEdit={() => router.push(`/admin-dashboard/content/blogs/${post.id}`)}
                onDelete={() => setDeleteTarget(post)}
              />
            ))}
          </div>
        )}

        {pageData && pageData.total > 0 && (
          <DataPagination
            page={page}
            pageSize={pageSize}
            total={pageData.total}
            totalPages={pageData.totalPages}
            onPageChange={setPage}
            onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
            pageSizeOptions={[12, 24, 48]}
            isFetching={isFetching}
            noun="posts"
          />
        )}
      </div>

      {/* Delete confirmation */}
      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete post</DialogTitle>
            <DialogDescription>
              Delete “{deleteTarget?.title}”? This cannot be undone.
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

function PostCard({ post, onEdit, onDelete }: { post: BlogPostCard; onEdit: () => void; onDelete: () => void }) {
  const imgUrl = resolveBlogImageUrl(post.featuredImage);
  const dateLabel = post.publishedAt
    ? new Date(post.publishedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : post.createdAt
      ? `Created ${new Date(post.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`
      : null;

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition hover:border-slate-300 hover:shadow-[0_4px_16px_rgba(15,23,42,0.06)]">
      {/* Thumbnail */}
      <button type="button" onClick={onEdit} className="relative block aspect-[16/9] w-full overflow-hidden bg-slate-100 text-left">
        {imgUrl ? (
           
          <img
            src={imgUrl}
            alt={post.featuredImageAlt || post.title}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary-tint to-slate-100">
            <ImageIcon size={26} className="text-primary/40" />
          </div>
        )}
        {post.status && (
          <span className="absolute left-2 top-2">
            <StatusBadge status={post.status} />
          </span>
        )}
      </button>

      {/* Body */}
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <button type="button" onClick={onEdit} className="text-left">
          <h3 className="line-clamp-2 text-[13.5px] font-bold leading-snug text-slate-800 transition group-hover:text-primary">
            {post.title}
          </h3>
        </button>
        {post.excerpt && (
          <p className="line-clamp-2 text-[12px] leading-relaxed text-slate-500">{post.excerpt}</p>
        )}

        <div className="mt-auto flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-2 text-[11px] text-slate-500">
          {post.category && (
            <span className="rounded-full bg-primary-tint px-2 py-0.5 text-[10.5px] font-semibold text-primary">
              {post.category.name}
            </span>
          )}
          {dateLabel && (
            <span className="inline-flex items-center gap-1">
              <CalendarClock size={11} className="text-slate-400" />
              {dateLabel}
            </span>
          )}
          <span className="ml-auto inline-flex items-center gap-1 tabular-nums">
            <Eye size={11} className="text-slate-400" />
            {post.viewCount ?? 0}
          </span>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 border-t border-slate-100 pt-2">
          <button type="button" onClick={onEdit} className={ICON_BTN} title="Edit post">
            <Pencil size={14} />
          </button>
          <a
            href={`${BLOG_PUBLIC_ORIGIN}/blog/${post.slug}`}
            target="_blank"
            rel="noreferrer"
            className={ICON_BTN}
            title="View on blog"
          >
            <Eye size={14} />
          </a>
          <button type="button" onClick={onDelete} className={cn(ICON_BTN, "ml-auto text-rose-500 hover:bg-rose-50 hover:text-rose-600")} title="Delete post">
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    </article>
  );
}
