"use client"

import { useEffect, useState } from "react"

// A counter that ticks every `ms` while the tab is visible, and right away when the tab
// becomes visible again. Add it to an effect's dependencies to refetch in the background.
// Paused when `enabled` is false (a past period can't change).
export function usePolling(ms: number, enabled = true) {
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!enabled) return
    const refresh = () => {
      if (document.visibilityState === "visible") setTick((t) => t + 1)
    }
    const timer = window.setInterval(refresh, ms)
    document.addEventListener("visibilitychange", refresh)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [ms, enabled])
  return tick
}
