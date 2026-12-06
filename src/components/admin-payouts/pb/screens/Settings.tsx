"use client";

// Cycle Settings keeps its full global-policy editor (cycle, threshold, delay,
// approval, hold-all, per-vendor drawer). Stage 2 only re-skins it to the
// Professional Blue tokens; no field, action or endpoint was removed.

import { SettingsScreen as StitchSettings } from "@/components/admin-payouts/stitch/screens/Settings";
import { LegacyFrame } from "./LegacyFrame";

export function SettingsScreen() {
  return (
    <LegacyFrame>
      <StitchSettings />
    </LegacyFrame>
  );
}
