"use client"

import { useEffect, useMemo, useState } from "react"
import ClicksChart from "@/components/dashboard/clicks-chart"
import LinksTable, { displayName, withSignals, type Row } from "@/components/dashboard/links-table"
import { periodLabel, PERIOD_WORDS } from "@/components/dashboard/period-picker"
import SummaryHero from "@/components/dashboard/summary-hero"
import { usePolling } from "@/lib/use-polling"
import { parseWallClock } from "@/lib/wall-clock"
import { cn } from "@/lib/utils"
import { statService } from "@/services/stats.service"
import type { OverviewStats, StatsRange } from "@/types/stats"

const LIVE_REFRESH_MS = 15_000
const nf = new Intl.NumberFormat()

// The one fact worth reading first: the biggest surge, else the steepest drop, else a
// link that stopped getting clicks.
const pickFinding = (rows: Row[]) => {
  const flagged = rows.filter((r) => r.signal)
  const by = (signal: Row["signal"], score: (r: Row) => number) =>
    flagged.filter((r) => r.signal === signal).sort((a, b) => score(b) - score(a))[0]
  const top =
    by("surging", (r) => r.clicks - r.previous_clicks) ??
    by("cooling", (r) => r.previous_clicks - r.clicks) ??
    by("quiet", (r) => r.previous_clicks)
  return top ? { row: top, others: flagged.length - 1 } : null
}

const Finding = ({ rows, onOpen }: { rows: Row[]; onOpen: (code: string) => void }) => {
  const finding = pickFinding(rows)
  if (!finding) return <span className="text-kumo-subtle">No link moved sharply against the period before.</span>

  const { row, others } = finding
  const name = (
    <button
      type="button"
      onClick={() => onOpen(row.code)}
      className="cursor-pointer rounded-sm font-medium text-kumo-default underline decoration-kumo-line underline-offset-4 outline-none hover:decoration-kumo-default focus-visible:ring-2 focus-visible:ring-ring"
    >
      {displayName(row)}
    </button>
  )
  const prev = nf.format(row.previous_clicks)
  const cur = nf.format(row.clicks)
  return (
    <>
      {row.signal === "surging" && <>{name} is surging: {cur} clicks, up from {prev}.</>}
      {row.signal === "cooling" && <>{name} is cooling: {cur} clicks, down from {prev}.</>}
      {row.signal === "quiet" && <>{name} has gone quiet: no clicks, after {prev} the period before.</>}
      {others > 0 && <span className="text-kumo-subtle"> {others} more {others === 1 ? "link is" : "links are"} flagged below.</span>}
    </>
  )
}

// The All links tab: totals across every link, then each link with its signal.
export default function AllLinksView({
  range,
  offset,
  tz,
  onOpen,
}: {
  range: StatsRange
  offset: number
  tz: string
  onOpen: (code: string) => void
}) {
  const [result, setResult] = useState<{ key: string; stats: OverviewStats | null; error: boolean } | null>(null)
  const tick = usePolling(LIVE_REFRESH_MS, offset === 0)
  const key = `${range}:${offset}`

  useEffect(() => {
    let cancelled = false
    statService.overview(range, offset, tz)
      .then((stats) => !cancelled && setResult({ key, stats, error: false }))
      .catch((error) => {
        console.error("failed to fetch overview", error)
        if (!cancelled) setResult((prev) => (prev?.key === key && prev.stats ? prev : { key, stats: null, error: true }))
      })
    return () => {
      cancelled = true
    }
  }, [range, offset, tz, key, tick])

  // While another period loads, keep the last one on screen, dimmed.
  const current = result?.key === key ? result : null
  const stats = current?.stats ?? result?.stats ?? null
  const refreshing = !current && stats !== null
  const error = current?.error ?? false
  const rows = useMemo(() => (stats ? withSignals(stats.links, parseWallClock(stats.from)) : null), [stats])
  const words = PERIOD_WORDS[range]

  return (
    <>
      {error && <p role="alert" className="mb-4 text-sm text-kumo-danger">Couldn&apos;t load your traffic. Refresh to try again.</p>}

      <div aria-busy={refreshing} className={cn("transition-opacity duration-150", refreshing && "opacity-60")}>
        <SummaryHero
          current={stats?.current ?? null}
          previous={stats?.previous ?? null}
          period={stats ? periodLabel(stats.from, stats.to, stats.bucket === "hour") : null}
          periodWords={words}
          finding={rows ? <Finding rows={rows} onOpen={onOpen} /> : null}
        />

        <div className="mt-8">
          <ClicksChart stats={error ? null : stats} />
        </div>

        <div className="mt-14">
          <LinksTable rows={rows} periodWords={words} onOpen={onOpen} />
        </div>
      </div>
    </>
  )
}
