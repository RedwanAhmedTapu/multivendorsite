// src/components/footer/designs/types.ts
//
// The contract every footer design implements. A design receives only
// already-resolved, already-filtered data — it never reads the API, never
// decides visibility, and never touches colour beyond global palette tokens.
import type { FooterSettings } from "@/features/footerSettingsApi";
import type { ContactLine, FooterSectionKey, SocialEntry } from "../footer-designs";

export interface FooterColumnView {
  id: string;
  title: string;
  elements: { id: string; label: string; url: string; openInNewTab: boolean }[];
}

export interface FooterDesignProps {
  settings: FooterSettings;
  columns: FooterColumnView[];
  social: SocialEntry[];
  contact: ContactLine[];
  sections: FooterSectionKey[];
  containerWidth?: "full" | "wide" | "standard" | "narrow";
}
