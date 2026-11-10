import { SectionLabel } from "@/components/dashboard/breakdown-panel"
import Skeleton from "@/components/dashboard/skeleton"
import { cn } from "@/lib/utils"

// Sunday-first to match the API's weekday index; displayed Monday-first.
const ORDER = [1, 2, 3, 4, 5, 6, 0]
const shortDay = new Intl.DateTimeFormat(undefined, { weekday: "short" })
const longDay = new Intl.DateTimeFormat(undefined, { weekday: "long" })
const DAYS = Array.from({ length: 7 }, (_, i) => shortDay.format(new Date(2026, 10, 1 + i)))
const LONG_DAYS = Array.from({ length: 7 }, (_, i) => longDay.format(new Date(2026, 10, 1 + i)))
const hourFmt = new Intl.DateTimeFormat(undefined, { hour: "numeric" })
const HOURS = Array.from({ length: 24 }, (_, h) => hourFmt.format(new Date(2026, 10, 1, h)))

// The single busiest weekday and hour, read out as a sentence.
const busiest = (heatmap: number[][]) => {
  let best = { d: 0, h: 0, n: 0 }
  heatmap.forEach((row, d) => row.forEach((n, h) => n > best.n && (best = { d, h, n })))
  if (best.n === 0) return null
  const dayTotals = heatmap.map((row) => row.reduce((a, b) => a + b, 0))
  const topDay = dayTotals.indexOf(Math.max(...dayTotals))
  return { day: LONG_DAYS[topDay], hour: HOURS[best.h], hourDay: LONG_DAYS[best.d] }
}

export default function TrafficHeatmap({ heatmap }: { heatmap: number[][] | null }) {
  const max = Math.max(1, ...(heatmap?.flat() ?? []))
  const peak = heatmap ? busiest(heatmap) : null

  return (
    <section aria-labelledby="rhythm-heading" aria-busy={heatmap === null}>
      <div className="flex h-7 items-center justify-between gap-3 border-b border-kumo-line pb-2">
        <SectionLabel id="rhythm-heading">Weekly rhythm</SectionLabel>
      </div>

      <div className="mt-4 min-h-5 text-[13px] text-kumo-subtle">
        {heatmap === null ? (
          <div className="w-64 pt-1"><Skeleton width={100} className="h-3" /></div>
        ) : peak ? (
          <>
            Busiest on <span className="font-medium text-kumo-default">{peak.day}s</span>; the single busiest hour was{" "}
            <span className="font-medium text-kumo-default">{peak.hourDay} around {peak.hour}</span>.
          </>
        ) : (
          "No clicks in this period yet."
        )}
      </div>

      <div className={cn("mt-4 overflow-x-auto", heatmap === null && "skeleton rounded-md")}>
        <table className="w-full min-w-[34rem] table-fixed border-separate border-spacing-[3px] text-[11px]">
          <caption className="sr-only">Clicks by weekday and hour</caption>
          <thead>
            <tr>
              <th className="w-10" />
              {HOURS.map((label, h) => (
                <th key={label} scope="col" className="h-4 text-left font-normal text-kumo-subtle tabular-nums">
                  <span className={cn(h % 6 !== 0 && "sr-only")}>{label}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ORDER.map((d) => (
              <tr key={d}>
                <th scope="row" className="pr-2 text-left font-normal text-kumo-subtle">{DAYS[d]}</th>
                {HOURS.map((label, h) => {
                  const n = heatmap?.[d]?.[h] ?? 0
                  const t = n / max
                  return (
                    <td key={h} className="p-0">
                      <div
                        title={`${LONG_DAYS[d]} ${label}: ${n} click${n === 1 ? "" : "s"}`}
                        className="h-4 w-full rounded-[3px] bg-kumo-tint sm:h-5"
                        style={n > 0 ? { background: `color-mix(in srgb, var(--brand) ${Math.round(18 + 82 * Math.sqrt(t))}%, transparent)` } : undefined}
                      />
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
