"use client";

import { useSelector, useStore } from "react-redux";
import { RootState } from "@/store/store";
import { socketService } from "@/services/socketService";
import { socketTokenRefresher } from "@/services/socketTokenRefresh";
import { useEffect } from "react";
import UnifiedChat from "@/components/chatbox/UnifiedChat";
import type { FindOrCreateConversationRequest } from "@/features/chatApi";
import { MessageSquare, AlertCircle } from "lucide-react";
import Link from "next/link";

// Cuid-shaped sentinel — the backend resolves it to an active admin-side
// employee ("FinixMart Support") for USER_SUPPORT conversations.
const SUPPORT_INBOX_PARTICIPANT: FindOrCreateConversationRequest["otherParticipant"] = {
  id: "csupportinbox0000000000001",
  type: "ADMIN",
  displayName: "FinixMart Support",
  displayImage: null,
};

export default function UserSupportPage() {
  const store = useStore();
  const { user, accessToken } = useSelector((state: RootState) => state.auth);
  const isAuthenticated = !!user && !!accessToken;

  // Connect socket for real-time chat (same pattern as admin chat page)
  useEffect(() => {
    socketService.bindAuth(store, socketTokenRefresher(store));
    if (!accessToken || !user?.id) return;
    if (!socketService.isConnected()) {
      socketService.connect({
        token: accessToken,
        participantId: user.id,
        participantType: "CUSTOMER",
      });
    }
  }, [store, accessToken, user?.id]);

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-center p-6">
        <AlertCircle className="mx-auto w-12 h-12 text-amber-500 mb-4" />
        <h2 className="text-lg font-semibold text-slate-900 mb-2">Please log in</h2>
        <p className="text-slate-500 mb-6">Log in to access customer support chat.</p>
        <Link href="/login" className="text-primary hover:underline">
          Go to Login
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)]">
      <header className="border-b border-slate-200 bg-white px-6 py-4 flex items-center gap-3">
        <MessageSquare className="w-6 h-6 text-primary" />
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Customer Support</h1>
          <p className="text-xs text-slate-500">
            Chat with our support team. Messages are answered in real time.
          </p>
        </div>
      </header>

      <div className="flex-1 overflow-hidden bg-slate-50">
        <UnifiedChat
          layout="fullscreen"
          role="USER"
          accessToken={accessToken}
          conversationType="USER_SUPPORT"
          otherParticipant={SUPPORT_INBOX_PARTICIPANT}
          onClose={() => {}}
        />
      </div>
    </div>
  );
}