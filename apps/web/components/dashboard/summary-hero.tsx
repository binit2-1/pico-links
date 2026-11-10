import type { ReactNode } from "react"
import NumberFlow from "@number-flow/react"
import Skeleton from "@/components/dashboard/skeleton"
import { cn } from "@/lib/utils"
import type { Totals } from "@/types/stats"

const nf = new Intl.NumberFormat()
const ratio = (a: number, b: number) => (b === 0 ? 0 : a / b)

// More clicks and visitors are good, so up is green and down is red. No change is grey,
// and a jump from zero is written out instead of shown as a percentage.
const Delta = ({ current, previous, label }: { current: number; previous: number; label: string }) => {
  if (previous === 0) {
    return (
      <span className="text-kumo-subtle">
        {current === 0 ? "–" : <><span className="text-kumo-default tabular-nums">+{nf.format(current)}</span> (new)</>} {label}
      </span>
    )
  }
  const pct = Math.round(((current - previous) / previous) * 100)
  return (
    <span className="text-kumo-subtle">
      <span className={cn("font-medium tabular-nums", pct > 0 && "text-kumo-success", pct < 0 && "text-kumo-danger")}>
        {pct > 0 ? "+" : ""}
        {pct}%
      </span>{" "}
      {label}
    </span>
  )
}

const Stat = ({ value, label }: { value: string; label: string }) => (
  <span>
    <span className="font-medium text-kumo-default tabular-nums">{value}</span> <span className="text-kumo-subtle">{label}</span>
  </span>
)

// The period read as one sentence: ink for the numbers, gray for the words, the same
// duotone as the page titles. The changes and the finding follow as quieter lines.
export default function SummaryHero({
  current,
  previous,
  period,
  periodWords,
  finding,
}: {
  current: Totals | null
  previous: Totals | null
  // the dates, e.g. "Nov 5 – 11"
  period: string | null
  // the length in words for "vs the previous …", e.g. "7 days"
  periodWords: string
  finding?: ReactNode
}) {
  const ready = current !== null && previous !== null

  return (
    <section aria-label="Summary" aria-busy={!ready}>
      <div className="h-5 text-[13px] text-kumo-subtle tabular-nums">
        {period ?? <div className="w-32 pt-1"><Skeleton width={100} className="h-3" /></div>}
      </div>

      {ready ? (
        <>
          <p className="mt-1.5 text-[32px] leading-10 font-medium tracking-[-0.03em] text-kumo-default">
            <NumberFlow value={current.clicks} className="tabular-nums" />
            <span className="text-kumo-subtle"> {current.clicks === 1 ? "click" : "clicks"} from </span>
            <NumberFlow value={current.visitors} className="tabular-nums" />
            <span className="text-kumo-subtle"> {current.visitors === 1 ? "visitor" : "visitors"}</span>
          </p>
          <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px]">
            <Delta current={current.clicks} previous={previous.clicks} label="clicks" />
            <Delta current={current.visitors} previous={previous.visitors} label="visitors" />
            <span className="text-kumo-subtle">vs the previous {periodWords}</span>
            <span aria-hidden className="hidden h-3 w-px bg-kumo-line sm:block" />
            <Stat value={ratio(current.clicks, current.visitors).toFixed(2)} label="clicks per visitor" />
            <Stat value={`${Math.round(ratio(current.direct_clicks, current.clicks) * 100)}%`} label="direct" />
          </p>
          {finding && <p className="mt-4 text-sm text-kumo-default">{finding}</p>}
        </>
      ) : (
        <>
          <div className="mt-1.5 flex h-10 items-center">
            <div className="w-full max-w-sm"><Skeleton width={100} className="h-7" /></div>
          </div>
          <div className="mt-3 flex h-5 items-center">
            <div className="w-full max-w-sm"><Skeleton width={100} className="h-3" /></div>
          </div>
        </>
      )}
    </section>
  )
}
