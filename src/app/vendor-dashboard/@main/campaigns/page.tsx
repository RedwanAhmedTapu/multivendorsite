// Vendor → Campaigns — published programmes the store can join, plus the
// vendor's own registrations (edit price/stock, withdraw) as a second tab.
import { VendorCampaignsScreen } from "@/components/vendor-campaigns/VendorCampaigns";

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  return <VendorCampaignsScreen initialTab={tab === "registrations" ? "registrations" : "campaigns"} />;
}
