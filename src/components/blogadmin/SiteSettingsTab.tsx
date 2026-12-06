"use client";
import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { Palette } from "lucide-react";
import { Sk } from "@/components/admin/ui/AdminSkeletons";
import { useGetBlogSiteSettingsQuery, useUpdateBlogSiteSettingsMutation } from "@/features/blogApi";
import { SectionCard, FieldLabel, TextInput, PrimaryButton, SuccessNote, COLORS } from "./ui";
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
      <div aria-busy="true" aria-label="Loading site settings" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {Array.from({ length: 2 }).map((_, section) => (
          <div key={section} style={{ borderRadius: 12, border: `1px solid ${COLORS.cardBorder}`, background: "#fff", padding: 18 }}>
            <Sk className="h-4 w-40" />
            <Sk soft className="mt-2 h-2.5 w-64 max-w-full" />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginTop: 16 }}>
              {Array.from({ length: 4 }).map((_, field) => (
                <div key={field} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <Sk soft className="h-2.5 w-20" />
                  <Sk className="h-9 w-full rounded-lg" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <SectionCard icon={<Palette size={15} color="#7C3AED" />} title="Brand Identity" subtitle="Logo, name, and tagline shown across the blog" badge="required">
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          <div>
            <FieldLabel required>Site Name</FieldLabel>
            <TextInput value={siteName} onChange={(e) => setSiteName(e.target.value)} placeholder="Finixmart Blog" />
          </div>
          <div>
            <FieldLabel hint="Shown under the site name in some layouts">Tagline</FieldLabel>
            <TextInput value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="Insights, guides & deals from Finixmart" />
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginTop: 14 }}>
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

      <SectionCard icon={<Palette size={15} color="#0891B2" />} title="Brand Colors" subtitle="Governed by the Global Color Palette" badge="optional">
        <p style={{ fontSize: 12.5, color: COLORS.hint, lineHeight: 1.6, margin: 0 }}>
          Colours are no longer configured per surface. Pick a palette once in{" "}
          <a href={GLOBAL_PALETTE_HREF} style={{ color: "#1682D4", fontWeight: 700, textDecoration: "underline" }}>
            Admin → Themes → Global Color Palette
          </a>{" "}
          and it applies to the storefront, every dashboard and this blog together.
        </p>
        <div style={{ marginTop: 14, borderRadius: 10, overflow: "hidden", border: `1px solid ${COLORS.cardBorder}` }}>
          <div style={{ padding: 16, background: "var(--background)" }}>
            <p style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--muted-foreground)", marginBottom: 6 }}>
              Live preview
            </p>
            <p style={{ fontSize: 15, fontWeight: 800, color: "var(--foreground)" }}>
              How to Choose the Right Air Fryer
            </p>
            <span
              style={{
                display: "inline-block", marginTop: 8, padding: "4px 12px", borderRadius: 999,
                fontSize: 11, fontWeight: 700, color: "var(--primary-foreground)",
                background: "var(--primary)",
              }}
            >
              Electronics
            </span>
          </div>
        </div>
        <SuccessNote>Following the active global palette</SuccessNote>
      </SectionCard>

      <SectionCard icon={<Palette size={15} color="#E9A23B" />} title="Analytics" subtitle="Optional Google Analytics measurement ID" badge="optional">
        <FieldLabel hint="e.g. G-XXXXXXXXXX">Google Analytics ID</FieldLabel>
        <TextInput value={googleAnalyticsId} onChange={(e) => setGoogleAnalyticsId(e.target.value)} placeholder="G-XXXXXXXXXX" />
      </SectionCard>

      <div style={{ display: "flex", justifyContent: "flex-end", padding: "14px 18px", background: "#fff", border: `1.5px solid ${COLORS.cardBorder}`, borderRadius: 14 }}>
        <PrimaryButton isLoading={isSaving} onClick={handleSave} label="Save Site Settings" loadingLabel="Saving…" />
      </div>
    </div>
  );
}
