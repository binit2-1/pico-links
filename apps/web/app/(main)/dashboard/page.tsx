"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import NumberFlow from "@number-flow/react"
import { Check, Copy, Link2 } from "lucide-react"
import { LayerCard } from "@cloudflare/kumo/components/layer-card"
import { Combobox } from "@cloudflare/kumo/components/combobox"
import { CalendarBlankIcon, ChartLineUpIcon, CursorClickIcon, PlusIcon } from "@phosphor-icons/react/dist/ssr"
import PageHeader from "@/components/dashboard/page-header"
import Button, { buttonClass } from "@/components/ui/button"
import { NEW_LINK_HREF } from "@/lib/new-link"
import { cn } from "@/lib/utils"
import { linksService } from "@/services/links.service"
import type { LinkResponse } from "@/types/links"

// The API caps a page at 100; the picker lists the newest 100 links.
const PICKER_LIMIT = 100
const TRACKED_KEY = "tracked-link"
const DAY_MS = 24 * 60 * 60 * 1000

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })

const stripProtocol = (url: string) => url.replace(/^https?:\/\//, "")

type PickerItem = { value: string; label: string; shortUrl: string }

// Named links are listed by name; unnamed ones by their short URL.
const toPickerItem = (l: LinkResponse): PickerItem => ({
  value: l.code,
  label: l.name ?? stripProtocol(l.short_url),
  shortUrl: stripProtocol(l.short_url),
})

const readTracked = () => {
  try {
    return localStorage.getItem(TRACKED_KEY)
  } catch {
    return null
  }
}

const saveTracked = (code: string) => {
  try {
    localStorage.setItem(TRACKED_KEY, code)
  } catch {
    // storage blocked; the selection still applies for this visit
  }
}

// KPI tile in the style of dash.cloudflare.com: a labelled header strip over the figure.
// The figure rolls to each new value; it stays dimmed while nothing is loaded.
const KpiCard = ({
  label,
  icon: Icon,
  value,
  hint,
  decimals = 0,
}: {
  label: string
  icon: typeof CursorClickIcon
  value: number | null
  hint: string
  decimals?: number
}) => (
  <LayerCard aria-label={label} aria-busy={value === null}>
    <LayerCard.Secondary className="flex items-center justify-between">
      <h2 className="text-[13px] font-medium">{label}</h2>
      <Icon aria-hidden className="size-4 text-kumo-inactive" />
    </LayerCard.Secondary>
    <LayerCard.Primary>
      <p
        className={cn(
          "text-3xl font-semibold tracking-[-0.03em] text-kumo-default tabular-nums transition-opacity duration-300",
          value === null && "opacity-25",
        )}
      >
        <NumberFlow value={value ?? 0} format={{ maximumFractionDigits: decimals, minimumFractionDigits: decimals }} />
      </p>
      <p className="mt-1 text-xs text-kumo-subtle">{hint}</p>
    </LayerCard.Primary>
  </LayerCard>
)

const DetailRow = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="grid gap-1 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
    <dt className="text-[13px] text-kumo-subtle">{label}</dt>
    <dd className="min-w-0 text-sm text-kumo-default">{children}</dd>
  </div>
)

export default function DashboardPage() {
  const [links, setLinks] = useState<LinkResponse[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [trackedCode, setTrackedCode] = useState<string | null>(readTracked)
  const [copied, setCopied] = useState(false)
  // Captured once so "days live" stays stable across re-renders.
  const [now] = useState(() => Date.now())

  useEffect(() => {
    linksService.getAllLinks(1, PICKER_LIMIT)
      .then(({ links }) => setLinks(links))
      .catch((error) => {
        console.error("failed to fetch links", error)
        setLoadError(true)
      })
  }, [])

  // Fall back to the newest link when nothing is saved or the saved one was deleted.
  const tracked = useMemo(
    () => links?.find((l) => l.code === trackedCode) ?? links?.[0] ?? null,
    [links, trackedCode],
  )

  const pickerItems = useMemo(() => (links ?? []).map(toPickerItem), [links])
  const trackedItem = useMemo(() => (tracked ? toPickerItem(tracked) : null), [tracked])

  const daysLive = tracked ? Math.max(1, Math.ceil((now - new Date(tracked.created_at).getTime()) / DAY_MS)) : null
  const clicks = tracked?.click_count ?? null
  const perDay = clicks !== null && daysLive !== null ? clicks / daysLive : null

  const selectLink = (code: string | null) => {
    if (!code) return
    setTrackedCode(code)
    saveTracked(code)
  }

  const copyTracked = async () => {
    if (!tracked) return
    await navigator.clipboard.writeText(tracked.short_url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (loadError) {
    return (
      <>
        <PageHeader title="Overview" />
        <p role="alert" className="text-sm text-kumo-danger">Couldn&apos;t load your links. Refresh to try again.</p>
      </>
    )
  }

  if (links !== null && links.length === 0) {
    return (
      <>
        <PageHeader title="Overview" />
        <LayerCard>
          <LayerCard.Primary className="flex flex-col items-center gap-3 py-16 text-center">
            <Link2 aria-hidden className="size-6 text-kumo-inactive" />
            <p className="text-sm text-kumo-subtle">Create a link to start tracking its clicks here.</p>
            <Link href={NEW_LINK_HREF} className={buttonClass("primary", "sm")}>Create your first link</Link>
          </LayerCard.Primary>
        </LayerCard>
      </>
    )
  }

  return (
    <>
      <PageHeader title="Overview">
        {/* Searchable picker in the style of dash.cloudflare.com's account switcher. */}
        <Combobox
          items={pickerItems}
          value={trackedItem}
          onValueChange={(v) => selectLink((v as PickerItem | null)?.value ?? null)}
          isItemEqualToValue={(a: PickerItem, b: PickerItem) => a.value === b.value}
        >
          {/* Base UI drops a plain aria-label on the trigger; passing it on the rendered element keeps it. */}
          <Combobox.TriggerValue
            render={<button type="button" aria-label="Tracked link" />}
            className="w-full sm:w-72"
            placeholder="Choose a link"
          />
          <Combobox.Content align="end" className="w-(--anchor-width) min-w-72">
            <Combobox.Input placeholder="Search links…" />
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
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard label="Clicks" icon={CursorClickIcon} value={clicks} hint="Total visits to this link" />
        <KpiCard label="Clicks per day" icon={ChartLineUpIcon} value={perDay} decimals={1} hint="Average since it was created" />
        <KpiCard label="Days live" icon={CalendarBlankIcon} value={daysLive} hint={tracked ? `Since ${formatDate(tracked.created_at)}` : "Since it was created"} />
      </div>

      <LayerCard className="mt-8">
        <LayerCard.Secondary className="flex items-center justify-between">
          <h2 className="text-[13px] font-medium">Link details</h2>
          <Link href="/dashboard/generate" className="rounded-sm text-[13px] text-kumo-subtle outline-none transition-colors hover:text-kumo-default focus-visible:ring-2 focus-visible:ring-ring">
            Manage links
          </Link>
        </LayerCard.Secondary>
        <LayerCard.Primary>
          {tracked === null ? (
            <div aria-label="Loading link" className="flex flex-col gap-3 py-2">
              {[0, 1, 2].map((i) => <div key={i} className="h-6 animate-pulse rounded-md bg-kumo-tint" />)}
            </div>
          ) : (
            <dl className="divide-y divide-kumo-line">
              <DetailRow label="Name">
                {tracked.name ?? <span className="text-kumo-inactive">No name — add one from Manage links</span>}
              </DetailRow>
              <DetailRow label="Short link">
                <span className="flex items-center gap-2">
                  <a href={tracked.short_url} target="_blank" rel="noreferrer" className="truncate font-medium hover:underline">
                    {stripProtocol(tracked.short_url)}
                  </a>
                  <Button variant="ghost" size="icon-sm" onClick={copyTracked} aria-label={`Copy ${tracked.short_url}`} title={copied ? "Copied" : "Copy link"}>
                    {copied ? <Check className="size-3.5 text-kumo-success" /> : <Copy className="size-3.5" />}
                  </Button>
                </span>
              </DetailRow>
              <DetailRow label="Destination">
                <a href={tracked.original_url} target="_blank" rel="noreferrer" title={tracked.original_url} className="block truncate text-kumo-subtle hover:text-kumo-default hover:underline">
                  {tracked.original_url}
                </a>
              </DetailRow>
              <DetailRow label="Created">{formatDate(tracked.created_at)}</DetailRow>
            </dl>
          )}
        </LayerCard.Primary>
      </LayerCard>
    </>
  )
}
