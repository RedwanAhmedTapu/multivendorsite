import { redirect } from "next/navigation";

// The POS-only subscription page is gone: plans, checkout and payment history
// now live in the unified subscription page. Gateway returns that still land
// on the old URL are forwarded with their query string intact.
export default async function LegacyPosBillingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (typeof v === "string") qs.set(k, v);
    else if (Array.isArray(v)) v.forEach((x) => qs.append(k, x));
  }
  const suffix = qs.toString();
  redirect(`/vendor-dashboard/subscription${suffix ? `?${suffix}` : ""}`);
}
