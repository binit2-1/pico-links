"use client"

import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, LayoutDashboard, Link2, Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import Button from "@/components/ui/button";
import Logo from "@/components/logo";
import { cn } from "@/lib/utils";

const COLLAPSED_KEY = "dashboard-sidebar-collapsed";
const DESKTOP_QUERY = "(min-width: 48rem)"; // Tailwind's md breakpoint

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, tone: "#C8B6FF" },
  { href: "/dashboard/generate", label: "Generate", icon: Link2, tone: "#B9EBD8" },
];

const readCollapsed = () => {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === "true";
  } catch {
    return false;
  }
};

// Only mounted after the client-side auth check, so reading localStorage on first render can't cause a hydration mismatch.
const DashboardShell = ({ username, children }: { username: string; children: ReactNode }) => {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const closeDrawer = () => setDrawerOpen(false);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(COLLAPSED_KEY, String(next));
    } catch {
      // The preference just won't survive a reload.
    }
  };

  useEffect(() => {
    if (!drawerOpen) return;
    closeButtonRef.current?.focus();
    const menuButton = menuButtonRef.current;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    // Growing past the breakpoint removes the drawer, and with it the only way to un-inert the page.
    const desktop = window.matchMedia(DESKTOP_QUERY);
    const onResize = () => {
      if (desktop.matches) setDrawerOpen(false);
    };

    document.addEventListener("keydown", onKeyDown);
    desktop.addEventListener("change", onResize);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      desktop.removeEventListener("change", onResize);
      // Runs after the commit that clears `inert`; the button can't take focus before that.
      menuButton?.focus();
    };
  }, [drawerOpen]);

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#FAFAFA] text-neutral-900">
      <button
        type="button"
        aria-label="Close menu"
        tabIndex={-1}
        onClick={closeDrawer}
        className={cn(
          "fixed inset-0 z-30 bg-neutral-900/30 transition-opacity duration-200 motion-reduce:transition-none md:hidden",
          drawerOpen ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      <aside
        id="dashboard-sidebar"
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-72 max-w-[85vw] flex-col border-r border-neutral-900/15 bg-[#FAFAFA] duration-200 motion-reduce:transition-none md:visible md:static md:max-w-none md:translate-x-0",
          // Visibility animates only on close: the drawer must be focusable the moment it opens.
          drawerOpen
            ? "visible translate-x-0 transition-[translate,width]"
            : "invisible -translate-x-full transition-[translate,visibility,width]",
          collapsed ? "md:w-[4.5rem]" : "md:w-64",
        )}
      >
        <div
          className={cn(
            "flex items-center gap-2 border-b border-neutral-900/15 p-3",
            collapsed && "md:justify-center",
          )}
        >
          <div className={cn("relative min-w-0 flex-1", collapsed && "md:hidden")}>
            {/* Picks the one link being tracked, listed by name. Native select: gets the platform's own picker on phones.
                Disabled until the API stores link names and can list a user's links. */}
            <select
              aria-label="Tracked link"
              defaultValue=""
              disabled
              className="h-10 w-full cursor-pointer appearance-none border-b-2 border-dashed border-[#C8B6FF] bg-transparent pr-8 pl-1 text-base outline-offset-2 focus-visible:outline-2 focus-visible:outline-neutral-900 disabled:cursor-not-allowed disabled:text-neutral-600 md:text-sm"
            >
              <option value="" disabled>No links yet</option>
            </select>
            <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-1 size-4 -translate-y-1/2 text-neutral-600" />
          </div>

          <Button
            ref={closeButtonRef}
            size="icon"
            tone="#FFDCC2"
            aria-label="Close menu"
            onClick={closeDrawer}
            className="md:hidden"
          >
            <X className="size-5" />
          </Button>
          <Button
            size="icon"
            tone="#FFDCC2"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            aria-controls="dashboard-sidebar"
            onClick={toggleCollapsed}
            className="hidden md:inline-flex"
          >
            {collapsed ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
          </Button>
        </div>

        <nav aria-label="Dashboard" className="flex flex-1 flex-col gap-3 overflow-y-auto p-3">
          {NAV_ITEMS.map(({ href, label, icon: Icon, tone }) => {
            const active = pathname.replace(/\/$/, "") === href;
            return (
              <Link
                key={href}
                href={href}
                title={collapsed ? label : undefined}
                aria-current={active ? "page" : undefined}
                onClick={() => setDrawerOpen(false)}
                style={{ "--depth": "6px", "--tone": active ? tone : "#F1F1F1" } as CSSProperties}
                className="group relative block pb-1.5 outline-offset-2 focus-visible:outline-2 focus-visible:outline-neutral-900"
              >
                <span
                  aria-hidden
                  className="absolute inset-x-0 top-(--depth) bottom-0 bg-[color-mix(in_srgb,var(--tone),black_16%)]"
                />
                <span
                  className={cn(
                    "relative flex h-11 items-center gap-3 bg-(--tone) px-3 font-display text-sm tracking-wide uppercase transition-[translate] duration-75 group-active:translate-y-(--depth)",
                    collapsed && "md:justify-center md:px-0",
                  )}
                >
                  <Icon aria-hidden className="size-5 shrink-0" />
                  <span className={cn(collapsed && "md:sr-only")}>{label}</span>
                </span>
              </Link>
            );
          })}
        </nav>

        <div
          className={cn(
            "flex items-center gap-3 border-t border-neutral-900/15 p-3",
            collapsed && "md:justify-center",
          )}
          title={collapsed ? username : undefined}
        >
          <span
            aria-hidden
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#BBD0FF] font-display uppercase"
          >
            {username.charAt(0)}
          </span>
          <span className={cn("min-w-0 truncate text-sm", collapsed && "md:sr-only")}>{username}</span>
        </div>
      </aside>

      {/* Inert while the drawer is open so keyboard focus stays inside it. */}
      <div inert={drawerOpen} className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-neutral-900/15 px-4 md:hidden">
          <Link href="/" className="flex items-center gap-2 outline-offset-4 focus-visible:outline-2 focus-visible:outline-neutral-900">
            <Logo className="h-8 w-auto" />
            <span className="font-display text-xl tracking-wide">puny url</span>
          </Link>
          <Button
            ref={menuButtonRef}
            size="icon"
            tone="#FFDCC2"
            aria-label="Open menu"
            aria-expanded={drawerOpen}
            aria-controls="dashboard-sidebar"
            onClick={() => setDrawerOpen(true)}
          >
            <Menu className="size-5" />
          </Button>
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
};

export default DashboardShell;
