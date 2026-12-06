// Payout status vocabulary — one source of truth for chips, filters and
// copy. The backend already returns the legacy set; the batch lifecycle
// statuses (PENDING_APPROVAL / EXPORTED / FAILED) and item statuses
// (RELEASED / REVERSED) are mapped ahead of the API sending them so no screen
// has to guess a label or a colour.

export type ChipTone = "green" | "amber" | "red" | "slate" | "violet" | "blue" | "teal";

export type PayoutStatusKind = "batch" | "item" | "account" | "hold" | "proof" | "transaction" | "eligibility";

export interface StatusMeta {
  label: string;
  tone: ChipTone;
  /** One-line, vendor-safe explanation used in detail drawers. */
  hint?: string;
}

export const BATCH_STATUS: Record<string, StatusMeta> = {
  DRAFT: { label: "Draft", tone: "slate", hint: "Prepared but not submitted for approval." },
  PENDING_APPROVAL: { label: "Pending approval", tone: "amber", hint: "Waiting for a second admin to approve." },
  APPROVED: { label: "Approved", tone: "violet", hint: "Approved and locked for export and payment." },
  EXPORTED: { label: "Exported", tone: "blue", hint: "Bank sheet exported; transfers can be marked paid." },
  PAID: { label: "Paid", tone: "green", hint: "Every item in this batch is paid." },
  PARTIALLY_PAID: { label: "Partially paid", tone: "amber", hint: "Some items are paid, some are still open." },
  FAILED: { label: "Failed", tone: "red", hint: "A transfer failed and the payout was reversed." },
  CANCELLED: { label: "Cancelled", tone: "slate", hint: "Cancelled before anything was paid." },
};

export const ITEM_STATUS: Record<string, StatusMeta> = {
  PENDING: { label: "Pending", tone: "slate", hint: "Included in a draft batch." },
  APPROVED: { label: "Approved", tone: "violet", hint: "Approved and waiting for the transfer." },
  HELD: { label: "Held", tone: "amber", hint: "Excluded from the batch total until released." },
  RELEASED: { label: "Released", tone: "slate", hint: "Moved to a new batch after a hold." },
  PAID: { label: "Paid", tone: "green", hint: "Transfer confirmed and recorded." },
  FAILED: { label: "Failed", tone: "red", hint: "The transfer failed; the ledger entry was reversed." },
  REVERSED: { label: "Reversed", tone: "red", hint: "Payout reversal posted; the money is back in payable." },
  CANCELLED: { label: "Cancelled", tone: "slate", hint: "Removed from the batch; nothing was posted." },
};

export const ACCOUNT_STATUS: Record<string, StatusMeta> = {
  PENDING_VERIFICATION: { label: "Pending verification", tone: "amber", hint: "An admin must verify the number before it can be paid." },
  VERIFIED: { label: "Verified", tone: "green", hint: "Verified and safe to pay." },
  REJECTED: { label: "Rejected", tone: "red", hint: "Verification failed; the vendor must add a new account." },
  SUSPENDED: { label: "Suspended", tone: "slate", hint: "Temporarily not available for payouts." },
  DISABLED: { label: "Disabled", tone: "slate", hint: "No longer available for payouts." },
};

export const HOLD_STATUS: Record<string, StatusMeta> = {
  ACTIVE: { label: "On hold", tone: "amber", hint: "Held until released or the hold date passes." },
  RELEASED: { label: "Released", tone: "slate", hint: "The hold ended." },
  EXPIRED: { label: "Expired", tone: "slate", hint: "The hold end date passed." },
};

export const PROOF_STATUS: Record<string, StatusMeta> = {
  MISSING: { label: "No proof", tone: "red", hint: "No transfer proof uploaded." },
  ATTACHED: { label: "Proof attached", tone: "green", hint: "Transfer proof is on file." },
};

export const TRANSACTION_STATUS: Record<string, StatusMeta> = {
  RECORDED_ONLY: { label: "Recorded only", tone: "amber", hint: "Posted before bank confirmation." },
  CONFIRMED: { label: "Confirmed", tone: "green", hint: "Confirmed by the bank." },
};

export const ELIGIBILITY: Record<string, StatusMeta> = {
  ELIGIBLE: { label: "Eligible", tone: "green" },
  PAUSED: { label: "Paused", tone: "amber" },
  ON_HOLD: { label: "On hold", tone: "amber" },
  PLATFORM_HOLD: { label: "Platform hold", tone: "amber" },
  NOTHING_DUE: { label: "Nothing due", tone: "slate" },
  BELOW_THRESHOLD: { label: "Below minimum", tone: "slate" },
  SETTLEMENT_WINDOW: { label: "In settlement window", tone: "slate" },
  REFUND_WINDOW: { label: "In refund window", tone: "slate" },
  IN_OPEN_BATCH: { label: "In an open batch", tone: "blue" },
  NO_VERIFIED_ACCOUNT: { label: "No verified account", tone: "red" },
  HOLD_ALL: { label: "Payouts held", tone: "amber" },
};

const REGISTRY: Record<PayoutStatusKind, Record<string, StatusMeta>> = {
  batch: BATCH_STATUS,
  item: ITEM_STATUS,
  account: ACCOUNT_STATUS,
  hold: HOLD_STATUS,
  proof: PROOF_STATUS,
  transaction: TRANSACTION_STATUS,
  eligibility: ELIGIBILITY,
};

const PRETTY: Record<string, string> = {
  PENDING_APPROVAL: "Pending approval",
  PARTIALLY_PAID: "Partially paid",
  PENDING_VERIFICATION: "Pending verification",
  RECORDED_ONLY: "Recorded only",
  RELEASED_INTO: "Released into another batch",
  NO_VERIFIED_ACCOUNT: "No verified account",
  IN_OPEN_BATCH: "In an open batch",
};

/** "PENDING_APPROVAL" → "Pending approval" for anything without a registry entry. */
export function prettyStatus(status: string | null | undefined): string {
  if (!status) return "—";
  if (PRETTY[status]) return PRETTY[status];
  const s = status.replace(/_/g, " ").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function statusMeta(kind: PayoutStatusKind, status: string | null | undefined): StatusMeta {
  if (!status) return { label: "—", tone: "slate" };
  const known = REGISTRY[kind][status];
  if (known) return known;
  // Fallback covers new backend values without a code change.
  const tone: ChipTone = /FAIL|REJECT|REVERS|ERROR/.test(status)
    ? "red"
    : /PAID|VERIFIED|CONFIRM|ELIGIBLE|APPROVED_AND_PAID/.test(status)
      ? "green"
      : /HOLD|PENDING|PARTIAL|WINDOW|BELOW|EXPORT/.test(status)
        ? "amber"
        : "slate";
  return { label: prettyStatus(status), tone };
}

/** Batch statuses that still block a vendor from being paid elsewhere. */
export const OPEN_BATCH_STATUSES = new Set(["DRAFT", "PENDING_APPROVAL", "APPROVED", "EXPORTED", "PARTIALLY_PAID"]);

/** Terminal item statuses never change again (append-only history). */
export const TERMINAL_ITEM_STATUSES = new Set(["PAID", "CANCELLED", "RELEASED", "REVERSED"]);

/** Items that still count toward the batch total / can still be acted on. */
export const LIVE_ITEM_STATUSES = new Set(["PENDING", "APPROVED", "HELD", "FAILED"]);

export const isOpenBatch = (status: string) => OPEN_BATCH_STATUSES.has(status);
export const isTerminalItem = (status: string) => TERMINAL_ITEM_STATUSES.has(status);

/** Account instruments are shown with a neutral icon + provider name, never a logo. */
export type PayoutInstrument = "BANK_TRANSFER" | "BKASH" | "NAGAD" | "ROCKET" | "CASH" | "CHEQUE" | "CARD" | "OTHER";

export const INSTRUMENT_LABEL: Record<string, string> = {
  BANK_TRANSFER: "Bank transfer",
  BKASH: "bKash",
  NAGAD: "Nagad",
  ROCKET: "Rocket",
  CASH: "Cash",
  CHEQUE: "Cheque",
  CARD: "Card",
  OTHER: "Other",
};

/** Card payouts are not enabled — the UI hides the instrument entirely (§5). */
export const HIDDEN_INSTRUMENTS = new Set(["CARD"]);
