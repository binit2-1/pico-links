"use client"

import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, LayoutDashboard, Link2, LogOut, Menu, X } from "lucide-react";
import Button from "@/components/ui/button";
import Logo from "@/components/logo";
import Breadcrumbs from "@/components/breadcrumbs";
import { cn } from "@/lib/utils";
import { authService } from "@/services/auth.service";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, tone: "#C8B6FF" },
  { href: "/dashboard/generate", label: "Generate", icon: Link2, tone: "#B9EBD8" },
];

const NavLinks = ({ pathname, onNavigate, className }: { pathname: string; onNavigate?: () => void; className?: string }) => (
  <ul className={className}>
    {NAV_ITEMS.map(({ href, label, icon: Icon, tone }) => {
      const active = pathname.replace(/\/$/, "") === href;
      return (
        <li key={href}>
          <Link
            href={href}
            aria-current={active ? "page" : undefined}
            onClick={onNavigate}
            style={{ "--depth": "6px", "--tone": active ? tone : "#F1F1F1" } as CSSProperties}
            className="group relative block pb-1.5 outline-offset-2 focus-visible:outline-2 focus-visible:outline-neutral-900"
          >
            <span
              aria-hidden
              className="absolute inset-x-0 top-(--depth) bottom-0 bg-[color-mix(in_srgb,var(--tone),black_16%)]"
            />
            <span className="relative flex h-10 items-center gap-2 bg-(--tone) px-4 font-display text-sm tracking-wide uppercase transition-[translate] duration-75 group-active:translate-y-(--depth)">
              <Icon aria-hidden className="size-5 shrink-0" />
              {label}
            </span>
          </Link>
        </li>
      );
    })}
  </ul>
);

const Avatar = ({ username, className }: { username: string; className?: string }) => (
  <span
    aria-hidden
    className={cn(
      "flex shrink-0 items-center justify-center rounded-full bg-[#BBD0FF] font-display uppercase",
      className,
    )}
  >
    {username.charAt(0)}
  </span>
);

const UserMenu = ({ username, onLogout, loggingOut }: { username: string; onLogout: () => void; loggingOut: boolean }) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative hidden md:block">
      <button
        ref={triggerRef}
        type="button"
        title={username}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="dashboard-user-menu"
        onClick={() => setOpen((o) => !o)}
        className="flex cursor-pointer items-center gap-3 py-1 pr-1 pl-3 outline-offset-4 hover:bg-neutral-900/5 focus-visible:outline-2 focus-visible:outline-neutral-900"
      >
        <span className="max-w-56 truncate font-display text-lg tracking-wide">{username}</span>
        <Avatar username={username} className="size-11 text-lg" />
        <ChevronDown aria-hidden className={cn("size-4 transition-transform motion-reduce:transition-none", open && "rotate-180")} />
      </button>

      {open && (
        <div
          id="dashboard-user-menu"
          role="menu"
          aria-label="Account"
          className="absolute top-full right-0 z-40 mt-2 w-52 border border-neutral-900/15 bg-white p-2 shadow-[4px_4px_0_0_rgb(23_23_23/0.15)]"
        >
          <button
            type="button"
            role="menuitem"
            autoFocus
            disabled={loggingOut}
            onClick={onLogout}
            className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-sm outline-none hover:bg-[#FFDCC2] focus-visible:bg-[#FFDCC2] disabled:cursor-wait disabled:opacity-60"
          >
            <LogOut aria-hidden className="size-4" />
            {loggingOut ? "Logging out…" : "Log out"}
          </button>
        </div>
      )}
    </div>
  );
};

const DashboardShell = ({ username, children }: { username: string; children: ReactNode }) => {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const closeMenu = () => setMenuOpen(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);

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

  useEffect(() => {
    if (!menuOpen) return;
    const menuButton = menuButtonRef.current;
    drawerRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      menuButton?.focus();
    };
  }, [menuOpen]);

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-[#FAFAFA] text-neutral-900">
      <header className="shrink-0" inert={menuOpen}>
        <div className="flex h-16 items-center justify-between border-b border-neutral-900/15 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 outline-offset-4 focus-visible:outline-2 focus-visible:outline-neutral-900">
            <Logo className="h-8 w-auto" />
            <span className="font-display text-xl tracking-wide">puny url</span>
          </Link>

          <UserMenu username={username} onLogout={handleLogout} loggingOut={loggingOut} />

          <Button
            size="icon"
            tone="#FFDCC2"
            ref={menuButtonRef}
            aria-label="Open menu"
            aria-expanded={menuOpen}
            aria-controls="dashboard-mobile-nav"
            onClick={() => setMenuOpen(true)}
            className="md:hidden"
          >
            <Menu className="size-5" />
          </Button>
        </div>
      </header>

      <div className={cn("fixed inset-0 z-50 md:hidden", !menuOpen && "pointer-events-none")} inert={!menuOpen}>
        <div
          aria-hidden
          onClick={closeMenu}
          className={cn(
            "absolute inset-0 bg-neutral-900/40 transition-opacity duration-200 motion-reduce:transition-none",
            menuOpen ? "opacity-100" : "opacity-0",
          )}
        />
        <aside
          id="dashboard-mobile-nav"
          ref={drawerRef}
          role="dialog"
          aria-modal="true"
          aria-label="Dashboard menu"
          tabIndex={-1}
          className={cn(
            "absolute inset-y-0 left-0 flex w-64 max-w-[85vw] flex-col border-r border-neutral-900/15 bg-[#FAFAFA] outline-none transition-transform duration-200 motion-reduce:transition-none",
            menuOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-neutral-900/15 px-3">
            <span className="flex items-center gap-2">
              <Logo className="h-8 w-auto" />
              <span className="font-display text-xl tracking-wide">puny url</span>
            </span>
            <Button size="icon" tone="#FFDCC2" aria-label="Close menu" onClick={closeMenu}>
              <X className="size-5" />
            </Button>
          </div>
          <nav aria-label="Dashboard mobile" className="min-h-0 flex-1 overflow-y-auto p-3">
            <NavLinks pathname={pathname} onNavigate={closeMenu} className="flex flex-col gap-3" />
          </nav>
          <div className="flex shrink-0 items-center gap-3 border-t border-neutral-900/15 p-3">
            <Avatar username={username} className="size-11 text-lg" />
            <span className="min-w-0 flex-1 truncate font-display text-lg tracking-wide">{username}</span>
            <Button
              size="icon"
              tone="#FFDCC2"
              aria-label="Log out"
              disabled={loggingOut}
              onClick={handleLogout}
            >
              <LogOut className="size-5" />
            </Button>
          </div>
        </aside>
      </div>

      <div className="flex min-h-0 flex-1" inert={menuOpen}>
        <aside className="hidden w-64 shrink-0 border-r border-neutral-900/15 md:block">
          <nav aria-label="Dashboard" className="p-3">
            <NavLinks pathname={pathname} className="flex flex-col gap-3" />
          </nav>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <Breadcrumbs />
          <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
        </div>
      </div>
    </div>
  );
};

export default DashboardShell;
