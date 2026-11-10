"use client"

import { useEffect, useMemo, useState } from "react"
import { Check, Copy } from "lucide-react"
import { Combobox } from "@cloudflare/kumo/components/combobox"
import { ArrowRightIcon, PlusIcon } from "@phosphor-icons/react/dist/ssr"
import Link from "next/link"
import OverviewSections from "@/components/dashboard/overview-sections"
import { periodLabel, PERIOD_WORDS } from "@/components/dashboard/period-picker"
import Button from "@/components/ui/button"
import { NEW_LINK_HREF } from "@/lib/new-link"
import { usePolling } from "@/lib/use-polling"
import { cn } from "@/lib/utils"
import { statService } from "@/services/stats.service"
import type { LinkResponse } from "@/types/links"
import type { LinkStats, StatsRange } from "@/types/stats"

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

// The Single link tab: one link's traffic in full.
export default function LinkView({
  links,
  tracked,
  onSelect,
  range,
  offset,
  tz,
}: {
  links: LinkResponse[]
  tracked: LinkResponse
  onSelect: (code: string) => void
  range: StatsRange
  offset: number
  tz: string
}) {
  const [copied, setCopied] = useState(false)
  // tagged with its request so a stale response never shows under a new link or period
  const [statsResult, setStatsResult] = useState<{ key: string; stats: LinkStats | null; error: boolean } | null>(null)
  const tick = usePolling(LIVE_REFRESH_MS, offset === 0)
  const statsKey = `${tracked.code}:${range}:${offset}`

  useEffect(() => {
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
  }, [tracked.code, range, offset, tz, statsKey, tick])

  const result = statsResult?.key === statsKey ? statsResult : null
  // While another period of the same link loads, keep showing the last one, dimmed,
  // instead of dropping every panel back to skeletons.
  const previousForLink = !result && statsResult?.key.startsWith(`${tracked.code}:`) ? statsResult.stats : null
  const stats = result?.stats ?? previousForLink
  const refreshing = !result && previousForLink !== null
  const statsError = result?.error ?? false

  const pickerItems = useMemo(() => links.map(toPickerItem), [links])
  const trackedItem = useMemo(() => toPickerItem(tracked), [tracked])

  const copyTracked = async () => {
    await navigator.clipboard.writeText(tracked.short_url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <>
      <div className="mb-10 flex flex-wrap items-center gap-x-4 gap-y-3">
        {/* Searchable picker in the style of dash.cloudflare.com's account switcher. */}
        <Combobox
          items={pickerItems}
          value={trackedItem}
          onValueChange={(v) => {
            const code = (v as PickerItem | null)?.value
            if (code) onSelect(code)
          }}
          isItemEqualToValue={(a: PickerItem, b: PickerItem) => a.value === b.value}
        >
          {/* Base UI drops a plain aria-label on the trigger; passing it on the rendered element keeps it. */}
          <Combobox.TriggerValue
            render={<button type="button" aria-label="Link" />}
            className="w-full sm:w-72"
            placeholder="Choose a link"
          />
          <Combobox.Content align="start" className="w-(--anchor-width) min-w-72">
            <Combobox.Input placeholder="Search links" />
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

        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-kumo-subtle">
          <a href={tracked.short_url} target="_blank" rel="noreferrer" className="font-medium text-kumo-default hover:underline">
            {stripProtocol(tracked.short_url)}
          </a>
          <Button variant="ghost" size="icon-sm" className="-ml-1 size-6" onClick={copyTracked} aria-label={`Copy ${tracked.short_url}`} title={copied ? "Copied" : "Copy link"}>
            {copied ? <Check className="size-3.5 text-kumo-success" /> : <Copy className="size-3.5" />}
          </Button>
          <ArrowRightIcon aria-label="goes to" className="size-3.5 shrink-0" />
          <a href={tracked.original_url} target="_blank" rel="noreferrer" title={tracked.original_url} className="max-w-72 truncate hover:text-kumo-default hover:underline">
            {stripProtocol(tracked.original_url)}
          </a>
        </div>
      </div>

      {statsError && (
        <p role="alert" className="mb-4 text-sm text-kumo-danger">Couldn&apos;t load traffic for this link. Refresh to try again.</p>
      )}

      <div aria-busy={refreshing} className={cn("transition-opacity duration-150", refreshing && "opacity-60")}>
        <OverviewSections
          stats={stats}
          statsError={statsError}
          period={stats ? periodLabel(stats.from, stats.to, stats.bucket === "hour") : null}
          periodWords={PERIOD_WORDS[range]}
        />
      </div>
    </>
  )
}
