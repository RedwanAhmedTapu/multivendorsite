"use client";

// Storefront Virtual Try-On sheet.
// Flow: consent + photo → upload (EXIF-stripped, 24h TTL) → reserve credits
// → poll render → show result. All states handled: login required,
// unavailable, insufficient credits, provider failure (auto-refund).

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, Loader2, RotateCcw, Shirt, Upload, X } from "lucide-react";
import { toast } from "sonner";
import {
  useTryOnConfigQuery, useTryOnUploadPhotoMutation, useTryOnDeletePhotoMutation,
  useTryOnCreateReservationMutation, useTryOnReservationQuery,
  type TryOnConfig,
} from "@/features/tryOnApi";
import { apiError } from "@/features/billingApi";

const POLL_MS = 2500;
const MAX_POLLS = 40; // ~100s ceiling

interface Props {
  productId: string;
  productName?: string;
  isAuthenticated: boolean;
  onRequireAuth: () => void;
  onClose: () => void;
}

type Stage = "pick" | "working" | "done" | "error";

export function TryOnSheet({ productId, productName, isAuthenticated, onRequireAuth, onClose }: Props) {
  const router = useRouter();
  const { data: cfgRes } = useTryOnConfigQuery(productId);
  const cfg: TryOnConfig | undefined = cfgRes?.data;

  const [stage, setStage] = useState<Stage>("pick");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [photoId, setPhotoId] = useState<string | null>(null);
  const [reservationId, setReservationId] = useState<string | null>(null);
  const polls = useRef(0);

  const [uploadPhoto, { isLoading: uploading }] = useTryOnUploadPhotoMutation();
  const [deletePhoto] = useTryOnDeletePhotoMutation();
  const [createReservation, { isLoading: reserving }] = useTryOnCreateReservationMutation();

  const { data: resRes, isError: resError } = useTryOnReservationQuery(reservationId ?? "", {
    skip: !reservationId || stage !== "working",
    pollingInterval: stage === "working" ? POLL_MS : 0,
  });
  const reservation = resRes?.data;

  // cleanup uploaded photo on unmount/close
  useEffect(() => () => { if (photoId) void deletePhoto(photoId); }, [photoId, deletePhoto]);

  // drive stage from reservation status
  useEffect(() => {
    if (stage !== "working" || !reservation) return;
    polls.current += 1;
    if (reservation.status === "CONFIRMED") { setStage("done"); return; }
    if (["REFUNDED", "EXPIRED"].includes(reservation.status)) {
      setErr(reservation.failureReason ?? `Try-on ${reservation.status.toLowerCase()} — credits were refunded.`);
      setStage("error");
      return;
    }
    if (polls.current > MAX_POLLS) {
      setErr("Rendering is taking longer than usual. Credits are held and will be refunded automatically if it fails.");
      setStage("error");
    }
  }, [reservation, stage]);

  const pickFile = (f: File | null) => {
    setErr(null);
    if (!f) return;
    if (!f.type.startsWith("image/")) { setErr("Please choose an image file."); return; }
    if (f.size > 5 * 1024 * 1024) { setErr("Image must be under 5MB."); return; }
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const start = async () => {
    setErr(null);
    if (!isAuthenticated) { onRequireAuth(); return; }
    if (!file || !consent) return;
    setStage("working");
    polls.current = 0;
    try {
      const up = await uploadPhoto({ file, consent: true, consentVersion: "v1" }).unwrap();
      const pid = up.data.id;
      setPhotoId(pid);
      const res = await createReservation({
        productId,
        photoId: pid,
        idempotencyKey: `tryon:${productId}:${pid}:${Date.now()}`,
      }).unwrap();
      setReservationId(res.data.id);
    } catch (e: any) {
      const code = e?.data?.code ?? "";
      const msg = apiError(e);
      if (/INSUFFICIENT|CREDITS|BUDGET/i.test(code + msg)) {
        setErr(`Not enough try-on credits for this item (${cfg?.costCredits ?? 1} credit${(cfg?.costCredits ?? 1) === 1 ? "" : "s"} needed).`);
      } else if (code === "TRY_ON_CATEGORY_DISABLED" || code === "NOT_ELIGIBLE" || code === "FEATURE_NOT_IN_PLAN") {
        setErr("Try-on isn't available for this product right now.");
      } else {
        setErr(msg || "Couldn't start the try-on. Please try again.");
      }
      setStage("error");
    }
  };

  const reset = () => {
    setStage("pick"); setFile(null); setPreview(null); setConsent(false);
    setErr(null); setPhotoId(null); setReservationId(null); polls.current = 0;
  };

  const busy = stage === "working" || uploading || reserving;

  return (
    <div className="fixed inset-0 z-[120] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Virtual try-on">
      <div className="absolute inset-0 bg-[#15324B]/45 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl border border-[#E2EAF1] bg-white shadow-[0_24px_60px_-20px_rgba(21,50,75,0.35)] sm:max-w-md sm:rounded-2xl">
        {/* header */}
        <div className="flex items-center justify-between border-b border-[#E2EAF1] px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary-tint text-primary"><Shirt className="h-3.5 w-3.5" /></span>
            <div>
              <h2 className="text-[14px] font-semibold text-[#172B3A]">Virtual try-on</h2>
              {productName && <p className="max-w-[220px] truncate text-[11px] text-[#647789]">{productName}</p>}
            </div>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded p-1 text-[#647789] hover:bg-[#EFF4F9] hover:text-[#172B3A]"><X className="h-4 w-4" /></button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3.5">
          {!isAuthenticated ? (
            <div className="py-6 text-center">
              <p className="text-[13px] text-[#33475B]">Sign in to try this on — it uses 1 credit from the shop's plan.</p>
              <button onClick={onRequireAuth} className="mt-3 inline-flex h-9 items-center rounded-lg bg-primary px-4 text-[12px] font-semibold text-white hover:bg-primary-hover">Sign in to continue</button>
            </div>
          ) : stage === "pick" ? (
            <div className="space-y-3">
              <p className="text-[12px] leading-5 text-[#647789]">
                Upload a photo of yourself to see this {cfg?.type?.toLowerCase() ?? "item"} on you.
                {cfg?.costCredits ? <span className="font-semibold text-[#33475B]"> Costs {cfg.costCredits} credit{cfg.costCredits === 1 ? "" : "s"}.</span> : null}
              </p>
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#C9D6E2] bg-[#F6F9FC]/60 px-4 py-8 text-center transition-colors hover:border-primary/50">
                {preview ? (
                  <img src={preview} alt="Your photo" className="max-h-48 rounded-lg object-contain" />
                ) : (
                  <>
                    <Camera className="h-6 w-6 text-[#8AA0B2]" />
                    <span className="text-[12px] font-medium text-[#33475B]">Tap to add your photo</span>
                    <span className="text-[11px] text-[#647789]">JPG/PNG/WebP · up to 5MB · face-forward works best</span>
                  </>
                )}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => pickFile(e.target.files?.[0] ?? null)} />
              </label>
              {preview && (
                <button onClick={() => { setFile(null); setPreview(null); }} className="text-[11px] font-semibold text-primary hover:underline">Remove photo</button>
              )}
              <label className="flex items-start gap-2 rounded-lg border border-[#E2EAF1] bg-[#F6F9FC] px-3 py-2.5">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-primary" />
                <span className="text-[11.5px] leading-4 text-[#33475B]">
                  I agree my photo may be processed to create this try-on. It's stored privately and auto-deleted within 24 hours.
                </span>
              </label>
              {err && <p className="rounded-md border border-[#F2C4C4] bg-[#FDECEC] px-3 py-2 text-[12px] text-[#C03B3B]">{err}</p>}
            </div>
          ) : stage === "working" ? (
            <div className="flex flex-col items-center py-10 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="mt-3 text-[13px] font-semibold text-[#172B3A]">Creating your try-on…</p>
              <p className="mt-1 text-[11.5px] text-[#647789]">Usually takes a few seconds. Credits are held until it succeeds.</p>
              {reservation?.status === "RENDERING" && <p className="mt-2 text-[11px] text-[#8AA0B2]">Rendering</p>}
            </div>
          ) : stage === "done" ? (
            <div className="space-y-3">
              {reservation?.resultUrl ? (
                <img src={reservation.resultUrl} alt="Try-on result" className="w-full rounded-xl object-contain" />
              ) : (
                <div className="rounded-xl bg-[#F6F9FC] px-4 py-8 text-center text-[12px] text-[#647789]">Result is being prepared…</div>
              )}
              <p className="flex items-center gap-1.5 text-[11.5px] text-[#12805A]"><Check className="h-3.5 w-3.5" /> Done — {reservation?.credits ?? cfg?.costCredits ?? 1} credit used. Result auto-deletes in 24h.</p>
            </div>
          ) : (
            <div className="space-y-3 py-2 text-center">
              <p className="text-[13px] font-semibold text-[#172B3A]">Try-on didn't complete</p>
              <p className="text-[12px] leading-5 text-[#647789]">{err}</p>
            </div>
          )}
        </div>

        {/* footer */}
        <div className="flex flex-wrap justify-end gap-2 border-t border-[#E2EAF1] px-4 py-2.5">
          {stage === "pick" && (
            <>
              <button onClick={onClose} className="inline-flex h-9 items-center rounded-lg border border-[#C9D6E2] bg-white px-3.5 text-[12px] font-semibold text-[#15324B] hover:bg-[#F6F9FC]">Cancel</button>
              <button onClick={start} disabled={!file || !consent || busy} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-[12px] font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50">
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                Try it on{cfg?.costCredits ? ` · ${cfg.costCredits}cr` : ""}
              </button>
            </>
          )}
          {stage === "error" && (
            <>
              <button onClick={onClose} className="inline-flex h-9 items-center rounded-lg border border-[#C9D6E2] bg-white px-3.5 text-[12px] font-semibold text-[#15324B] hover:bg-[#F6F9FC]">Close</button>
              <button onClick={reset} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-[12px] font-semibold text-white hover:bg-primary-hover"><RotateCcw className="h-3.5 w-3.5" />Try again</button>
            </>
          )}
          {stage === "done" && (
            <button onClick={reset} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-[12px] font-semibold text-white hover:bg-primary-hover"><RotateCcw className="h-3.5 w-3.5" />Try another photo</button>
          )}
        </div>
      </div>
    </div>
  );
}
