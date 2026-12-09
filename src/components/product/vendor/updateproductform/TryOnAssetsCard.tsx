"use client";

// Vendor › Edit product › Virtual Try-On assets.
// Upload / preview / replace / delete the garment image shoppers' try-on
// renders need. Matches the product form's inline-style palette.

import React, { useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import {
  useTryOnProductAssetsQuery, useTryOnUploadAssetMutation, useTryOnDeleteAssetMutation,
} from "@/features/tryOnApi";
import { apiError } from "@/features/billingApi";

const C = {
  border: "#E5EAF2", borderSoft: "#F0F4FA", panelBg: "#FAFBFD",
  primary: "#1682D4", danger: "#DC5252", muted: "#64748B", faint: "#9BAABB",
};

export default function TryOnAssetsCard({ productId }: { productId: string }) {
  const { data, isLoading, isError, refetch } = useTryOnProductAssetsQuery(productId);
  const [upload, { isLoading: uploading }] = useTryOnUploadAssetMutation();
  const [del, { isLoading: deleting }] = useTryOnDeleteAssetMutation();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const assets = data?.data?.assets ?? [];
  const garment = assets.find((a) => a.assetType === "GARMENT_IMAGE" && a.status === "READY") ?? assets[0];
  const categoryEnabled = data?.data?.categoryEnabled === true;

  const onFile = async (f: File | null) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) { toast.error("Please choose an image file"); return; }
    if (f.size > 10 * 1024 * 1024) { toast.error("Image must be under 10MB"); return; }
    setBusy(true);
    try {
      await upload({ productId, file: f, assetType: "GARMENT_IMAGE" }).unwrap();
      toast.success(garment ? "Try-on image replaced" : "Try-on image uploaded");
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const onDelete = async () => {
    if (!garment) return;
    setBusy(true);
    try {
      await del({ productId, assetId: garment.id }).unwrap();
      toast.success("Try-on image removed");
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ background: "#fff", border: `1.5px solid ${C.border}`, borderRadius: 14, boxShadow: "0 1px 3px rgba(0,0,0,0.04)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 18px", borderBottom: `1px solid ${C.borderSoft}`, background: C.panelBg, borderRadius: "12px 12px 0 0" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 32, height: 32, borderRadius: 9, background: "#EEF3FB", display: "grid", placeItems: "center" }}>
            <ImagePlus size={15} color={C.primary} />
          </div>
          <div>
            <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "#0D1B2E" }}>Virtual Try-On</p>
            <p style={{ margin: 0, fontSize: 11, color: C.muted }}>Garment image used by the shopper try-on</p>
          </div>
        </div>
        <span style={{ fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 20, background: categoryEnabled ? "#E9F8F0" : "#FFF6E5", color: categoryEnabled ? "#12805A" : "#9A6A0F" }}>
          {categoryEnabled ? "Category ON" : "Category OFF"}
        </span>
      </div>
      <div style={{ padding: "14px 18px" }}>
        {isLoading ? (
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: C.muted, fontSize: 12 }}><Loader2 size={14} className="animate-spin" /> Loading…</div>
        ) : isError ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <p style={{ margin: 0, fontSize: 12, color: C.danger }}>Couldn't load try-on assets.</p>
            <button onClick={() => refetch()} style={{ fontSize: 12, fontWeight: 600, color: C.primary, background: "none", border: "none", cursor: "pointer" }}>Retry</button>
          </div>
        ) : (
          <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
            {garment?.url ? (
              <img src={garment.url} alt="Try-on garment" style={{ width: 96, height: 96, objectFit: "contain", borderRadius: 10, border: `1px solid ${C.border}`, background: C.panelBg }} />
            ) : (
              <div style={{ width: 96, height: 96, borderRadius: 10, border: `1.5px dashed ${C.border}`, background: C.panelBg, display: "grid", placeItems: "center", color: C.faint, fontSize: 11, textAlign: "center", padding: 6 }}>
                No image
              </div>
            )}
            <div style={{ flex: 1, minWidth: 200 }}>
              <p style={{ margin: "0 0 4px", fontSize: 12, fontWeight: 600, color: "#0D1B2E" }}>
                {garment ? "Garment image ready" : "No garment image yet"}
              </p>
              <p style={{ margin: "0 0 10px", fontSize: 11, color: C.muted, lineHeight: 1.5 }}>
                {categoryEnabled
                  ? "Shoppers see the try-on button on this product once the plan includes virtual try-on."
                  : "Ask admin to enable try-on for this product's category before uploading."}
              </p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
                <button
                  onClick={() => fileRef.current?.click()}
                  disabled={busy || uploading || deleting || !categoryEnabled}
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 9, border: `1.5px solid ${C.primary}`, background: C.primary, color: "#fff", fontSize: 12, fontWeight: 600, cursor: busy || !categoryEnabled ? "not-allowed" : "pointer", opacity: busy || !categoryEnabled ? 0.6 : 1 }}
                >
                  {(busy || uploading) ? <Loader2 size={13} className="animate-spin" /> : garment ? <RefreshCw size={13} /> : <ImagePlus size={13} />}
                  {garment ? "Replace" : "Upload"}
                </button>
                {garment && (
                  <button
                    onClick={onDelete}
                    disabled={busy || deleting}
                    style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 9, border: `1.5px solid ${C.border}`, background: "#fff", color: C.danger, fontSize: 12, fontWeight: 600, cursor: busy ? "not-allowed" : "pointer" }}
                  >
                    {deleting ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                    Delete
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
