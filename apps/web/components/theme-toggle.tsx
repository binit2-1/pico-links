"use client"

import { useLayoutEffect, useSyncExternalStore } from "react";
import { MoonIcon, SunIcon } from "@phosphor-icons/react/dist/ssr";
import { applyTheme, clearTheme, getAppliedTheme, getServerTheme, readTheme, saveTheme, subscribeTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

// Applies the saved theme while mounted and removes it on unmount, so pages outside
// the themed areas (the always-dark landing page) are unaffected.
export const ThemeScope = () => {
  useLayoutEffect(() => {
    applyTheme(readTheme());
    return clearTheme;
  }, []);
  return null;
};

const ThemeToggle = ({ className }: { className?: string }) => {
  const theme = useSyncExternalStore(subscribeTheme, getAppliedTheme, getServerTheme);
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      aria-label={`Switch to ${next} mode`}
      title={`Switch to ${next} mode`}
      onClick={() => saveTheme(next)}
      className={cn(
        "flex size-8 cursor-pointer items-center justify-center rounded-lg text-kumo-subtle outline-none transition-colors hover:bg-kumo-tint hover:text-kumo-default focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      {theme === "dark" ? <SunIcon aria-hidden className="size-4" /> : <MoonIcon aria-hidden className="size-4" />}
    </button>
  );
};

export default ThemeToggle;
