"use client";

// /admin-dashboard/products/recommendations — Product → Product Recommendations.
//
// Admin-controlled recommendation configuration for three independent
// surfaces: the single-product page, the cart page and the checkout page.
// For each page the admin picks which sources are enabled, their priority
// order (drag or arrows), the section heading and the maximum product count.
// Saved through PUT /products/admin/recommendations-config
// (platform_settings); the storefront resolves the merged list via
// GET /products/recommendations.
//
// Source availability is context-bound and mirrors the backend contract:
//   product page — related/similar (need the viewed product) + global sources
//   cart page    — global sources + recentlyViewed (cart is sign-in only)
//   checkout page— same sources as cart (checkout is sign-in only)

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  Loader2,
  Save,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { SettingsPageHeader } from "@/components/admin/settings-hub/SettingsPageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { HeaderSkeleton, PageSkeleton, Sk } from "@/components/admin/ui/AdminSkeletons";
import { usePermissions } from "@/hooks/usePermissions";
import {
  useGetRecommendationConfigQuery,
  useUpdateRecommendationConfigMutation,
  type RecommendationPage,
  type RecommendationPageConfig,
  type RecommendationSettings,
  type RecommendationSource,
} from "@/features/recommendationApi";

const SOURCE_META: Record<RecommendationSource, { label: string; hint: string }> = {
  related: { label: "Related Products", hint: "Same category or brand as the viewed product" },
  similar: { label: "Similar Products", hint: "Related items ranked by popularity" },
  featured: { label: "Featured Products", hint: "Products flagged as featured" },
  newArrivals: { label: "New Arrivals", hint: "Recently added products" },
  trending: { label: "Trending Products", hint: "Weighted views, sales and wishlist activity" },
  bestSelling: { label: "Best Selling", hint: "Highest sales count" },
  flashSale: { label: "Flash Sale", hint: "Products in an active flash sale" },
  discounted: { label: "Discounted Products", hint: "Products with the largest discounts" },
  recentlyViewed: { label: "Recently Viewed", hint: "Products the shopper viewed recently (signed-in users)" },
};

const TABS: { id: RecommendationPage; label: string; description: string }[] = [
  {
    id: "product",
    label: "Single Product Page",
    description: "Shown under the reviews on every product details page. Related and Similar use the product being viewed.",
  },
  {
    id: "cart",
    label: "Cart Page",
    description: "Shown below the cart for signed-in shoppers. Products already in the cart are never recommended.",
  },
  {
    id: "checkout",
    label: "Checkout Page",
    description: "Shown below the order summary on checkout. Cart items are never recommended and nothing is added automatically.",
  },
];

const PAGE_LABEL: Record<RecommendationPage, string> = {
  product: "product",
  cart: "cart",
  checkout: "checkout",
};

export default function ProductRecommendationsPage() {
  const { me, isLoading: permissionsLoading, can } = usePermissions();
  const allowed = can("productManagement");

  const configQuery = useGetRecommendationConfigQuery(undefined, { skip: !allowed });
  const [updateConfig, { isLoading: saving }] = useUpdateRecommendationConfigMutation();

  const [tab, setTab] = useState<RecommendationPage>("product");
  const [draft, setDraft] = useState<RecommendationSettings | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  useEffect(() => {
    if (configQuery.data && draft === null) setDraft(configQuery.data);
  }, [configQuery.data, draft]);

  const pageConfig = draft?.[tab] ?? null;
  const dirty = useMemo(
    () => draft !== null && JSON.stringify(draft) !== JSON.stringify(configQuery.data ?? null),
    [draft, configQuery.data],
  );

  if (permissionsLoading || (allowed && configQuery.isLoading)) {
    return (
      <PageSkeleton>
        <HeaderSkeleton actions={2} />
        <Sk className="h-10 w-72 rounded-lg" />
        <Sk className="h-96 rounded-xl" />
      </PageSkeleton>
    );
  }

  if (!me || !allowed) {
    return (
      <div className="m-6 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-6">
        <ShieldAlert className="h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
        <div>
          <p className="font-semibold text-red-700">Access denied</p>
          <p className="mt-1 text-sm text-red-600">
            You need the product management permission to configure recommendations.
          </p>
        </div>
      </div>
    );
  }

  const patchPage = (page: RecommendationPage, patch: Partial<RecommendationPageConfig>) =>
    setDraft((d) => (d ? { ...d, [page]: { ...d[page], ...patch } } : d));

  const moveSource = (from: number, to: number) => {
    if (!pageConfig) return;
    const sources = [...pageConfig.sources];
    const [item] = sources.splice(from, 1);
    sources.splice(to, 0, item);
    patchPage(tab, { sources });
  };

  const save = async () => {
    if (!draft) return;
    try {
      const saved = await updateConfig(draft).unwrap();
      setDraft(saved); // adopt the server-normalized config so "dirty" clears
      toast.success("Recommendation settings saved");
    } catch (e: any) {
      toast.error(e?.data?.message || "Could not save recommendation settings");
    }
  };

  return (
    <div className="space-y-5 p-4 md:p-6">
      <SettingsPageHeader title="Product Recommendations" />

      <header className="flex flex-col gap-1">
        <h1 className="flex items-center gap-2 text-xl font-semibold text-slate-900">
          <Sparkles className="h-5 w-5 text-primary" aria-hidden="true" />
          Product Recommendations
        </h1>
        <p className="max-w-3xl text-sm text-slate-500">
          Choose which product sources feed the recommendation strips on the product, cart and checkout pages,
          set their priority order, and cap how many products are shown. Sources are merged in order with
          duplicates removed — the cart never recommends items already in it.
        </p>
      </header>

      {/* page tabs */}
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Recommendation page">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex min-h-[36px] items-center rounded-lg border px-3.5 text-[13px] font-semibold transition-colors ${
              tab === t.id
                ? "border-primary bg-primary-tint text-primary"
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <p className="-mt-3 text-xs text-slate-500">{TABS.find((t) => t.id === tab)?.description}</p>

      {pageConfig && draft && (
        <>
          {/* section settings */}
          <section className="rounded-xl border border-slate-200 bg-white p-4" aria-label="Section settings">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <div className="flex items-center gap-2.5">
                <Switch
                  id={`rec-enabled-${tab}`}
                  checked={pageConfig.enabled}
                  onCheckedChange={(enabled) => patchPage(tab, { enabled })}
                />
                <Label htmlFor={`rec-enabled-${tab}`} className="text-[13px] font-semibold text-slate-800">
                  Show recommendations on the {PAGE_LABEL[tab]} page
                </Label>
              </div>
              <div className="flex min-w-[220px] flex-1 items-center gap-2">
                <Label htmlFor={`rec-heading-${tab}`} className="shrink-0 text-xs font-medium text-slate-500">
                  Heading
                </Label>
                <Input
                  id={`rec-heading-${tab}`}
                  value={pageConfig.heading ?? ""}
                  onChange={(e) => patchPage(tab, { heading: e.target.value })}
                  placeholder="You may also like"
                  className="h-9 text-[13px]"
                />
              </div>
              <div className="flex items-center gap-2">
                <Label htmlFor={`rec-max-${tab}`} className="text-xs font-medium text-slate-500">
                  Max products
                </Label>
                <Input
                  id={`rec-max-${tab}`}
                  type="number"
                  min={1}
                  max={48}
                  value={pageConfig.maxItems}
                  onChange={(e) => {
                    const n = parseInt(e.target.value, 10);
                    if (Number.isInteger(n)) patchPage(tab, { maxItems: Math.min(48, Math.max(1, n)) });
                  }}
                  className="h-9 w-20 text-[13px]"
                />
              </div>
            </div>
          </section>

          {/* source priority */}
          <section className="rounded-xl border border-slate-200 bg-white" aria-label="Recommendation sources">
            <header className="border-b border-slate-100 px-4 py-3">
              <h2 className="text-[13px] font-semibold text-slate-900">Sources &amp; priority</h2>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Drag to reorder, or use the arrows. Products are filled top-down; later sources only add what
                earlier ones did not.
              </p>
            </header>
            <ul className="divide-y divide-slate-100">
              {pageConfig.sources.map((source, index) => {
                const meta = SOURCE_META[source.key];
                const isDragging = dragIndex === index;
                const isOver = overIndex === index && dragIndex !== null && dragIndex !== index;
                return (
                  <li
                    key={source.key}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = "move";
                      setDragIndex(index);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                      setOverIndex(index);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragIndex !== null && overIndex !== null && dragIndex !== overIndex) {
                        moveSource(dragIndex, overIndex);
                      }
                      setDragIndex(null);
                      setOverIndex(null);
                    }}
                    onDragEnd={() => {
                      setDragIndex(null);
                      setOverIndex(null);
                    }}
                    className={`flex items-center gap-3 px-4 py-2.5 transition-colors ${
                      isDragging ? "opacity-50" : ""
                    } ${isOver ? "bg-primary-tint/60" : ""}`}
                  >
                    <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-slate-300" aria-hidden="true" />
                    <span className="w-5 shrink-0 text-center text-[12px] font-semibold text-slate-400">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-slate-800">{meta.label}</p>
                      <p className="truncate text-[11px] text-slate-500">{meta.hint}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        disabled={index === 0}
                        onClick={() => moveSource(index, index - 1)}
                        aria-label={`Move ${meta.label} up`}
                      >
                        <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        disabled={index === pageConfig.sources.length - 1}
                        onClick={() => moveSource(index, index + 1)}
                        aria-label={`Move ${meta.label} down`}
                      >
                        <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Switch
                        checked={source.enabled}
                        onCheckedChange={(enabled) =>
                          patchPage(tab, {
                            sources: pageConfig.sources.map((s) => (s.key === source.key ? { ...s, enabled } : s)),
                          })
                        }
                        aria-label={`Enable ${meta.label}`}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* save bar */}
          <div className="sticky bottom-0 -mx-4 flex items-center justify-between gap-3 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
            <p className="text-xs text-slate-500">
              {dirty ? "Unsaved changes" : "All changes are saved"}
            </p>
            <Button
              size="sm"
              className="bg-primary hover:bg-primary-hover"
              disabled={saving || !dirty}
              onClick={save}
            >
              {saving ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Save className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />}
              Save changes
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
