"use client";
import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Sk } from "@/components/admin/ui/AdminSkeletons";
import { useGetBlogFooterQuery, useUpsertBlogFooterMutation, type BlogFooterColumn } from "@/features/blogApi";
import { BTN_PRIMARY, FieldLabel, INPUT, PANEL, SectionCard, TEXTAREA } from "./ui";

export default function FooterTab() {
  const { data, isLoading } = useGetBlogFooterQuery();
  const [upsertFooter, { isLoading: isSaving }] = useUpsertBlogFooterMutation();

  const [aboutTitle, setAboutTitle] = useState("About Us");
  const [aboutText, setAboutText] = useState("");
  const [facebookUrl, setFacebookUrl] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [instagramUrl, setInstagramUrl] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [copyrightText, setCopyrightText] = useState("");
  const [columns, setColumns] = useState<BlogFooterColumn[]>([]);

  useEffect(() => {
    const f = data?.data;
    if (!f) return;
    setAboutTitle(f.aboutTitle || "About Us");
    setAboutText(f.aboutText || "");
    setFacebookUrl(f.facebookUrl || "");
    setYoutubeUrl(f.youtubeUrl || "");
    setInstagramUrl(f.instagramUrl || "");
    setLinkedinUrl(f.linkedinUrl || "");
    setCopyrightText(f.copyrightText || "");
    setColumns(f.columns?.length ? f.columns : []);
  }, [data]);

  function addColumn() {
    if (columns.length >= 6) {
      toast.error("Maximum 6 footer columns");
      return;
    }
    setColumns((cols) => [...cols, { title: "New Column", sortOrder: cols.length, isVisible: true, elements: [] }]);
  }
  function removeColumn(idx: number) {
    setColumns((cols) => cols.filter((_, i) => i !== idx));
  }
  function updateColumnTitle(idx: number, title: string) {
    setColumns((cols) => cols.map((c, i) => (i === idx ? { ...c, title } : c)));
  }
  function addElement(colIdx: number) {
    setColumns((cols) =>
      cols.map((c, i) => (i === colIdx ? { ...c, elements: [...c.elements, { label: "", url: "" }] } : c))
    );
  }
  function updateElement(colIdx: number, elIdx: number, field: "label" | "url", value: string) {
    setColumns((cols) =>
      cols.map((c, i) =>
        i === colIdx ? { ...c, elements: c.elements.map((el, j) => (j === elIdx ? { ...el, [field]: value } : el)) } : c
      )
    );
  }
  function removeElement(colIdx: number, elIdx: number) {
    setColumns((cols) => cols.map((c, i) => (i === colIdx ? { ...c, elements: c.elements.filter((_, j) => j !== elIdx) } : c)));
  }

  async function handleSave() {
    if (!aboutText.trim() || !copyrightText.trim()) {
      toast.error("About text and copyright text are required");
      return;
    }
    const cleanColumns = columns
      .filter((c) => c.title.trim())
      .map((c, i) => ({
        ...c,
        sortOrder: i,
        elements: c.elements.filter((el) => el.label.trim() && el.url.trim()),
      }));
    try {
      await upsertFooter({
        aboutTitle,
        aboutText,
        facebookUrl: facebookUrl || undefined,
        youtubeUrl: youtubeUrl || undefined,
        instagramUrl: instagramUrl || undefined,
        linkedinUrl: linkedinUrl || undefined,
        copyrightText,
        columns: cleanColumns,
      }).unwrap();
      toast.success("Footer updated — live on blog.finixmart.com.bd");
    } catch (err: any) {
      toast.error(err?.data?.message || "Failed to update footer");
    }
  }

  if (isLoading) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading footer">
        {Array.from({ length: 2 }).map((_, section) => (
          <div key={section} className={cn(PANEL, "p-4")}>
            <Sk className="h-4 w-40" />
            <Sk soft className="mt-2 h-2.5 w-64 max-w-full" />
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
              {Array.from({ length: 3 }).map((_, field) => (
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
      <SectionCard title="About & social" subtitle="Shown in the footer's first column">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_2fr]">
          <div>
            <FieldLabel>About title</FieldLabel>
            <input value={aboutTitle} onChange={(e) => setAboutTitle(e.target.value)} placeholder="About Us" className={INPUT} />
          </div>
          <div>
            <FieldLabel required>About text</FieldLabel>
            <textarea
              value={aboutText}
              onChange={(e) => setAboutText(e.target.value)}
              placeholder="Welcome to the Finixmart Blog…"
              rows={3}
              className={TEXTAREA}
            />
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div><FieldLabel>Facebook</FieldLabel><input value={facebookUrl} onChange={(e) => setFacebookUrl(e.target.value)} placeholder="https://facebook.com/…" className={INPUT} /></div>
          <div><FieldLabel>YouTube</FieldLabel><input value={youtubeUrl} onChange={(e) => setYoutubeUrl(e.target.value)} placeholder="https://youtube.com/…" className={INPUT} /></div>
          <div><FieldLabel>Instagram</FieldLabel><input value={instagramUrl} onChange={(e) => setInstagramUrl(e.target.value)} placeholder="https://instagram.com/…" className={INPUT} /></div>
          <div><FieldLabel>LinkedIn</FieldLabel><input value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} placeholder="https://linkedin.com/…" className={INPUT} /></div>
        </div>
        <div className="mt-3">
          <FieldLabel required>Copyright text</FieldLabel>
          <input
            value={copyrightText}
            onChange={(e) => setCopyrightText(e.target.value)}
            placeholder="Copyright© 2026, Finixmart. All rights reserved."
            className={INPUT}
          />
        </div>
      </SectionCard>

      <SectionCard
        title="Footer columns & links"
        subtitle="Up to 6 columns, each with its own links"
        right={
          <button type="button" onClick={addColumn} disabled={columns.length >= 6} className={BTN_PRIMARY}>
            <Plus size={13} /> Add column
          </button>
        }
      >
        {columns.length === 0 ? (
          <p className="text-[12.5px] text-slate-400">No columns yet — add one (e.g. “Beauty News”, “Discover”).</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {columns.map((col, colIdx) => (
              <div key={colIdx} className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                <div className="mb-2.5 flex gap-2">
                  <input
                    value={col.title}
                    onChange={(e) => updateColumnTitle(colIdx, e.target.value)}
                    placeholder="Column title"
                    className={cn(INPUT, "font-semibold")}
                  />
                  <button
                    type="button"
                    onClick={() => removeColumn(colIdx)}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    title="Remove column"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="flex flex-col gap-2">
                  {col.elements.map((el, elIdx) => (
                    <div key={elIdx} className="flex gap-1.5">
                      <input
                        value={el.label}
                        onChange={(e) => updateElement(colIdx, elIdx, "label", e.target.value)}
                        placeholder="Link label"
                        className={cn(INPUT, "text-[12px]")}
                      />
                      <input
                        value={el.url}
                        onChange={(e) => updateElement(colIdx, elIdx, "url", e.target.value)}
                        placeholder="/blog/slug"
                        className={cn(INPUT, "text-[12px]")}
                      />
                      <button
                        type="button"
                        onClick={() => removeElement(colIdx, elIdx)}
                        className="inline-flex h-9 w-8 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                        title="Remove link"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => addElement(colIdx)}
                  className="mt-2 inline-flex items-center gap-1 text-[11.5px] font-semibold text-primary transition hover:text-primary-hover"
                >
                  <Plus size={12} /> Add link
                </button>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <div className={cn(PANEL, "flex justify-end p-3")}>
        <button type="button" onClick={handleSave} disabled={isSaving} className={BTN_PRIMARY}>
          {isSaving ? "Saving…" : "Save footer"}
        </button>
      </div>
    </div>
  );
}
