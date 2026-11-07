"use client"

import { useEffect, useState } from "react";
import Link from "next/link";
import { GithubLogoIcon } from "@phosphor-icons/react/dist/ssr";
import { Wordmark } from "@/components/logo";
import ThemeToggle from "@/components/theme-toggle";
import { buttonClass } from "@/components/ui/button";
import { GITHUB_URL } from "@/lib/site";
import { cn } from "@/lib/utils";
import { authService } from "@/services/auth.service";

type AuthState = "unknown" | "in" | "out";

const navLinkBase =
  "rounded-md px-2 py-1 text-[13px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring";

const SiteHeader = ({ dark = false, themed = false }: { dark?: boolean; themed?: boolean }) => {
  const navLink = cn(
    navLinkBase,
    dark ? "text-neutral-400 hover:text-white" : themed ? "text-kumo-subtle hover:text-kumo-default" : "text-neutral-500 hover:text-neutral-950",
  );
  const [auth, setAuth] = useState<AuthState>("unknown");

  useEffect(() => {
    authService
      .me()
      .then(() => setAuth("in"))
      .catch(() => setAuth("out"));
  }, []);

  return (
    <header className="w-full">
      <div className="mx-auto flex h-16 max-w-2xl items-center justify-between px-6">
        <Wordmark size="sm" className={dark ? "text-white" : themed ? "text-kumo-default" : undefined} />
        <nav aria-label="Main" className="flex items-center gap-1">
          {themed && <ThemeToggle />}
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            aria-label="View source on GitHub"
            className={cn(navLink, "p-2")}
          >
            <GithubLogoIcon aria-hidden className="size-4" />
          </a>
          <div
            className={cn(
              "flex items-center gap-1 transition-opacity duration-300",
              auth === "unknown" ? "opacity-0" : "opacity-100",
            )}
          >
            {auth === "in" ? (
              <Link href="/dashboard" className={buttonClass("primary", "sm", "ml-1")}>
                Dashboard
              </Link>
            ) : (
              <>
                <Link href="/login" className={navLink}>
                  Log in
                </Link>
                <Link href="/register" className={buttonClass("primary", "sm", "ml-1")}>
                  Sign up
                </Link>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
};

export default SiteHeader;
