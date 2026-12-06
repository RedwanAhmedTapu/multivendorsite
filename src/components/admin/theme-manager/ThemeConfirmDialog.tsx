"use client";

// Confirmation dialog shared by the storefront theme editors. The action's
// plain-word summary (what goes live) is rendered as a bullet list.

import { Loader2 } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { ThemeConfirmState } from "./useThemeDraftEditor";

export default function ThemeConfirmDialog({ confirm, busy, onClose }: {
  confirm: ThemeConfirmState | null;
  busy: boolean;
  onClose: () => void;
}) {
  return (
    <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && !busy && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{confirm?.title}</AlertDialogTitle>
          <AlertDialogDescription>{confirm?.description}</AlertDialogDescription>
        </AlertDialogHeader>
        {confirm?.lines?.length ? (
          <ul className="list-disc space-y-1 pl-5 text-[12px] text-slate-600">
            {confirm.lines.map((line) => <li key={line}>{line}</li>)}
          </ul>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={busy}
            className={confirm?.destructive ? "bg-rose-600 hover:bg-rose-700" : undefined}
            onClick={async (e) => {
              e.preventDefault();
              const current = confirm;
              if (!current) return;
              await current.run();
              onClose();
            }}
          >
            {busy ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
            {confirm?.confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
