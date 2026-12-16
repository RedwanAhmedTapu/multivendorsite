"use client";

// Route: /vendor-dashboard/support  (সাইডবার-এ "Contact Admin")
// Vendor (owner, or an employee holding the customerSupport permission)
// contacts FinixMart admin support through the shared VENDOR_SUPPORT
// conversation workflow — one thread per vendor-side identity, reused on
// every visit via the backend dedupe key.

import { useSelector } from "react-redux";
import { RootState } from "@/store/store";
import UnifiedChat from "@/components/chatbox/UnifiedChat";
import type { FindOrCreateConversationRequest } from "@/features/chatApi";
import { Headset, LifeBuoy } from "lucide-react";

const SUPPORT_ADMIN_PARTICIPANT: FindOrCreateConversationRequest["otherParticipant"] = {
  id: "csupportinbox0000000000001", // cuid-shaped sentinel — backend resolves it to an admin-side employee
  type: "ADMIN",
  displayName: "Finixmart Support",
  displayImage: null,
};

export default function VendorSupportChatPage() {
  const { user, accessToken, vendor } = useSelector((s: RootState) => s.auth) as {
    user?: { id: string; role?: string; vendorId?: string | null; employeeId?: string | null };
    accessToken: string;
    vendor?: { id: string };
  };

  // Vendor owner → VENDOR participant; vendor employee → EMPLOYEE participant
  // (the backend only lets customerSupport-permitted employees through).
  const isEmployee = user?.role === "EMPLOYEE";
  const vendorId = user?.vendorId ?? vendor?.id;

  if (!user?.id || !vendorId || !accessToken) return null;

  return (
    <div className="flex h-[calc(100dvh-7rem)] min-h-[420px] flex-col gap-3">
      <header className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-tint text-primary">
          <LifeBuoy className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h1 className="text-sm font-bold text-slate-900">Contact Admin</h1>
          <p className="truncate text-xs text-slate-500">
            Message the FinixMart support team — replies arrive here in real time.
          </p>
        </div>
        <Headset className="ml-auto h-4 w-4 shrink-0 text-slate-300" aria-hidden />
      </header>

      <div className="min-h-0 flex-1 overflow-hidden rounded-xl border border-slate-200 bg-white">
        <UnifiedChat
          layout="fullscreen"
          fillParent
          role={isEmployee ? "EMPLOYEE" : "VENDOR"}
          currentVendorId={vendorId}
          accessToken={accessToken}
          conversationType="VENDOR_SUPPORT"
          otherParticipant={SUPPORT_ADMIN_PARTICIPANT}
        />
      </div>
    </div>
  );
}
