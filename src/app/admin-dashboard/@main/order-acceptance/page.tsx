"use client";

// /admin-dashboard/order-acceptance — same unified Order Management page as
// /admin-dashboard/order, with the "Needs attention" (vendor acceptance)
// section scrolled into view. Backend enforces
// requirePermission("orderManagement"); the sidebar entry only hides the link.

import { Suspense } from "react";
import { AdminOrderManagement } from "@/components/orders/AdminOrderManagement";

export default function AdminOrderAcceptancePage() {
  return (
    <Suspense fallback={null}>
      <AdminOrderManagement focusAcceptance />
    </Suspense>
  );
}
