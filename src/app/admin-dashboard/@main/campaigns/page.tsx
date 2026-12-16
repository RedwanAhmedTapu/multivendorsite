"use client";

// Campaign Pages — list + editor.
//
// Left: every campaign (search, status filter, live/draft counts). Right: the
// selected campaign's editor, built from the shared ProductForm primitives
// (components/ui/section-card + section-buttons) so it reads like the rest of
// the dashboard. Only actions the backend supports are offered:
//   create (title)            POST   /api/campaigns
//   edit details / hero / dates PUT  /api/campaigns/:id   (changed fields only)
//   hero image upload         POST   /api/campaigns/upload-image
//   publish / unpublish       POST   /api/campaigns/:id/(un)publish
//   delete                    DELETE /api/campaigns/:id
//   page blocks & products → the block builder at /admin-dashboard/campaigns/[id]
// Form logic lives in lib/campaign/campaign-editor.ts (unit tested).

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  useGetCampaignByIdQuery,
  useCreateCampaignMutation,
  useUpdateCampaignMutation,
  useDeleteCampaignMutation,
  usePublishCampaignMutation,
  useUnpublishCampaignMutation,
  useUploadCampaignImageMutation,
  type CampaignPage,
} from "@/features/campaignPageApi";
import {
  buildCampaignUpdate,
  campaignToForm,
  campaignWindow,
  fromDateTimeLocal,
  validateCampaignForm,
  type CampaignFormErrors,
  type CampaignFormState,
} from "@/lib/campaign/campaign-editor";
import { SectionCard, FieldLabel, FieldError } from "@/components/ui/section-card";
import { GradientButton, OutlineButton, SmallOutlineButton } from "@/components/ui/section-buttons";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DataPagination } from "@/components/ui/data-pagination";
import { usePermissions } from "@/hooks/usePermissions";
import { CampaignProgrammeTabs } from "@/components/marketing/admin/CampaignProgrammeTabs";
import {
  useListMarketingCampaignPagesQuery,
  type CampaignPageSummary,
  type CampaignPageStats,
} from "@/features/marketingAdminApi";
import { StaffCampaignsView } from "@/components/marketing/admin/StaffCampaignsView";
import { CampaignCard, CampaignStatusBadge as StatusBadge, CAMPAIGN_WINDOW_META as WINDOW_META } from "@/components/marketing/admin/CampaignCard";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CalendarClock,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  Loader2,
  Megaphone,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Type,
  Upload,
  X,
} from "lucide-react";

/* Tokens — the ProductForm palette (see components/ui/section-card.tsx). */
const C = {
  text: "#0D1B2E",
  textMuted: "#3D5068",
  textFaint: "#7A90AB",
  textFainter: "#9BAABB",
  border: "#E5EAF2",
  borderSoft: "#F0F4FA",
  panelBg: "#FAFBFD",
  pageBg: "#F0F4FA",
  iconBg: "#EEF3FB",
  primary: "#1682D4",
  primarySoft: "#EEF3FB",
  danger: "#DC5252",
  dangerBg: "#FEF2F2",
  dangerBorder: "#FECACA",
  success: "#16A34A",
  successBg: "#F0F9F0",
  successBorder: "#BBF7D0",
  warn: "#B45309",
  warnBg: "#FEF3C7",
  purple: "#7C3AED",
};
const GRADIENT = "linear-gradient(135deg,#1682D4,#7C3AED)";

/* ─── Editor ─────────────────────────────────────────────────────────────── */

function CampaignEditor({
  campaign,
  onBack,
  onDeleted,
  onDirtyChange,
  onChanged,
}: {
  campaign: CampaignPage;
  onBack: () => void;
  onDeleted: () => void;
  onDirtyChange: (dirty: boolean) => void;
  /** Called after save/publish/unpublish so the (separate) list query refetches. */
  onChanged?: () => void;
}) {
  const router = useRouter();
  const [updateCampaign, { isLoading: saving }] = useUpdateCampaignMutation();
  const [publish, { isLoading: publishing }] = usePublishCampaignMutation();
  const [unpublish, { isLoading: unpublishing }] = useUnpublishCampaignMutation();
  const [deleteCampaign, { isLoading: deleting }] = useDeleteCampaignMutation();
  const [uploadImage, { isLoading: uploading }] = useUploadCampaignImageMutation();

  // `saved` is the last server state the form is compared against.
  const [saved, setSaved] = useState<CampaignPage>(campaign);
  const [form, setForm] = useState<CampaignFormState>(() => campaignToForm(campaign));
  const [errors, setErrors] = useState<CampaignFormErrors>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Status / block count change from other actions (publish, list refetch).
  const live = campaign.status === "PUBLISHED";
  const changes = useMemo(() => buildCampaignUpdate(form, saved), [form, saved]);
  const dirty = Object.keys(changes).length > 0;
  // Block body: an effect may only return nothing or a cleanup function.
  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  const set = <K extends keyof CampaignFormState>(key: K, value: CampaignFormState[K]) => {
    setForm((p) => ({ ...p, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const handleSave = async () => {
    const found = validateCampaignForm(form);
    setErrors(found);
    if (Object.values(found).some(Boolean)) {
      toast.error("Please fix the highlighted fields");
      return;
    }
    if (!dirty) return;
    try {
      const updated = await updateCampaign({ id: campaign.id, ...changes }).unwrap();
      setSaved(updated);
      setForm(campaignToForm(updated));
      toast.success("Campaign saved");
      onChanged?.();
    } catch {
      toast.error("Failed to save campaign");
    }
  };

  const handleDiscard = () => {
    setForm(campaignToForm(saved));
    setErrors({});
  };

  const handleUpload = async (file: File) => {
    try {
      const res = await uploadImage(file).unwrap();
      set("heroImage", res.url);
      toast.success("Image uploaded — save to apply it");
    } catch {
      toast.error("Image upload failed");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const togglePublish = async () => {
    try {
      if (live) {
        await unpublish(campaign.id).unwrap();
        toast.success("Moved back to draft");
      } else {
        await publish(campaign.id).unwrap();
        toast.success("Campaign is live");
      }
      onChanged?.();
    } catch {
      toast.error("Failed to update status");
    }
  };

  const handleDelete = async () => {
    try {
      await deleteCampaign(campaign.id).unwrap();
      toast.success("Campaign deleted");
      onDeleted();
    } catch {
      toast.error("Failed to delete campaign");
    } finally {
      setConfirmDelete(false);
    }
  };

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/campaign/${campaign.slug}`);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn't copy the link");
    }
  };

  const win = campaignWindow({
    startDate: fromDateTimeLocal(form.startDate) ?? null,
    endDate: fromDateTimeLocal(form.endDate) ?? null,
  });
  const publicVisible = live && (win === "ALWAYS" || win === "RUNNING");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Editor header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to campaigns"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-50"
          >
            <ArrowLeft size={15} />
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[15px] font-semibold tracking-tight text-slate-900">{saved.title}</h2>
              <StatusBadge status={campaign.status} />
              {dirty && (
                <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                  Unsaved changes
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11.5px] text-slate-400">
              {publicVisible
                ? "Visible on the storefront"
                : live
                  ? "Published, but outside its date window — not shown on the storefront"
                  : "Draft — not shown on the storefront until published"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => router.push(`/admin-dashboard/campaigns/${campaign.id}`)}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-[12px] font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50"
          >
            <Layers size={13} /> Edit page blocks
          </button>
          <button
            type="button"
            onClick={togglePublish}
            disabled={publishing || unpublishing}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-[12px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              live
                ? "border-emerald-200 bg-[#E9F8F0] text-[#12805A] hover:bg-emerald-50"
                : "border-primary bg-primary text-white hover:border-primary-hover hover:bg-primary-hover"
            }`}
          >
            {publishing || unpublishing ? <Loader2 size={13} className="animate-spin" /> : live ? <EyeOff size={13} /> : <Eye size={13} />}
            {live ? "Unpublish" : "Publish"}
          </button>
        </div>
      </div>

      {/* Details */}
      <SectionCard icon={<Type size={15} color={C.primary} />} title="Campaign details" subtitle="Name and public address" badge="required">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <FieldLabel required hint="Shown to admins and in banner pickers">
              Title
            </FieldLabel>
            <Input
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              placeholder="e.g. Mega T-shirt Fest"
              aria-invalid={!!errors.title}
              style={{ fontSize: 13, borderColor: errors.title ? "#FCA5A5" : undefined }}
            />
            <FieldError message={errors.title} />
          </div>
          <div>
            <FieldLabel hint="Set when the campaign was created; it does not change">Page URL</FieldLabel>
            <div style={{ display: "flex", gap: 6 }}>
              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                  display: "flex",
                  alignItems: "center",
                  padding: "0 10px",
                  height: 36,
                  borderRadius: 8,
                  border: `1px solid ${C.border}`,
                  background: C.panelBg,
                  fontSize: 12.5,
                  color: C.textMuted,
                  overflow: "hidden",
                  whiteSpace: "nowrap",
                  textOverflow: "ellipsis",
                }}
              >
                /campaign/{campaign.slug}
              </div>
              <button type="button" onClick={copyUrl} aria-label="Copy page link" title="Copy link" style={iconBtn}>
                <Copy size={13} />
              </button>
              <a href={`/campaign/${campaign.slug}`} target="_blank" rel="noopener noreferrer" aria-label="Open page" title="Open page" style={iconBtn}>
                <ExternalLink size={13} />
              </a>
            </div>
          </div>
        </div>
      </SectionCard>

      {/* Hero */}
      <SectionCard icon={<ImageIcon size={15} color={C.primary} />} title="Hero banner" subtitle="The large banner at the top of the campaign page" badge="optional">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <FieldLabel hint="Big text over the hero banner">Hero headline</FieldLabel>
              <Input value={form.heroTitle} onChange={(e) => set("heroTitle", e.target.value)} placeholder="e.g. Up to 70% off" style={{ fontSize: 13 }} />
            </div>
            <div>
              <FieldLabel hint="Supporting line under the headline">Hero subtitle</FieldLabel>
              <Input value={form.heroSubtitle} onChange={(e) => set("heroSubtitle", e.target.value)} placeholder="e.g. This weekend only" style={{ fontSize: 13 }} />
            </div>
            <div>
              <FieldLabel hint="Recommended: wide image, under 2MB">Hero image</FieldLabel>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <label
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 12,
                    fontWeight: 700,
                    color: C.primary,
                    background: C.primarySoft,
                    padding: "8px 14px",
                    borderRadius: 9,
                    cursor: uploading ? "wait" : "pointer",
                  }}
                >
                  {uploading ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                  {form.heroImage ? "Replace image" : "Upload image"}
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    disabled={uploading}
                    style={{ display: "none" }}
                    onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0])}
                  />
                </label>
                {form.heroImage && (
                  <SmallOutlineButton onClick={() => set("heroImage", "")} icon={<X size={13} />}>
                    Remove
                  </SmallOutlineButton>
                )}
              </div>
            </div>
          </div>

          {/* Live preview */}
          <div>
            <FieldLabel hint="How the top of the page will look">Preview</FieldLabel>
            <div
              style={{
                position: "relative",
                borderRadius: 12,
                overflow: "hidden",
                aspectRatio: "16 / 7",
                border: `1px solid ${C.border}`,
                background: form.heroImage ? `url(${form.heroImage}) center/cover` : GRADIENT,
              }}
            >
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: "linear-gradient(to top, rgba(13,27,46,0.65), rgba(13,27,46,0.05) 70%)",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "flex-end",
                  padding: 14,
                  color: "#fff",
                }}
              >
                <div style={{ fontSize: 17, fontWeight: 800, lineHeight: 1.2 }}>{form.heroTitle || form.title || "Campaign headline"}</div>
                {(form.heroSubtitle || !form.heroTitle) && (
                  <div style={{ fontSize: 11.5, opacity: 0.9, marginTop: 3 }}>{form.heroSubtitle || "Hero subtitle"}</div>
                )}
              </div>
            </div>
          </div>
        </div>
      </SectionCard>

      {/* Schedule */}
      <SectionCard icon={<CalendarClock size={15} color={C.primary} />} title="Schedule" subtitle="Optional date window — the storefront shows a live campaign only inside it" badge="optional">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {(["startDate", "endDate"] as const).map((key) => (
            <div key={key}>
              <FieldLabel hint={key === "startDate" ? "Leave empty to start immediately" : "Leave empty to run with no end"}>
                {key === "startDate" ? "Starts" : "Ends"}
              </FieldLabel>
              <div style={{ display: "flex", gap: 6 }}>
                <Input
                  type="datetime-local"
                  value={form[key]}
                  onChange={(e) => set(key, e.target.value)}
                  aria-invalid={!!errors[key]}
                  style={{ fontSize: 13, borderColor: errors[key] ? "#FCA5A5" : undefined }}
                />
                {form[key] && (
                  <button type="button" onClick={() => set(key, "")} aria-label={`Clear ${key === "startDate" ? "start" : "end"} date`} title="Clear" style={iconBtn}>
                    <X size={13} />
                  </button>
                )}
              </div>
              <FieldError message={errors[key]} />
            </div>
          ))}
        </div>
        <p style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10.5, color: C.textFaint, margin: "10px 0 0" }}>
          <Calendar size={11} /> Times are in your local time zone. Window now: <b style={{ color: WINDOW_META[win].fg }}>{WINDOW_META[win].label}</b>
        </p>
      </SectionCard>

      {/* Blocks */}
      <SectionCard icon={<Layers size={15} color={C.primary} />} title="Page blocks" subtitle="Banners, product grids and countdowns shown below the hero">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <p style={{ fontSize: 12.5, color: C.textMuted, margin: 0 }}>
            <b style={{ color: C.text }}>{campaign._count?.components ?? 0}</b> block{(campaign._count?.components ?? 0) === 1 ? "" : "s"} on this page
          </p>
          <OutlineButton onClick={() => router.push(`/admin-dashboard/campaigns/${campaign.id}`)} icon={<Layers size={14} />}>
            Open block builder
          </OutlineButton>
        </div>
      </SectionCard>

      {/* Danger zone */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-white px-4 py-3">
        <div>
          <div className="flex items-center gap-1.5 text-[13px] font-semibold text-red-600">
            <AlertTriangle size={14} /> Delete campaign
          </div>
          <p className="mt-0.5 text-[11px] text-slate-400">Removes the page and all of its blocks. Banners linking to it will lead nowhere.</p>
        </div>
        {confirmDelete ? (
          <div className="flex items-center gap-2">
            <span className="text-[11.5px] font-semibold text-red-600">Delete permanently?</span>
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="inline-flex h-8 items-center rounded-md border border-transparent bg-red-600 px-3 text-[12px] font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-50"
            >
              {deleting ? "Deleting…" : "Delete"}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              disabled={deleting}
              className="inline-flex h-8 items-center rounded-md border border-slate-300 bg-white px-3 text-[12px] font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-red-200 bg-white px-3 text-[12px] font-semibold text-red-600 transition-colors hover:bg-red-50"
          >
            <Trash2 size={13} /> Delete
          </button>
        )}
      </div>

      {/* Save bar */}
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white/95 px-4 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] backdrop-blur">
        <span className={`flex items-center gap-1.5 text-[12px] font-semibold ${dirty ? "text-amber-600" : "text-slate-400"}`}>
          {dirty ? "You have unsaved changes" : <><Check size={13} className="text-emerald-600" /> All changes saved</>}
        </span>
        <div className="flex items-center gap-2">
          <OutlineButton onClick={handleDiscard} disabled={!dirty || saving} icon={<RotateCcw size={14} />}>
            Discard
          </OutlineButton>
          <GradientButton onClick={handleSave} isLoading={saving} disabled={!dirty} icon={<Save size={15} />}>
            Save changes
          </GradientButton>
        </div>
      </div>
    </div>
  );
}

const iconBtn: React.CSSProperties = {
  width: 36,
  height: 36,
  flexShrink: 0,
  borderRadius: 8,
  border: "1px solid #E2E8F0",
  background: "#fff",
  color: "#64748B",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
};

/* ─── Create dialog ──────────────────────────────────────────────────────── */

function CreateCampaignDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (c: CampaignPage) => void }) {
  const [createCampaign, { isLoading: creating }] = useCreateCampaignMutation();
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!title.trim()) {
      setError("Campaign title is required");
      return;
    }
    try {
      const campaign = await createCampaign({ title: title.trim() }).unwrap();
      toast.success("Campaign created — add a hero banner and page blocks");
      onCreated(campaign);
    } catch {
      toast.error("Failed to create campaign");
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[15px]">
            <Megaphone className="h-4 w-4 text-primary" /> New campaign
          </DialogTitle>
          <DialogDescription>The page URL is generated from the title.</DialogDescription>
        </DialogHeader>
        <div>
          <FieldLabel required>Title</FieldLabel>
          <Input
            autoFocus
            placeholder="e.g. Mega T-shirt Fest"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setError(null);
            }}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            style={{ fontSize: 13 }}
          />
          <FieldError message={error} />
          <p className="mt-2 text-[11px] text-slate-400">
            It starts as a draft. Add the hero banner, dates and page blocks next, then publish.
          </p>
        </div>
        <DialogFooter>
          <button
            type="button"
            onClick={onClose}
            disabled={creating}
            className="inline-flex h-9 items-center rounded-md border border-slate-300 bg-white px-3 text-[12px] font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={creating}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-primary bg-primary px-3 text-[12px] font-semibold text-white transition-colors hover:border-primary-hover hover:bg-primary-hover disabled:opacity-50"
          >
            {creating ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
            Create campaign
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ─── Page ───────────────────────────────────────────────────────────────── */

type StatusFilter = "ALL" | "PUBLISHED" | "DRAFT" | "SCHEDULED" | "ARCHIVED";

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "PUBLISHED", label: "Live" },
  { value: "DRAFT", label: "Drafts" },
  { value: "SCHEDULED", label: "Scheduled" },
  { value: "ARCHIVED", label: "Archived" },
];

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

function useDebounced<T>(value: T, ms = 350): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export default function CampaignsPage() {
  // Marketing Center: ADMIN gets the vendor tabs next to Details; admin-side
  // staff with marketingManagement get only the vendor tabs (StaffCampaignsView).
  const { role, can, isLoading: permsLoading } = usePermissions();
  const staffView = role === "EMPLOYEE" && can("marketingManagement");
  const noAccess = role === "EMPLOYEE" && !permsLoading && !can("marketingManagement");

  const [searchInput, setSearchInput] = useState("");
  const search = useDebounced(searchInput.trim());
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selected, setSelected] = useState<CampaignPageSummary | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const dirtyRef = useRef(false);

  const { data, isLoading, isFetching, isError, refetch } = useListMarketingCampaignPagesQuery(
    {
      search: search || undefined,
      status: status === "ALL" ? undefined : status,
      page,
      limit: pageSize,
    },
    { skip: staffView || permsLoading || noAccess }
  );
  // Full page record for the editor (the list only carries the summary).
  const {
    data: fullCampaign,
    isLoading: detailLoading,
    isError: detailError,
    refetch: refetchDetail,
  } = useGetCampaignByIdQuery(selected?.id ?? "", { skip: !selected || staffView });

  const pages = data?.data ?? [];
  const pg = data?.pagination;
  const stats: CampaignPageStats | undefined = data?.stats;

  // Search/filter/page-size changes restart at page 1.
  useEffect(() => setPage(1), [search, status, pageSize]);
  // A page-size change should also re-query (limit is part of the args already).

  const confirmLeave = () => !dirtyRef.current || window.confirm("Discard your unsaved changes to this campaign?");

  const select = (row: CampaignPageSummary | null) => {
    if (row?.id === selected?.id) return;
    if (!confirmLeave()) return;
    dirtyRef.current = false;
    setSelected(row);
  };

  const refreshAll = () => {
    refetch();
    if (selected) refetchDetail();
  };

  if (staffView) return <StaffCampaignsView />;
  if (noAccess) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center px-4">
        <div className="max-w-md rounded-xl border border-slate-200 bg-white px-6 py-10 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <Megaphone size={26} className="mx-auto mb-2.5 text-slate-300" />
          <p className="text-[14px] font-semibold text-slate-900">No access to campaign management</p>
          <p className="mt-1 text-[12px] text-slate-500">Ask an administrator to grant the marketing management permission.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="px-3 py-4 sm:px-4">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-3">
        {/* Compact header — Design Studio top-bar language */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="mr-auto flex min-w-0 items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary-tint text-primary">
              <Megaphone className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="text-lg font-semibold tracking-tight text-slate-900">Campaign Pages &amp; Programmes</h1>
              <p className="mt-0.5 text-[12px] text-slate-500">
                Landing pages and their vendor programmes{stats ? ` — ${stats.total} page${stats.total === 1 ? "" : "s"}` : ""}
              </p>
            </div>
          </div>
          <div className="relative w-full sm:w-60">
            <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search title or URL…"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="h-9 rounded-md border-slate-200 bg-white pl-8 text-[12px]"
              aria-label="Search campaigns"
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as StatusFilter)}
            aria-label="Filter by status"
            className="h-9 rounded-md border border-slate-200 bg-white px-2.5 text-[12px] font-semibold text-slate-600 focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            {FILTERS.map((f) => (
              <option key={f.value} value={f.value}>{f.label}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={refreshAll}
            disabled={isFetching}
            aria-label="Refresh"
            title="Refresh"
            className="grid h-8 w-8 place-items-center rounded-md border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            <RotateCcw size={13} className={isFetching ? "animate-spin" : undefined} />
          </button>
          <button
            type="button"
            onClick={() => confirmLeave() && setShowCreate(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-primary bg-primary px-3 text-[12px] font-semibold text-white transition-colors hover:border-primary-hover hover:bg-primary-hover"
          >
            <Plus size={14} /> New campaign
          </button>
        </div>

        {/* KPI cards — compact tiles in the shared card language */}
        {stats && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
            {(
              [
                { label: "Total pages", value: stats.total, fg: "text-slate-900" },
                { label: "Live", value: stats.PUBLISHED, fg: "text-[#12805A]" },
                { label: "Drafts", value: stats.DRAFT, fg: "text-slate-500" },
                { label: "Scheduled / Archived", value: (stats.SCHEDULED ?? 0) + (stats.ARCHIVED ?? 0), fg: "text-amber-600" },
                { label: "Pending reviews", value: stats.pendingReviews, fg: "text-primary" },
              ] as const
            ).map((k) => (
              <div key={k.label} className="rounded-xl border border-slate-200/90 bg-white px-3 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{k.label}</p>
                <p className={`mt-1 text-lg font-semibold tabular-nums leading-6 ${k.fg}`}>{k.value}</p>
              </div>
            ))}
          </div>
        )}

        {/* Campaign grid */}
        <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          {isLoading || permsLoading ? (
            <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" aria-busy="true" aria-label="Loading campaigns">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="overflow-hidden rounded-xl border border-slate-200">
                  <div className="aspect-[16/9] animate-pulse bg-slate-100" />
                  <div className="space-y-2 p-3">
                    <div className="h-3.5 w-2/3 animate-pulse rounded bg-slate-100" />
                    <div className="h-2.5 w-1/2 animate-pulse rounded bg-slate-100" />
                  </div>
                </div>
              ))}
            </div>
          ) : isError ? (
            <div className="px-4 py-8 text-center">
              <p className="text-[12.5px] font-semibold text-red-600">Couldn&apos;t load campaigns</p>
              <div className="mt-2 flex justify-center">
                <button
                  type="button"
                  onClick={() => refetch()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-[12px] font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                >
                  <RotateCcw size={13} /> Try again
                </button>
              </div>
            </div>
          ) : pages.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <Megaphone size={24} className="mx-auto mb-2 text-slate-300" />
              <p className="text-[12.5px] font-semibold text-slate-700">{search || status !== "ALL" ? "No campaigns match" : "No campaigns yet"}</p>
              <p className="mt-1 text-[11px] text-slate-400">{search || status !== "ALL" ? "Try a different search or filter" : "Create one, then link a homepage banner to it"}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" aria-busy={isFetching}>
              {pages.map((c) => (
                <CampaignCard key={c.id} campaign={c} selected={c.id === selected?.id} onSelect={() => select(c)} />
              ))}
            </div>
          )}
          {pg && pg.total > 0 && (
            <DataPagination
              page={pg.page}
              pageSize={pg.limit}
              total={pg.total}
              totalPages={pg.totalPages}
              isFetching={isFetching}
              noun="campaigns"
              onPageChange={setPage}
              onPageSizeChange={(n) => { setPageSize(n); setPage(1); }}
              pageSizeOptions={PAGE_SIZE_OPTIONS}
            />
          )}
        </div>

        {/* Editor — full width below the grid */}
        {selected && (
          <div>
            {detailError ? (
                <div className="rounded-xl border border-slate-200/90 bg-white px-4 py-10 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                  <p className="text-[13px] font-semibold text-red-600">This campaign could not be loaded</p>
                  <div className="mt-3 flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => refetchDetail()}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-[12px] font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                    >
                      <RotateCcw size={13} /> Retry
                    </button>
                    <button
                      type="button"
                      onClick={() => select(null)}
                      className="inline-flex h-8 items-center rounded-md border border-slate-300 bg-white px-3 text-[12px] font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                    >
                      Back to list
                    </button>
                  </div>
                </div>
              ) : detailLoading || !fullCampaign ? (
                <div className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]" aria-busy="true">
                  <div className="animate-pulse space-y-3">
                    <div className="h-5 w-1/3 rounded bg-slate-100" />
                    <div className="h-24 rounded-lg bg-slate-100" />
                    <div className="h-24 rounded-lg bg-slate-100" />
                  </div>
                </div>
              ) : (
                <CampaignProgrammeTabs
                  pageId={selected.id}
                  details={
                    <CampaignEditor
                      key={selected.id}
                      campaign={fullCampaign}
                      onBack={() => select(null)}
                      onDeleted={() => {
                        dirtyRef.current = false;
                        setSelected(null);
                        refreshAll();
                      }}
                      onDirtyChange={(d) => {
                        dirtyRef.current = d;
                      }}
                      onChanged={refreshAll}
                    />
                  }
                />
              )}
            </div>
          )}
      </div>

      {showCreate && (
        <CreateCampaignDialog
          onClose={() => setShowCreate(false)}
          onCreated={(c) => {
            setShowCreate(false);
            setStatus("ALL");
            setSearchInput("");
            dirtyRef.current = false;
            refreshAll();
            // Select by id once the refreshed list contains the new page.
            setSelected({
              id: c.id,
              title: c.title,
              slug: c.slug,
              status: c.status,
              heroImage: c.heroImage ?? null,
              startDate: c.startDate ?? null,
              endDate: c.endDate ?? null,
              programme: null,
            });
          }}
        />
      )}
    </div>
  );
}
