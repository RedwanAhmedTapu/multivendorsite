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
      <div className="p-3 sm:p-5 lg:p-6">{children}</div>
    </div>
  );
}
