import AccountingRoleRedirect from "@/components/accounting/AccountingRoleRedirect";

// The Vendor Payables report was removed from the accounting module; the
// legacy deep link lands on the accounting overview instead.
export default function VendorPayablesRedirect() {
  return <AccountingRoleRedirect />;
}
