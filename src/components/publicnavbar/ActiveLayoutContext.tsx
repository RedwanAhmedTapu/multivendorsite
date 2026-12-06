"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { LayoutType } from "@/lib/theme-utils";

const ActiveLayoutContext = createContext<LayoutType>("layout_1");

export function ActiveLayoutProvider({
  layoutType,
  children,
}: {
  layoutType: LayoutType;
  children: ReactNode;
}) {
  return <ActiveLayoutContext.Provider value={layoutType}>{children}</ActiveLayoutContext.Provider>;
}

export function useSsrActiveLayout(): LayoutType {
  return useContext(ActiveLayoutContext);
}
