"use client";

// Create / edit an advertisement campaign (vendor) — backed by /api/ads.
// Supports all three ad types (PRODUCT / STORE / BANNER) and both billing
// models (FIXED_DURATION packages / CPC wallet billing). Placements and
// packages come from the admin-managed config endpoints.

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CalendarClock, CreditCard, ImageIcon, LayoutGrid, Megaphone, MousePointerClick, Package, Store, Type as TypeIcon, X } from "lucide-react";
import { SectionCard } from "@/components/ui/section-card";
import { GradientButton, OutlineButton } from "@/components/ui/section-buttons";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StoreProductPicker, type PickedProduct } from "@/app/store-editor/Storeproductpicker";
import { AdDestinationPicker } from "./AdDestinationPicker";
import {
  useCreateVendorAdMutation,
  useGetVendorPackagesQuery,
  useGetVendorPlacementsQuery,
  useUpdateVendorAdMutation,
  type AdType,
  type AdBillingModel,
} from "@/features/adsApi";
import {
  AD_TYPE_LABEL,
  BILLING_LABEL,
  emptyAdForm,
  formToInput,
  money,
  num,
  packageCovers,
  validateAdForm,
  type AdFormErrors,
  type AdFormState,
} from "@/lib/ads/ads-ui";
import { AdCreativePreview, ProductThumb } from "./AdsShared";

const MAX_PRODUCTS = 24;

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={id} role="alert" className="mt-1 text-[12px] font-medium text-red-600">
      {message}
    </p>
  ) : null;
}

export function VendorAdForm({
  mode,
  initial,
  campaignId,
  storeName,
  vendorId,
  productNames = {},
}: {
  mode: "create" | "edit";
  initial: AdFormState;
  campaignId?: string;
  storeName: string;
  vendorId?: string | null;
  productNames?: Record<string, string>;
}) {
  const router = useRouter();
  const [form, setForm] = React.useState<AdFormState>(initial);
  const [names, setNames] = React.useState<Record<string, string>>(productNames);
  const [errors, setErrors] = React.useState<AdFormErrors>({});
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    data: placementsData,
    isLoading: placementsLoading,
    isError: placementsError,
    refetch: refetchPlacements,
  } = useGetVendorPlacementsQuery();
  const {
    data: packagesData,
    isLoading: packagesLoading,
    isError: packagesError,
    refetch: refetchPackages,
  } = useGetVendorPackagesQuery();
  // The API envelope is unwrapped by transformResponse; still guard against any
  // unexpected payload shape so the form can never crash on `.filter`.
  const placements = Array.isArray(placementsData) ? placementsData : [];
  const packages = Array.isArray(packagesData) ? packagesData : [];
  const [createAd] = useCreateVendorAdMutation();
  const [updateAd] = useUpdateVendorAdMutation();

  const set = <K extends keyof AdFormState>(key: K, value: AdFormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  const availablePlacements = React.useMemo(
    () => (placements ?? []).filter((p) => !p.adTypes?.length || p.adTypes.includes(form.type)),
    [placements, form.type],
  );
  const availablePackages = React.useMemo(
    () => (packages ?? []).filter((p) => packageCovers(p, form.type, form.placement)),
    [packages, form.type, form.placement],
  );

  const switchType = (type: AdType) =>
    setForm((f) => ({
      ...f,
      type,
      placement: "",
      packageId: "",
      productIds: type === "PRODUCT" ? f.productIds : [],
      bannerImage: type === "BANNER" ? f.bannerImage : "",
      // Store ads naturally land on the vendor's own storefront.
      ...(type === "STORE" && !f.destinationType ? { destinationType: "STORE" as const, destinationId: vendorId ?? "" } : {}),
    }));

  const switchBilling = (billingModel: AdBillingModel) =>
    setForm((f) => ({ ...f, billingModel, packageId: "" }));

  const submit = async () => {
    const e = validateAdForm(form, { placements, packages });
    setErrors(e);
    setServerError(null);
    if (Object.keys(e).length > 0) return;
    setSubmitting(true);
    try {
      const body = formToInput(form);
      if (mode === "create") {
        await createAd(body as any).unwrap();
        toast.success("Advertisement submitted for review");
      } else if (campaignId) {
        await updateAd({ id: campaignId, body }).unwrap();
        toast.success("Advertisement updated and resubmitted for review");
      }
      router.push("/vendor-dashboard/advertisements");
    } catch (err: any) {
      setServerError(err?.data?.error || "Could not save the advertisement. Please try again.");
      setSubmitting(false);
    }
  };

  const typeOptions: { type: AdType; icon: React.ReactNode; text: string }[] = [
    { type: "PRODUCT", icon: <Package className="h-5 w-5" aria-hidden />, text: "Promote selected products in sponsored rows" },
    { type: "STORE", icon: <Store className="h-5 w-5" aria-hidden />, text: "Promote your store in featured-store placements" },
    { type: "BANNER", icon: <Megaphone className="h-5 w-5" aria-hidden />, text: "Show a banner image with a destination link" },
  ];

  const billingOptions: { model: AdBillingModel; icon: React.ReactNode; text: string }[] = [
    { model: "FIXED_DURATION", icon: <CalendarClock className="h-5 w-5" aria-hidden />, text: "Pay once for a fixed number of days" },
    { model: "CPC", icon: <MousePointerClick className="h-5 w-5" aria-hidden />, text: "Pay per click from your ad wallet" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-1">
        <Link href="/vendor-dashboard/advertisements" className="text-[12.5px] font-medium text-[#1e40af] hover:underline">
          ← My Advertisements
        </Link>
        <h1 className="text-xl font-bold text-[#0D1B2E]">{mode === "create" ? "Create Advertisement" : "Edit Advertisement"}</h1>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(320px,420px)]">
        <div className="space-y-4">
          <SectionCard icon={<Megaphone className="h-4 w-4" />} title="Ad type" subtitle="What do you want to promote?" badge="required">
            <div role="radiogroup" aria-label="Ad type" className="grid gap-3 sm:grid-cols-3">
              {typeOptions.map((o) => {
                const active = form.type === o.type;
                return (
                  <button
                    key={o.type}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => switchType(o.type)}
                    className={`flex items-start gap-3 rounded-xl border-[1.5px] p-3 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1e40af] ${active ? "border-[#1e40af] bg-[#EEF3FB]" : "border-[#E5EAF2] bg-white hover:border-[#C7D2E3]"}`}
                  >
                    <span className={active ? "text-[#1e40af]" : "text-[#7A90AB]"}>{o.icon}</span>
                    <span>
                      <span className="block text-[13.5px] font-bold text-[#0D1B2E]">{AD_TYPE_LABEL[o.type]}</span>
                      <span className="block text-[12px] text-[#7A90AB]">{o.text}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </SectionCard>

          <SectionCard icon={<CreditCard className="h-4 w-4" />} title="Billing" subtitle="How you pay for this campaign" badge="required">
            <div role="radiogroup" aria-label="Billing model" className="grid gap-3 sm:grid-cols-2">
              {billingOptions.map((o) => {
                const active = form.billingModel === o.model;
                return (
                  <button
                    key={o.model}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => switchBilling(o.model)}
                    className={`flex items-start gap-3 rounded-xl border-[1.5px] p-3 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1e40af] ${active ? "border-[#1e40af] bg-[#EEF3FB]" : "border-[#E5EAF2] bg-white hover:border-[#C7D2E3]"}`}
                  >
                    <span className={active ? "text-[#1e40af]" : "text-[#7A90AB]"}>{o.icon}</span>
                    <span>
                      <span className="block text-[13.5px] font-bold text-[#0D1B2E]">{BILLING_LABEL[o.model]}</span>
                      <span className="block text-[12px] text-[#7A90AB]">{o.text}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </SectionCard>

          <SectionCard icon={<TypeIcon className="h-4 w-4" />} title="Campaign details" badge="required" error={!!errors.name}>
            <Label htmlFor="ad-name">Campaign name</Label>
            <Input
              id="ad-name"
              className="mt-1.5"
              value={form.name}
              maxLength={140}
              onChange={(e) => set("name", e.target.value)}
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? "ad-name-error" : undefined}
              placeholder="e.g. Spring store spotlight"
            />
            <FieldError id="ad-name-error" message={errors.name} />
            <p className="mt-1 text-[11px] text-[#7A90AB]">Only you and the review team see the name.</p>
          </SectionCard>

          {form.type === "PRODUCT" ? (
            <SectionCard
              icon={<Package className="h-4 w-4" />}
              title="Products"
              subtitle={`${form.productIds.length} selected`}
              badge="required"
              error={!!errors.products}
              actions={
                <Button type="button" variant="outline" size="sm" onClick={() => setPickerOpen(true)}>
                  {form.productIds.length ? "Change products" : "Select products"}
                </Button>
              }
            >
              {form.productIds.length === 0 ? (
                <p className="text-[13px] text-[#7A90AB]">No products selected yet. Choose your own products to promote.</p>
              ) : (
                <ul className="divide-y divide-[#F0F4FA]" aria-label="Selected products">
                  {form.productIds.map((pid) => (
                    <li key={pid} className="flex items-center gap-3 py-2">
                      <ProductThumb name={names[pid] ?? pid} size={44} />
                      <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[#0D1B2E]">{names[pid] ?? pid}</span>
                      <Button type="button" variant="ghost" size="sm" aria-label={`Remove product ${pid}`} onClick={() => set("productIds", form.productIds.filter((x) => x !== pid))}>
                        <X className="h-4 w-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
              <FieldError id="ad-products-error" message={errors.products} />
            </SectionCard>
          ) : form.type === "BANNER" ? (
            <SectionCard icon={<ImageIcon className="h-4 w-4" />} title="Banner creative" badge="required" error={!!errors.bannerImage}>
              <Label htmlFor="ad-banner-url">Banner image URL</Label>
              <Input
                id="ad-banner-url"
                className="mt-1.5"
                value={form.bannerImage}
                onChange={(e) => set("bannerImage", e.target.value)}
                aria-invalid={!!errors.bannerImage}
                placeholder="https://…"
              />
              <FieldError id="ad-banner-error" message={errors.bannerImage} />
              <p className="mt-1 text-[11px] text-[#7A90AB]">Use a publicly reachable https image URL. Desktop and mobile use the same image.</p>
            </SectionCard>
          ) : null}

          <SectionCard icon={<LayoutGrid className="h-4 w-4" />} title="Placement" subtitle="Where the ad should appear" badge="required" error={!!errors.placement}>
            {placementsLoading ? (
              <Skeleton className="h-20 w-full" />
            ) : placementsError ? (
              <div className="rounded-xl border-[1.5px] border-red-200 bg-red-50 px-3 py-3 text-[13px] text-red-700">
                Couldn&apos;t load placements.{" "}
                <button type="button" className="font-semibold underline" onClick={() => refetchPlacements()}>
                  Retry
                </button>
              </div>
            ) : (
              <div role="radiogroup" aria-label="Placement" className="space-y-2">
                {availablePlacements.map((p) => {
                  const active = form.placement === p.placement;
                  return (
                    <button
                      key={p.placement}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setForm((f) => ({ ...f, placement: p.placement, packageId: "" }))}
                      className={`flex w-full items-start justify-between gap-3 rounded-xl border-[1.5px] px-3 py-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1e40af] ${active ? "border-[#1e40af] bg-[#EEF3FB]" : "border-[#E5EAF2] hover:border-[#C7D2E3]"}`}
                    >
                      <span>
                        <span className="block text-[13px] font-semibold text-[#0D1B2E]">{p.label}</span>
                        {p.maxSlots != null && <span className="block text-[12px] text-[#7A90AB]">Limited slots</span>}
                      </span>
                    </button>
                  );
                })}
                {availablePlacements.length === 0 && <p className="text-[13px] text-[#7A90AB]">No placements accept {AD_TYPE_LABEL[form.type]} ads yet.</p>}
              </div>
            )}
            <FieldError id="ad-placement-error" message={errors.placement} />
          </SectionCard>

          {form.billingModel === "FIXED_DURATION" && (
            <SectionCard icon={<CalendarClock className="h-4 w-4" />} title="Duration package" subtitle="Choose how long the ad runs" badge="required" error={!!errors.packageId}>
              <div className="space-y-2" role="radiogroup" aria-label="Duration package">
                {packagesLoading ? (
                  <Skeleton className="h-16 w-full" />
                ) : packagesError ? (
                  <div className="rounded-xl border-[1.5px] border-red-200 bg-red-50 px-3 py-3 text-[13px] text-red-700">
                    Couldn&apos;t load packages.{" "}
                    <button type="button" className="font-semibold underline" onClick={() => refetchPackages()}>
                      Retry
                    </button>
                  </div>
                ) : null}
                {!packagesLoading && !packagesError && availablePackages.map((p) => {
                  const active = form.packageId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => set("packageId", p.id)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border-[1.5px] px-3 py-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1e40af] ${active ? "border-[#1e40af] bg-[#EEF3FB]" : "border-[#E5EAF2] hover:border-[#C7D2E3]"}`}
                    >
                      <span>
                        <span className="block text-[13px] font-semibold text-[#0D1B2E]">{p.name}</span>
                        <span className="block text-[12px] text-[#7A90AB]">{p.durationDays} days{p.maxSlots != null ? ` · ${p.maxSlots} slots` : ""}</span>
                      </span>
                      <span className="text-[13px] font-bold text-[#0D1B2E]">{money(p.price)}</span>
                    </button>
                  );
                })}
                {form.placement && availablePackages.length === 0 && (
                  <p className="text-[13px] text-[#7A90AB]">No packages cover this placement yet.</p>
                )}
              </div>
              <FieldError id="ad-package-error" message={errors.packageId} />
              <p className="mt-2 text-[11px] text-[#7A90AB]">Payment is due after admin approval — the ad activates only when the gateway confirms payment.</p>
            </SectionCard>
          )}

          {form.billingModel === "CPC" && (
            <SectionCard icon={<MousePointerClick className="h-4 w-4" />} title="Cost-per-click settings" badge="required" error={!!errors.bidCpc || !!errors.dailyBudget}>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <Label htmlFor="ad-bid">Bid per click (৳)</Label>
                  <Input id="ad-bid" className="mt-1.5" type="number" min="0" step="0.01" value={form.bidCpc} onChange={(e) => set("bidCpc", e.target.value)} aria-invalid={!!errors.bidCpc} placeholder="e.g. 5" />
                  <FieldError id="ad-bid-error" message={errors.bidCpc} />
                </div>
                <div>
                  <Label htmlFor="ad-daily">Daily budget (৳)</Label>
                  <Input id="ad-daily" className="mt-1.5" type="number" min="0" step="0.01" value={form.dailyBudget} onChange={(e) => set("dailyBudget", e.target.value)} aria-invalid={!!errors.dailyBudget} placeholder="e.g. 200" />
                </div>
                <div>
                  <Label htmlFor="ad-total">Total budget (৳, optional)</Label>
                  <Input id="ad-total" className="mt-1.5" type="number" min="0" step="0.01" value={form.totalBudget} onChange={(e) => set("totalBudget", e.target.value)} placeholder="Unlimited" />
                </div>
              </div>
              <FieldError id="ad-cpc-error" message={errors.dailyBudget} />
              <p className="mt-2 text-[11px] text-[#7A90AB]">
                Clicks are charged from your <Link href="/vendor-dashboard/advertisements/wallet" className="font-medium text-[#1e40af] underline">ad wallet</Link>. One charge per visitor per hour.
              </p>
            </SectionCard>
          )}

          <SectionCard
            icon={<LayoutGrid className="h-4 w-4" />}
            title="Destination"
            subtitle={form.type === "STORE" ? "Store ads always link to your own storefront" : "Where shoppers land when they click (optional)"}
            badge="optional"
            error={!!errors.destination}
          >
            <AdDestinationPicker
              value={{ destinationType: form.destinationType, destinationId: form.destinationId, destinationUrl: form.destinationUrl }}
              onChange={(patch) => setForm((f) => ({ ...f, ...patch }))}
              vendorId={vendorId}
              storeName={storeName}
              allowExternal={!!placements?.some((p) => p.allowExternalUrl)}
              error={errors.destination}
            />
          </SectionCard>
        </div>

        <div className="space-y-4 lg:sticky lg:top-4 lg:self-start">
          <SectionCard icon={<LayoutGrid className="h-4 w-4" />} title="Preview">
            <AdCreativePreview campaign={null} storeName={storeName} />
          </SectionCard>
          {serverError && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] font-medium text-red-700">
              {serverError}
            </p>
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            <OutlineButton onClick={() => router.push("/vendor-dashboard/advertisements")} disabled={submitting} style={{ flex: 1 }}>
              Cancel
            </OutlineButton>
            <GradientButton onClick={submit} disabled={submitting} style={{ flex: 1 }}>
              {submitting ? "Submitting…" : mode === "create" ? "Submit for review" : "Save & resubmit"}
            </GradientButton>
          </div>
          <p className="text-[11px] text-[#7A90AB]">
            Submitting sends the campaign to the admin review queue. Nothing is charged until it is approved — fixed-duration ads are then paid via the payment gateway, CPC ads draw from your wallet.
          </p>
        </div>
      </div>

      <StoreProductPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        selectedProductIds={form.productIds}
        maxSelect={MAX_PRODUCTS}
        onConfirm={(picked: PickedProduct[]) => {
          const keep = picked.slice(0, MAX_PRODUCTS);
          set("productIds", keep.map((p) => p.id));
          setNames((n) => ({ ...n, ...Object.fromEntries(keep.map((p) => [p.id, p.name])) }));
          setPickerOpen(false);
        }}
      />
    </div>
  );
}
