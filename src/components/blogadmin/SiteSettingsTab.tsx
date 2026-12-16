"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { Sk } from "@/components/admin/ui/AdminSkeletons";
import { useGetBlogSiteSettingsQuery, useUpdateBlogSiteSettingsMutation } from "@/features/blogApi";
import { BTN_PRIMARY, FieldLabel, INPUT, PANEL, SectionCard, TEXTAREA } from "./ui";
import { BlogImageUploader } from "./BlogImageUploader";

// Brand colours are NOT edited here any more. The single source of truth for
// every colour in the application — storefront, dashboards and this blog —
// is the Global Color Palette (Admin → Themes). This tab only surfaces a link
// so operators know where to change it, and keeps the stored values on save
// so nothing that already reads them breaks.
const GLOBAL_PALETTE_HREF = "/admin-dashboard/themes";

export default function SiteSettingsTab() {
  const { data, isLoading: isFetching } = useGetBlogSiteSettingsQuery();
  const [updateSettings, { isLoading: isSaving }] = useUpdateBlogSiteSettingsMutation();

  const [siteName, setSiteName] = useState("");
  const [tagline, setTagline] = useState("");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [faviconUrl, setFaviconUrl] = useState<string | null>(null);
  const [primaryColorHex, setPrimaryColorHex] = useState("#1682D4");
  const [backgroundHex, setBackgroundHex] = useState("#FAF7F2");
  const [textColorHex, setTextColorHex] = useState("#374151");
  const [googleAnalyticsId, setGoogleAnalyticsId] = useState("");

  useEffect(() => {
    const s = data?.data;
    if (!s) return;
    setSiteName(s.siteName || "");
    setTagline(s.tagline || "");
    setLogoUrl(s.logoUrl || null);
    setFaviconUrl(s.faviconUrl || null);
    setPrimaryColorHex(s.primaryColorHex || "#1682D4");
    setBackgroundHex(s.backgroundHex || "#FAF7F2");
    setTextColorHex(s.textColorHex || "#374151");
    setGoogleAnalyticsId(s.googleAnalyticsId || "");
  }, [data]);

  // Colours are read-only here (global palette owns them), so there is nothing
  // to validate. The stored values round-trip untouched on save.
  async function handleSave() {
    try {
      await updateSettings({
        siteName,
        tagline,
        logoUrl: logoUrl || undefined,
        faviconUrl: faviconUrl || undefined,
        primaryColorHex,
        backgroundHex,
        textColorHex,
        googleAnalyticsId: googleAnalyticsId || undefined,
      }).unwrap();
      toast.success("Site settings updated — live on blog.finixmart.com.bd");
    } catch (err: any) {
      toast.error(err?.data?.message || "Failed to update site settings");
    }
  }

  if (isFetching) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading site settings">
        {Array.from({ length: 2 }).map((_, section) => (
          <div key={section} className={cn(PANEL, "p-4")}>
            <Sk className="h-4 w-40" />
            <Sk soft className="mt-2 h-2.5 w-64 max-w-full" />
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              {Array.from({ length: 4 }).map((_, field) => (
                <div key={field} className="flex flex-col gap-1.5">
                  <Sk soft className="h-2.5 w-20" />
                  <Sk className="h-9 w-full rounded-md" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <SectionCard title="Brand identity" subtitle="Logo, name, and tagline shown across the blog">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <FieldLabel required>Site name</FieldLabel>
            <input value={siteName} onChange={(e) => setSiteName(e.target.value)} placeholder="Finixmart Blog" className={INPUT} />
          </div>
          <div>
            <FieldLabel hint="Shown under the site name in some layouts">Tagline</FieldLabel>
            <input value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="Insights, guides & deals from Finixmart" className={INPUT} />
          </div>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <FieldLabel hint="Shown in the header, recommended: transparent PNG/SVG">Logo</FieldLabel>
            <BlogImageUploader value={logoUrl} onChange={setLogoUrl} aspect="3 / 1" />
          </div>
          <div>
            <FieldLabel hint="Browser tab icon, square, at least 64×64">Favicon</FieldLabel>
            <BlogImageUploader value={faviconUrl} onChange={setFaviconUrl} aspect="1 / 1" />
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Brand colors" subtitle="Governed by the Global Color Palette">
        <p className="text-[12.5px] leading-6 text-slate-500">
          Colours are no longer configured per surface. Pick a palette once in{" "}
          <Link href={GLOBAL_PALETTE_HREF} className="inline-flex items-center gap-1 font-semibold text-primary underline underline-offset-2">
            Admin → Themes <ExternalLink size={11} />
          </Link>{" "}
          and it applies to the storefront, every dashboard and this blog together.
        </p>
        <div className="mt-3.5 overflow-hidden rounded-lg border border-slate-200">
          <div className="bg-background p-4">
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
              Live preview
            </p>
            <p className="text-[15px] font-extrabold text-foreground">How to Choose the Right Air Fryer</p>
            <span className="mt-2 inline-block rounded-full bg-primary px-3 py-1 text-[11px] font-bold text-primary-foreground">
              Electronics
            </span>
          </div>
        </div>
        <p className="mt-2 text-[11.5px] text-emerald-600">Following the active global palette</p>
      </SectionCard>

      <SectionCard title="Analytics" subtitle="Optional Google Analytics measurement ID">
        <FieldLabel hint="e.g. G-XXXXXXXXXX">Google Analytics ID</FieldLabel>
        <input
          value={googleAnalyticsId}
          onChange={(e) => setGoogleAnalyticsId(e.target.value)}
          placeholder="G-XXXXXXXXXX"
          className={cn(INPUT, "max-w-sm")}
        />
      </SectionCard>

      <div className={cn(PANEL, "flex justify-end p-3")}>
        <button type="button" onClick={handleSave} disabled={isSaving} className={BTN_PRIMARY}>
          {isSaving ? "Saving…" : "Save site settings"}
        </button>
      </div>
    </div>
  );
}
