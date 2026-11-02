"use client"

import { useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Link2, Menu, X } from "lucide-react";
import Button from "@/components/ui/button";
import Logo from "@/components/logo";
import Breadcrumbs from "@/components/breadcrumbs";
import { cn } from "@/lib/utils";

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

const DashboardShell = ({ username, children }: { username: string; children: ReactNode }) => {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-[#FAFAFA] text-neutral-900">
      <header className="shrink-0">
        <div className="flex h-16 items-center justify-between border-b border-neutral-900/15 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 outline-offset-4 focus-visible:outline-2 focus-visible:outline-neutral-900">
            <Logo className="h-8 w-auto" />
            <span className="font-display text-xl tracking-wide">puny url</span>
          </Link>

          <span
            title={username}
            className="hidden items-center gap-3 text-sm md:flex"
          >
            <span className="max-w-40 truncate">{username}</span>
            <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#BBD0FF] font-display uppercase">
              {username.charAt(0)}
            </span>
          </span>

          <Button
            size="icon"
            tone="#FFDCC2"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="dashboard-mobile-nav"
            onClick={() => setMenuOpen((open) => !open)}
            className="md:hidden"
          >
            {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </Button>
        </div>

        <nav
          id="dashboard-mobile-nav"
          aria-label="Dashboard mobile"
          hidden={!menuOpen}
          className={cn("border-b border-neutral-900/15 bg-[#FAFAFA] p-4 md:hidden", !menuOpen && "hidden")}
        >
          <NavLinks pathname={pathname} onNavigate={closeMenu} className="flex flex-col gap-3" />
          <p className="mt-4 flex items-center gap-3 text-sm">
            <span
              aria-hidden
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#BBD0FF] font-display uppercase"
            >
              {username.charAt(0)}
            </span>
            <span className="min-w-0 truncate">{username}</span>
          </p>
        </nav>
      </header>

      <div className="flex min-h-0 flex-1">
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
