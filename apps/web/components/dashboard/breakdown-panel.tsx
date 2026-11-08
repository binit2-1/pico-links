"use client"

import { useState } from "react"
import { LayerCard } from "@cloudflare/kumo/components/layer-card"
import { Tabs } from "@cloudflare/kumo/components/tabs"
import { ArrowsOutIcon } from "@phosphor-icons/react/dist/ssr"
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

const COLLAPSED_ROWS = 8
const SKELETON_WIDTHS = [62, 48, 55, 40, 50]

const nf = new Intl.NumberFormat()

export default function BreakdownPanel({
  title,
  tabs,
  rowLabel,
  activeRow,
  onRowClick,
}: {
  title: string
  tabs: PanelTab[]
  rowLabel?: (row: BreakdownRow) => string
  activeRow?: string
  onRowClick?: (row: BreakdownRow) => void
}) {
  const [tabValue, setTabValue] = useState(tabs[0].value)
  const [expanded, setExpanded] = useState(false)
  const tab = tabs.find((t) => t.value === tabValue) ?? tabs[0]
  const rows = tab.rows
  const total = rows?.reduce((sum, r) => sum + r.clicks, 0) ?? 0
  const shown = rows && !expanded ? rows.slice(0, COLLAPSED_ROWS) : rows

  return (
    <LayerCard aria-label={title} aria-busy={rows === null} className="flex flex-col">
      <LayerCard.Primary className="flex flex-1 flex-col">
        <h2 className="text-base font-semibold tracking-[-0.01em] text-kumo-default">{title}</h2>
        {tabs.length > 1 && (
          <Tabs
            variant="underline"
            tabs={tabs.map(({ value, label }) => ({ value, label }))}
            value={tab.value}
            onValueChange={(v) => {
              setTabValue(v)
              setExpanded(false)
            }}
            className="mt-2"
          />
        )}

        {shown === null ? (
          <div aria-label="Loading" className="mt-3 flex flex-col">
            {SKELETON_WIDTHS.map((w) => (
              <div key={w} className="flex h-8 items-center gap-2.5 px-2">
                <Skeleton width={100} className="size-4! shrink-0 rounded-sm" />
                <div className="flex-1"><Skeleton width={w} className="h-3" /></div>
                <Skeleton width={100} className="h-3 w-8!" />
              </div>
            ))}
          </div>
        ) : shown.length === 0 ? (
          <p className="flex min-h-40 flex-1 items-center justify-center text-sm text-kumo-inactive">No clicks in this period</p>
        ) : (
          <ul className={cn("flex flex-col", tabs.length > 1 ? "mt-2" : "mt-3")}>
            {shown.map((r) => {
              const label = rowLabel?.(r) ?? metricLabel(tab.kind, r.label)
              const pct = total ? Math.round((r.clicks / total) * 100) : 0
              const content = (
                <>
                  <MetricIcon kind={tab.kind} label={r.label} />
                  <span className="min-w-0 flex-1 truncate text-left" title={label}>{label}</span>
                  <span className="font-semibold tabular-nums">{nf.format(r.clicks)}</span>
                  <span className="w-12 border-l border-kumo-line pl-2 text-right text-xs tabular-nums text-kumo-subtle">{pct}%</span>
                </>
              )
              const rowClass = "flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-[13px] text-kumo-default"
              return (
                <li key={r.label}>
                  {onRowClick ? (
                    <button
                      type="button"
                      onClick={() => onRowClick(r)}
                      aria-current={activeRow === r.label || undefined}
                      className={cn(rowClass, "cursor-pointer outline-none hover:bg-kumo-tint focus-visible:ring-2 focus-visible:ring-ring", activeRow === r.label && "bg-kumo-tint font-medium")}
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
            className="mx-auto mt-3 flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-kumo-default outline-none hover:bg-kumo-tint focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowsOutIcon aria-hidden className="size-3.5" />
            {expanded ? "Less" : "More"}
          </button>
        )}
      </LayerCard.Primary>
    </LayerCard>
  )
}
