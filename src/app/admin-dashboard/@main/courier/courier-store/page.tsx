"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Store } from "lucide-react";
import { useGetVendorsQuery } from "@/features/vendorManageApi";
import { useGetCourierProvidersQuery } from "@/features/courierApi";
import { CourierShell } from "@/components/courier/CourierShell";
import { useCourierEnvironment } from "@/components/courier/CourierEnvironment";

import { VendorListTable } from "@/components/courier/courierstorecreation/VendorListTable";
import { VendorStoresTable } from "@/components/courier/courierstorecreation/VendorStoresTable";
import { CreateStoreDrawer } from "@/components/courier/courierstorecreation/CreateStoreDrawer";
import type { VendorRow } from "@/types/courier-store";

export default function VendorCourierStoresPage() {
  const { environment } = useCourierEnvironment();
  const [drawerState, setDrawerState] = useState<{
    open: boolean;
    vendor: VendorRow | null;
  }>({ open: false, vendor: null });

  // Vendors
  const { data: vendorsData, isLoading: vendorsLoading, refetch: refetchVendors } = useGetVendorsQuery({
    status: "ACTIVE",
    limit: 50,
  });
  const vendors = vendorsData?.data || [];

  // Providers (for stores table overview)
  const { data: providersData, refetch: refetchProviders } = useGetCourierProvidersQuery({
    isActive: true,
  });
  const providers = providersData?.data || [];
  const pathaoProvider = providers.find((p) => p.name === "Pathao");
  const redxProvider = providers.find((p) => p.name === "RedX");

  const openDrawer = (vendor: VendorRow) => {
    setDrawerState({ open: true, vendor });
  };

  const closeDrawer = () => {
    setDrawerState({ open: false, vendor: null });
  };

  const handleSuccess = () => {
    refetchProviders();
  };

  return (
    <CourierShell
      activeTab="providers"
      title="Pickup Stores"
      description="Register the pickup location a vendor hands parcels from at each courier. Stores are created per environment."
      actions={
        <Link href="/admin-dashboard/courier">
          <Button variant="secondary">
            <Store className="h-3.5 w-3.5" /> Back to Providers
          </Button>
        </Link>
      }
    >
      <div className="space-y-4 sm:space-y-5">

        {/* ── All Existing Stores Overview ──
            Wrapped so it inherits the same card language even though the
            child component renders its own internals. */}
        <div className="bg-white rounded-2xl border border-[#E5EAF2] shadow-sm overflow-hidden">
          <VendorStoresTable
            pathaoProvider={pathaoProvider}
            redxProvider={redxProvider}
            environment={environment}
          />
        </div>

        {/* ── Vendor List with Create Store actions ── */}
        <div className="bg-white rounded-2xl border border-[#E5EAF2] shadow-sm overflow-hidden">
          <VendorListTable
            vendors={vendors}
            isLoading={vendorsLoading}
            onCreateStore={openDrawer}
          />
        </div>

        {/* ── Create Store Drawer ── */}
        <CreateStoreDrawer
          open={drawerState.open}
          vendor={drawerState.vendor}
          environment={environment}
          onClose={closeDrawer}
          onSuccess={handleSuccess}
        />
      </div>
    </CourierShell>
  );
}