// Vendor → Campaigns → programme detail (variant registration).
import { VendorCampaignDetailScreen } from "@/components/vendor-campaigns/VendorCampaigns";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <VendorCampaignDetailScreen id={id} />;
}
