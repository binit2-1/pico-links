export interface Stats {
  click_count: number
}

export type StatsRange = "24h" | "7d" | "30d" | "90d"

export interface SeriesPoint {
  time: string // local wall-clock bucket start, no offset
  clicks: number
  visitors: number
}

export interface BreakdownRow {
  label: string
  clicks: number
  visitors: number
}

export interface Totals {
  clicks: number
  visitors: number
  direct_clicks: number
  bot_clicks: number
}

export interface LinkStats {
  code: string
  range: StatsRange
  offset: number
  timezone: string
  bucket: "hour" | "day"
  from: string
  to: string // exclusive
  current: Totals
  previous: Totals
  series: SeriesPoint[]
  referrers: BreakdownRow[]
  channels: BreakdownRow[]
  countries: BreakdownRow[]
  devices: BreakdownRow[]
  browsers: BreakdownRow[]
  os: BreakdownRow[]
  top_links: BreakdownRow[] // labels are link codes
  heatmap: number[][] // [weekday 0 = Sunday][hour]
}

export interface LinkActivity {
  code: string
  name: string | null
  short_url: string
  original_url: string
  created_at: string
  clicks: number
  visitors: number
  previous_clicks: number
  series: number[] // clicks per bucket, aligned with OverviewStats.series
}

// Account-wide numbers for every link the user owns.
export interface OverviewStats {
  range: StatsRange
  offset: number
  timezone: string
  bucket: "hour" | "day"
  from: string
  to: string // exclusive
  current: Totals
  previous: Totals
  series: SeriesPoint[]
  links: LinkActivity[] // most clicked first, links without clicks included
}
