"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { Check, Copy, Link2 } from "lucide-react"
import { LayerCard } from "@cloudflare/kumo/components/layer-card"
import { Combobox } from "@cloudflare/kumo/components/combobox"
import { ArrowRightIcon, PlusIcon } from "@phosphor-icons/react/dist/ssr"
import BreakdownPanel from "@/components/dashboard/breakdown-panel"
import ClicksChart from "@/components/dashboard/clicks-chart"
import KpiStrip from "@/components/dashboard/kpi-strip"
import PageHeader from "@/components/dashboard/page-header"
import Skeleton from "@/components/dashboard/skeleton"
import PeriodPicker, { periodLabel, RANGES } from "@/components/dashboard/period-picker"
import TrafficHeatmap from "@/components/dashboard/traffic-heatmap"
import WorldMap from "@/components/dashboard/world-map"
import Button, { buttonClass } from "@/components/ui/button"
import { NEW_LINK_HREF } from "@/lib/new-link"
import { cn } from "@/lib/utils"
import { linksService } from "@/services/links.service"
import { statService } from "@/services/stats.service"
import type { LinkResponse } from "@/types/links"
import type { LinkStats, StatsRange } from "@/types/stats"

// The API caps a page at 100; the picker lists the newest 100 links.
const PICKER_LIMIT = 100
const TRACKED_KEY = "tracked-link"
const RANGE_KEY = "stats-range"
// Stats for the current period are polled so new clicks show up without a reload.
const LIVE_REFRESH_MS = 15_000

const stripProtocol = (url: string) => url.replace(/^https?:\/\//, "")

type PickerItem = { value: string; label: string; shortUrl: string }

// Named links are listed by name; unnamed ones by their short URL.
const toPickerItem = (l: LinkResponse): PickerItem => ({
  value: l.code,
  label: l.name ?? stripProtocol(l.short_url),
  shortUrl: stripProtocol(l.short_url),
})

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

export default function DashboardPage() {
  const [links, setLinks] = useState<LinkResponse[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [trackedCode, setTrackedCode] = useState<string | null>(() => read(TRACKED_KEY))
  const [copied, setCopied] = useState(false)
  const [range, setRange] = useState<StatsRange>(readRange)
  const [offset, setOffset] = useState(0)
  const [tz] = useState(timeZone)
  // tagged with its request so a stale response never shows under a new link or period
  const [statsResult, setStatsResult] = useState<{ key: string; stats: LinkStats | null; error: boolean } | null>(null)
  // bumped to refetch the same stats in the background
  const [refreshTick, setRefreshTick] = useState(0)

  useEffect(() => {
    linksService.getAllLinks(1, PICKER_LIMIT)
      .then(({ links }) => setLinks(links))
      .catch((error) => {
        console.error("failed to fetch links", error)
        setLoadError(true)
      })
  }, [])

  // Fall back to the newest link when nothing is saved or the saved one was deleted.
  const tracked = useMemo(
    () => links?.find((l) => l.code === trackedCode) ?? links?.[0] ?? null,
    [links, trackedCode],
  )

  const statsKey = tracked ? `${tracked.code}:${range}:${offset}` : null

  useEffect(() => {
    if (!tracked || !statsKey) return
    let cancelled = false
    statService.linkStats(tracked.code, range, offset, tz)
      .then((stats) => !cancelled && setStatsResult({ key: statsKey, stats, error: false }))
      .catch((error) => {
        console.error("failed to fetch link stats", error)
        // a failed background refresh keeps the numbers already on screen
        if (!cancelled) setStatsResult((prev) => (prev?.key === statsKey && prev.stats ? prev : { key: statsKey, stats: null, error: true }))
      })
    return () => {
      cancelled = true
    }
  }, [tracked, range, offset, tz, statsKey, refreshTick])

  // Only the current period can change. Refresh it on an interval while the tab is
  // visible, and right away when the tab becomes visible again.
  useEffect(() => {
    if (offset !== 0) return
    const refresh = () => {
      if (document.visibilityState === "visible") setRefreshTick((t) => t + 1)
    }
    const timer = window.setInterval(refresh, LIVE_REFRESH_MS)
    document.addEventListener("visibilitychange", refresh)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [offset])

  const result = statsResult?.key === statsKey ? statsResult : null
  // While another period of the same link loads, keep showing the last one, dimmed,
  // instead of dropping every panel back to skeletons.
  const previousForLink = !result && tracked && statsResult?.key.startsWith(`${tracked.code}:`) ? statsResult.stats : null
  const stats = result?.stats ?? previousForLink
  const refreshing = !result && previousForLink !== null
  const statsError = result?.error ?? false

  const pickerItems = useMemo(() => (links ?? []).map(toPickerItem), [links])
  const trackedItem = useMemo(() => (tracked ? toPickerItem(tracked) : null), [tracked])
  const linkNames = useMemo(() => new Map(pickerItems.map((i) => [i.value, i.label])), [pickerItems])

  const selectLink = (code: string | null) => {
    if (!code) return
    setTrackedCode(code)
    setOffset(0)
    save(TRACKED_KEY, code)
  }

  const copyTracked = async () => {
    if (!tracked) return
    await navigator.clipboard.writeText(tracked.short_url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (loadError) {
    return (
      <>
        <PageHeader title="Overview" />
        <p role="alert" className="text-sm text-kumo-danger">Couldn&apos;t load your links. Refresh to try again.</p>
      </>
    )
  }

  if (links !== null && links.length === 0) {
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
      <PageHeader title="Overview">
        {/* Searchable picker in the style of dash.cloudflare.com's account switcher. */}
        <Combobox
          items={pickerItems}
          value={trackedItem}
          onValueChange={(v) => selectLink((v as PickerItem | null)?.value ?? null)}
          isItemEqualToValue={(a: PickerItem, b: PickerItem) => a.value === b.value}
        >
          {/* Base UI drops a plain aria-label on the trigger; passing it on the rendered element keeps it. */}
          <Combobox.TriggerValue
            render={<button type="button" aria-label="Tracked link" />}
            className="w-full sm:w-72"
            placeholder="Choose a link"
          />
          <Combobox.Content align="end" className="w-(--anchor-width) min-w-72">
            <Combobox.Input placeholder="Search links…" />
            <Combobox.Empty>No links match.</Combobox.Empty>
            <Combobox.List>
              {(item: PickerItem) => (
                <Combobox.Item key={item.value} value={item}>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate">{item.label}</span>
                    {item.label !== item.shortUrl && (
                      <span className="truncate text-xs text-kumo-subtle">{item.shortUrl}</span>
                    )}
                  </span>
                </Combobox.Item>
              )}
            </Combobox.List>
            <div className="mt-1 border-t border-kumo-line p-1">
              <Link
                href={NEW_LINK_HREF}
                className="flex h-8 items-center gap-2 rounded-md px-2 text-sm text-kumo-default outline-none hover:bg-kumo-tint focus-visible:bg-kumo-tint"
              >
                <PlusIcon aria-hidden className="size-4" />
                Create link
              </Link>
            </div>
          </Combobox.Content>
        </Combobox>
      </PageHeader>

      <div className="-mt-6 mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        {tracked ? (
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-kumo-subtle">
            <a href={tracked.short_url} target="_blank" rel="noreferrer" className="font-medium text-kumo-default hover:underline">
              {stripProtocol(tracked.short_url)}
            </a>
            <Button variant="ghost" size="icon-sm" className="-ml-1 size-6" onClick={copyTracked} aria-label={`Copy ${tracked.short_url}`} title={copied ? "Copied" : "Copy link"}>
              {copied ? <Check className="size-3.5 text-kumo-success" /> : <Copy className="size-3.5" />}
            </Button>
            <ArrowRightIcon aria-hidden className="size-3.5 shrink-0" />
            <a href={tracked.original_url} target="_blank" rel="noreferrer" title={tracked.original_url} className="max-w-72 truncate hover:text-kumo-default hover:underline">
              {stripProtocol(tracked.original_url)}
            </a>
          </div>
        ) : (
          <div className="w-80"><Skeleton width={100} className="h-4" /></div>
        )}
        <PeriodPicker
          range={range}
          offset={offset}
          label={stats && offset > 0 ? periodLabel(stats.from, stats.to, stats.bucket === "hour") : null}
          onRangeChange={(r) => {
            setRange(r)
            setOffset(0)
            save(RANGE_KEY, r)
          }}
          onOffsetChange={setOffset}
        />
      </div>

      {statsError && (
        <p role="alert" className="mb-4 text-sm text-kumo-danger">Couldn&apos;t load traffic for this link. Refresh to try again.</p>
      )}

      <div aria-busy={refreshing} className={cn("transition-opacity duration-150", refreshing && "opacity-60")}>
        <KpiStrip current={stats?.current ?? null} previous={stats?.previous ?? null} />

        <LayerCard className="mt-4">
          <LayerCard.Primary>
            <ClicksChart stats={statsError ? null : stats} />
          </LayerCard.Primary>
        </LayerCard>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <BreakdownPanel
            title="Links"
            tabs={[{ value: "links", label: "Links", kind: "link", rows: stats?.top_links ?? null }]}
            rowLabel={(r) => linkNames.get(r.label) ?? r.label}
            activeRow={tracked?.code}
            onRowClick={(r) => selectLink(r.label)}
          />
          <BreakdownPanel
            title="Sources"
            tabs={[
              { value: "referrers", label: "Referrers", kind: "referrer", rows: stats?.referrers ?? null },
              { value: "channels", label: "Channels", kind: "channel", rows: stats?.channels ?? null },
            ]}
          />
          <BreakdownPanel
            title="Environment"
            tabs={[
              { value: "browsers", label: "Browsers", kind: "browser", rows: stats?.browsers ?? null },
              { value: "os", label: "OS", kind: "os", rows: stats?.os ?? null },
              { value: "devices", label: "Devices", kind: "device", rows: stats?.devices ?? null },
            ]}
          />
          <BreakdownPanel
            title="Location"
            tabs={[{ value: "countries", label: "Countries", kind: "country", rows: stats?.countries ?? null }]}
          />
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[2fr_1fr]">
          <WorldMap countries={stats?.countries ?? null} />
          <TrafficHeatmap heatmap={stats?.heatmap ?? null} />
        </div>
      </div>
    </>
  )
}
