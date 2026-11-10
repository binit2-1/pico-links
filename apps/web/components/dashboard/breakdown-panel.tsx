"use client"

import { useState, type ReactNode } from "react"
import MetricIcon, { metricLabel, type MetricKind } from "@/components/dashboard/metric-icon"
import Skeleton from "@/components/dashboard/skeleton"
import { cn } from "@/lib/utils"
import type { BreakdownRow } from "@/types/stats"

export type PanelTab = {
  value: string
  label: string
  kind: MetricKind
  rows: BreakdownRow[] | null
}

const COLLAPSED_ROWS = 6
const SKELETON_WIDTHS = [62, 48, 55, 40, 50, 36]

const nf = new Intl.NumberFormat()

// Heading shared by every dashboard section.
export const SectionLabel = ({ children, id }: { children: ReactNode; id?: string }) => (
  <h2 id={id} className="text-sm font-semibold text-kumo-default">{children}</h2>
)

export default function BreakdownPanel({
  title,
  tabs,
  rowLabel,
  activeRow,
  onRowClick,
  className,
}: {
  title: string
  tabs: PanelTab[]
  rowLabel?: (row: BreakdownRow) => string
  activeRow?: string
  onRowClick?: (row: BreakdownRow) => void
  className?: string
}) {
  const [tabValue, setTabValue] = useState(tabs[0].value)
  const [expanded, setExpanded] = useState(false)
  const tab = tabs.find((t) => t.value === tabValue) ?? tabs[0]
  const rows = tab.rows
  const total = rows?.reduce((sum, r) => sum + r.clicks, 0) ?? 0
  const top = rows?.[0]?.clicks ?? 0
  const shown = rows && !expanded ? rows.slice(0, COLLAPSED_ROWS) : rows

  return (
    <section aria-label={title} aria-busy={rows === null} className={cn("flex min-w-0 flex-col", className)}>
      <div className="flex h-7 items-center justify-between gap-3 border-b border-kumo-line pb-2">
        <SectionLabel>{title}</SectionLabel>
        {tabs.length > 1 && (
          <div className="flex items-center gap-3 text-xs">
            {tabs.map((t) => (
              <button
                key={t.value}
                type="button"
                aria-pressed={t.value === tab.value}
                onClick={() => {
                  setTabValue(t.value)
                  setExpanded(false)
                }}
                className={cn(
                  "cursor-pointer rounded-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  t.value === tab.value ? "font-medium text-kumo-default" : "text-kumo-subtle hover:text-kumo-default",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {shown === null ? (
        <div aria-label="Loading" className="flex flex-col pt-1">
          {SKELETON_WIDTHS.map((w) => (
            <div key={w} className="flex h-11 items-center gap-2.5">
              <Skeleton width={100} className="size-4! shrink-0 rounded-sm" />
              <div className="flex flex-1 flex-col gap-2"><Skeleton width={w} className="h-3" /><Skeleton width={w} className="h-0.5" /></div>
              <div className="w-10"><Skeleton width={100} className="h-3" /></div>
            </div>
          ))}
        </div>
      ) : shown.length === 0 ? (
        <p className="flex min-h-32 flex-1 items-center justify-center text-[13px] text-kumo-inactive">Nothing yet for this period</p>
      ) : (
        <ul className="flex flex-col pt-1">
          {shown.map((r, i) => {
            const label = rowLabel?.(r) ?? metricLabel(tab.kind, r.label)
            const pct = total ? Math.round((r.clicks / total) * 100) : 0
            const active = activeRow === r.label
            const content = (
              <>
                <MetricIcon kind={tab.kind} label={r.label} />
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="truncate text-left" title={label}>{label}</span>
                  {/* share of the top row; the leader's bar is ink, the rest grey */}
                  <span aria-hidden className="block h-0.5 rounded-full">
                    <span className={cn("block h-full rounded-full", i === 0 ? "bg-kumo-default" : "bg-kumo-line")} style={{ width: `${top ? (r.clicks / top) * 100 : 0}%` }} />
                  </span>
                </span>
                <span className="flex w-12 flex-col items-end">
                  <span className="font-medium tabular-nums">{nf.format(r.clicks)}</span>
                  <span className="text-xs text-kumo-subtle tabular-nums">{pct}%</span>
                </span>
              </>
            )
            const rowClass = "flex h-11 w-full items-center gap-2.5 text-[13px] text-kumo-default"
            return (
              <li key={r.label}>
                {onRowClick ? (
                  <button
                    type="button"
                    onClick={() => onRowClick(r)}
                    aria-current={active || undefined}
                    className={cn(
                      rowClass,
                      "-mx-2 w-[calc(100%+1rem)] cursor-pointer rounded-md px-2 outline-none hover:bg-kumo-tint focus-visible:ring-2 focus-visible:ring-ring",
                      active && "bg-kumo-tint font-medium",
                    )}
                  >
                    {content}
                  </button>
                ) : (
                  <div className={rowClass}>{content}</div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {rows && rows.length > COLLAPSED_ROWS && (
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="mt-2 cursor-pointer self-start rounded-sm text-xs text-kumo-subtle outline-none transition-colors hover:text-kumo-default focus-visible:ring-2 focus-visible:ring-ring"
        >
          {expanded ? "Show fewer" : `Show all ${rows.length}`}
        </button>
      )}
    </section>
  )
}
