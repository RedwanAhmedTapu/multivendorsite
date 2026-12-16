"use client";
import React, { useRef, useState } from "react";
import { toast } from "sonner";
import { Upload, Loader2, X, ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useUploadBlogImageMutation } from "@/features/blogApi";

// R2 returns a KEY, not a full URL (see blog-module README). Set this
// once for the whole admin app — same convention as the blog site's
// NEXT_PUBLIC_R2_PUBLIC_DOMAIN.
const R2_PUBLIC_DOMAIN = process.env.NEXT_PUBLIC_R2_PUBLIC_DOMAIN || "";

export function resolveBlogImageUrl(key?: string | null): string | undefined {
  if (!key) return undefined;
  if (/^https?:\/\//i.test(key)) return key;
  if (!R2_PUBLIC_DOMAIN) return undefined;
  return `${R2_PUBLIC_DOMAIN.replace(/\/$/, "")}/${key.replace(/^\//, "")}`;
}

/**
 * value / onChange carry the raw R2 KEY (never a full URL) — matches
 * BlogPost.featuredImage / BlogSiteSettings.logoUrl etc.
 */
export function BlogImageUploader({
  value,
  onChange,
  label = "Image",
  aspect = "16 / 9",
  error,
}: {
  value?: string | null;
  onChange: (key: string | null) => void;
  label?: string;
  aspect?: string;
  error?: boolean;
}) {
  const [uploadImage, { isLoading }] = useUploadBlogImageMutation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const previewUrl = resolveBlogImageUrl(value);

  async function handleFile(file: File) {
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File size must not exceed 5MB");
      return;
    }
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await uploadImage(formData).unwrap();
      onChange(res.file.url); // raw R2 key
      toast.success("Image uploaded");
    } catch (err: any) {
      toast.error(err?.data?.message || "Upload failed");
    }
  }

  return (
    <div>
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) handleFile(file);
        }}
        onClick={() => inputRef.current?.click()}
        className={cn(
          "relative w-full cursor-pointer overflow-hidden rounded-lg border border-dashed transition",
          error
            ? "border-rose-300 bg-rose-50/40"
            : isDragging
              ? "border-primary bg-primary-tint/50"
              : "border-slate-200 bg-slate-50/60 hover:border-slate-300 hover:bg-slate-50"
        )}
        style={{ aspectRatio: aspect }}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
            e.target.value = "";
          }}
        />

        {previewUrl ? (
          <>
            { }
            <img src={previewUrl} alt={label} className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onChange(null); }}
              className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-slate-900/60 text-white transition hover:bg-slate-900/80"
              title="Remove image"
            >
              <X size={12} />
            </button>
          </>
        ) : value && !R2_PUBLIC_DOMAIN ? (
          <div className="flex flex-col items-center justify-center px-3 py-4 text-center">
            <ImageIcon size={18} className="text-slate-400" />
            <p className="mt-1.5 text-[10.5px] text-slate-400">
              Key saved (<code className="rounded bg-slate-100 px-1">{value}</code>) — set NEXT_PUBLIC_R2_PUBLIC_DOMAIN to preview
            </p>
          </div>
        ) : isLoading ? (
          <div className="flex flex-col items-center justify-center gap-1.5 py-6">
            <Loader2 size={18} className="animate-spin text-primary" />
            <p className="text-[11px] font-medium text-slate-500">Uploading…</p>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-0.5 px-3 py-5 text-center">
            <Upload size={17} className="text-slate-400" />
            <p className="text-[11.5px] font-semibold text-slate-600">Click or drag an image</p>
            <p className="text-[10px] text-slate-400">PNG, JPG, WEBP — up to 5MB</p>
          </div>
        )}
      </div>
    </div>
  );
}
