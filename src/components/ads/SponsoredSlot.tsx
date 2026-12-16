"use client";

// Storefront sponsored-ad slot. Fetches eligible ads for a placement from
// GET /api/ads/public/serve and renders them by type:
//   BANNER  → linked banner image
//   STORE   → store spotlight card → /store/{vendorId}
//   PRODUCT → sponsored product tiles → /products/{id}
// Clicks are recorded via POST /api/ads/public/click (the backend bills CPC
// wallets server-side); impressions via /api/ads/public/impressions.
// Renders nothing when the placement has no eligible ads.

import * as React from "react";
import Link from "next/link";
import { Megaphone, Store } from "lucide-react";
import { useGetServedAdsQuery, type ServedAd } from "@/features/adsApi";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

function adHref(ad: ServedAd, productId?: string | null): string {
  if (ad.destinationType === "EXTERNAL" && ad.destinationUrl) return ad.destinationUrl;
  if (ad.destinationType === "PRODUCT") return `/products/${ad.destinationId ?? productId ?? ad.products[0]?.id ?? ""}`;
  if (ad.destinationType === "STORE" || ad.type === "STORE") return `/store/${ad.destinationId ?? ad.vendorId}`;
  if (ad.destinationType === "CAMPAIGN_PAGE") return `/campaign/${ad.destinationId ?? ""}`;
  if (ad.type === "PRODUCT") return `/products/${productId ?? ad.products[0]?.id ?? ""}`;
  return ad.destinationUrl ?? "#";
}

/** Stable anonymous viewer key for click dedupe (hour-bucketed server-side).
 *  Not a tracking identifier — a random per-browser-session token. */
function viewerKey() {
  if (typeof window === "undefined") return "anon";
  let k = sessionStorage.getItem("fm_ad_vk");
  if (!k) {
    k = `v${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem("fm_ad_vk", k);
  }
  return k;
}

async function ping(url: string, body: unknown) {
  try {
    await fetch(`${API}${url}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "omit",
    });
  } catch {
    /* analytics must never break the storefront */
  }
}

function SponsoredBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded bg-slate-900/80 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
      <Megaphone className="h-2.5 w-2.5" aria-hidden /> Sponsored
    </span>
  );
}

function BannerAd({ ad }: { ad: ServedAd }) {
  const href = adHref(ad);
  const img = ad.bannerImageMobile || ad.bannerImage;
  const external = ad.destinationType === "EXTERNAL";
  const inner = img ? (
     
    <img src={img} alt={ad.name} className="h-28 w-full rounded-xl object-cover sm:h-36" loading="lazy" />
  ) : (
    <div className="flex h-28 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#EEF3FB] to-[#F5F7FB] text-[13px] font-semibold text-[#1e40af] sm:h-36">
      {ad.name}
    </div>
  );
  const cls = "relative block overflow-hidden rounded-xl";
  const badge = <span className="absolute left-2 top-2 z-10"><SponsoredBadge /></span>;
  return external ? (
    <a href={href} target="_blank" rel="noopener noreferrer sponsored" className={cls} onClick={() => ping("/ads/public/click", { adCampaignId: ad.id, viewerKey: viewerKey() })}>
      {badge}{inner}
    </a>
  ) : (
    <Link href={href} className={cls} onClick={() => ping("/ads/public/click", { adCampaignId: ad.id, viewerKey: viewerKey() })}>
      {badge}{inner}
    </Link>
  );
}

function StoreAdCard({ ad }: { ad: ServedAd }) {
  const href = adHref(ad);
  return (
    <Link
      href={href}
      className="relative flex items-center gap-3 rounded-xl border border-[#E5EAF2] bg-white p-3 transition hover:border-[#C7D2E3]"
      onClick={() => ping("/ads/public/click", { adCampaignId: ad.id, viewerKey: viewerKey() })}
    >
      <span className="absolute right-2 top-2"><SponsoredBadge /></span>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#EEF3FB] text-[#1e40af]">
        <Store className="h-5 w-5" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[13px] font-semibold text-[#0D1B2E]">{ad.storeName || ad.name}</span>
        <span className="block truncate text-[12px] text-[#7A90AB]">Featured store</span>
      </span>
    </Link>
  );
}

function ProductAdTile({ ad, product }: { ad: ServedAd; product: { id: string; name: string; image: string | null } }) {
  const href = adHref(ad, product.id);
  const external = ad.destinationType === "EXTERNAL";
  const inner = (
    <>
      <span className="absolute left-1.5 top-1.5 z-10"><SponsoredBadge /></span>
      <span className="block aspect-square w-full overflow-hidden rounded-lg bg-[#F5F7FB]">
        {product.image ? (
           
          <img src={product.image} alt={product.name} className="h-full w-full object-cover" loading="lazy" />
        ) : null}
      </span>
      <span className="mt-1.5 line-clamp-2 text-[12.5px] font-medium text-[#0D1B2E]">{product.name}</span>
      {ad.storeName && <span className="mt-0.5 block truncate text-[11px] text-[#7A90AB]">{ad.storeName}</span>}
    </>
  );
  const onClick = () => ping("/ads/public/click", { adCampaignId: ad.id, productId: product.id, viewerKey: viewerKey() });
  const cls = "relative block rounded-xl border border-[#F0F4FA] bg-white p-2 transition hover:border-[#C7D2E3]";
  return external ? (
    <a href={href} target="_blank" rel="noopener noreferrer sponsored" className={cls} onClick={onClick}>{inner}</a>
  ) : (
    <Link href={href} className={cls} onClick={onClick}>{inner}</Link>
  );
}

export function SponsoredSlot({ placement, limit = 8, className = "" }: { placement: string; limit?: number; className?: string }) {
  const { data } = useGetServedAdsQuery({ placement, limit });
  const ads = data?.ads ?? [];
  const firedRef = React.useRef<Set<string>>(new Set());

  React.useEffect(() => {
    const fresh = ads.filter((a) => !firedRef.current.has(a.id));
    if (!fresh.length) return;
    fresh.forEach((a) => firedRef.current.add(a.id));
    ping("/ads/public/impressions", {
      items: fresh.map((a) => ({ adCampaignId: a.id, productId: a.type === "PRODUCT" ? a.products[0]?.id : null })),
    });
  }, [ads]);

  if (!ads.length) return null;

  const banners = ads.filter((a) => a.type === "BANNER");
  const stores = ads.filter((a) => a.type === "STORE");
  const productAds = ads.filter((a) => a.type === "PRODUCT");

  return (
    <section aria-label="Sponsored" className={className} data-placement={placement}>
      {banners.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {banners.map((ad) => <BannerAd key={ad.id} ad={ad} />)}
        </div>
      )}
      {stores.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {stores.map((ad) => <StoreAdCard key={ad.id} ad={ad} />)}
        </div>
      )}
      {productAds.length > 0 && (
        <div>
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#94A3B8]">
            <Megaphone className="h-3 w-3" aria-hidden /> Sponsored
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {productAds.flatMap((ad) =>
              ad.products.slice(0, 4).map((p) => <ProductAdTile key={`${ad.id}-${p.id}`} ad={ad} product={p} />),
            )}
          </div>
        </div>
      )}
    </section>
  );
}
