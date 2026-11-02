import type { StatCard } from "@/types/stats"

export const MAX_TRACKED_LINKS = 10

export const PLACEHOLDER_VALUE = "—"

export const STAT_TONES = {
  clicks: "#C8B6FF",
  trackedLinks: "#B9EBD8",
} as const

// Clicks are for the link picked in the sidebar; tracked links is account-wide.
// The API has no endpoint for a user's links yet, so the values are placeholders.
export const STATS: StatCard[] = [
  { label: "Clicks", value: PLACEHOLDER_VALUE, tone: STAT_TONES.clicks },
  {
    label: "Tracked links",
    value: PLACEHOLDER_VALUE,
    suffix: `out of ${MAX_TRACKED_LINKS}`,
    tone: STAT_TONES.trackedLinks,
  },
]
