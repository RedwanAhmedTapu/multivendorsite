import { redirect } from "next/navigation";

// Consolidated into /admin-dashboard/campaigns (see
// AI_CONTEXT/admin-campaigns-vs-promotions-programmes-audit.md). Old bookmarks
// and links keep working.
export default function Page() {
  redirect("/admin-dashboard/campaigns");
}
