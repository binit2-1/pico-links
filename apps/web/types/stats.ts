export interface Stats {
  click_count: number
}

export interface StatsAnalytics extends Stats {
  label: string
  tone: string
  suffix?: string
}

// A dashboard card before real data arrives: display fields only, value is a string.
export type StatCard = Omit<StatsAnalytics, keyof Stats> & { value: string }
