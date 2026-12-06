// src/components/courier/CourierShell.tsx
//
// The single shell for the four Courier tabs:
//   Providers · Credentials · Location Sync · Mapping
//
// One title, one environment switch, the booking-environment note, the
// PRODUCTION warning and the tab strip live here so no tab repeats them.

"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import {
  Building2,
  Eye,
  KeyRound,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Truck,
} from "lucide-react";
import { Badge, Notice, PageHeader, PayoutShell, cx } from "@/components/payouts/ui";
import { useCourierEnvironment, type CourierEnv } from "./CourierEnvironment";

export type CourierTabKey = "providers" | "credentials" | "sync" | "mapping";

const TABS: { key: CourierTabKey; label: string; href: string; icon: ReactNode }[] = [
  { key: "providers", label: "Providers", href: "/admin-dashboard/courier", icon: <Building2 /> },
  { key: "credentials", label: "Credentials", href: "/admin-dashboard/courier/credentials", icon: <KeyRound /> },
  { key: "sync", label: "Location Sync", href: "/admin-dashboard/courier/sync", icon: <RefreshCw /> },
  { key: "mapping", label: "Mapping", href: "/admin-dashboard/courier/mapping", icon: <MapPin /> },
];

export function CourierShell({
  activeTab,
  title,
  description,
  actions,
  children,
}: {
  activeTab: CourierTabKey;
  title: string;
  description: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const {
    environment,
    setEnvironment,
    activeEnvironment,
    activeEnvironmentReason,
    serverInfoLoading,
    serverInfoError,
  } = useCourierEnvironment();
  const production = environment === "PRODUCTION";
  const suffix = `?env=${environment}`;

  // The VIEWING environment (`environment`) only chooses which data the admin
  // screens show. The LIVE system environment (`activeEnvironment`) is what
  // quotes, booking and lookups use. Only a well-formed answer may name it:
  // loading, a failed request and an unexpected value all read "Unknown".
  const live = activeEnvironment;
  const liveKnown = live !== null;
  const liveProduction = live === "PRODUCTION";
  const reasonLabel =
    activeEnvironmentReason === "FORCED_BY_SERVER"
      ? "server flag"
      : activeEnvironmentReason === "SETTING"
        ? "admin setting"
        : activeEnvironmentReason === "DEFAULT"
          ? "default"
          : null;
  const liveTitle = serverInfoLoading
    ? "Asking the server which environment the live system uses…"
    : serverInfoError
      ? "The server did not answer. The live environment is unknown, not assumed to be Production."
      : activeEnvironmentReason === "FORCED_BY_SERVER"
        ? "COURIER_BOOKING_ENV=sandbox is set on the server; it forces Sandbox and the stored setting cannot lift it."
        : activeEnvironmentReason === "SETTING"
          ? "Set by an admin in the Active environment card."
          : "No stored setting: the live system defaults to Sandbox.";
  const mismatch = liveKnown && live !== environment;
  const labelOf = (env: CourierEnv) => (env === "PRODUCTION" ? "Production" : "Sandbox");

  return (
    <PayoutShell>
      <PageHeader
        icon={<Truck />}
        title={title}
        subtitle={description}
        badge={
          <Badge tone={production ? "red" : "green"} dot>
            {production ? "Production" : "Sandbox"}
          </Badge>
        }
        actions={actions}
      />

      <div className="mb-2 rounded-lg border border-slate-200 bg-white p-2.5">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5" title={liveTitle}>
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Live system uses
            </span>
            <Badge tone={liveProduction ? "red" : liveKnown ? "green" : "slate"} dot>
              {live ? labelOf(live) : "Unknown"}
            </Badge>
            {reasonLabel && (
              <Badge tone={activeEnvironmentReason === "FORCED_BY_SERVER" ? "amber" : "slate"}>
                {reasonLabel}
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <Eye className="h-3.5 w-3.5" /> Viewing
            </span>
            <div className="inline-flex rounded-md border border-slate-200 p-0.5" role="group" aria-label="Viewing environment">
              {(["SANDBOX", "PRODUCTION"] as CourierEnv[]).map((env) => {
                const on = environment === env;
                return (
                  <button
                    key={env}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setEnvironment(env)}
                    className={cx(
                      "rounded px-2.5 py-1 text-[12px] font-medium transition-colors",
                      on
                        ? env === "PRODUCTION"
                          ? "bg-rose-600 text-white"
                          : "bg-primary text-white"
                        : "text-slate-600 hover:bg-slate-100",
                    )}
                  >
                    {labelOf(env)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {mismatch && live && (
        <p className="mb-3 text-[11px] leading-5 text-amber-700">
          You are viewing {labelOf(environment)} data, but the live system uses{" "}
          {labelOf(live)}. Sync, connection tests and mapping writes here still use{" "}
          {labelOf(environment)}.
        </p>
      )}

      {production && (
        <div className="mb-3">
          <Notice tone="red">
            <span className="inline-flex items-center gap-1.5">
              <ShieldAlert className="h-3.5 w-3.5" />
              You are working on PRODUCTION. Sync, connection tests and mapping writes call the live
              provider APIs and write production data.
            </span>
          </Notice>
        </div>
      )}

      <nav
        aria-label="Courier sections"
        className="-mx-3 mb-4 overflow-x-auto border-b border-slate-200 px-3 sm:-mx-5 sm:px-5"
      >
        <div className="flex min-w-max gap-0.5 md:min-w-0 md:w-full md:flex-wrap">
          {TABS.map((tab) => {
            const on = tab.key === activeTab;
            return (
              <Link
                key={tab.key}
                href={`${tab.href}${suffix}`}
                aria-current={on ? "page" : undefined}
                className={cx(
                  "relative flex items-center gap-1.5 px-2 pb-2.5 pt-1 text-[13px] font-medium transition-colors sm:px-2.5",
                  on ? "text-primary" : "text-slate-500 hover:text-slate-800",
                )}
              >
                <span className="[&>svg]:h-3.5 [&>svg]:w-3.5">{tab.icon}</span>
                {tab.label}
                <span
                  aria-hidden
                  className={cx(
                    "absolute inset-x-1 -bottom-px h-0.5 rounded-full",
                    on ? "bg-primary" : "bg-transparent",
                  )}
                />
              </Link>
            );
          })}
        </div>
      </nav>

      {children}
    </PayoutShell>
  );
}
