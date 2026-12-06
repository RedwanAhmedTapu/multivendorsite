"use client";

// Vendor Rules keeps its full editing workflow (overrides, holds/pauses, CSV
// export). Stage 2 only re-skins it to the Professional Blue tokens; no field,
// action or endpoint was removed.

import { RulesScreen as StitchRules } from "@/components/admin-payouts/stitch/screens/Rules";
import { LegacyFrame } from "./LegacyFrame";

export function RulesScreen() {
  return (
    <LegacyFrame>
      <StitchRules />
    </LegacyFrame>
  );
}
