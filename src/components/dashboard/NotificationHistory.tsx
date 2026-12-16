// src/components/dashboard/NotificationHistory.tsx
//
// Shared notification history screen for the admin and vendor dashboards.
// Cursor-paginated via notificationsApi.getNotifications (infinite query).

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BellOff, CheckCheck, Inbox } from "lucide-react";
import {
  useGetNotificationsInfiniteQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  type AppNotification,
} from "@/features/notificationsApi";
import { safeNotificationUrl } from "./useNotificationRealtime";

type Filter = "all" | "unread" | "read";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "unread", label: "Unread" },
  { key: "read", label: "Read" },
];

function relativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diff = Date.now() - then;
  const min = Math.floor(diff / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d ago`;
  return new Date(iso).toLocaleDateString();
}

function NotificationRow({
  n,
  onOpen,
}: {
  n: AppNotification;
  onOpen: (n: AppNotification) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(n)}
      className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left transition-colors hover:border-primary/40 hover:bg-slate-50 ${
        n.isRead ? "border-slate-200 bg-white" : "border-primary/30 bg-primary-tint/40"
      }`}
    >
      <span
        className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${n.isRead ? "bg-slate-200" : "bg-primary"}`}
      />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className={`truncate text-sm ${n.isRead ? "font-medium text-slate-600" : "font-semibold text-slate-900"}`}>
            {n.title}
          </span>
          <span className="shrink-0 text-[11px] text-slate-400">{relativeTime(n.createdAt)}</span>
        </span>
        <span className="mt-0.5 line-clamp-2 block text-sm text-slate-500">{n.message}</span>
      </span>
    </button>
  );
}

export function NotificationHistory() {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("all");

  const params =
    filter === "unread" ? { unreadOnly: true } : filter === "read" ? { readOnly: true } : {};

  const { data, isLoading, isFetchingNextPage, hasNextPage, fetchNextPage, error } =
    useGetNotificationsInfiniteQuery(params);
  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead, { isLoading: markingAll }] = useMarkAllNotificationsReadMutation();

  const items = data?.pages.flatMap((p) => p.items) ?? [];
  const unreadCount = data?.pages[0]?.unreadCount ?? 0;

  const open = (n: AppNotification) => {
    if (!n.isRead) markRead(n.id).catch(() => {});
    const url = safeNotificationUrl(n.actionUrl);
    if (url) router.push(url);
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Notifications</h1>
          <p className="text-sm text-slate-500">
            {unreadCount > 0 ? `${unreadCount} unread` : "You're all caught up"}
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => markAllRead().catch(() => {})}
            disabled={markingAll}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            <CheckCheck className="h-4 w-4" />
            Mark all as read
          </button>
        )}
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              filter === f.key
                ? "bg-white text-primary shadow-sm"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* List */}
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-6 text-center text-sm text-rose-600">
          Couldn&apos;t load notifications. Please try again.
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-200 bg-white px-4 py-12 text-center">
          {filter === "unread" ? (
            <BellOff className="h-8 w-8 text-slate-300" />
          ) : (
            <Inbox className="h-8 w-8 text-slate-300" />
          )}
          <p className="text-sm font-medium text-slate-500">
            {filter === "unread" ? "No unread notifications" : "No notifications yet"}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((n) => (
            <NotificationRow key={n.id} n={n} onOpen={open} />
          ))}
        </div>
      )}

      {hasNextPage && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => fetchNextPage()}
            disabled={isFetchingNextPage}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            {isFetchingNextPage ? "Loading…" : "Load more"}
          </button>
        </div>
      )}
    </div>
  );
}
