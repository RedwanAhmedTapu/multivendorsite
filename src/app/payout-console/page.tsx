import { redirect } from "next/navigation";

// The console now lives at the real admin payout URL. Keep this alias working
// for old links and preserve the selected tab.
export default async function PayoutConsoleRedirect({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const tab = typeof sp.tab === "string" ? sp.tab : "overview";
  redirect(`/admin-dashboard/payouts?tab=${encodeURIComponent(tab)}`);
}
