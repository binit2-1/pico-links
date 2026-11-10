"use client"

import { useMemo, useState } from "react"
import { Input } from "@cloudflare/kumo/components/input"
import Skeleton from "@/components/dashboard/skeleton"
import { linkSignal, SIGNAL_LABELS, type LinkSignal } from "@/lib/link-signal"
import { cn } from "@/lib/utils"
import type { LinkActivity } from "@/types/stats"

const nf = new Intl.NumberFormat()
const stripProtocol = (url: string) => url.replace(/^https?:\/\//, "")
// A search box is only worth its space once the list gets long.
const SEARCH_FROM = 10

const PILL: Record<LinkSignal, string> = {
  surging: "bg-kumo-success-tint text-kumo-success",
  // the warning hue mixed toward ink, so the label clears 4.5:1 on its tint in both themes
  cooling: "bg-kumo-warning-tint text-[color-mix(in_oklab,var(--color-kumo-warning)_60%,var(--color-kumo-default))]",
  quiet: "bg-kumo-tint text-kumo-default",
}

const TREND: Record<LinkSignal | "none", string> = {
  surging: "text-kumo-success",
  cooling: "text-kumo-warning",
  quiet: "text-kumo-inactive",
  none: "text-kumo-inactive",
}

export type Row = LinkActivity & { signal: LinkSignal | null }

// `periodStart` is when the current period began; links created after it can't surge.
export const withSignals = (links: LinkActivity[], periodStart: Date): Row[] =>
  links
    .map((l) => ({ ...l, signal: linkSignal(l.clicks, l.previous_clicks, new Date(l.created_at) < periodStart) }))
    // surging links first; the API already sorts the rest by clicks
    .sort((a, b) => Number(b.signal === "surging") - Number(a.signal === "surging"))

export const displayName = (l: Pick<LinkActivity, "name" | "short_url">) => l.name ?? stripProtocol(l.short_url)

// Clicks per bucket as a small line, scaled to its own peak.
const Trend = ({ series, signal }: { series: number[]; signal: LinkSignal | null }) => {
  const w = 72
  const h = 20
  const max = Math.max(1, ...series)
  const step = series.length > 1 ? w / (series.length - 1) : 0
  const points = series.map((n, i) => `${(i * step).toFixed(1)},${(h - 1 - (n / max) * (h - 2)).toFixed(1)}`).join(" ")
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden className={cn("overflow-visible", TREND[signal ?? "none"])}>
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

const SignalPill = ({ signal, className }: { signal: LinkSignal; className?: string }) => (
  <span className={cn("inline-flex h-5 flex-none items-center rounded-full px-2 text-xs font-medium whitespace-nowrap", PILL[signal], className)}>
    {SIGNAL_LABELS[signal]}
  </span>
)

// Change against the previous period of the same length. More clicks is good.
const Change = ({ current, previous }: { current: number; previous: number }) => {
  if (previous === 0 && current === 0) return <span className="text-kumo-inactive" aria-label="No change">–</span>
  if (previous === 0) return <span className="text-kumo-default">+{nf.format(current)} <span className="text-kumo-subtle">(new)</span></span>
  const pct = Math.round(((current - previous) / previous) * 100)
  return (
    <span className={cn(pct > 0 && "text-kumo-success", pct < 0 && "text-kumo-danger", pct === 0 && "text-kumo-subtle")}>
      {pct > 0 ? "+" : ""}{pct}%
    </span>
  )
}

const th = "h-9 px-3 text-xs font-normal text-kumo-subtle first:pl-0 last:pr-0"
const td = "px-3 py-2.5 first:pl-0 last:pr-0"

export default function LinksTable({
  rows,
  periodWords,
  onOpen,
}: {
  rows: Row[] | null
  periodWords: string
  onOpen: (code: string) => void
}) {
  const [query, setQuery] = useState("")
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!rows || !q) return rows
    return rows.filter((r) => [r.name ?? "", r.short_url, r.original_url].some((s) => s.toLowerCase().includes(q)))
  }, [rows, query])

  return (
    <section aria-labelledby="links-heading" aria-busy={rows === null}>
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-3">
        <h2 id="links-heading" className="text-sm font-semibold text-kumo-default">
          Links
          {rows && <span className="ml-2 font-normal text-kumo-subtle tabular-nums">{nf.format(rows.length)}</span>}
        </h2>
        {rows && rows.length > SEARCH_FROM && (
          <Input type="search" size="sm" aria-label="Search links" placeholder="Search links" value={query} onChange={(e) => setQuery(e.target.value)} className="w-full sm:w-60" />
        )}
      </div>

      <div className="mt-2">
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr className="border-b border-kumo-line text-left">
              <th scope="col" className={th}>Link</th>
              <th scope="col" className={cn(th, "hidden w-24 sm:table-cell")}>Trend</th>
              <th scope="col" className={cn(th, "w-20 text-right")}>Clicks</th>
              <th scope="col" className={cn(th, "hidden w-28 text-right sm:table-cell")} title={`Against the ${periodWords} before`}>Change</th>
              <th scope="col" className={cn(th, "hidden w-28 sm:table-cell")}><span className="sr-only">Signal</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-kumo-line">
            {shown === null
              ? [52, 40, 60, 34, 46].map((w, i) => (
                  <tr key={i}>
                    <td className={td}>
                      <div className="flex flex-col gap-2 py-0.5">
                        <Skeleton width={Math.round(w * 0.6)} className="h-3.5" />
                        <Skeleton width={w} className="h-3" />
                      </div>
                    </td>
                    <td className={cn(td, "hidden sm:table-cell")}><Skeleton width={100} className="h-3" /></td>
                    <td className={td}><Skeleton width={60} className="ml-auto h-3" /></td>
                    <td className={cn(td, "hidden sm:table-cell")}><Skeleton width={50} className="ml-auto h-3" /></td>
                    <td className={cn(td, "hidden sm:table-cell")} />
                  </tr>
                ))
              : shown.map((r) => (
                  <tr key={r.code} onClick={() => onOpen(r.code)} className="cursor-pointer transition-colors hover:bg-kumo-tint/60">
                    <td className={cn(td, "max-w-0")}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onOpen(r.code)
                        }}
                        className="block max-w-full cursor-pointer truncate rounded-sm text-left font-medium text-kumo-default outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        title={`Open stats for ${displayName(r)}`}
                      >
                        {displayName(r)}
                      </button>
                      <p className="mt-0.5 truncate text-xs text-kumo-subtle" title={r.original_url}>
                        {stripProtocol(r.original_url)}
                      </p>
                      {/* on a phone the signal column is hidden, so the pill sits under the name */}
                      {r.signal && <SignalPill signal={r.signal} className="mt-1.5 sm:hidden" />}
                    </td>
                    <td className={cn(td, "hidden sm:table-cell")}><Trend series={r.series} signal={r.signal} /></td>
                    <td className={cn(td, "text-right font-medium text-kumo-default tabular-nums")}>{nf.format(r.clicks)}</td>
                    <td className={cn(td, "hidden text-right tabular-nums sm:table-cell")}><Change current={r.clicks} previous={r.previous_clicks} /></td>
                    <td className={cn(td, "hidden sm:table-cell")}>{r.signal && <SignalPill signal={r.signal} />}</td>
                  </tr>
                ))}
          </tbody>
        </table>
        {shown && shown.length === 0 && rows && rows.length > 0 && (
          <p className="py-8 text-center text-[13px] text-kumo-subtle">No links match &ldquo;{query}&rdquo;.</p>
        )}
      </div>
    </section>
  )
}
