// components/admin/vendors/vendor-permissions-management.tsx
"use client";

import { useState, useEffect } from "react";
import {
  useGetAllVendorPermissionsQuery,
  useUpdateVendorPermissionsMutation,
  useBulkUpdateVendorPermissionsMutation,
  useGetVendorPermissionStatsQuery,
  useResetVendorPermissionsMutation,
  type VendorWithPermissions,
  type UpdateVendorPermissionsRequest,
} from "@/features/offerApi";
import {
  useGetVendorsQuery,
  type Vendor,
} from "@/features/vendorManageApi";
import { Button } from "@/components/ui/button";
import { Search, Settings, RefreshCw, RotateCcw, MoreHorizontal, Store, ShieldCheck, Zap, Clock, Users } from "lucide-react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EditVendorPermissionDialog } from "./edit-vendor-permission-dialog";
import { BulkEditPermissionsDialog } from "./bulk-edit-permissions-dialog";
import { cn } from "@/lib/utils";
import { formatTaka } from "@/lib/offers/offer-view";
import {
  OfferEmptyState,
  OfferSearchInput,
  OfferSectionHeading,
  OfferStatCard,
  OfferTableSkeleton,
  offerAccentBar,
  offerCard,
  offerPrimaryButton,
  offerSecondaryButton,
} from "@/components/offers/shared/offer-ui";

export function VendorPermissionsManagement() {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedVendor, setSelectedVendor] = useState<VendorWithPermissions | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isBulkEditDialogOpen, setIsBulkEditDialogOpen] = useState(false);
  const [selectedVendors, setSelectedVendors] = useState<string[]>([]);

  // Vendor Management API hooks
  const { data: vendorsData, isLoading: vendorsLoading } = useGetVendorsQuery({
    page: 1,
    limit: 100,
    status: "ACTIVE",
  });

  // Permissions API hooks
  const { data: permissionsData, isLoading: permissionsLoading, refetch } = useGetAllVendorPermissionsQuery({});
  const { data: statsData } = useGetVendorPermissionStatsQuery();
  const [updatePermissions] = useUpdateVendorPermissionsMutation();
  const [bulkUpdatePermissions] = useBulkUpdateVendorPermissionsMutation();
  const [resetPermissions] = useResetVendorPermissionsMutation();

  const vendors = vendorsData?.data || [];
  const permissions = permissionsData?.data || [];
  const stats = statsData?.data;

  // Combine vendor data with permissions data - properly typed to match VendorWithPermissions
  const combinedVendors: VendorWithPermissions[] = vendors.map(vendor => {
    const vendorPermission = permissions.find(p => p.vendorId === vendor.id);
    
    return {
      vendorId: vendor.id,
      vendor: {
        id: vendor.id,
        user: {
          id: vendor.user?.id || '',
          name: vendor.storeName || 'Unknown',
          email: vendor.user?.email || '',
        },
        storeName: vendor.storeName,
        _count: {
          offers: typeof vendor._count?.offers === "number" ? vendor._count.offers : 0,
        }
      },
      // Map all permission fields from API response
      id: vendorPermission?.id || '',
      canCreateRegular: vendorPermission?.canCreateRegular ?? false,
      canCreateVoucher: vendorPermission?.canCreateVoucher ?? false,
      canCreateCountdown: vendorPermission?.canCreateCountdown ?? false,
      canCreateFlashSale: vendorPermission?.canCreateFlashSale ?? false,
      canCreateBuyXGetY: vendorPermission?.canCreateBuyXGetY ?? false,
      canCreateFreeShipping: vendorPermission?.canCreateFreeShipping ?? false,
      canCreateBundleDeal: vendorPermission?.canCreateBundleDeal ?? false,
      canCreateSeasonalSale: vendorPermission?.canCreateSeasonalSale ?? false,
      canCreateLoyaltyReward: vendorPermission?.canCreateLoyaltyReward ?? false,
      canCreateReferralBonus: vendorPermission?.canCreateReferralBonus ?? false,
      maxDiscountPercent: vendorPermission?.maxDiscountPercent || 0,
      maxDiscountAmount: vendorPermission?.maxDiscountAmount || 0,
      maxActiveOffers: vendorPermission?.maxActiveOffers || 0,
      maxVouchersPerOffer: vendorPermission?.maxVouchersPerOffer,
      maxFlashSaleDuration: vendorPermission?.maxFlashSaleDuration,
      maxBundleItems: vendorPermission?.maxBundleItems,
      requiresApproval: vendorPermission?.requiresApproval ?? true,
      createdAt: vendorPermission?.createdAt || new Date().toISOString(),
      updatedAt: vendorPermission?.updatedAt || new Date().toISOString(),
    };
  });

  const filteredVendors = combinedVendors.filter(vendor =>
    vendor.vendor?.user?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    vendor.vendor?.user?.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    vendor.vendor?.storeName?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleUpdatePermissions = async (vendorId: string, data: UpdateVendorPermissionsRequest) => {
    try {
      await updatePermissions({ vendorId, data }).unwrap();
      toast.success("Permissions updated successfully");
      setIsEditDialogOpen(false);
      refetch();
    } catch (error) {
      console.error("Failed to update permissions:", error);
      toast.error("Failed to update permissions");
    }
  };

  const handleBulkUpdate = async (data: UpdateVendorPermissionsRequest) => {
    try {
      // FIXED: Spread the permission fields directly per BulkUpdatePermissionsRequest interface
      await bulkUpdatePermissions({ 
        vendorIds: selectedVendors,
        ...data  // Spread permission fields directly into the request
      }).unwrap();
      toast.success(`Permissions updated for ${selectedVendors.length} vendors`);
      setIsBulkEditDialogOpen(false);
      setSelectedVendors([]);
      refetch();
    } catch (error) {
      console.error("Failed to bulk update permissions:", error);
      toast.error("Failed to update permissions");
    }
  };

  const handleResetPermissions = async (vendorId: string) => {
    try {
      await resetPermissions(vendorId).unwrap();
      toast.success("Permissions reset to defaults");
      refetch();
    } catch (error) {
      console.error("Failed to reset permissions:", error);
      toast.error("Failed to reset permissions");
    }
  };

  const toggleVendorSelection = (vendorId: string) => {
    setSelectedVendors(prev =>
      prev.includes(vendorId)
        ? prev.filter(id => id !== vendorId)
        : [...prev, vendorId]
    );
  };

  const selectAllVendors = () => {
    if (selectedVendors.length === filteredVendors.length) {
      setSelectedVendors([]);
    } else {
      setSelectedVendors(filteredVendors.map(v => v.vendorId));
    }
  };

  const isLoading = vendorsLoading || permissionsLoading;

  if (isLoading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading vendor permissions">
        <div className={cn(offerCard, "overflow-hidden")}>
          <div aria-hidden className={offerAccentBar} />
          <div className="space-y-2.5 p-5">
            <div className="h-6 w-56 animate-pulse rounded bg-slate-100" />
            <div className="h-3.5 w-80 max-w-full animate-pulse rounded bg-slate-100" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-[104px] animate-pulse rounded-2xl border border-[#E5EAF2] bg-slate-50" />
          ))}
        </div>
        <div className={cn(offerCard, "overflow-hidden")}>
          <div aria-hidden className={offerAccentBar} />
          <OfferTableSkeleton rows={6} cols={6} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <section className={cn(offerCard, "relative overflow-hidden")}>
        <div aria-hidden className="absolute inset-0 bg-gradient-to-br from-primary-tint/90 via-white to-violet-50/80" />
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-gradient-to-br from-border-strong/35 via-violet-300/25 to-fuchsia-300/20 blur-3xl" />
        <div className={cn(offerAccentBar, "absolute inset-x-0 top-0")} />
        <div className="relative flex flex-col gap-3 px-4 pb-4 pt-5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-primary via-violet-600 to-fuchsia-500 text-white shadow-lg shadow-primary/25 ring-1 ring-white/50">
              <Users className="h-5 w-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <h2 className="text-xl font-extrabold tracking-tight text-[#0D1B2E]">Vendor permissions</h2>
              <p className="mt-0.5 text-sm text-[#5B6B82]">
                Choose which offer types each vendor may create, and the limits they work within.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
            {selectedVendors.length > 0 && (
              <Button variant="outline" className={cn("h-9", offerSecondaryButton)} onClick={() => setIsBulkEditDialogOpen(true)}>
                <Settings className="mr-1.5 h-4 w-4" />
                Bulk edit ({selectedVendors.length})
              </Button>
            )}
            <Button className={cn("h-9", offerPrimaryButton)} onClick={() => refetch()}>
              <RefreshCw className="mr-1.5 h-4 w-4" />
              Refresh
            </Button>
          </div>
        </div>
      </section>

      {/* Stats overview */}
      <section aria-label="Permission summary" className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
        <OfferStatCard label="Total vendors" icon={Store} tone="indigo" value={stats?.totalVendors ?? vendors.length} hint="Active vendors in the catalogue" />
        <OfferStatCard label="With permissions" icon={ShieldCheck} tone="emerald" value={stats?.vendorsWithPermissions ?? permissions.length} hint="Have a saved permission profile" />
        <OfferStatCard label="Flash sale enabled" icon={Zap} tone="amber" value={stats?.canCreateFlashSale ?? 0} hint="Can run flash sales" />
        <OfferStatCard label="Need approval" icon={Clock} tone="violet" value={stats?.requiresApproval ?? 0} hint="Offers wait for admin review" />
      </section>

      {/* Permissions table */}
      <section className={cn(offerCard, "overflow-hidden")} aria-label="Vendor permission profiles">
        <div aria-hidden className={offerAccentBar} />
        <OfferSectionHeading
          icon={ShieldCheck}
          title="Permission profiles"
          description="Search a vendor, then edit limits or reset to defaults"
          count={filteredVendors.length}
        />
        <div className="border-b border-[#EEF2F7] bg-[#FCFDFF] p-3 sm:p-4">
          <OfferSearchInput
            label="Search vendors"
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder="Search by store, owner or email"
          />
        </div>

        {filteredVendors.length === 0 ? (
          <OfferEmptyState
            icon={Search}
            title={searchTerm ? "No vendors match your search" : "No vendors found"}
            description={searchTerm ? "Try a different store name, owner or email." : "Active vendors will appear here once they are registered."}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[940px] text-sm">
              <thead>
                <tr className="border-b border-[#EEF2F7] bg-gradient-to-r from-[#F4F7FF] to-[#FAF8FF] text-left text-[10px] font-bold uppercase tracking-[0.08em] text-[#7A90AB]">
                  <th scope="col" className="w-12 px-4 py-2.5">
                    <input
                      type="checkbox"
                      aria-label="Select all vendors"
                      className="h-4 w-4 rounded border-slate-300 accent-primary"
                      checked={selectedVendors.length === filteredVendors.length && filteredVendors.length > 0}
                      onChange={selectAllVendors}
                    />
                  </th>
                  <th scope="col" className="px-3 py-2.5">Vendor</th>
                  <th scope="col" className="px-3 py-2.5">Active offers</th>
                  <th scope="col" className="px-3 py-2.5">Permissions</th>
                  <th scope="col" className="px-3 py-2.5">Discount limits</th>
                  <th scope="col" className="px-3 py-2.5">Approval</th>
                  <th scope="col" className="px-4 py-2.5 text-right"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F7]">
                {filteredVendors.map((vendor) => (
                  <VendorPermissionRow
                    key={vendor.vendorId}
                    permission={vendor}
                    isSelected={selectedVendors.includes(vendor.vendorId)}
                    onSelect={() => toggleVendorSelection(vendor.vendorId)}
                    onEdit={() => {
                      setSelectedVendor(vendor);
                      setIsEditDialogOpen(true);
                    }}
                    onReset={() => handleResetPermissions(vendor.vendorId)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Edit Permission Dialog */}
      {selectedVendor && (
        <EditVendorPermissionDialog
          permission={selectedVendor}
          open={isEditDialogOpen}
          onOpenChange={setIsEditDialogOpen}
          onSave={handleUpdatePermissions}
        />
      )}

      {/* Bulk Edit Dialog */}
      <BulkEditPermissionsDialog
        open={isBulkEditDialogOpen}
        onOpenChange={setIsBulkEditDialogOpen}
        onSave={handleBulkUpdate}
        vendorCount={selectedVendors.length}
      />
    </div>
  );
}

// Vendor Permission Row Component
interface VendorPermissionRowProps {
  permission: VendorWithPermissions;
  isSelected: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onReset: () => void;
}

function VendorPermissionRow({ 
  permission, 
  isSelected, 
  onSelect, 
  onEdit, 
  onReset 
}: VendorPermissionRowProps) {
  // FIXED: Add null check for vendor
  const vendor = permission.vendor;
  
  if (!vendor) {
    return null; // Skip rendering if vendor data is missing
  }
  
  const getPermissionStatus = () => {
    const permissions = [
      permission.canCreateRegular,
      permission.canCreateVoucher,
      permission.canCreateCountdown,
      permission.canCreateFlashSale,
      permission.canCreateBuyXGetY,
      permission.canCreateBundleDeal,
      permission.canCreateSeasonalSale,
      permission.canCreateFreeShipping,
      permission.canCreateLoyaltyReward,
      permission.canCreateReferralBonus,
    ];

    const enabledCount = permissions.filter(Boolean).length;
    const totalPermissions = permissions.length;

    if (enabledCount === 0) return { text: "No permissions", cls: "bg-slate-100 text-slate-600 ring-slate-200" };
    if (enabledCount <= totalPermissions * 0.3) return { text: "Limited", cls: "bg-amber-50 text-amber-700 ring-amber-200" };
    if (enabledCount <= totalPermissions * 0.6) return { text: "Moderate", cls: "bg-sky-50 text-sky-700 ring-sky-200" };
    if (enabledCount <= totalPermissions * 0.9) return { text: "Good", cls: "bg-[#E9F8F0] text-[#12805A] ring-[#A7E3C7]" };
    return { text: "Full access", cls: "bg-gradient-to-r from-primary to-violet-600 text-white ring-primary/40" };
  };

  const permissionChips = [
    { on: permission.canCreateRegular, label: "Regular", cls: "bg-primary-tint text-primary ring-border-strong" },
    { on: permission.canCreateVoucher, label: "Voucher", cls: "bg-violet-50 text-violet-700 ring-violet-200" },
    { on: permission.canCreateCountdown, label: "Countdown", cls: "bg-cyan-50 text-cyan-700 ring-cyan-200" },
    { on: permission.canCreateFlashSale, label: "Flash sale", cls: "bg-orange-50 text-orange-700 ring-orange-200" },
    { on: permission.canCreateBuyXGetY, label: "Buy X get Y", cls: "bg-[#E9F8F0] text-[#12805A] ring-[#A7E3C7]" },
    { on: permission.canCreateBundleDeal, label: "Bundle", cls: "bg-amber-50 text-amber-700 ring-amber-200" },
    { on: permission.canCreateSeasonalSale, label: "Seasonal", cls: "bg-pink-50 text-pink-700 ring-pink-200" },
    { on: permission.canCreateFreeShipping, label: "Free shipping", cls: "bg-sky-50 text-sky-700 ring-sky-200" },
    { on: permission.canCreateLoyaltyReward, label: "Loyalty", cls: "bg-yellow-50 text-yellow-700 ring-yellow-200" },
    { on: permission.canCreateReferralBonus, label: "Referral", cls: "bg-blue-50 text-blue-700 ring-blue-200" },
  ];
  const enabledChips = permissionChips.filter((c) => c.on);
  const shownChips = enabledChips.slice(0, 4);
  const hiddenChips = enabledChips.length - shownChips.length;

  const permissionStatus = getPermissionStatus();
  const activeOffersCount = vendor._count?.offers || 0;
  const initials = (vendor.storeName || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

  return (
    <tr className={cn("group align-top transition-colors", isSelected ? "bg-primary-tint/60" : "hover:bg-primary-tint/40")}>
      <td className="px-4 py-3">
        <input
          type="checkbox"
          aria-label={`Select ${vendor.storeName || "vendor"}`}
          className="h-4 w-4 rounded border-slate-300 accent-primary"
          checked={isSelected}
          onChange={onSelect}
        />
      </td>
      <td className="px-3 py-3">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary to-violet-600 text-[11px] font-bold text-white shadow-sm ring-1 ring-white/50">
            {initials || "?"}
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold text-[#0D1B2E] transition-colors group-hover:text-primary">{vendor.storeName || "N/A"}</p>
            <p className="truncate text-xs text-[#7A90AB]">{vendor.user?.email || "—"}</p>
            <p className="truncate font-mono text-[10px] text-[#9AABC1]">ID: {vendor.id}</p>
          </div>
        </div>
      </td>
      <td className="px-3 py-3">
        <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700 ring-1 ring-sky-200">
          {activeOffersCount} active
        </span>
      </td>
      <td className="px-3 py-3">
        <div className="max-w-[16rem] space-y-1.5">
          <div className="flex flex-wrap gap-1">
            {shownChips.map((c) => (
              <span key={c.label} className={cn("rounded-md px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset", c.cls)}>{c.label}</span>
            ))}
            {hiddenChips > 0 && <span className="rounded-md bg-white px-1.5 py-0.5 text-[11px] font-medium text-[#7A90AB] ring-1 ring-inset ring-[#E5EAF2]">+{hiddenChips} more</span>}
            {enabledChips.length === 0 && <span className="text-[11px] text-slate-500">No offer types</span>}
          </div>
          <span className={cn("inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ring-inset", permissionStatus.cls)}>
            {permissionStatus.text}
          </span>
        </div>
      </td>
      <td className="px-3 py-3">
        <ul className="space-y-0.5 text-xs text-[#3D5068]">
          <li>Up to <b className="text-[#0D1B2E] tabular-nums">{permission.maxDiscountPercent}%</b> off</li>
          <li>Cap <b className="text-[#0D1B2E] tabular-nums">{formatTaka(permission.maxDiscountAmount)}</b></li>
          <li><b className="text-[#0D1B2E] tabular-nums">{permission.maxActiveOffers}</b> active offers</li>
        </ul>
      </td>
      <td className="px-3 py-3">
        <span
          className={cn(
            "inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
            permission.requiresApproval ? "bg-amber-50 text-amber-700 ring-amber-200" : "bg-[#E9F8F0] text-[#12805A] ring-[#A7E3C7]",
          )}
        >
          {permission.requiresApproval ? "Approval required" : "Auto-approved"}
        </span>
      </td>
      <td className="px-4 py-2.5 text-right">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-[#3D5068] hover:bg-[#EEF3FB]" aria-label={`Actions for ${vendor.storeName || "vendor"}`}>
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48 rounded-xl">
            <DropdownMenuItem onClick={onEdit} className="cursor-pointer">
              <Settings className="mr-2 h-4 w-4" />
              Edit permissions
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={onReset}
              className="cursor-pointer text-orange-600 focus:text-orange-600"
            >
              <RotateCcw className="mr-2 h-4 w-4" />
              Reset to defaults
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </td>
    </tr>
  );
}