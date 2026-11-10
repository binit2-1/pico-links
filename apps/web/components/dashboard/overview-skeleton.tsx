"use client"

import type { ReactNode } from "react"
import { Tabs } from "@cloudflare/kumo/components/tabs"
import ClicksChart from "@/components/dashboard/clicks-chart"
import LinksTable from "@/components/dashboard/links-table"
import OverviewSections from "@/components/dashboard/overview-sections"
import PageHeader from "@/components/dashboard/page-header"
import Skeleton from "@/components/dashboard/skeleton"
import SummaryHero from "@/components/dashboard/summary-hero"

export type OverviewTab = "all" | "link"

export const OVERVIEW_TABS: { value: OverviewTab; label: string; className: string }[] = [
  { value: "all", label: "All links", className: "text-sm" },
  { value: "link", label: "Single link", className: "text-sm" },
]

// Title, period controls and the tab row, shared by the page and its skeleton.
export const OverviewHeader = ({
  tab,
  onTabChange,
  controls,
}: {
  tab: OverviewTab
  onTabChange?: (tab: OverviewTab) => void
  controls: ReactNode
}) => (
  <>
    <PageHeader title="Overview">{controls}</PageHeader>
    <Tabs
      variant="underline"
      size="sm"
      tabs={OVERVIEW_TABS}
      value={tab}
      onValueChange={(v) => onTabChange?.(v as OverviewTab)}
      className="-mt-6 mb-8"
      indicatorClassName="bg-kumo-default"
    />
  </>
)

const noop = () => {}

// The overview before anything has loaded, shaped like the tab that will appear.
export const OverviewSkeleton = ({ tab = "all" }: { tab?: OverviewTab }) => (
  <>
    <OverviewHeader tab={tab} controls={<div className="w-64"><Skeleton width={100} className="h-9 rounded-lg" /></div>} />
    {tab === "link" ? (
      <>
        <div className="mb-10 flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="w-full sm:w-72"><Skeleton width={100} className="h-9 rounded-lg" /></div>
          <div className="w-64"><Skeleton width={100} className="h-3.5" /></div>
        </div>
        <OverviewSections stats={null} period={null} periodWords="" />
      </>
    ) : (
      <>
        <SummaryHero current={null} previous={null} period={null} periodWords="" />
        <div className="mt-8"><ClicksChart stats={null} /></div>
        <div className="mt-14"><LinksTable rows={null} periodWords="" onOpen={noop} /></div>
      </>
    )}
  </>
)
