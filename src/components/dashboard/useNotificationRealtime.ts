// src/components/dashboard/useNotificationRealtime.ts
//
// Wires the shared socketService into the notification inbox. The server joins
// every authenticated socket to its audience room(s) on connect
// (notify:USER|VENDOR|EMPLOYEE:{id}) and emits `notification:new` when a
// Notification row is persisted. REST stays the source of truth — every socket
// event only invalidates RTK Query tags, forcing a refetch.

"use client";

import { useEffect } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";
import { toast } from "sonner";
import { RootState } from "@/store/store";
import { notificationsApi } from "@/features/notificationsApi";
import { socketService, type ParticipantType } from "@/services/socketService";
import { socketTokenRefresher } from "@/services/socketTokenRefresh";

const NOTIFICATION_TAGS = [
  { type: "Notification" as const, id: "LIST" },
  { type: "Notification" as const, id: "UNREAD" },
];

/** Only same-origin dashboard paths may be navigated to from a notification. */
export function safeNotificationUrl(url: unknown): string | null {
  return typeof url === "string" && url.startsWith("/") && !url.startsWith("//") ? url : null;
}

export function useNotificationRealtime() {
  const store = useStore();
  const dispatch = useDispatch();
  const { user, accessToken } = useSelector((state: RootState) => state.auth);

  useEffect(() => {
    if (!accessToken || !user?.id) return;

    socketService.bindAuth(store, socketTokenRefresher(store));

    const role = String(user.role ?? "").toUpperCase();
    const participantType: ParticipantType =
      role === "VENDOR" || role === "EMPLOYEE" || role === "ADMIN" ? role : "CUSTOMER";
    const participantId =
      role === "VENDOR" ? (user.vendorId ?? user.id) : role === "EMPLOYEE" ? (user.employeeId ?? user.id) : user.id;

    if (!socketService.isConnected()) {
      socketService.connect({ token: accessToken, participantId, participantType });
    }

    const invalidate = () => {
      dispatch(notificationsApi.util.invalidateTags(NOTIFICATION_TAGS));
    };

    const onNew = (n: any) => {
      invalidate();
      const title = typeof n?.title === "string" ? n.title : "New notification";
      const message = typeof n?.message === "string" ? n.message : undefined;
      const url = safeNotificationUrl(n?.actionUrl);
      toast(title, {
        description: message,
        action: url ? { label: "View", onClick: () => window.location.assign(url) } : undefined,
      });
    };

    // Reconcile after (re)connect — socket events may have been missed while
    // disconnected; REST refetch restores the true unread count/list.
    const onConnect = () => invalidate();

    socketService.on("notification:new", onNew);
    socketService.on("connect", onConnect);

    return () => {
      socketService.off("notification:new", onNew);
      socketService.off("connect", onConnect);
    };
  }, [accessToken, user?.id, user?.role, user?.vendorId, user?.employeeId]);
}
