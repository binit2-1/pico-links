"use client"

import { useMemo } from "react"
import { EvilBarChart } from "@/components/evilcharts/charts/recharts-bar-chart"
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart"
import Skeleton from "@/components/dashboard/skeleton"
import { parseWallClock } from "@/lib/wall-clock"
import type { LinkStats } from "@/types/stats"

// Stacked so each bar's full height is clicks: visitors plus their repeat clicks.
const config = {
  visitors: { label: "Visitors", colors: { light: ["#fb1e5c"], dark: ["#ff4d7a"] } },
  repeat: { label: "Repeat clicks", colors: { light: ["#fdc2d1"], dark: ["#6b2438"] } },
} satisfies ChartConfig

const hourFmt = new Intl.DateTimeFormat(undefined, { hour: "numeric" })
const dayFmt = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" })

// Fixed heights so the placeholder has the shape of a bar chart without random jitter.
const SKELETON_BARS = [38, 52, 46, 70, 58, 64, 44, 76, 60, 50, 66, 42, 56, 34]

export default function ClicksChart({ stats }: { stats: LinkStats | null }) {
  const data = useMemo(
    () =>
      (stats?.series ?? []).map((p) => ({
        label: (stats?.bucket === "hour" ? hourFmt : dayFmt).format(parseWallClock(p.time)),
        visitors: p.visitors,
        repeat: p.clicks - p.visitors,
      })),
    [stats],
  )

  if (stats === null) {
    return (
      <div aria-label="Loading chart" className="flex h-64 items-end gap-2 pt-6 pb-12 pl-8 sm:h-80">
        {SKELETON_BARS.map((h, i) => (
          <div key={i} className="flex-1" style={{ height: `${h}%` }}>
            <Skeleton className="h-full! rounded-sm" />
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="h-64 sm:h-80">
      <EvilBarChart
        config={config}
        data={data}
        stackType="stacked"
        barRadius={3}
        barCategoryGap={4}
        className="aspect-auto h-full"
      >
        <EvilBarChart.Grid />
        <EvilBarChart.XAxis dataKey="label" />
        <EvilBarChart.YAxis allowDecimals={false} />
        <EvilBarChart.Legend isClickable align="center" verticalAlign="bottom" />
        <EvilBarChart.Tooltip />
        <EvilBarChart.Bar dataKey="visitors" isClickable enableHoverHighlight />
        <EvilBarChart.Bar dataKey="repeat" isClickable enableHoverHighlight />
      </EvilBarChart>
    </div>
  )
}
