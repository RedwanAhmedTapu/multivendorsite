import type { Metadata } from "next";
import StorefrontPreviewCanvas from "@/components/storefront-preview/StorefrontPreviewCanvas";

// Preview of unpublished drafts: never indexed, never cached.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Storefront preview",
  robots: { index: false, follow: false, nocache: true },
};

export default function StorefrontPreviewPage() {
  return <StorefrontPreviewCanvas />;
}
