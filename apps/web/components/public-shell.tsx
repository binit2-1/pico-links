import type { ReactNode } from "react";
import SiteHeader from "@/components/site-header";
import { ThemeScope } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";

// Shared frame for the landing and auth pages: a quiet header and one narrow centered column.
// `dark`: always-dark page (landing). `themed`: follows the saved light/dark theme (auth pages).
type Props = { children: ReactNode; width?: string; dark?: boolean; themed?: boolean };

const PublicShell = ({ children, width = "max-w-2xl", dark = false, themed = false }: Props) => (
  <div
    className={cn(
      "flex min-h-dvh w-full flex-col overflow-x-hidden",
      dark ? "bg-neutral-950 text-white [color-scheme:dark]" : themed ? "bg-kumo-base text-kumo-default" : "bg-white",
    )}
  >
    {themed && <ThemeScope />}
    <SiteHeader dark={dark} themed={themed} />
    <main className="flex flex-1 flex-col justify-center">
      <div className={cn("mx-auto w-full px-6 py-16 md:py-24", width)}>{children}</div>
    </main>
  </div>
);

export default PublicShell;
