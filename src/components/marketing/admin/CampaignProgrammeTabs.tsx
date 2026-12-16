"use client";

// Tabs for the existing Campaigns page editor panel:
//   Details (the existing CampaignEditor, ADMIN only) | Vendor Rules | Registrations
// The Details panel stays MOUNTED while another tab is shown, so unsaved
// edits and the page's dirty-tracking survive tab switches. The vendor tabs
// mount the first time they are opened. Tab bar styled like the page's own
// filter pills. New text via next-intl (scoped provider).

import * as React from "react";
import { useTranslations } from "next-intl";
import { MarketingIntlProvider } from "@/i18n/MarketingIntlProvider";
import { useListMarketingCampaignPagesQuery, type CampaignPageSummary, type ProgrammeStatus } from "@/features/marketingAdminApi";
import { VendorRulesPanel } from "./VendorRulesPanel";
import { RegistrationsTab } from "./RegistrationsPanel";

type TabKey = "details" | "rules" | "registrations";

const PILL = (active: boolean): string =>
  `inline-flex h-8 items-center rounded-lg border px-3 text-[12px] font-semibold transition-colors ${
    active
      ? "border-primary bg-primary-tint text-primary shadow-[0_1px_2px_rgba(22,130,212,0.08)]"
      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
  }`;

function Tabs({ pageId, details }: { pageId: string; details?: React.ReactNode }) {
  const t = useTranslations("marketing.tabs");
  const keys: TabKey[] = details ? ["details", "rules", "registrations"] : ["rules", "registrations"];
  const [active, setActive] = React.useState<TabKey>(keys[0]);
  const [opened, setOpened] = React.useState<Set<TabKey>>(() => new Set([keys[0]]));
  const open = (k: TabKey) => {
    setActive(k);
    setOpened((s) => (s.has(k) ? s : new Set(s).add(k)));
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" aria-label={t("label")} className="flex flex-wrap gap-1.5">
          {keys.map((k) => (
            <button key={k} type="button" role="tab" id={`campaign-tab-${k}`} aria-selected={active === k} aria-controls={`campaign-panel-${k}`} onClick={() => open(k)} className={PILL(active === k)}>
              {t(k)}
            </button>
          ))}
        </div>
      </div>
      {keys.map((k) => (
        <div key={k} role="tabpanel" id={`campaign-panel-${k}`} aria-labelledby={`campaign-tab-${k}`} hidden={active !== k}>
          {k === "details" ? details : opened.has(k) ? (k === "rules" ? <VendorRulesPanel pageId={pageId} /> : <RegistrationsTab pageId={pageId} />) : null}
        </div>
      ))}
    </div>
  );
}

/** `details` = the existing editor (ADMIN). Omit it for staff (vendor tabs only). */
export function CampaignProgrammeTabs({ pageId, details }: { pageId: string; details?: React.ReactNode }) {
  // English-only campaign management: pin the scoped provider to "en" — no
  // locale restore from localStorage and no language switcher is rendered.
  return (
    <MarketingIntlProvider initialLocale="en">
      <Tabs key={pageId} pageId={pageId} details={details} />
    </MarketingIntlProvider>
  );
}

const CHIP: Record<ProgrammeStatus, { chip: string }> = {
  DRAFT: { chip: "border-slate-200 bg-slate-50 text-slate-500" },
  PUBLISHED: { chip: "border-[#A7E3C7] bg-[#E9F8F0] text-[#12805A]" },
  ENDED: { chip: "border-slate-200 bg-slate-50 text-slate-500" },
  CANCELLED: { chip: "border-red-200 bg-red-50 text-red-700" },
};

function Chip({ status, pending }: { status: ProgrammeStatus; pending: number }) {
  const t = useTranslations("marketing.chip");
  const c = CHIP[status] ?? CHIP.DRAFT;
  return (
    <span className={`mt-0.5 inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold leading-4 ${c.chip}`}>
      {t(status, { pending })}
    </span>
  );
}

/** Small "vendor programme" chip for a campaign list item. */
export function ProgrammeChip({ status, pending = 0 }: { status: ProgrammeStatus; pending?: number }) {
  return (
    <MarketingIntlProvider>
      <Chip status={status} pending={pending} />
    </MarketingIntlProvider>
  );
}

/** pageId → its vendor programme summary (for list chips). Skipped when not allowed. */
export function useProgrammeSummaries(enabled: boolean) {
  const { data } = useListMarketingCampaignPagesQuery({ limit: 100 }, { skip: !enabled });
  return React.useMemo(() => new Map<string, CampaignPageSummary["programme"]>((data?.data ?? []).map((p) => [p.id, p.programme])), [data]);
}
