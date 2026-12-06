// app/pos/page.tsx
import { redirect } from "next/navigation";

// The POS now lives inside the vendor dashboard as tabs (Terminal, Invoices,
// Customers, Dashboard, Settings). Kept as a redirect so old links still work.
export default function LegacyPosPage() {
  redirect("/vendor-dashboard/pos?tab=terminal");
}
