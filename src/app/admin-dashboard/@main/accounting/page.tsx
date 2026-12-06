import AccountingPage from "@/components/accounting/AccountingPage";

// Admin › Accounting — platform books only. AccountingPage resolves the
// entity from the authenticated user; admin-side users get entityType ADMIN.
export default function AdminAccountingPage() {
  return <AccountingPage />;
}
