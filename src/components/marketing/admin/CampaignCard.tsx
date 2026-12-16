"use client";

// Shared campaign grid card + status badge for the Campaigns management
// screens (ADMIN page and the staff view). Visual language matches the
// Theme & Layout Design Editor: slate borders, primary-tint accents,
// dot-status pills and compact typography.

import * as React from "react";
import { Layers, Megaphone } from "lucide-react";
import type { CampaignPage } from "@/features/campaignPageApi";
import type { CampaignPageSummary } from "@/features/marketingAdminApi";
import { campaignWindow, type CampaignWindow } from "@/lib/campaign/campaign-editor";
import { ProgrammeChip } from "./CampaignProgrammeTabs";

export const CAMPAIGN_STATUS_META: Record<CampaignPage["status"], { label: string; chip: string; dot: string }> = {
  PUBLISHED: { label: "Live", chip: "border-[#A7E3C7] bg-[#E9F8F0] text-[#12805A]", dot: "bg-[#16A36A]" },
  DRAFT: { label: "Draft", chip: "border-slate-200 bg-slate-50 text-slate-500", dot: "bg-slate-400" },
  ARCHIVED: { label: "Archived", chip: "border-slate-200 bg-slate-50 text-slate-500", dot: "bg-slate-400" },
  SCHEDULED: { label: "Scheduled", chip: "border-amber-200 bg-amber-50 text-amber-700", dot: "bg-amber-500" },
};

export const CAMPAIGN_WINDOW_META: Record<CampaignWindow, { label: string; fg: string }> = {
  ALWAYS: { label: "No date limits", fg: "#7A90AB" },
  UPCOMING: { label: "Starts later", fg: "#B45309" },
  RUNNING: { label: "In date window", fg: "#16A34A" },
  ENDED: { label: "Ended", fg: "#DC5252" },
};

/** Dot-status pill — same treatment as the Design Studio top bar. */
export function CampaignStatusBadge({ status }: { status: CampaignPage["status"] }) {
  const s = CAMPAIGN_STATUS_META[status] ?? CAMPAIGN_STATUS_META.DRAFT;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold leading-4 ${s.chip}`}>
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

export function CampaignCard({
  campaign,
  selected,
  onSelect,
}: {
  campaign: CampaignPageSummary;
  selected: boolean;
  onSelect: () => void;
}) {
  const status = campaign.status as CampaignPage["status"];
  const win = CAMPAIGN_WINDOW_META[campaignWindow(campaign)];
  const pending = campaign.programme?.counts?.pending ?? 0;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={selected ? "true" : undefined}
      className={`group flex flex-col overflow-hidden rounded-xl border bg-white text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all hover:border-slate-300 hover:shadow-[0_4px_12px_rgba(15,23,42,0.06)] ${
        selected ? "border-primary ring-2 ring-primary/20" : "border-slate-200/90"
      }`}
    >
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-100">
        {campaign.heroImage ? (
          <img
            src={campaign.heroImage}
            alt=""
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="grid h-full w-full place-items-center bg-gradient-to-br from-primary-tint to-slate-100">
            <Megaphone size={22} className="text-slate-300" />
          </div>
        )}
        <div className="absolute left-2 top-2">
          <CampaignStatusBadge status={status} />
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <span title={campaign.title} className="line-clamp-1 text-[13px] font-semibold text-slate-900">
          {campaign.title}
        </span>
        <span className="truncate text-[10.5px] text-slate-400">/campaign/{campaign.slug}</span>
        <div className="mt-auto flex items-center gap-2.5 pt-1.5 text-[10.5px] text-slate-400">
          <span className="inline-flex shrink-0 items-center gap-1">
            <Layers size={10} /> {campaign._count?.components ?? 0}
          </span>
          {campaign.updatedAt && (
            <span className="shrink-0">
              {new Date(campaign.updatedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 text-[10px] font-semibold" style={{ color: win.fg }}>
          {win.label}
          {campaign.programme ? (
            <ProgrammeChip status={campaign.programme.status} pending={pending} />
          ) : (
            <span className="font-medium text-slate-400">No programme</span>
          )}
        </div>
      </div>
    </button>
  );
}
