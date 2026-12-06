"use client";

// Permission-aware payout controls. The backend is authoritative (every route
// is ADMIN-only today and enforces maker-checker); this only keeps buttons
// that would fail out of the UI. Granular flags are honoured when the API
// starts returning them, so no screen needs a rewrite later.

import { useGetMeQuery } from "@/features/authApi";

export interface PayoutPermissions {
  isAdmin: boolean;
  canCreateBatch: boolean;
  canApprove: boolean;
  canExport: boolean;
  canViewSensitive: boolean;
  canMarkPaid: boolean;
  canMarkPaidWithoutProof: boolean;
  canFailOrReverse: boolean;
  canVerifyAccounts: boolean;
}

const NONE: PayoutPermissions = {
  isAdmin: false,
  canCreateBatch: false,
  canApprove: false,
  canExport: false,
  canViewSensitive: false,
  canMarkPaid: false,
  canMarkPaidWithoutProof: false,
  canFailOrReverse: false,
  canVerifyAccounts: false,
};

const ADMIN: PayoutPermissions = {
  isAdmin: true,
  canCreateBatch: true,
  canApprove: true,
  canExport: true,
  canViewSensitive: true,
  canMarkPaid: true,
  canMarkPaidWithoutProof: true,
  canFailOrReverse: true,
  canVerifyAccounts: true,
};

/** Optional future flags, keyed exactly like the backend permission strings. */
const FLAG_KEYS: Record<keyof Omit<PayoutPermissions, "isAdmin">, string> = {
  canCreateBatch: "payout:create-batch",
  canApprove: "payout:approve",
  canExport: "payout:export",
  canViewSensitive: "payout:view-sensitive",
  canMarkPaid: "payout:mark-paid",
  canMarkPaidWithoutProof: "payout:paid-without-proof",
  canFailOrReverse: "payout:reverse",
  canVerifyAccounts: "payout:verify-account",
};

export function payoutPermissionsFor(
  role: string | null | undefined,
  flags?: Record<string, boolean | undefined> | null,
): PayoutPermissions {
  if (role !== "ADMIN") return { ...NONE };
  if (!flags) return { ...ADMIN };
  const out: PayoutPermissions = { ...ADMIN };
  for (const [key, flag] of Object.entries(FLAG_KEYS) as [keyof typeof FLAG_KEYS, string][]) {
    if (typeof flags[flag] === "boolean") out[key] = flags[flag];
  }
  return out;
}

export function usePayoutPermissions(): { permissions: PayoutPermissions; userId: string | null; isLoading: boolean } {
  const { data, isLoading } = useGetMeQuery();
  const me = data?.data;
  const flags = (me?.permissions ?? null) as unknown as Record<string, boolean | undefined> | null;
  return { permissions: payoutPermissionsFor(me?.role, flags), userId: me?.id ?? null, isLoading };
}

/** Maker-checker: the creator of a batch can never be its approver. */
export function canApproveBatch(
  permissions: PayoutPermissions,
  batch: { status: string; createdById?: string | null },
  userId: string | null,
): { allowed: boolean; reason?: string } {
  if (!permissions.canApprove) return { allowed: false, reason: "Only administrators can approve payout batches." };
  if (batch.status !== "DRAFT" && batch.status !== "PENDING_APPROVAL") {
    return { allowed: false, reason: "This batch is no longer waiting for approval." };
  }
  if (batch.createdById && userId && batch.createdById === userId) {
    return { allowed: false, reason: "A different administrator must approve a batch you created." };
  }
  return { allowed: true };
}
