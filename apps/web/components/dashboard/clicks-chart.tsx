"use client"

import { useMemo } from "react"
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { parseWallClock } from "@/lib/wall-clock"
import type { LinkStats } from "@/types/stats"

export type ChartStats = Pick<LinkStats, "series" | "bucket" | "current">

// Matches --brand; SVG presentation attributes can't read CSS variables everywhere.
const BRAND = "#fb1e5c"

const hourFmt = new Intl.DateTimeFormat(undefined, { hour: "numeric" })
const dayFmt = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" })
const longHourFmt = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric" })
const longDayFmt = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" })
const nf = new Intl.NumberFormat()

type Point = { label: string; long: string; clicks: number; visitors: number }

const ChartTooltip = ({ active, payload }: { active?: boolean; payload?: { payload: Point }[] }) => {
  const p = active ? payload?.[0]?.payload : undefined
  if (!p) return null
  return (
    <div className={"rounded-lg bg-kumo-base px-3 py-2 text-xs shadow-md ring ring-kumo-line" /* taste-skill-ignore: tooltip floats */}>
      <p className="text-kumo-subtle">{p.long}</p>
      <p className="mt-1 flex items-center gap-2 text-kumo-default">
        <span className="size-2 rounded-full" style={{ background: BRAND }} />
        <span className="font-semibold tabular-nums">{nf.format(p.clicks)}</span> clicks
      </p>
      <p className="mt-0.5 flex items-center gap-2 text-kumo-default">
        <span className="h-0.5 w-2 rounded-full bg-kumo-subtle" />
        <span className="font-semibold tabular-nums">{nf.format(p.visitors)}</span> visitors
      </p>
    </div>
  )
}

// A soft path rising out of the baseline: the placeholder hints at the chart without random jitter.
const SKELETON_PATH = "M0 80 C 60 70, 90 40, 150 48 S 260 75, 320 52 S 430 20, 500 34 S 600 62, 660 44 S 760 30, 800 38 L 800 100 L 0 100 Z"

export default function ClicksChart({ stats }: { stats: ChartStats | null }) {
  const data = useMemo<Point[]>(
    () =>
      (stats?.series ?? []).map((p) => {
        const t = parseWallClock(p.time)
        const hourly = stats?.bucket === "hour"
        return {
          label: (hourly ? hourFmt : dayFmt).format(t),
          long: (hourly ? longHourFmt : longDayFmt).format(t),
          clicks: p.clicks,
          visitors: p.visitors,
        }
      }),
    [stats],
  )

  if (stats === null) {
    return (
      <div aria-label="Loading chart" className="relative h-56 sm:h-72">
        <svg viewBox="0 0 800 100" preserveAspectRatio="none" aria-hidden className="skeleton absolute inset-x-0 bottom-6 h-1/2 w-full rounded-lg text-kumo-tint">
          <path d={SKELETON_PATH} fill="currentColor" />
        </svg>
      </div>
    )
  }

  return (
    <div
      className="relative h-56 text-kumo-subtle sm:h-72 [&_.recharts-cartesian-grid_line]:stroke-kumo-line [&_.recharts-surface]:outline-none"
      role="img"
      aria-label={`Clicks over time: ${nf.format(stats.current.clicks)} in this period`}
    >
      {stats.current.clicks === 0 && (
        <p className="absolute inset-x-0 top-1/3 text-center text-[13px] text-kumo-subtle">No clicks in this period yet.</p>
      )}
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} strokeDasharray="2 4" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fill: "currentColor", fontSize: 11 }}
            tickMargin={10}
            minTickGap={24}
          />
          <YAxis
            tickCount={4}
            orientation="right"
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "currentColor", fontSize: 11 }}
            width={36}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: BRAND, strokeOpacity: 0.35, strokeWidth: 1 }} />
          <Area
            type="linear"
            dataKey="clicks"
            stroke={BRAND}
            strokeWidth={2}
            fill={BRAND}
            fillOpacity={0.08}
            activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--color-kumo-base)", fill: BRAND }}
            isAnimationActive={false}
          />
          <Line
            type="linear"
            dataKey="visitors"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeDasharray="3 3"
            dot={false}
            activeDot={false}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}
