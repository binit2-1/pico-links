"use client"

import { Select } from "@cloudflare/kumo/components/select"
import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react/dist/ssr"
import { parseWallClock } from "@/lib/wall-clock"
import type { StatsRange } from "@/types/stats"

export const RANGES: { value: StatsRange; label: string }[] = [
  { value: "24h", label: "Last 24 hours" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
]

export const MAX_OFFSET = 52

const dayFmt = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" })
const hourFmt = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric" })

// The API's `to` is exclusive, so a day range ends the day before it.
export const periodLabel = (from: string, to: string, hourly: boolean) => {
  const end = parseWallClock(to)
  if (!hourly) end.setDate(end.getDate() - 1)
  return (hourly ? hourFmt : dayFmt).formatRange(parseWallClock(from), end)
}

const arrow =
  "flex size-9 cursor-pointer items-center justify-center rounded-lg text-kumo-default ring ring-kumo-line outline-none transition-colors hover:bg-kumo-tint focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent"

export default function PeriodPicker({
  range,
  offset,
  label,
  onRangeChange,
  onOffsetChange,
}: {
  range: StatsRange
  offset: number
  label: string | null
  onRangeChange: (range: StatsRange) => void
  onOffsetChange: (offset: number) => void
}) {
  return (
    <div className="ml-auto flex flex-wrap items-center gap-2">
      {label && <span className="mr-1 text-[13px] text-kumo-subtle tabular-nums">{label}</span>}
      <button type="button" className={arrow} aria-label="Previous period" disabled={offset >= MAX_OFFSET} onClick={() => onOffsetChange(offset + 1)}>
        <CaretLeftIcon aria-hidden className="size-4" />
      </button>
      <button type="button" className={arrow} aria-label="Next period" disabled={offset === 0} onClick={() => onOffsetChange(offset - 1)}>
        <CaretRightIcon aria-hidden className="size-4" />
      </button>
      <Select
        aria-label="Time range"
        value={range}
        onValueChange={(v) => v && onRangeChange(v as StatsRange)}
        items={RANGES}
        className="w-40"
      />
    </div>
  )
}

// The range's length in words, for "vs the previous 7 days".
export const PERIOD_WORDS: Record<StatsRange, string> = { "24h": "24 hours", "7d": "7 days", "30d": "30 days", "90d": "90 days" }
