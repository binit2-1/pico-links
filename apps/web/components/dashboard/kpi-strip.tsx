import NumberFlow, { type Format } from "@number-flow/react"
import { ArrowDownIcon, ArrowUpIcon } from "@phosphor-icons/react/dist/ssr"
import Skeleton from "@/components/dashboard/skeleton"
import { cn } from "@/lib/utils"
import type { Totals } from "@/types/stats"

type Kpi = { label: string; current: number; previous: number; format?: Format; suffix?: string }

const LABELS = ["Clicks", "Visitors", "Clicks per visitor", "Direct traffic"]

const ratio = (a: number, b: number) => (b === 0 ? 0 : a / b)

const kpisFrom = (cur: Totals, prev: Totals): Kpi[] => [
  { label: LABELS[0], current: cur.clicks, previous: prev.clicks },
  { label: LABELS[1], current: cur.visitors, previous: prev.visitors },
  {
    label: LABELS[2],
    current: ratio(cur.clicks, cur.visitors),
    previous: ratio(prev.clicks, prev.visitors),
    format: { minimumFractionDigits: 2, maximumFractionDigits: 2 },
  },
  {
    label: LABELS[3],
    current: ratio(cur.direct_clicks, cur.clicks) * 100,
    previous: ratio(prev.direct_clicks, prev.clicks) * 100,
    format: { maximumFractionDigits: 0 },
    suffix: "%",
  },
]

const ChangeBadge = ({ current, previous }: { current: number; previous: number }) => {
  if (previous === 0) return null
  const pct = Math.round(((current - previous) / previous) * 100)
  const Arrow = pct >= 0 ? ArrowUpIcon : ArrowDownIcon
  return (
    <span
      title="Compared with the previous period"
      className={cn(
        "inline-flex h-5 items-center gap-0.5 rounded-md px-1.5 text-[11px] font-medium tabular-nums",
        pct === 0 && "bg-kumo-tint text-kumo-subtle",
        pct > 0 && "bg-kumo-success-tint text-kumo-success",
        pct < 0 && "bg-kumo-danger-tint text-kumo-danger",
      )}
    >
      {pct !== 0 && <Arrow aria-hidden weight="bold" className="size-3" />}
      {Math.abs(pct)}%
    </span>
  )
}

export default function KpiStrip({ current, previous }: { current: Totals | null; previous: Totals | null }) {
  const kpis = current && previous ? kpisFrom(current, previous) : null

  return (
    <section
      aria-label="Key metrics"
      aria-busy={kpis === null}
      className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-kumo-line ring ring-kumo-line sm:grid-cols-4"
    >
      {LABELS.map((label, i) => {
        const k = kpis?.[i]
        return (
          <div key={label} className="bg-kumo-base px-4 py-3.5">
            <h3 className="text-[13px] font-medium text-kumo-subtle">{label}</h3>
            {k ? (
              <>
                <p className="mt-1 text-[28px] leading-9 font-semibold tracking-[-0.03em] text-kumo-default tabular-nums">
                  <NumberFlow value={k.current} format={k.format} suffix={k.suffix} />
                </p>
                <div className="mt-1.5 h-5">
                  <ChangeBadge current={k.current} previous={k.previous} />
                </div>
              </>
            ) : (
              <div className="mt-1 flex h-[62px] flex-col justify-center gap-3">
                <Skeleton width={45} className="h-6" />
                <Skeleton width={25} className="h-3" />
              </div>
            )}
          </div>
        )
      })}
    </section>
  )
}
