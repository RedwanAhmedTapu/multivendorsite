"use client";

// studio-chrome.tsx
//
// Tiny context shared between the Design Studio shell and the editor panels
// mounted inside it. Today it carries one flag: render the draft lifecycle
// controls as a compact sticky toolbar instead of the full card used on the
// classic theme-manage pages. Classic pages never provide this context, so
// their lifecycle bar is unchanged.

import { createContext, useContext } from "react";

export const StudioChromeContext = createContext<{ compactLifecycle: boolean }>({ compactLifecycle: false });

export function useStudioChrome() {
  return useContext(StudioChromeContext);
}
