"use client";

// Campaigns page for admin-side staff with marketingManagement (not ADMIN):
// the same grid + panel layout as the ADMIN page, but only the Vendor Rules
// and Registrations tabs — the page builder (Details, create, delete,
// publish) stays ADMIN only. The list comes from the marketing API because
// /api/campaigns is ADMIN only. Server-side search + pagination (default 10).
// Campaign management UI is English-only: the scoped intl provider is locked
// to "en" (no locale restore, no language switcher).

import * as React from "react";
import { useTranslations } from "next-intl";
import { Megaphone, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { DataPagination } from "@/components/ui/data-pagination";
import { MarketingIntlProvider } from "@/i18n/MarketingIntlProvider";
import { useListMarketingCampaignPagesQuery, type CampaignPageSummary } from "@/features/marketingAdminApi";
import { CampaignProgrammeTabs } from "./CampaignProgrammeTabs";
import { CampaignCard } from "./CampaignCard";
import { EmptyState, ErrorState, LoadingRows } from "./MarketingShared";

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

function useDebounced<T>(value: T, ms = 350): T {
  const [v, setV] = React.useState(value);
  React.useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

function View() {
  const t = useTranslations("marketing.staff");
  const [searchInput, setSearchInput] = React.useState("");
  const search = useDebounced(searchInput.trim());
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(10);
  const [selected, setSelected] = React.useState<CampaignPageSummary | null>(null);
  const { data, isLoading, isFetching, isError, error, refetch } = useListMarketingCampaignPagesQuery({
    search: search || undefined,
    page,
    limit: pageSize,
  });
  const pages = data?.data ?? [];
  const pg = data?.pagination;
  React.useEffect(() => setPage(1), [search, pageSize]);

  return (
    <div className="px-3 py-4 sm:px-4">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="mr-auto flex min-w-0 items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary-tint text-primary">
              <Megaphone className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="text-lg font-semibold tracking-tight text-slate-900">{t("title")}</h1>
              <p className="mt-0.5 text-[12px] text-slate-500">{t("subtitle")}</p>
            </div>
          </div>
          <div className="relative w-full sm:w-60">
            <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder={t("search")}
              aria-label={t("search")}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="h-9 rounded-md border-slate-200 bg-white pl-8 text-[12px]"
            />
          </div>
        </div>

        {/* Campaign grid — same card layout as the ADMIN page */}
        <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          {isLoading ? (
            <LoadingRows />
          ) : isError ? (
            <ErrorState message={(error as any)?.data?.message} onRetry={refetch} />
          ) : pages.length === 0 ? (
            <EmptyState title={search ? t("noMatch") : t("empty")} />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" aria-busy={isFetching}>
                {pages.map((p) => (
                  <CampaignCard key={p.id} campaign={p} selected={p.id === selected?.id} onSelect={() => setSelected(p)} />
                ))}
              </div>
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
            </>
          )}
        </div>

        {/* Vendor programme tabs — full width below the grid */}
        {selected && (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold tracking-tight text-slate-900">{selected.title}</h2>
              <button
                type="button"
                className="inline-flex h-8 items-center rounded-md border border-slate-300 bg-white px-3 text-[12px] font-semibold text-slate-700 transition-colors hover:bg-slate-50 lg:hidden"
                onClick={() => setSelected(null)}
              >
                {t("back")}
              </button>
            </div>
            <CampaignProgrammeTabs key={selected.id} pageId={selected.id} />
          </div>
        )}
      </div>
    </div>
  );
}

export function StaffCampaignsView() {
  // English-only campaign management: pin the scoped provider to "en" so a
  // previously saved "bn" preference cannot switch this screen to Bangla.
  return (
    <MarketingIntlProvider initialLocale="en">
      <View />
    </MarketingIntlProvider>
  );
}
