"use client";

import React, { useEffect, useRef } from "react";
import {
  Check,
  Store,
  MapPin,
  Building2,
  FileCheck,
  CreditCard,
} from "lucide-react";

export type WizardStep =
  | "store-info"
  | "address"
  | "account-type"
  | "documents"
  | "bank-info";

interface WizardProgressProps {
  progress: number;
  currentStep: WizardStep;
  getStepStatus: (stepKey: WizardStep) => "completed" | "current" | "pending";
  onStepClick?: (step: WizardStep) => void;
}

const steps: {
  key: WizardStep;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: "store-info",   title: "Store Info",    description: "Basic store details",  icon: Store      },
  { key: "address",      title: "Address",       description: "Collection location",  icon: MapPin     },
  { key: "account-type", title: "Account Type",  description: "Business setup",       icon: Building2  },
  { key: "documents",    title: "Documents",     description: "Verification files",   icon: FileCheck  },
  { key: "bank-info",    title: "Bank Info",     description: "Payment details",      icon: CreditCard },
];

export default function WizardProgress({
  progress,
  currentStep,
  getStepStatus,
  onStepClick,
}: WizardProgressProps) {
  const progressBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (progressBarRef.current) {
      progressBarRef.current.style.width = `${Math.max(progress, 2)}%`;
    }
  }, [progress]);

  const currentStepData  = steps.find((s) => s.key === currentStep);
  const completedCount   = steps.filter((s) => getStepStatus(s.key) === "completed").length;
  const currentStepIndex = steps.findIndex((s) => s.key === currentStep);

  const handleStepClick = (step: WizardStep, status: string) => {
    if (onStepClick && (status === "completed" || status === "current")) {
      onStepClick(step);
    }
  };

  return (
    <div className="mb-6">
      {/* ── Header card ── */}
      <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        {/* Top row */}
        <div className="flex items-start justify-between px-5 pt-5 sm:px-6">
          <div>
            <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Vendor Onboarding
            </p>
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">
              Complete Your Profile
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {currentStepData?.title} — {currentStepData?.description}
            </p>
          </div>
          <div className="text-right">
            <span className="text-2xl font-semibold leading-none text-primary">
              {Math.round(progress)}%
            </span>
            <p className="mt-0.5 text-[10px] text-slate-400">complete</p>
          </div>
        </div>

        {/* Progress bar */}
        <div className="px-5 pt-4 sm:px-6">
          <div className="relative h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div
              ref={progressBarRef}
              className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out"
              style={{ width: `${Math.max(progress, 2)}%` }}
            />
          </div>
          <div className="mt-1.5 flex justify-between">
            <span className="text-[10px] text-slate-400">
              Step {currentStepIndex + 1} of {steps.length}
            </span>
            <span className="text-[10px] font-medium text-slate-500">
              {completedCount} completed
            </span>
          </div>
        </div>

        {/* ── Steps row ── */}
        <div className="px-5 pb-4 pt-5 sm:px-6">
          <div className="relative flex items-start justify-between">
            {/* Connector lines between steps */}
            {steps.map((_, i) => {
              if (i === steps.length - 1) return null;
              const filled = getStepStatus(steps[i].key) === "completed";
              const leftPct  = (100 / steps.length) * i + 50 / steps.length;
              const widthPct = 100 / steps.length;
              return (
                <div
                  key={`conn-${i}`}
                  className="absolute top-[18px] z-0 h-0.5 rounded-full transition-colors duration-300"
                  style={{
                    background: filled ? "#2495E8" : "#E1EAF3",
                    left:  `calc(${leftPct}% + 5px)`,
                    width: `calc(${widthPct}% - 10px)`,
                  }}
                />
              );
            })}

            {/* Individual step items */}
            {steps.map((step, i) => {
              const status     = getStepStatus(step.key);
              const StepIcon   = step.icon;
              const isClickable = status === "completed" || status === "current";

              return (
                <button
                  key={step.key}
                  type="button"
                  disabled={!isClickable}
                  onClick={() => handleStepClick(step.key, status)}
                  aria-current={status === "current" ? "step" : undefined}
                  className={`relative z-10 flex flex-1 flex-col items-center outline-none ${
                    isClickable ? "cursor-pointer" : "cursor-default"
                  }`}
                >
                  {/* Icon circle */}
                  <span
                    className={`mb-2 flex h-9 w-9 items-center justify-center rounded-full border-2 transition-colors duration-300 ${
                      status === "completed"
                        ? "border-[#A7E3C7] bg-[#E9F8F0] text-[#12805A]"
                        : status === "current"
                          ? "border-primary bg-primary text-white ring-4 ring-primary/15"
                          : "border-slate-200 bg-white text-slate-300"
                    }`}
                  >
                    {status === "completed" ? (
                      <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
                    ) : (
                      <StepIcon className="h-4 w-4" />
                    )}
                  </span>

                  {/* Step number badge */}
                  <span
                    className={`absolute -right-1 top-0 flex h-4 w-4 items-center justify-center rounded-full border border-white text-[9px] font-semibold ${
                      status === "completed"
                        ? "bg-[#16A36A] text-white"
                        : status === "current"
                          ? "bg-primary text-white"
                          : "bg-slate-100 text-slate-400"
                    }`}
                    style={{ right: "calc(50% - 20px)" }}
                  >
                    {status === "completed" ? <Check className="h-2.5 w-2.5" strokeWidth={3.5} /> : i + 1}
                  </span>

                  {/* Step label */}
                  <span
                    className={`max-w-[76px] text-center text-[11px] leading-4 transition-colors duration-300 ${
                      status === "completed"
                        ? "font-semibold text-[#12805A]"
                        : status === "current"
                          ? "font-semibold text-primary"
                          : "text-slate-400"
                    }`}
                  >
                    {step.title}
                  </span>
                  <span className="mt-0.5 max-w-[76px] truncate text-center text-[9px] text-slate-300">
                    {step.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Current step info bar ── */}
        <div className="mx-5 mb-5 flex items-center gap-2.5 rounded-lg border border-border-strong bg-primary-tint px-3.5 py-2.5 sm:mx-6">
          <span className="h-2 w-2 shrink-0 rounded-full bg-primary ring-4 ring-primary/15" />
          <p className="text-[11px] text-slate-600">
            Currently on:{" "}
            <strong className="font-semibold text-slate-800">{currentStepData?.title}</strong>
            {" "}— {currentStepData?.description}
          </p>
        </div>
      </div>
    </div>
  );
}
