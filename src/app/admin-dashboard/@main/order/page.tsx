"use client";

// /admin-dashboard/order — canonical unified Order Management page.
// Renders the same AdminOrderManagement UI as /admin-dashboard/order-acceptance;
// the acceptance queue is the "Needs attention" section at the top.

import { Suspense } from "react";
import { AdminOrderManagement } from "@/components/orders/AdminOrderManagement";

export default function AdminOrdersPage() {
  return (
    <Suspense fallback={null}>
      <AdminOrderManagement />
    </Suspense>
  );
}
