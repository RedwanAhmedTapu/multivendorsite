"use client";

// Frame for the two configuration screens (Vendor Rules, Cycle Settings) that
// still contain live policy mutation logic. Their markup is unchanged — this
// only re-scopes the Stitch utility layer to Professional Blue via
// `.payout-console.pb-legacy`. The Material Symbols icon font the preserved
// markup uses is self-hosted and declared in pb.css (@font-face) so it is
// available on first render instead of arriving via a late third-party
// stylesheet.

import type { ReactNode } from "react";

export function LegacyFrame({ children }: { children: ReactNode }) {
  return (
    <div className="payout-console pb-legacy min-h-full bg-[var(--s-surface)]">
      <div className="px-3 pb-4 pt-2 sm:px-5 sm:pb-5 sm:pt-3 lg:px-6 lg:pb-6 lg:pt-4">{children}</div>
    </div>
  );
}
