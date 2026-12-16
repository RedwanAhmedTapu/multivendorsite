// src/features/notificationsApi.ts
//
// RTK Query client for the session notification inbox
// (GET/PATCH /api/notifications — audience derived server-side from the token).

import { createApi } from "@reduxjs/toolkit/query/react";
import baseQueryWithReauth from "./baseQueryWithReauth";

export type NotificationTargetType = "USER" | "VENDOR" | "EMPLOYEE";

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  message: string;
  targetType: NotificationTargetType;
  targetId: string;
  orderId?: string | null;
  productId?: string | null;
  courierOrderId?: string | null;
  actionUrl?: string | null;
  isRead: boolean;
  readAt?: string | null;
  meta?: unknown;
  createdAt: string;
}

export interface NotificationListResponse {
  items: AppNotification[];
  unreadCount: number;
  nextCursor: string | null;
}

export interface NotificationFeedParams {
  unreadOnly?: boolean;
  readOnly?: boolean;
}

const unwrap = (res: any): NotificationListResponse =>
  res?.data ?? { items: [], unreadCount: 0, nextCursor: null };

export const notificationsApi = createApi({
  reducerPath: "notificationsApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["Notification"],
  endpoints: (builder) => ({
    /** Latest page of the inbox — used by the navbar bell. */
    getNotificationFeed: builder.query<NotificationListResponse, NotificationFeedParams & { limit?: number }>({
      query: ({ unreadOnly, readOnly, limit }) => ({
        url: "/notifications",
        params: {
          limit: limit ?? 20,
          ...(unreadOnly ? { unreadOnly: "true" } : {}),
          ...(readOnly ? { readOnly: "true" } : {}),
        },
      }),
      transformResponse: unwrap,
      providesTags: [{ type: "Notification", id: "LIST" }],
    }),

    /** Cursor-paginated inbox for the history page. */
    getNotifications: builder.infiniteQuery<
      NotificationListResponse,
      NotificationFeedParams,
      string | undefined
    >({
      query: ({ queryArg, pageParam }) => ({
        url: "/notifications",
        params: {
          limit: 20,
          ...(queryArg?.unreadOnly ? { unreadOnly: "true" } : {}),
          ...(queryArg?.readOnly ? { readOnly: "true" } : {}),
          ...(pageParam ? { cursor: pageParam } : {}),
        },
      }),
      infiniteQueryOptions: {
        initialPageParam: undefined,
        getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
      },
      transformResponse: unwrap,
      providesTags: [{ type: "Notification", id: "LIST" }],
    }),

    getUnreadNotificationCount: builder.query<number, void>({
      query: () => ({ url: "/notifications", params: { limit: 1, unreadOnly: "true" } }),
      transformResponse: (res: any) => res?.data?.unreadCount ?? 0,
      providesTags: [{ type: "Notification", id: "UNREAD" }],
    }),

    markNotificationRead: builder.mutation<unknown, string>({
      query: (id) => ({ url: `/notifications/${id}/read`, method: "PATCH" }),
      invalidatesTags: [
        { type: "Notification", id: "LIST" },
        { type: "Notification", id: "UNREAD" },
      ],
    }),

    markAllNotificationsRead: builder.mutation<unknown, void>({
      query: () => ({ url: "/notifications/read-all", method: "PATCH" }),
      invalidatesTags: [
        { type: "Notification", id: "LIST" },
        { type: "Notification", id: "UNREAD" },
      ],
    }),
  }),
});

export const {
  useGetNotificationFeedQuery,
  useGetNotificationsInfiniteQuery,
  useGetUnreadNotificationCountQuery,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
  useLazyGetNotificationFeedQuery,
} = notificationsApi;
