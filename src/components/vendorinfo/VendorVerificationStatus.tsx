"use client";

import React from "react";
import {
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Store,
  RefreshCw,
} from "lucide-react";
import { useGetCompleteVendorProfileQuery } from "@/features/vendorManageApi";

interface VendorVerificationStatusProps {
  vendorId: string;
  verificationStatus?: string | null;
  rejectionReason?: string | null;
  storeName?: string | null;
}

const STATUS_CONFIG: Record<
  string,
  { icon: React.ReactNode; title: string; description: string; tone: string }
> = {
  PENDING: {
    icon: <Clock size={28} />,
    title: "Verification Pending",
    description:
      "Your onboarding is complete and your details are waiting for review. Our team will verify your documents shortly.",
    tone: "text-amber-500",
  },
  UNDER_REVIEW: {
    icon: <RefreshCw size={28} />,
    title: "Under Review",
    description:
      "Our verification team is reviewing your documents. We'll notify you once the review is complete.",
    tone: "text-primary",
  },
  REJECTED: {
    icon: <XCircle size={28} />,
    title: "Verification Rejected",
    description:
      "Your verification was not approved. Please review the reason below and update your information.",
    tone: "text-rose-500",
  },
  SUSPENDED: {
    icon: <AlertTriangle size={28} />,
    title: "Account Suspended",
    description:
      "Your vendor account has been suspended. Please contact support for assistance.",
    tone: "text-rose-500",
  },
};

const DEFAULT_CONFIG = {
  icon: <Clock size={28} />,
  title: "Verification In Progress",
  description:
    "Your onboarding is complete. Your account is awaiting admin verification before the dashboard is unlocked.",
  tone: "text-slate-500",
};

/**
 * Shown to vendors whose onboarding checklist is complete but who have not
 * yet been verified by an admin. Deliberately read-only — no dashboard
 * access, no fabricated stats, and no way to bypass the approval rules.
 */
export default function VendorVerificationStatus({
  vendorId,
  verificationStatus,
  rejectionReason,
  storeName,
}: VendorVerificationStatusProps) {
  const { refetch, isFetching } = useGetCompleteVendorProfileQuery(vendorId);

  const cfg =
    STATUS_CONFIG[verificationStatus || ""] || DEFAULT_CONFIG;
  const isRejected = verificationStatus === "REJECTED";

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-sm text-center">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-slate-50">
          <span className={cfg.tone}>{cfg.icon}</span>
        </div>

        <div className="mb-2 flex items-center justify-center gap-2">
          <Store size={16} className="text-slate-400" />
          <span className="text-sm font-semibold text-slate-500">
            {storeName || "Your store"}
          </span>
        </div>

        <h2 className="text-xl font-semibold text-slate-900">{cfg.title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          {cfg.description}
        </p>

        {isRejected && rejectionReason && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-left">
            <p className="text-xs font-semibold uppercase tracking-wide text-rose-600">
              Rejection reason
            </p>
            <p className="mt-1 text-sm text-rose-700">{rejectionReason}</p>
          </div>
        )}

        <div className="mt-6 flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={14}
              className={isFetching ? "animate-spin" : ""}
            />
            {isFetching ? "Checking…" : "Check status"}
          </button>
          {isRejected && (
            <p className="text-xs text-slate-400">
              Contact support if you believe this is a mistake.
            </p>
          )}
        </div>

        <div className="mt-6 flex items-center justify-center gap-1.5 text-xs text-slate-400">
          <CheckCircle2 size={13} className="text-emerald-500" />
          Onboarding checklist completed
        </div>
      </div>
    </div>
  );
}
