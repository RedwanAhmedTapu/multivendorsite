// src/components/courier/CourierEnvironment.tsx
//
// Two separate things, deliberately:
//
//   · LIVE SYSTEM — the one active environment resolved on the server. Checkout
//     quotes, stored-rate lookups, warehouse pickup mapping, booking, pickup and
//     tracking all use it. It is read-only here; the admin changes it from the
//     Active environment card (PUT /courier/hub/active-environment).
//   · VIEWING — the data these admin screens display. Shared via ?env= so a
//     link is shareable, and via localStorage so a reload keeps the last choice.
//
// Every action that calls a provider or writes data passes through
// requestConfirm(), which opens one in-page modal naming the provider, the
// action and the VIEWED environment in large text. The environment is sent
// explicitly on every API call — the server rejects a request that omits it
// instead of assuming PRODUCTION.

"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ShieldAlert } from "lucide-react";
import { Button, Modal, cx } from "@/components/payouts/ui";
import {
  useGetCourierServerInfoQuery,
  type ActiveEnvironmentReason,
  type CourierServerInfo,
} from "@/features/courierHubApi";

export type CourierEnv = "SANDBOX" | "PRODUCTION";

const STORAGE_KEY = "courier:environment";

function normalize(value: string | null | undefined): CourierEnv | null {
  const upper = (value ?? "").trim().toUpperCase();
  return upper === "SANDBOX" || upper === "PRODUCTION" ? (upper as CourierEnv) : null;
}

export interface ConfirmRequest {
  /** Provider display name, shown in large text when present. */
  provider?: string;
  /** Imperative action, e.g. "start a location sync". Shown in large text. */
  action: string;
  /** Optional extra explanation under the action. */
  detail?: ReactNode;
  /** Overrides the environment-derived button label (e.g. "Delete permanently"). */
  confirmLabel?: string;
  /** Use danger styling even when the environment is SANDBOX. */
  destructive?: boolean;
}

interface PendingConfirm extends ConfirmRequest {
  resolve: (ok: boolean) => void;
}

interface CourierEnvironmentValue {
  /** VIEWING environment — the data the admin screens display. */
  environment: CourierEnv;
  setEnvironment: (env: CourierEnv) => void;
  /** True when the VIEWING environment is PRODUCTION. */
  isProduction: boolean;
  /** LIVE system environment resolved by the server; null while unknown. */
  activeEnvironment: CourierEnv | null;
  activeEnvironmentReason: ActiveEnvironmentReason | null;
  forcedByServer: boolean;
  serverInfo?: CourierServerInfo;
  serverInfoLoading: boolean;
  /** The server-info request finished without a usable answer. */
  serverInfoError: boolean;
  /**
   * Resolves true when the admin confirms the action in the modal. The modal
   * always opens, in both environments, so the provider, action and
   * environment are named before anything is called.
   */
  requestConfirm: (request: ConfirmRequest) => Promise<boolean>;
}

const CourierEnvironmentContext = createContext<CourierEnvironmentValue | null>(null);

export function CourierEnvironmentProvider({ children }: { children: ReactNode }) {
  // Matches the server render, then the effect adopts the URL/localStorage
  // choice. The brief sandbox-first paint is safer than guessing production.
  const [environment, setEnvironmentState] = useState<CourierEnv>("SANDBOX");
  const { data, isLoading, isError } = useGetCourierServerInfoQuery();

  const pendingRef = useRef<PendingConfirm | null>(null);
  const [pending, setPending] = useState<ConfirmRequest | null>(null);

  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(STORAGE_KEY);
    } catch {
      stored = null;
    }
    const fromUrl = normalize(new URLSearchParams(window.location.search).get("env"));
    setEnvironmentState(fromUrl ?? normalize(stored) ?? "SANDBOX");
  }, []);

  // Never leave a caller awaiting a promise that can no longer settle.
  useEffect(
    () => () => {
      pendingRef.current?.resolve(false);
      pendingRef.current = null;
    },
    [],
  );

  const setEnvironment = useCallback((env: CourierEnv) => {
    setEnvironmentState(env);
    try {
      window.localStorage.setItem(STORAGE_KEY, env);
    } catch {
      /* storage can be blocked; the URL still carries the choice */
    }
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("env", env);
      window.history.replaceState(null, "", url.toString());
    } catch {
      /* non-browser environment */
    }
  }, []);

  const requestConfirm = useCallback((request: ConfirmRequest) => {
    pendingRef.current?.resolve(false);
    return new Promise<boolean>((resolve) => {
      pendingRef.current = { ...request, resolve };
      setPending(request);
    });
  }, []);

  const settle = useCallback((ok: boolean) => {
    const current = pendingRef.current;
    pendingRef.current = null;
    setPending(null);
    current?.resolve(ok);
  }, []);

  const serverInfo = data?.data;
  const activeEnvironment: CourierEnv | null =
    serverInfo?.activeEnvironment === "PRODUCTION" || serverInfo?.activeEnvironment === "SANDBOX"
      ? serverInfo.activeEnvironment
      : null;

  const value = useMemo<CourierEnvironmentValue>(
    () => ({
      environment,
      setEnvironment,
      isProduction: environment === "PRODUCTION",
      activeEnvironment,
      activeEnvironmentReason: serverInfo?.activeEnvironmentReason ?? null,
      forcedByServer: serverInfo?.forcedByServer === true,
      serverInfo,
      serverInfoLoading: isLoading,
      serverInfoError: isError,
      requestConfirm,
    }),
    [environment, setEnvironment, activeEnvironment, serverInfo, isLoading, isError, requestConfirm],
  );

  return (
    <CourierEnvironmentContext.Provider value={value}>
      {children}
      <CourierConfirmModal
        pending={pending}
        environment={environment}
        onCancel={() => settle(false)}
        onConfirm={() => settle(true)}
      />
    </CourierEnvironmentContext.Provider>
  );
}

function CourierConfirmModal({
  pending,
  environment,
  onCancel,
  onConfirm,
}: {
  pending: ConfirmRequest | null;
  environment: CourierEnv;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const production = environment === "PRODUCTION";
  const danger = production || Boolean(pending?.destructive);
  const label =
    pending?.confirmLabel ?? (production ? "Run in PRODUCTION" : "Run in SANDBOX");

  return (
    <Modal
      open={Boolean(pending)}
      title={production ? "Confirm PRODUCTION action" : "Confirm action"}
      onClose={onCancel}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            onClick={onConfirm}
            className={
              production
                ? "border-rose-600 bg-rose-600 text-white hover:border-rose-700 hover:bg-rose-700 focus-visible:ring-rose-300"
                : undefined
            }
          >
            {label}
          </Button>
        </>
      }
    >
      {production && (
        <div className="mb-3 flex items-start gap-2 rounded border border-rose-700 bg-rose-600 px-3 py-2 text-[12px] font-semibold leading-5 text-white">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            PRODUCTION — this calls the live courier API and/or writes production data.
          </span>
        </div>
      )}

      <div className="space-y-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-500">
            Environment
          </p>
          <p
            className={cx(
              "mt-0.5 text-2xl font-bold tracking-tight",
              production ? "text-rose-600" : "text-primary",
            )}
          >
            {environment}
          </p>
        </div>

        {pending?.provider && (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-500">
              Provider
            </p>
            <p className="mt-0.5 text-xl font-semibold tracking-tight text-slate-900">
              {pending.provider}
            </p>
          </div>
        )}

        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-500">
            Action
          </p>
          <p className="mt-0.5 text-[15px] font-medium leading-6 text-slate-800">
            {pending?.action}
          </p>
        </div>

        {pending?.detail && (
          <p className="text-[12px] leading-5 text-slate-600">{pending.detail}</p>
        )}
      </div>
    </Modal>
  );
}

export function useCourierEnvironment(): CourierEnvironmentValue {
  const ctx = useContext(CourierEnvironmentContext);
  if (!ctx) {
    throw new Error("useCourierEnvironment must be used inside CourierEnvironmentProvider");
  }
  return ctx;
}
