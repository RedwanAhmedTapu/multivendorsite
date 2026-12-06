import AccountingRoleRedirect from "@/components/accounting/AccountingRoleRedirect";

// Legacy deep link — redirects by role to the matching dashboard's
// accounting module (vendor books vs platform books).
export default function AccountingIndexRedirect() {
  return <AccountingRoleRedirect />;
}
