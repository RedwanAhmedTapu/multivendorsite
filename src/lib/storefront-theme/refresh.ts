// lib/storefront-theme/refresh.ts
//
// Browser helper: after Publish / Restore-previous, ask the Next server to
// expire the SSR cache tags immediately. The route re-verifies the admin's
// bearer token against the backend, so no shared secret exists in the browser
// and none is added here. Failure is never fatal — the 5-minute safety net
// still applies, and the editor says so.

export async function expireStorefrontThemeCaches(
  accessToken: string | null,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  if (!accessToken) return false;
  try {
    const res = await fetchImpl("/api/revalidate-homepage", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ scope: "all" }),
      cache: "no-store",
    });
    if (!res.ok) return false;
    const body = (await res.json().catch(() => null)) as { success?: boolean; revalidated?: unknown } | null;
    return body?.success === true && Array.isArray(body.revalidated);
  } catch {
    return false;
  }
}
