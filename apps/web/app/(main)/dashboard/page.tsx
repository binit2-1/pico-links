"use client"

import { Suspense, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Link2 } from "lucide-react"
import { LayerCard } from "@cloudflare/kumo/components/layer-card"
import AllLinksView from "@/components/dashboard/all-links-view"
import LinkView from "@/components/dashboard/link-view"
import { OverviewHeader, OverviewSkeleton, type OverviewTab } from "@/components/dashboard/overview-skeleton"
import PageHeader from "@/components/dashboard/page-header"
import PeriodPicker, { RANGES } from "@/components/dashboard/period-picker"
import { buttonClass } from "@/components/ui/button"
import { NEW_LINK_HREF } from "@/lib/new-link"
import { linksService } from "@/services/links.service"
import type { LinkResponse } from "@/types/links"
import type { StatsRange } from "@/types/stats"

// The API caps a page at 100; the Single link picker lists the newest 100 links.
const PICKER_LIMIT = 100
const TRACKED_KEY = "tracked-link"
const RANGE_KEY = "stats-range"

const read = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

const save = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value)
  } catch {
    // storage blocked; the choice still applies for this visit
  }
}

const readRange = (): StatsRange => {
  const v = read(RANGE_KEY)
  return RANGES.some((r) => r.value === v) ? (v as StatsRange) : "7d"
}

const timeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
  } catch {
    return "UTC"
  }
}

const viewHref = (tab: OverviewTab, code?: string | null) =>
  tab === "all" ? "/dashboard" : `/dashboard?${new URLSearchParams({ view: "link", ...(code ? { link: code } : {}) })}`

// The tab and link live in the URL (?view=link&link=abc), and useSearchParams needs a
// Suspense boundary in a static export.
export default function DashboardPage() {
  return (
    <Suspense fallback={<OverviewSkeleton />}>
      <Overview />
    </Suspense>
  )
}

function Overview() {
  const router = useRouter()
  const params = useSearchParams()
  const tab: OverviewTab = params.get("view") === "link" ? "link" : "all"
  const linkParam = params.get("link")

  const [links, setLinks] = useState<LinkResponse[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [savedCode] = useState(() => read(TRACKED_KEY))
  const [range, setRange] = useState<StatsRange>(readRange)
  const [offset, setOffset] = useState(0)
  const [tz] = useState(timeZone)

  useEffect(() => {
    linksService.getAllLinks(1, PICKER_LIMIT)
      .then(({ links }) => setLinks(links))
      .catch((error) => {
        console.error("failed to fetch links", error)
        setLoadError(true)
      })
  }, [])

  // The link in the URL, else the last one viewed, else the newest.
  const tracked = useMemo(
    () => links?.find((l) => l.code === linkParam) ?? links?.find((l) => l.code === savedCode) ?? links?.[0] ?? null,
    [links, linkParam, savedCode],
  )

  // Tabs are peers, so switching replaces the entry; opening a link from the table goes
  // deeper and pushes one, so back returns to the list.
  const changeTab = (next: OverviewTab) => router.replace(viewHref(next, next === "link" ? tracked?.code : null), { scroll: false })
  const openLink = (code: string) => {
    save(TRACKED_KEY, code)
    // Next's own scroll-to-top calls scrollIntoView, which also scrolls the clipped shell
    // around the page; scroll only the dashboard's scroll area instead.
    router.push(viewHref("link", code), { scroll: false })
    document.querySelector("main[data-scroller]")?.scrollTo({ top: 0 })
  }
  const selectLink = (code: string) => {
    save(TRACKED_KEY, code)
    router.replace(viewHref("link", code), { scroll: false })
  }

  if (loadError) {
    return (
      <>
        <PageHeader title="Overview" />
        <p role="alert" className="text-sm text-kumo-danger">Couldn&apos;t load your links. Refresh to try again.</p>
      </>
    )
  }

  if (links === null) return <OverviewSkeleton tab={tab} />

  if (links.length === 0) {
    return (
      <>
        <PageHeader title="Overview" />
        <LayerCard>
          <LayerCard.Primary className="flex flex-col items-center gap-3 py-16 text-center">
            <Link2 aria-hidden className="size-6 text-kumo-inactive" />
            <p className="text-sm text-kumo-subtle">Create a link to start tracking its clicks here.</p>
            <Link href={NEW_LINK_HREF} className={buttonClass("primary", "sm")}>Create your first link</Link>
          </LayerCard.Primary>
        </LayerCard>
      </>
    )
  }

  return (
    <>
      <OverviewHeader
        tab={tab}
        onTabChange={changeTab}
        controls={
          <PeriodPicker
            range={range}
            offset={offset}
            label={null}
            onRangeChange={(r) => {
              setRange(r)
              setOffset(0)
              save(RANGE_KEY, r)
            }}
            onOffsetChange={setOffset}
          />
        }
      />

      {tab === "all" || !tracked ? (
        <AllLinksView range={range} offset={offset} tz={tz} onOpen={openLink} />
      ) : (
        <LinkView links={links} tracked={tracked} onSelect={selectLink} range={range} offset={offset} tz={tz} />
      )}
    </>
  )
}
