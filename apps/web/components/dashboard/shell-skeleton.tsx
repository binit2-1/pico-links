"use client"

import { Suspense } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import Skeleton from "@/components/dashboard/skeleton"
import { Logo } from "@/components/logo"
import { OverviewSkeleton } from "@/components/dashboard/overview-skeleton"
import { LinksSkeleton } from "@/components/link-workspace"

// Stands in for DashboardShell while the session is checked. It is part of the static HTML,
// so it paints immediately; it reads no storage itself (the pre-paint script in app/layout.tsx
// sets the theme and the collapsed-sidebar flag it styles against).
export default function ShellSkeleton() {
  const pathname = usePathname().replace(/\/$/, "")

  return (
    <div role="status" aria-label="Loading dashboard" className="flex h-dvh overflow-clip bg-kumo-recessed">
      <aside className="hidden w-[16.25rem] shrink-0 flex-col md:flex in-data-sidebar-collapsed:w-[57px]">
        <div className="flex h-14 items-center gap-1.5 px-[15px]">
          <Logo size={24} />
          <span className="w-20 in-data-sidebar-collapsed:hidden"><Skeleton width={100} className="h-4" /></span>
        </div>
        <div className="flex flex-col gap-2 px-3 pt-4 in-data-sidebar-collapsed:hidden">
          {[40, 70, 40, 75].map((w, i) => (
            <div key={i} className={i % 2 === 0 ? "mt-3 px-2" : "px-2"}><Skeleton width={w} className={i % 2 === 0 ? "h-2.5" : "h-6"} /></div>
          ))}
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col bg-kumo-base md:m-2 md:rounded-xl md:ring md:ring-kumo-line">
        <div className="flex h-14 shrink-0 items-center gap-3 border-b border-kumo-line px-4 sm:px-6">
          <div className="w-24"><Skeleton width={100} className="h-3.5" /></div>
          <div className="ml-auto flex items-center gap-2">
            <div className="w-28"><Skeleton width={100} className="h-8 rounded-lg" /></div>
            <div className="w-8"><Skeleton width={100} className="h-8 rounded-lg" /></div>
            <div className="w-8"><Skeleton width={100} className="h-8 rounded-full" /></div>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden">
          <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-8 sm:py-12">
            {pathname.startsWith("/dashboard/generate") ? (
              <LinksSkeleton />
            ) : (
              <Suspense fallback={<OverviewSkeleton />}>
                <TabSkeleton />
              </Suspense>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// The overview's skeleton for the tab in the URL. The static HTML can't know the query,
// so it shows the default tab until hydration reads it.
function TabSkeleton() {
  return <OverviewSkeleton tab={useSearchParams().get("view") === "link" ? "link" : "all"} />
}
