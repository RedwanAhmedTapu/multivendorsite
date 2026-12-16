"use client";

// Searchable destination picker for the vendor ad form.
// PRODUCT → searches the vendor's own products (vendor-scoped endpoint).
// STORE   → the vendor's own storefront (destinationId is the vendor id).
// CAMPAIGN_PAGE → slug input (backend verifies the page exists).
// EXTERNAL → https URL input (backend enforces https + host rules).

import * as React from "react";
import { Loader2, Search, Store, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useGetMyProductsQuery, useGetVendorProductByIdQuery } from "@/features/productapi/vendorProductApi";
import type { AdDestinationType } from "@/features/adsApi";
import { ProductThumb } from "./AdsShared";

export interface DestinationValue {
  destinationType: AdDestinationType | "";
  destinationId: string;
  destinationUrl: string;
}

const NONE = "NONE";

function ProductSearch({
  value,
  onSelect,
}: {
  value: string;
  onSelect: (id: string, name: string, image: string | null) => void;
}) {
  const [search, setSearch] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);
  const { data, isFetching, isError } = useGetMyProductsQuery(
    { search: debounced || undefined, page: 1, limit: 8 } as any,
  );
  const items = data?.items ?? [];

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9AA7BD]" />
      <Input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search your products by name…"
        className="pl-9"
        aria-label="Search products"
      />
      <div className="mt-2 max-h-56 overflow-y-auto rounded-xl border-[1.5px] border-[#E5EAF2] bg-white">
        {isFetching || isError ? (
          <p className="px-3 py-3 text-[12px] text-[#7A90AB]">
            {isError ? "Couldn't load products." : <span className="inline-flex items-center gap-1.5"><Loader2 className="h-3.5 w-3.5 animate-spin" />Loading…</span>}
          </p>
        ) : items.length === 0 ? (
          <p className="px-3 py-3 text-[12px] text-[#7A90AB]">
            {debounced ? "No products match your search." : "You have no products yet — add products first."}
          </p>
        ) : (
          items.map((p: any) => {
            const img = p.images?.[0]?.url ?? null;
            const active = value === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelect(p.id, p.name, img)}
                className={`flex w-full items-center gap-3 px-3 py-2 text-left transition hover:bg-[#F4F7FB] ${active ? "bg-[#EEF3FB]" : ""}`}
              >
                <ProductThumb name={p.name} image={img} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-[#0D1B2E]">{p.name}</span>
                  {p.slug && <span className="block truncate text-[11px] text-[#9AA7BD]">/{p.slug}</span>}
                </span>
                {active && <span className="text-[11px] font-semibold text-[#1e40af]">Selected</span>}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

export function AdDestinationPicker({
  value,
  onChange,
  vendorId,
  storeName,
  allowExternal = false,
  error,
}: {
  value: DestinationValue;
  onChange: (patch: Partial<DestinationValue>) => void;
  vendorId?: string | null;
  storeName: string;
  allowExternal?: boolean;
  error?: string;
}) {
  const { destinationType, destinationId, destinationUrl } = value;

  // STORE destinations always resolve to the advertiser's own storefront —
  // the backend forces destinationId = vendorId, so keep the form in sync.
  React.useEffect(() => {
    if (destinationType === "STORE" && vendorId && destinationId !== vendorId) {
      onChange({ destinationId: vendorId });
    }
  }, [destinationType, vendorId, destinationId, onChange]);

  // For edit mode we may not know the picked product's name — resolve it lazily.
  const { data: pickedProduct } = useGetVendorProductByIdQuery(destinationId ?? "", {
    skip: destinationType !== "PRODUCT" || !destinationId,
  });
  const [pickedName, setPickedName] = React.useState<string | null>(null);
  const [pickedImage, setPickedImage] = React.useState<string | null>(null);
  const displayName = pickedName ?? (pickedProduct as any)?.name ?? null;
  const displayImage = pickedImage ?? (pickedProduct as any)?.images?.[0]?.url ?? null;

  const selectType = (v: string) => {
    const t = v === NONE ? "" : (v as AdDestinationType);
    onChange({
      destinationType: t,
      destinationId: t === "STORE" ? vendorId ?? "" : "",
      destinationUrl: t === "EXTERNAL" ? destinationUrl : "",
    });
    setPickedName(null);
    setPickedImage(null);
  };

  return (
    <div className="space-y-3">
      <Select value={destinationType || NONE} onValueChange={selectType}>
        <SelectTrigger className="w-full sm:w-[280px]" aria-label="Destination type">
          <SelectValue placeholder="No destination" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>No destination</SelectItem>
          <SelectItem value="PRODUCT">Product page</SelectItem>
          <SelectItem value="STORE">Store page</SelectItem>
          <SelectItem value="CAMPAIGN_PAGE">Campaign page</SelectItem>
          {(allowExternal || destinationType === "EXTERNAL") && <SelectItem value="EXTERNAL">External link</SelectItem>}
        </SelectContent>
      </Select>

      {destinationType === "EXTERNAL" && (
        <div>
          <Label htmlFor="ad-dest-url">Destination URL</Label>
          <Input
            id="ad-dest-url"
            className="mt-1.5"
            value={destinationUrl}
            onChange={(e) => onChange({ destinationUrl: e.target.value })}
            placeholder="https://…"
            aria-invalid={!!error}
          />
        </div>
      )}

      {destinationType === "PRODUCT" && (
        <div>
          <Label>Choose a product</Label>
          <p className="mt-0.5 text-[11px] text-[#7A90AB]">Only your own products can be promoted.</p>
          <div className="mt-1.5">
            {destinationId ? (
              <div className="flex items-center gap-3 rounded-xl border-[1.5px] border-[#1e40af] bg-[#EEF3FB] px-3 py-2">
                <ProductThumb name={displayName ?? destinationId} image={displayImage} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-[#0D1B2E]">{displayName ?? "Selected product"}</span>
                  <span className="block truncate text-[11px] text-[#7A90AB]">Product page destination</span>
                </span>
                <button
                  type="button"
                  className="text-[12px] font-medium text-[#1e40af] hover:underline"
                  onClick={() => {
                    onChange({ destinationId: "" });
                    setPickedName(null);
                    setPickedImage(null);
                  }}
                >
                  Change
                </button>
                <button
                  type="button"
                  aria-label="Clear destination"
                  className="text-[#7A90AB] hover:text-red-600"
                  onClick={() => {
                    onChange({ destinationType: "", destinationId: "" });
                    setPickedName(null);
                    setPickedImage(null);
                  }}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <ProductSearch
                value=""
                onSelect={(id, name, image) => {
                  onChange({ destinationId: id });
                  setPickedName(name);
                  setPickedImage(image);
                }}
              />
            )}
          </div>
        </div>
      )}

      {destinationType === "STORE" && (
        <div className="flex items-center gap-3 rounded-xl border-[1.5px] border-[#E5EAF2] bg-white px-3 py-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EEF3FB] text-[#1e40af]">
            <Store className="h-4.5 w-4.5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold text-[#0D1B2E]">{storeName}</span>
            <span className="block text-[11px] text-[#7A90AB]">Your storefront — /store/{vendorId ?? "…"}</span>
          </span>
        </div>
      )}

      {destinationType === "CAMPAIGN_PAGE" && (
        <div>
          <Label htmlFor="ad-dest-campaign">Campaign page slug</Label>
          <Input
            id="ad-dest-campaign"
            className="mt-1.5"
            value={destinationId}
            onChange={(e) => onChange({ destinationId: e.target.value.trim() })}
            placeholder="e.g. summer-sale"
            aria-invalid={!!error}
          />
          <p className="mt-1 text-[11px] text-[#7A90AB]">The URL slug of a published campaign page.</p>
        </div>
      )}

      {error && (
        <p role="alert" className="text-[12px] font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
