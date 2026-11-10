"use client"

import { useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Sidebar, useSidebar } from "@cloudflare/kumo/components/sidebar";
import { ListIcon, PlusIcon } from "@phosphor-icons/react/dist/ssr";
import Breadcrumbs from "@/components/breadcrumbs";
import AppSidebar from "@/components/sidebar";
import { buttonClass } from "@/components/ui/button";
import ThemeToggle from "@/components/theme-toggle";
import UserMenu from "@/components/user-menu";
import { UserProvider } from "@/components/user-context";
import { NEW_LINK_HREF, requestNewLink } from "@/lib/new-link";
import { authService } from "@/services/auth.service";
import type { UserMe } from "@/types/user";

const COLLAPSED_KEY = "sidebar-collapsed";

const readCollapsed = () => {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === "1";
  } catch {
    return false;
  }
};

const saveOpen = (open: boolean) => {
  try {
    localStorage.setItem(COLLAPSED_KEY, open ? "0" : "1");
  } catch {
    // storage unavailable; the toggle still works for this visit
  }
};

const iconButton =
  "flex size-8 cursor-pointer items-center justify-center rounded-lg text-kumo-subtle outline-none transition-colors hover:bg-kumo-tint hover:text-kumo-default focus-visible:ring-2 focus-visible:ring-ring";

// Lives inside Sidebar.Provider so the mobile button can open Kumo's sheet.
const TopBar = ({ user, onLogout, loggingOut }: { user: UserMe; onLogout: () => void; loggingOut: boolean }) => {
  const { setOpenMobile } = useSidebar();
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-kumo-line px-4 sm:px-6">
      <button type="button" aria-label="Open menu" onClick={() => setOpenMobile(true)} className={`-ml-1.5 md:hidden ${iconButton}`}>
        <ListIcon aria-hidden className="size-5" />
      </button>
      <Breadcrumbs />
      <div className="ml-auto flex items-center gap-2">
        <Link href={NEW_LINK_HREF} onClick={requestNewLink} className={buttonClass("primary", "sm", "mr-1")}>
          <PlusIcon aria-hidden weight="bold" className="size-3.5" />
          <span className="hidden sm:inline">Create link</span>
          <span className="sr-only sm:hidden">Create link</span>
        </Link>
        <ThemeToggle />
        <UserMenu username={user.username} email={user.email} onLogout={onLogout} loggingOut={loggingOut} />
      </div>
    </header>
  );
};

// Only rendered on the client after the auth check in (main)/layout.tsx, so reading storage up front is safe.
const DashboardShell = ({ user, children }: { user: UserMe; children: ReactNode }) => {
  const pathname = usePathname();
  const router = useRouter();
  const [defaultOpen] = useState(() => !readCollapsed());
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await authService.logout();
    } catch (error) {
      // the session cookies may already be gone; send the user to login either way
      console.error("logout failed", error);
    }
    router.replace("/login");
  };

  return (
    <UserProvider value={user}>
      <Sidebar.Provider
        defaultOpen={defaultOpen}
        onOpenChange={saveOpen}
        peekable
        className="h-dvh min-h-0 overflow-clip bg-kumo-recessed text-kumo-default [--sidebar-bg:var(--color-kumo-recessed)]"
      >
        <AppSidebar pathname={pathname} />
        <div className="flex min-w-0 flex-1 flex-col overflow-clip bg-kumo-base md:m-2 md:rounded-xl md:ring md:ring-kumo-line">
          <TopBar user={user} onLogout={handleLogout} loggingOut={loggingOut} />
          <main data-scroller className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-8 sm:py-12">{children}</div>
          </main>
        </div>
      </Sidebar.Provider>
    </UserProvider>
  );
};

export default DashboardShell;
