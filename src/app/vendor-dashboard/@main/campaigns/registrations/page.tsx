// Legacy URL — registrations now live inside /vendor-dashboard/campaigns as a tab.
import { redirect } from "next/navigation";

export default function Page() {
  redirect("/vendor-dashboard/campaigns?tab=registrations");
}
