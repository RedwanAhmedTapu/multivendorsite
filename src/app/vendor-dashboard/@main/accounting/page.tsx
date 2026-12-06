"use client";

// Vendor › Accounting — shared module; entity scoping is resolved inside
// AccountingPage from the authenticated user (vendor books for VENDOR and
// vendor staff, never client-supplied).

import AccountingPage from "@/components/accounting/AccountingPage";

export default function VendorAccountingPage() {
  return <AccountingPage />;
}
