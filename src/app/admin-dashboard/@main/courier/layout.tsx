// src/app/admin-dashboard/@main/courier/layout.tsx
//
// Wraps every /admin-dashboard/courier/* route in one environment context so
// the SANDBOX | PRODUCTION choice survives tab navigation.

import type { ReactNode } from "react";
import { CourierEnvironmentProvider } from "@/components/courier/CourierEnvironment";

export default function CourierSectionLayout({ children }: { children: ReactNode }) {
  return <CourierEnvironmentProvider>{children}</CourierEnvironmentProvider>;
}
