"use client";

// src/app/admin-dashboard/@main/order-acceptance/page.tsx
//
// Admin vendor-order acceptance queue (P1-1). Backend enforces
// requirePermission("orderManagement"); the sidebar entry only hides the link.

import { VendorAcceptanceQueue } from "@/components/orders/VendorAcceptanceQueue";

export default function AdminOrderAcceptancePage() {
  return <VendorAcceptanceQueue />;
}
