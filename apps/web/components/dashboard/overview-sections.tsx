"use client"

import BreakdownPanel, { SectionLabel } from "@/components/dashboard/breakdown-panel"
import ClicksChart from "@/components/dashboard/clicks-chart"
import SummaryHero from "@/components/dashboard/summary-hero"
import TrafficHeatmap from "@/components/dashboard/traffic-heatmap"
import WorldMap from "@/components/dashboard/world-map"
import type { LinkStats } from "@/types/stats"

// The body of the Single link tab. Rendered with `stats={null}` it is the loading
// skeleton, so the placeholder and the real page always share a layout.
export default function OverviewSections({
  stats,
  statsError = false,
  period,
  periodWords,
}: {
  stats: LinkStats | null
  statsError?: boolean
  period: string | null
  periodWords: string
}) {
  return (
    <>
      <SummaryHero current={stats?.current ?? null} previous={stats?.previous ?? null} period={period} periodWords={periodWords} />

      <div className="mt-8">
        <ClicksChart stats={statsError ? null : stats} />
      </div>

      <div className="mt-14 grid gap-x-12 gap-y-12 md:grid-cols-2">
        <BreakdownPanel
          title="Sources"
          tabs={[
            { value: "referrers", label: "Sites", kind: "referrer", rows: stats?.referrers ?? null },
            { value: "channels", label: "Channels", kind: "channel", rows: stats?.channels ?? null },
          ]}
        />
        <BreakdownPanel
          title="Devices"
          tabs={[
            { value: "browsers", label: "Browser", kind: "browser", rows: stats?.browsers ?? null },
            { value: "os", label: "OS", kind: "os", rows: stats?.os ?? null },
            { value: "devices", label: "Type", kind: "device", rows: stats?.devices ?? null },
          ]}
        />
      </div>

      <section aria-labelledby="places-heading" className="mt-14">
        <div className="flex h-7 items-center border-b border-kumo-line pb-2">
          <SectionLabel id="places-heading">Places</SectionLabel>
        </div>
        <div className="mt-6 grid items-start gap-x-12 gap-y-8 lg:grid-cols-[1.7fr_1fr]">
          <WorldMap countries={stats?.countries ?? null} />
          <BreakdownPanel
            title="Countries"
            tabs={[{ value: "countries", label: "Countries", kind: "country", rows: stats?.countries ?? null }]}
          />
        </div>
      </section>

      <div className="mt-14">
        <TrafficHeatmap heatmap={stats?.heatmap ?? null} />
      </div>
    </>
  )
}
