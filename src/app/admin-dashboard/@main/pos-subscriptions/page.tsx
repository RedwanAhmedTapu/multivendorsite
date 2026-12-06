import { redirect } from "next/navigation";

// POS subscriptions are managed as ordinary plans under Subscriptions now
// (a "pos" feature on a plan). This route stays only so old bookmarks work.
export default function LegacyPosSubscriptionsPage() {
  redirect("/admin-dashboard/subscriptions");
}
