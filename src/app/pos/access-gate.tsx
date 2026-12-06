// app/pos/access-gate.tsx
"use client";

// The POS server checks every screen passes before rendering:
//   1. the signed-in session holds posAccess (vendor owner or staff grant);
//   2. the vendor's subscription answers /pos/subscription;
//   3. /pos/me resolves the operator and its grants.
// The vendor dashboard layout already enforces the VENDOR/EMPLOYEE roles, so
// this gate does not repeat the route guard. Everything here is display logic —
// every POS API call re-checks the same rules on the server.

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import {
  useGetPosMeQuery,
  useGetSubscriptionQuery,
  type PosMe,
  type PosSubscriptionStatus,
} from "@/features/posApi";
import { useGetMeQuery } from "@/features/authApi";
import { usePermissions } from "@/hooks/usePermissions";

export interface PosAccess {
  me: PosMe;
  sub: PosSubscriptionStatus;
}

function Screen({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm">
        <div className="mx-auto mb-3 grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 text-white shadow-[0_4px_12px_rgba(124,58,237,0.28)]">
          <span className="text-base font-extrabold">F</span>
        </div>
        <div className="mb-1 text-base font-extrabold text-slate-900">{title}</div>
        <div className="text-sm text-slate-500">{children}</div>
      </div>
    </div>
  );
}

export default function PosAccessGate({
  children,
}: {
  children: (access: PosAccess) => ReactNode;
}) {
  const { data: meRes, isLoading, isError } = useGetMeQuery();
  const { can } = usePermissions();
  const me = meRes?.data;
  // Defer mounting the subscription gate by one commit: it subscribes to the
  // same store (/subscription + /pos/me) this component already reads, and
  // subscribing inside the render pass can update a component while another
  // renders. A post-mount flag moves the child's first subscribe past commit.
  const [gateReady, setGateReady] = useState(false);
  useEffect(() => {
    setGateReady(true);
  }, []);

  if (isLoading) return <Screen title="Loading…" />;
  if (isError || !me) {
    return (
      <Screen title="Sign in required">
        Sign in with your store account to open the POS.{" "}
        <Link href="/login" className="font-bold text-violet-600 underline">
          Sign in
        </Link>
      </Screen>
    );
  }
  if (!can("posAccess")) {
    return (
      <Screen title="No POS access">
        {me.role === "EMPLOYEE" && me.vendorId
          ? "Ask your store owner to give you POS Terminal Access."
          : "The POS is available to vendor stores and their staff only."}
      </Screen>
    );
  }
  if (!gateReady) return <Screen title="Loading…" />;
  return <Gate>{children}</Gate>;
}

function Gate({ children }: { children: (access: PosAccess) => ReactNode }) {
  const sub = useGetSubscriptionQuery();
  const posMe = useGetPosMeQuery();

  if (sub.isLoading || posMe.isLoading) return <Screen title="Loading…" />;
  const status = (sub.error ?? posMe.error) as { status?: number } | undefined;
  if (sub.isError || posMe.isError || !sub.data?.data || !posMe.data?.data) {
    return (
      <Screen title={status?.status === 403 ? "No POS access" : "POS unavailable"}>
        {status?.status === 403
          ? "Your account can't open this store's POS."
          : "The POS couldn't be loaded. Please try again."}
      </Screen>
    );
  }
  return <>{children({ me: posMe.data.data, sub: sub.data.data })}</>;
}
