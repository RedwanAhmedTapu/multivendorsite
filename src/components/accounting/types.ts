export const ACCOUNTING_TABS = [
  { key: "overview", label: "Overview" },
  { key: "vouchers", label: "Vouchers" },
  { key: "new-voucher", label: "New Voucher" },
  { key: "accounts", label: "Chart of Accounts" },
  { key: "periods", label: "Periods" },
  { key: "trial-balance", label: "Trial Balance" },
  { key: "ledger", label: "Ledger" },
] as const;

export type AccountingTabKey = (typeof ACCOUNTING_TABS)[number]["key"];

export function isAccountingTab(value: string | null): value is AccountingTabKey {
  return !!value && ACCOUNTING_TABS.some((t) => t.key === value);
}

/** Which set of books the accounting module is operating on. Resolved from
 *  the authenticated user — never sent by the client as a free choice. */
export type AccountingEntityType = "ADMIN" | "VENDOR";

export interface AccountingEntity {
  entityType: AccountingEntityType;
  /** Vendor.id for VENDOR books; undefined for the platform (ADMIN) books. */
  entityId?: string;
}
