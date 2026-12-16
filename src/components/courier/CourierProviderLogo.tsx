"use client";

// Shared courier provider branding: logo image (R2 key resolved via
// getFileUrl) with an initials/icon fallback, plus the logo upload field
// used by provider create/edit. One component for every surface that shows
// provider identity — do not re-implement per page.

import { useRef, useState } from "react";
import { Building2, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { getFileUrl } from "@/lib/media";
import { useUploadCourierLogoMutation } from "@/features/courierApi";
import { cx } from "@/components/payouts/ui";

const LOGO_TYPES = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
const LOGO_MAX_BYTES = 1024 * 1024; // 1MB — mirrors the backend limit

export function providerInitials(provider: { name?: string; displayName?: string }) {
  const label = provider.displayName || provider.name || "?";
  return label
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function CourierProviderBrand({
  name,
  displayName,
  logo,
  size = 36,
  className,
}: {
  name?: string;
  displayName?: string;
  logo?: string | null;
  /** px — rendered square, logo uses object-fit: contain */
  size?: number;
  className?: string;
}) {
  const url = getFileUrl(logo);
  const dim = { width: size, height: size };
  const iconSize = Math.round(size * 0.45);

  if (url) {
    return (
      <img
        src={url}
        alt={displayName || name || "Courier provider"}
        style={dim}
        className={cx("shrink-0 rounded-md border border-slate-200 bg-white object-contain", className)}
      />
    );
  }

  return (
    <span
      style={dim}
      className={cx(
        "grid shrink-0 place-items-center rounded-md bg-slate-100 font-semibold text-slate-500",
        className
      )}
      aria-hidden="true"
    >
      {providerInitials({ name, displayName }) ? (
        <span style={{ fontSize: Math.max(10, iconSize * 0.55) }}>
          {providerInitials({ name, displayName })}
        </span>
      ) : (
        <Building2 style={{ width: iconSize, height: iconSize }} />
      )}
    </span>
  );
}

/**
 * Logo upload/preview/replace/remove control. `value` is the stored logo
 * reference (R2 key or URL); `onChange` receives the new key, or null to
 * remove. Uploads go through POST /api/courier/admin/providers/logo.
 */
export function CourierProviderLogoField({
  value,
  onChange,
  disabled,
}: {
  value?: string | null;
  onChange: (key: string | null) => void;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploadLogo, { isLoading }] = useUploadCourierLogoMutation();
  const [previewKey, setPreviewKey] = useState<string | null>(null);

  const current = previewKey ?? value ?? null;
  const previewUrl = getFileUrl(current);

  const handleFile = async (file: File) => {
    if (!LOGO_TYPES.includes(file.type)) {
      toast.error("Unsupported file type", {
        description: "Logo must be a PNG, JPG/JPEG or WebP image.",
      });
      return;
    }
    if (file.size > LOGO_MAX_BYTES) {
      toast.error("File too large", { description: "Logo must be 1MB or smaller." });
      return;
    }
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await uploadLogo(formData).unwrap();
      const key = res.data?.key;
      if (!key) throw new Error("No key returned");
      setPreviewKey(key);
      onChange(key);
      toast.success("Logo uploaded.");
    } catch (error: any) {
      toast.error("Logo upload failed", {
        description: error?.data?.message || "Please try again.",
      });
    }
  };

  const handleRemove = () => {
    setPreviewKey(null);
    onChange(null);
  };

  return (
    <div className="flex items-center gap-3">
      <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
        {previewUrl ? (
          <img src={previewUrl} alt="Provider logo preview" className="h-full w-full object-contain" />
        ) : (
          <ImagePlus className="h-5 w-5 text-slate-300" />
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <input
          ref={inputRef}
          type="file"
          accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
            e.target.value = "";
          }}
        />
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={disabled || isLoading}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            {isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}
            {current ? "Replace logo" : "Upload logo"}
          </button>
          {current && (
            <button
              type="button"
              disabled={disabled}
              onClick={handleRemove}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] font-medium text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" /> Remove
            </button>
          )}
        </div>
        <p className="text-[10px] leading-4 text-slate-400">
          PNG, JPG or WebP · max 1MB · recommended 256×256 square. Saved with the provider.
        </p>
      </div>
    </div>
  );
}
