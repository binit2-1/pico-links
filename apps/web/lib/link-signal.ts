// Flags a link whose clicks moved sharply against the previous period of the same length.
export type LinkSignal = "surging" | "cooling" | "quiet"

// Surging: at least SURGE_FACTOR times the previous clicks and SURGE_MIN_GAIN more of them.
const SURGE_FACTOR = 2
const SURGE_MIN_GAIN = 10
// Cooling: had at least COOL_MIN_PREVIOUS clicks and lost at least half of them.
const COOL_MIN_PREVIOUS = 10
const COOL_FACTOR = 0.5

// `comparable` is false for a link created during the current period: it had no previous
// period to beat, so a first burst of clicks is not a surge.
export const linkSignal = (current: number, previous: number, comparable = true): LinkSignal | null => {
  if (comparable && current >= previous * SURGE_FACTOR && current - previous >= SURGE_MIN_GAIN) return "surging"
  if (previous > 0 && current === 0) return "quiet"
  if (previous >= COOL_MIN_PREVIOUS && current <= previous * COOL_FACTOR) return "cooling"
  return null
}

export const SIGNAL_LABELS: Record<LinkSignal, string> = {
  surging: "Surging",
  cooling: "Cooling",
  quiet: "Gone quiet",
}

