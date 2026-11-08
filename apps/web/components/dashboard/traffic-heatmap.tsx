import { LayerCard } from "@cloudflare/kumo/components/layer-card"
import { cn } from "@/lib/utils"

// Sunday-first to match the API's weekday index.
const DAYS = Array.from({ length: 7 }, (_, i) =>
  new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(new Date(2026, 10, 1 + i)),
)
const LONG_DAYS = Array.from({ length: 7 }, (_, i) =>
  new Intl.DateTimeFormat(undefined, { weekday: "long" }).format(new Date(2026, 10, 1 + i)),
)
const hourFmt = new Intl.DateTimeFormat(undefined, { hour: "numeric" })
const HOURS = Array.from({ length: 24 }, (_, h) => hourFmt.format(new Date(2026, 10, 1, h)))

export default function TrafficHeatmap({ heatmap }: { heatmap: number[][] | null }) {
  const max = Math.max(1, ...(heatmap?.flat() ?? []))

  return (
    <LayerCard aria-label="Traffic by weekday and hour" aria-busy={heatmap === null} className="h-full">
      <LayerCard.Primary className="h-full">
        <h2 className="text-base font-semibold tracking-[-0.01em] text-kumo-default">Clicks by hour</h2>

        <table className={cn("mt-4 w-full table-fixed border-separate border-spacing-y-0.5 rounded-lg text-[11px]", heatmap === null && "skeleton")}>
          <thead>
            <tr>
              <th className="w-11" />
              {DAYS.map((d) => <th key={d} scope="col" className="pb-1 font-medium text-kumo-subtle">{d}</th>)}
            </tr>
          </thead>
          <tbody>
            {HOURS.map((label, h) => (
              <tr key={label}>
                <th scope="row" className="pr-2 text-right font-normal whitespace-nowrap text-kumo-subtle tabular-nums">
                  <span className={cn(h % 3 !== 0 && "sr-only")}>{label}</span>
                </th>
                {DAYS.map((_, d) => {
                  const n = heatmap?.[d]?.[h] ?? 0
                  const t = n / max
                  return (
                    <td key={d} className="p-0">
                      <div className="flex h-3.5 items-center justify-center" title={`${LONG_DAYS[d]} ${label}: ${n} click${n === 1 ? "" : "s"}`}>
                        <span
                          className="rounded-full"
                          style={
                            n > 0
                              ? { width: 6 + 6 * Math.sqrt(t), height: 6 + 6 * Math.sqrt(t), background: "var(--brand)", opacity: 0.3 + 0.7 * t }
                              : { width: 6, height: 6, background: "var(--color-kumo-line)" }
                          }
                        />
                      </div>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </LayerCard.Primary>
    </LayerCard>
  )
}
