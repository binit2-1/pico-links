package handlers

import "time"

type StatsResponse struct {
	ClickCount int64 `json:"click_count"`
}

type LinkStatsResponse struct {
	Code     string `json:"code"`
	Range    string `json:"range"`
	Offset   int    `json:"offset"`
	Timezone string `json:"timezone"`
	Bucket   string `json:"bucket"`
	From     string `json:"from"` // local wall-clock time without an offset, like Series[].Time
	To       string `json:"to"`   // exclusive

	Current  TotalsDTO `json:"current"`
	Previous TotalsDTO `json:"previous"`

	Series    []SeriesPointDTO `json:"series"`
	Referrers []BreakdownDTO   `json:"referrers"`
	Channels  []BreakdownDTO   `json:"channels"`
	Countries []BreakdownDTO   `json:"countries"`
	Devices   []BreakdownDTO   `json:"devices"`
	Browsers  []BreakdownDTO   `json:"browsers"`
	OS        []BreakdownDTO   `json:"os"`
	TopLinks  []BreakdownDTO   `json:"top_links"` // labels are link codes, across all the owner's links

	// clicks by weekday (0 = Sunday) and hour, in the requested timezone
	Heatmap [7][24]int64 `json:"heatmap"`
}

type TotalsDTO struct {
	Clicks       int64 `json:"clicks"`
	Visitors     int64 `json:"visitors"`
	DirectClicks int64 `json:"direct_clicks"`
	BotClicks    int64 `json:"bot_clicks"`
}

type SeriesPointDTO struct {
	// local wall-clock time without an offset, so the client doesn't shift it again
	Time     string `json:"time"`
	Clicks   int64  `json:"clicks"`
	Visitors int64  `json:"visitors"`
}

type BreakdownDTO struct {
	Label    string `json:"label"`
	Clicks   int64  `json:"clicks"`
	Visitors int64  `json:"visitors"`
}

type OverviewResponse struct {
	Range    string `json:"range"`
	Offset   int    `json:"offset"`
	Timezone string `json:"timezone"`
	Bucket   string `json:"bucket"`
	From     string `json:"from"`
	To       string `json:"to"` // exclusive

	Current  TotalsDTO         `json:"current"`
	Previous TotalsDTO         `json:"previous"`
	Series   []SeriesPointDTO  `json:"series"`
	Links    []LinkActivityDTO `json:"links"` // most clicked first, links without clicks included
}

type LinkActivityDTO struct {
	Code           string    `json:"code"`
	Name           *string   `json:"name"`
	ShortURL       string    `json:"short_url"`
	OriginalURL    string    `json:"original_url"`
	CreatedAt      time.Time `json:"created_at"`
	Clicks         int64     `json:"clicks"`
	Visitors       int64     `json:"visitors"`
	PreviousClicks int64     `json:"previous_clicks"`
	Series         []int64   `json:"series"` // clicks per bucket of the current period, aligned with OverviewResponse.Series
}
