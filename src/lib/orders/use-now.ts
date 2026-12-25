"use client";

// Live clock for countdown labels — re-renders consumers on an interval and
// always cleans up. Defaults to a 30s tick (countdowns are minute-granularity).

import { useEffect, useState } from "react";

export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}
