"use client";

// Campaign page-block builder — /admin-dashboard/campaigns/[id]
// Visual language matches the Theme & Layout → Design Editor (DesignStudio):
// slate surfaces, 1px slate-200 borders, rounded-md/lg/xl, primary/primary-tint
// theme tokens, compact h-8/h-9 controls and dot-status pills.
// All mutations, dirty/save behaviour and reorder logic are unchanged.

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  useGetCampaignByIdQuery,
  useUpdateCampaignMutation,
  usePublishCampaignMutation,
  useUnpublishCampaignMutation,
  useAddComponentMutation,
  useUpdateComponentMutation,
  useDeleteComponentMutation,
  useReorderComponentsMutation,
  useSetComponentProductsMutation,
  useUploadCampaignImageMutation,
  type ComponentType,
  type CampaignComponent,
} from "@/features/campaignPageApi";
import { useGetAllProductsQuery } from "@/features/productapi/adminProductApi";
import { buildCampaignUpdate, campaignToForm, toDateTimeLocal, validateCampaignForm } from "@/lib/campaign/campaign-editor";
import { Input } from "@/components/ui/input";
import { Sk } from "@/components/admin/ui/AdminSkeletons";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import SmartLinkingPanel from "@/components/admin/theme-manager/SmartLinkingPanel";
import CampaignClient from "@/app/campaign/[slug]/CampaignClient";
import {
  ArrowLeft,
  Image as ImageIcon,
  Grid3x3,
  Timer,
  Ticket,
  LayoutGrid,
  ChevronUp,
  ChevronDown,
  Trash2,
  Plus,
  Eye,
  EyeOff,
  Upload,
  Search,
  Check,
  Link2,
  Loader2,
  Monitor,
  Smartphone,
  Tablet,
  X,
} from "lucide-react";

const CARD = "rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]";
const BTN_PRIMARY =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-primary bg-primary px-3 text-[12px] font-semibold text-white transition-colors hover:border-primary-hover hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-50";
const BTN_SECONDARY =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-[12px] font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 disabled:cursor-not-allowed disabled:opacity-50";
const ICON_BTN =
  "grid h-7 w-7 place-items-center rounded-md border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40";
const LABEL = "mb-1 block text-[11px] font-semibold text-slate-500";

const COMPONENT_TYPES: { type: ComponentType; label: string; icon: React.ReactNode; hint: string }[] = [
  { type: "BANNER", label: "Banner", icon: <ImageIcon size={15} />, hint: "Full-width image block" },
  { type: "PRODUCT_GRID", label: "Product Grid", icon: <Grid3x3 size={15} />, hint: "Curated products in a grid" },
  { type: "PRODUCT_CAROUSEL", label: "Product Carousel", icon: <Grid3x3 size={15} />, hint: "Scrollable product row" },
  { type: "FEATURED_PRODUCTS", label: "Featured Products", icon: <Grid3x3 size={15} />, hint: "Highlighted product picks" },
  { type: "COUNTDOWN_TIMER", label: "Countdown Timer", icon: <Timer size={15} />, hint: "Flash-sale style countdown" },
  { type: "VOUCHER_PROMOTION", label: "Voucher Promo", icon: <Ticket size={15} />, hint: "Coupon/voucher banner" },
  { type: "CATEGORY_GRID", label: "Category Grid", icon: <LayoutGrid size={15} />, hint: "Category shortcuts" },
];

const PRODUCT_TYPES: ComponentType[] = ["PRODUCT_GRID", "PRODUCT_CAROUSEL", "FEATURED_PRODUCTS"];
const BANNER_TYPES: ComponentType[] = ["BANNER", "STORE_BANNER"];

function typeMeta(type: ComponentType) {
  return COMPONENT_TYPES.find((t) => t.type === type) ?? { label: type, icon: <LayoutGrid size={15} />, hint: "" };
}

/* ─────────────────────────── Product Picker Modal ─────────────────────────── */

function ProductPickerModal({
  initialSelected,
  onClose,
  onSave,
}: {
  initialSelected: string[];
  onClose: () => void;
  onSave: (ids: string[]) => void;
}) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>(initialSelected);
  const { data, isFetching } = useGetAllProductsQuery({
    search: search || undefined,
    approvalStatus: "ACTIVE",
    limit: 30,
  });
  const products = data?.items ?? [];

  const toggle = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[85vh] max-w-2xl flex-col">
        <DialogHeader>
          <DialogTitle className="text-[15px]">Select products</DialogTitle>
          <DialogDescription>{selected.length} selected</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search products…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 rounded-md border-slate-200 pl-8 text-[12.5px]"
          />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {isFetching ? (
            <div className="flex justify-center py-10">
              <Loader2 size={20} className="animate-spin text-primary" />
            </div>
          ) : products.length === 0 ? (
            <p className="py-10 text-center text-[12px] text-slate-400">No products found</p>
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
              {products.map((p) => {
                const active = selected.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => toggle(p.id)}
                    aria-pressed={active}
                    className={`relative rounded-lg border p-1.5 text-left transition-colors ${
                      active ? "border-primary bg-primary-tint" : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    {active && (
                      <span className="absolute right-1.5 top-1.5 grid h-[18px] w-[18px] place-items-center rounded-full bg-primary text-white">
                        <Check size={11} />
                      </span>
                    )}
                    <div className="mb-1.5 aspect-square w-full overflow-hidden rounded-md bg-slate-100">
                      {p.images?.[0]?.url && (
                        <img src={p.images[0].url} alt={p.name} className="h-full w-full object-cover" />
                      )}
                    </div>
                    <div className="line-clamp-2 text-[11px] font-semibold leading-snug text-slate-800">{p.name}</div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <DialogFooter>
          <button type="button" onClick={onClose} className={BTN_SECONDARY}>
            Cancel
          </button>
          <button type="button" onClick={() => onSave(selected)} className={BTN_PRIMARY}>
            Save selection ({selected.length})
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ─────────────────────────── Component Card ─────────────────────────── */

function ComponentCard({
  component,
  campaignId,
  isFirst,
  isLast,
  onMove,
}: {
  component: CampaignComponent;
  campaignId: string;
  isFirst: boolean;
  isLast: boolean;
  onMove: (dir: "up" | "down") => void;
}) {
  const [updateComponent] = useUpdateComponentMutation();
  const [deleteComponent] = useDeleteComponentMutation();
  const [setProducts] = useSetComponentProductsMutation();
  const [uploadImage, { isLoading: uploading }] = useUploadCampaignImageMutation();

  const [expanded, setExpanded] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [local, setLocal] = useState({
    title: component.config?.title ?? "",
    bannerImage: component.config?.bannerImage ?? "",
    bannerLink: component.config?.bannerLink ?? "",
    bannerBackgroundColor: component.config?.bannerBackgroundColor ?? "#F0F4FA",
    productsPerRow: component.config?.productsPerRow ?? 4,
    countdownEndDate: component.config?.countdownEndDate
      ? toDateTimeLocal(component.config.countdownEndDate) // local time, like the input
      : "",
    showProductPrice: component.config?.showProductPrice ?? true,
    showProductRating: component.config?.showProductRating ?? true,
  });

  const meta = typeMeta(component.type);
  const isProductType = PRODUCT_TYPES.includes(component.type);
  const isBannerType = BANNER_TYPES.includes(component.type);
  const isCountdown = component.type === "COUNTDOWN_TIMER";

  const saveConfig = async () => {
    try {
      await updateComponent({
        componentId: component.id,
        campaignId,
        config: {
          title: local.title || undefined,
          bannerImage: local.bannerImage || undefined,
          bannerLink: local.bannerLink || undefined,
          bannerBackgroundColor: local.bannerBackgroundColor || undefined,
          productsPerRow: isProductType ? Number(local.productsPerRow) : undefined,
          countdownEndDate: isCountdown && local.countdownEndDate ? new Date(local.countdownEndDate).toISOString() : undefined,
          showProductPrice: local.showProductPrice,
          showProductRating: local.showProductRating,
        },
      }).unwrap();
      toast.success("Block updated");
    } catch {
      toast.error("Failed to save block");
    }
  };

  const toggleVisible = async () => {
    try {
      await updateComponent({ componentId: component.id, campaignId, isVisible: !component.isVisible }).unwrap();
    } catch {
      toast.error("Failed to toggle visibility");
    }
  };

  const handleImageUpload = async (file: File) => {
    try {
      const res = await uploadImage(file).unwrap();
      setLocal((p) => ({ ...p, bannerImage: res.url }));
    } catch {
      toast.error("Image upload failed");
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      {/* Header row */}
      <div
        className="flex cursor-pointer items-center gap-2.5 bg-slate-50/70 px-3.5 py-2.5"
        onClick={() => setExpanded((e) => !e)}
        aria-expanded={expanded}
      >
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-primary-tint text-primary">
          {meta.icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[12.5px] font-semibold text-slate-900">
            {component.config?.title || meta.label}
          </div>
          <div className="text-[10.5px] text-slate-400">
            {meta.label}
            {isProductType && ` · ${component.products.length} products`}
          </div>
        </div>

        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button type="button" onClick={() => !isFirst && onMove("up")} disabled={isFirst} className={ICON_BTN} aria-label="Move block up">
            <ChevronUp size={13} />
          </button>
          <button type="button" onClick={() => !isLast && onMove("down")} disabled={isLast} className={ICON_BTN} aria-label="Move block down">
            <ChevronDown size={13} />
          </button>
          <button type="button" onClick={toggleVisible} className={ICON_BTN} title={component.isVisible ? "Hide" : "Show"} aria-label={component.isVisible ? "Hide block" : "Show block"}>
            {component.isVisible ? <Eye size={13} /> : <EyeOff size={13} className="text-slate-300" />}
          </button>
          <button
            type="button"
            onClick={async () => {
              try {
                await deleteComponent({ componentId: component.id, campaignId }).unwrap();
                toast.success("Block removed");
              } catch {
                toast.error("Failed to remove block");
              }
            }}
            className={`${ICON_BTN} text-red-600 hover:bg-red-50 hover:text-red-700`}
            aria-label="Delete block"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      {/* Config body */}
      {expanded && (
        <div className="flex flex-col gap-3 border-t border-slate-100 p-4">
          <div>
            <label className={LABEL}>Block title (optional heading)</label>
            <Input
              value={local.title}
              onChange={(e) => setLocal((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g. T-Shirt Fest"
              className="h-9 rounded-md border-slate-200 text-[12.5px]"
            />
          </div>

          {(isBannerType || isCountdown) && (
            <>
              <div>
                <label className={LABEL}>Banner image</label>
                <div className="flex items-center gap-2.5">
                  {local.bannerImage && (
                    <img src={local.bannerImage} alt="" className="h-14 w-24 rounded-md border border-slate-200 object-cover" />
                  )}
                  <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-primary-tint px-2.5 text-[11.5px] font-semibold text-primary transition-colors hover:bg-primary-tint/70">
                    {uploading ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
                    {local.bannerImage ? "Replace" : "Upload"}
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0])} />
                  </label>
                </div>
              </div>
              <div>
                <label className={LABEL}>Banner link</label>
                <div className="flex items-center gap-2">
                  <Input
                    value={local.bannerLink}
                    onChange={(e) => setLocal((p) => ({ ...p, bannerLink: e.target.value }))}
                    placeholder="/category/electronics"
                    className="h-9 min-w-0 flex-1 rounded-md border-slate-200 text-[12.5px]"
                  />
                  <button
                    type="button"
                    onClick={() => setLinkOpen(true)}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-[11.5px] font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50"
                  >
                    <Link2 size={12} /> Pick link
                  </button>
                </div>
              </div>
            </>
          )}

          {isCountdown && (
            <div>
              <label className={LABEL}>Countdown ends at</label>
              <Input
                type="datetime-local"
                value={local.countdownEndDate}
                onChange={(e) => setLocal((p) => ({ ...p, countdownEndDate: e.target.value }))}
                className="h-9 rounded-md border-slate-200 text-[12.5px]"
              />
            </div>
          )}

          {isProductType && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={LABEL}>Products per row</label>
                  <Input
                    type="number"
                    min={2}
                    max={6}
                    value={local.productsPerRow}
                    onChange={(e) => setLocal((p) => ({ ...p, productsPerRow: Number(e.target.value) }))}
                    className="h-9 rounded-md border-slate-200 text-[12.5px]"
                  />
                </div>
                <div className="flex flex-col justify-end gap-1.5">
                  <label className="flex items-center gap-2 text-[11.5px] font-medium text-slate-600">
                    <input type="checkbox" checked={local.showProductPrice} onChange={(e) => setLocal((p) => ({ ...p, showProductPrice: e.target.checked }))} className="h-3.5 w-3.5 accent-primary" />
                    Show price
                  </label>
                  <label className="flex items-center gap-2 text-[11.5px] font-medium text-slate-600">
                    <input type="checkbox" checked={local.showProductRating} onChange={(e) => setLocal((p) => ({ ...p, showProductRating: e.target.checked }))} className="h-3.5 w-3.5 accent-primary" />
                    Show rating
                  </label>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowPicker(true)}
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-slate-300 bg-slate-50 text-[12px] font-semibold text-primary transition-colors hover:border-primary/50 hover:bg-primary-tint/50"
              >
                <Plus size={13} /> Manage products ({component.products.length} selected)
              </button>
            </>
          )}

          <button type="button" onClick={saveConfig} className={`${BTN_PRIMARY} w-full`}>
            Save block
          </button>
        </div>
      )}

      {linkOpen && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Smart linking">
          <div className="absolute inset-0 bg-slate-900/30" onClick={() => setLinkOpen(false)} aria-hidden="true" />
          <div className="absolute inset-y-0 right-0 flex w-full max-w-[400px] flex-col border-l border-slate-200 bg-slate-50 shadow-2xl">
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              <SmartLinkingPanel
                mode="field"
                targets={[
                  {
                    id: "banner-link",
                    label: "Banner link",
                    currentLabel: local.bannerLink || undefined,
                    currentHref: local.bannerLink || null,
                  },
                ]}
                activeTargetId="banner-link"
                onApplyToTarget={(dest) => setLocal((p) => ({ ...p, bannerLink: dest.href }))}
                onClose={() => setLinkOpen(false)}
              />
            </div>
          </div>
        </div>
      )}

      {showPicker && (
        <ProductPickerModal
          initialSelected={component.products.map((p) => p.product.id)}
          onClose={() => setShowPicker(false)}
          onSave={async (ids) => {
            try {
              await setProducts({ componentId: component.id, campaignId, productIds: ids }).unwrap();
              toast.success("Products updated");
            } catch {
              toast.error("Failed to update products");
            } finally {
              setShowPicker(false);
            }
          }}
        />
      )}
    </div>
  );
}

/* ─────────────────────── In-page storefront preview ─────────────────────── */

type PreviewDevice = "desktop" | "tablet" | "mobile";

const PREVIEW_WIDTHS: Record<PreviewDevice, number> = { desktop: 1440, tablet: 768, mobile: 390 };
const PREVIEW_DEVICES: { id: PreviewDevice; label: string; Icon: React.ComponentType<{ size?: number; className?: string }> }[] = [
  { id: "desktop", label: "Desktop", Icon: Monitor },
  { id: "tablet", label: "Tablet", Icon: Tablet },
  { id: "mobile", label: "Mobile", Icon: Smartphone },
];

/**
 * In-editor preview of the campaign storefront. Reuses the real renderer
 * (app/campaign/[slug]/CampaignClient → the same public campaign API the
 * storefront page uses), so what admins see is exactly what shoppers get.
 */
function CampaignPreviewModal({ slug, onClose }: { slug: string; onClose: () => void }) {
  const [device, setDevice] = useState<PreviewDevice>("desktop");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Campaign preview">
      <div className="absolute inset-0 bg-slate-900/50" onClick={onClose} aria-hidden="true" />
      <div className="absolute inset-0 flex flex-col bg-white sm:inset-3 sm:rounded-xl sm:border sm:border-slate-200 sm:shadow-2xl">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-3 py-2">
          <div className="mr-auto flex min-w-0 items-center gap-2">
            <h3 className="text-[13px] font-semibold text-slate-900">Campaign preview</h3>
            <span className="hidden truncate text-[10.5px] text-slate-400 sm:inline">/campaign/{slug} · saved version</span>
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5" role="group" aria-label="Preview device">
            {PREVIEW_DEVICES.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setDevice(id)}
                aria-pressed={device === id}
                className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[11.5px] font-semibold transition-colors ${
                  device === id ? "bg-white text-primary shadow-[0_1px_2px_rgba(15,23,42,0.08)]" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Icon size={13} /> {label}
              </button>
            ))}
          </div>
          <a
            href={`/campaign/${slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-[11.5px] font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            Open ↗
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-[11.5px] font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            <X size={13} /> Close
          </button>
        </div>

        {/* Viewport — scrolls horizontally when the device width exceeds the modal */}
        <div className="min-h-0 flex-1 overflow-auto overscroll-contain bg-slate-100">
          <div style={{ width: PREVIEW_WIDTHS[device], margin: "0 auto", minHeight: "100%" }} className="bg-[#F8FAFC]">
            <CampaignClient slug={slug} />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────── Main Page ─────────────────────────── */

export default function CampaignBuilderPage() {
  const params = useParams();
  const router = useRouter();
  const campaignId = params.id as string;

  const { data: campaign, isLoading } = useGetCampaignByIdQuery(campaignId);
  const [updateCampaign] = useUpdateCampaignMutation();
  const [publish] = usePublishCampaignMutation();
  const [unpublish] = useUnpublishCampaignMutation();
  const [addComponent] = useAddComponentMutation();
  const [reorder] = useReorderComponentsMutation();
  const [uploadImage, { isLoading: uploadingHero }] = useUploadCampaignImageMutation();

  const [meta, setMeta] = useState({ title: "", heroTitle: "", heroSubtitle: "", heroImage: "", startDate: "", endDate: "" });
  const [showTypePicker, setShowTypePicker] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    // Local-time datetime-local values (the old UTC slice shifted the window on every save).
    if (campaign) setMeta(campaignToForm(campaign));
  }, [campaign]);

  if (isLoading || !campaign) {
    return (
      <div className="min-h-full bg-slate-50 px-3 py-4 sm:px-4" aria-busy="true" aria-label="Loading campaign">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3">
          <div className={`${CARD} flex flex-wrap items-center gap-3 px-4 py-3`}>
            <Sk className="h-8 w-8 rounded-md" />
            <div className="min-w-0 flex-1">
              <Sk className="h-4 w-48" />
              <Sk soft className="mt-1.5 h-2.5 w-72 max-w-full" />
            </div>
            <Sk className="h-8 w-28 rounded-md" />
          </div>
          <div className="grid gap-3 lg:grid-cols-3">
            <div className={`${CARD} p-4 lg:col-span-2`}>
              <Sk className="h-3 w-28" />
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="space-y-1.5">
                    <Sk soft className="h-2.5 w-20" />
                    <Sk className="h-9 w-full rounded-md" />
                  </div>
                ))}
              </div>
            </div>
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className={`${CARD} flex items-center gap-2.5 px-3.5 py-2.5`}>
                <Sk soft className="h-8 w-8 rounded-md" />
                <div className="flex-1 space-y-1.5">
                  <Sk className="h-3 w-40" />
                  <Sk soft className="h-2.5 w-56 max-w-full" />
                </div>
                <Sk className="h-7 w-16 rounded-md" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const components = [...(campaign.components ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);
  const isLive = campaign.status === "PUBLISHED";

  const saveMeta = async () => {
    const errors = validateCampaignForm(meta);
    const firstError = Object.values(errors)[0];
    if (firstError) {
      toast.error(firstError);
      return;
    }
    // Only changed fields; a cleared optional field is sent as null.
    const changes = buildCampaignUpdate(meta, campaign);
    if (Object.keys(changes).length === 0) {
      toast.info("No changes to save");
      return;
    }
    try {
      await updateCampaign({ id: campaignId, ...changes }).unwrap();
      toast.success("Campaign saved");
    } catch {
      toast.error("Failed to save campaign");
    }
  };

  const handleHeroUpload = async (file: File) => {
    try {
      const res = await uploadImage(file).unwrap();
      setMeta((p) => ({ ...p, heroImage: res.url }));
    } catch {
      toast.error("Image upload failed");
    }
  };

  const handleAddComponent = async (type: ComponentType) => {
    try {
      await addComponent({ campaignId, type, sortOrder: components.length }).unwrap();
      toast.success("Block added");
    } catch {
      toast.error("Failed to add block");
    } finally {
      setShowTypePicker(false);
    }
  };

  const moveComponent = async (index: number, dir: "up" | "down") => {
    const newOrder = [...components];
    const swapWith = dir === "up" ? index - 1 : index + 1;
    if (swapWith < 0 || swapWith >= newOrder.length) return;
    [newOrder[index], newOrder[swapWith]] = [newOrder[swapWith], newOrder[index]];
    try {
      await reorder({ campaignId, orderedIds: newOrder.map((c) => c.id) }).unwrap();
    } catch {
      toast.error("Failed to reorder");
    }
  };

  const togglePublish = async () => {
    try {
      if (isLive) {
        await unpublish(campaignId).unwrap();
        toast.success("Moved back to draft");
      } else {
        await publish(campaignId).unwrap();
        toast.success("Campaign is now live");
      }
    } catch {
      toast.error("Failed to update status");
    }
  };

  return (
    <div className="min-h-full bg-slate-50 px-3 py-4 sm:px-4">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-3">
        {/* Top bar — compact workspace header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => router.push("/admin-dashboard/campaigns")}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-[12px] font-semibold text-slate-600 transition-colors hover:bg-slate-50"
          >
            <ArrowLeft size={13} /> All campaigns
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-[11.5px] font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50"
            >
              <Eye size={13} /> Preview
            </button>
            <button
              type="button"
              onClick={togglePublish}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-[12px] font-semibold transition-colors ${
                isLive
                  ? "border-[#A7E3C7] bg-[#E9F8F0] text-[#12805A] hover:bg-emerald-50"
                  : "border-primary bg-primary text-white hover:border-primary-hover hover:bg-primary-hover"
              }`}
            >
              {isLive ? "Live — unpublish" : "Publish campaign"}
            </button>
          </div>
        </div>

        {/* Campaign meta */}
        <div className={`${CARD} p-4`}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-[13px] font-semibold text-slate-900">Campaign details</h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold leading-4 ${
                  isLive ? "border-[#A7E3C7] bg-[#E9F8F0] text-[#12805A]" : "border-slate-200 bg-slate-50 text-slate-500"
                }`}
              >
                <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${isLive ? "bg-[#16A36A]" : "bg-slate-400"}`} />
                {isLive ? "Live" : "Draft"}
              </span>
            </div>
            <button type="button" onClick={saveMeta} className={BTN_PRIMARY}>
              Save details
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={LABEL}>Campaign title</label>
              <Input value={meta.title} onChange={(e) => setMeta((p) => ({ ...p, title: e.target.value }))} className="h-9 rounded-md border-slate-200 text-[12.5px]" />
            </div>
            <div>
              <label className={LABEL}>Hero headline</label>
              <Input value={meta.heroTitle} onChange={(e) => setMeta((p) => ({ ...p, heroTitle: e.target.value }))} placeholder="Big text over the hero banner" className="h-9 rounded-md border-slate-200 text-[12.5px]" />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL}>Hero subtitle</label>
              <Input value={meta.heroSubtitle} onChange={(e) => setMeta((p) => ({ ...p, heroSubtitle: e.target.value }))} className="h-9 rounded-md border-slate-200 text-[12.5px]" />
            </div>
            <div>
              <label className={LABEL}>Starts</label>
              <Input type="datetime-local" value={meta.startDate} onChange={(e) => setMeta((p) => ({ ...p, startDate: e.target.value }))} className="h-9 rounded-md border-slate-200 text-[12.5px]" />
            </div>
            <div>
              <label className={LABEL}>Ends</label>
              <Input type="datetime-local" value={meta.endDate} onChange={(e) => setMeta((p) => ({ ...p, endDate: e.target.value }))} className="h-9 rounded-md border-slate-200 text-[12.5px]" />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL}>Hero banner image</label>
              <div className="flex items-center gap-2.5">
                {meta.heroImage && (
                  <img src={meta.heroImage} alt="" className="h-14 w-24 rounded-md border border-slate-200 object-cover" />
                )}
                <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-primary-tint px-2.5 text-[11.5px] font-semibold text-primary transition-colors hover:bg-primary-tint/70">
                  {uploadingHero ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
                  {meta.heroImage ? "Replace" : "Upload"}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleHeroUpload(e.target.files[0])} />
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Page blocks */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="text-[13px] font-semibold text-slate-900">Page blocks</h3>
              <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold tabular-nums text-slate-500">
                {components.length}
              </span>
            </div>
            <button type="button" onClick={() => setShowTypePicker(true)} className={`${BTN_PRIMARY} h-8`}>
              <Plus size={13} /> Add block
            </button>
          </div>

          {components.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white/60 px-4 py-10 text-center">
              <LayoutGrid size={22} className="mx-auto mb-2 text-slate-300" />
              <p className="text-[12px] text-slate-400">No blocks yet — add a banner or product grid to get started</p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {components.map((c, i) => (
                <ComponentCard
                  key={c.id}
                  component={c}
                  campaignId={campaignId}
                  isFirst={i === 0}
                  isLast={i === components.length - 1}
                  onMove={(dir) => moveComponent(i, dir)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {previewOpen && <CampaignPreviewModal slug={campaign.slug} onClose={() => setPreviewOpen(false)} />}

      {/* Type picker */}
      <Dialog open={showTypePicker} onOpenChange={(o) => !o && setShowTypePicker(false)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-[15px]">Add a block</DialogTitle>
            <DialogDescription>Choose the block type to append to this campaign page.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {COMPONENT_TYPES.map((t) => (
              <button
                key={t.type}
                type="button"
                onClick={() => handleAddComponent(t.type)}
                className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white p-2.5 text-left transition-colors hover:border-primary/40 hover:bg-primary-tint/40"
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-primary-tint text-primary">
                  {t.icon}
                </span>
                <span className="min-w-0">
                  <span className="block text-[12px] font-semibold text-slate-900">{t.label}</span>
                  <span className="block truncate text-[10.5px] text-slate-400">{t.hint}</span>
                </span>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
