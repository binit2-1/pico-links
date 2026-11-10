package handlers

import (
	"errors"
	"log/slog"
	"net/http"
	"strconv"
	"time"

	"github.com/binit2-1/pico-links/apps/api/internal/cache"
	"github.com/binit2-1/pico-links/apps/api/internal/config"
	"github.com/binit2-1/pico-links/apps/api/internal/httpx"
	"github.com/binit2-1/pico-links/apps/api/internal/middleware"
	"github.com/binit2-1/pico-links/apps/api/internal/repository"
)

const (
	breakdownLimit = 20
	topLinksLimit  = 20
	maxOffset      = 52 // how many periods back the dashboard can page
	wallClock      = "2006-01-02T15:04:05"
)

type StatsHandler struct {
	links  *repository.LinkRepo
	stats  *repository.StatsRepo
	cache  *cache.StatsCache
	logger *slog.Logger
}

func NewStatsHandler(links *repository.LinkRepo, stats *repository.StatsRepo, cache *cache.StatsCache, logger *slog.Logger) *StatsHandler {
	return &StatsHandler{
		links:  links,
		stats:  stats,
		cache:  cache,
		logger: logger,
	}
}

func (s StatsHandler) Stats(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	log := s.logger.With("request_id", middleware.RequestID(ctx))
	userId, ok := middleware.UserID(ctx)
	if !ok {
		log.Warn("stats: user id missing from context")
		httpx.Error(w, http.StatusUnauthorized, "Unauthorized", httpx.CodeUnauthenticated)
		return
	}

	// total clicks across all of the user's links; 0 when they have none
	total, err := s.links.TotalClicks(ctx, userId)
	if err != nil {
		log.Error("stats: click count query failed", "user_id", userId, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	httpx.Success(w, http.StatusOK, "Click count fetched", StatsResponse{ClickCount: total})
}

// A fixed set of windows keeps the cache effective and bounds how much Postgres scans.
type statsRange struct {
	hourly bool
	n      int
}

var statsRanges = map[string]statsRange{
	"24h": {hourly: true, n: 24},
	"7d":  {n: 7},
	"30d": {n: 30},
	"90d": {n: 90},
}

// buckets returns the bucket starts of the window that ends offset periods before the
// current one, the window's end, and the window before it. Days are built with AddDate
// so local midnights stay correct across DST changes.
func (sr statsRange) buckets(now time.Time, offset int) (starts []time.Time, cur, prev repository.Window) {
	loc := now.Location()
	starts = make([]time.Time, sr.n)
	if sr.hourly {
		last := time.Date(now.Year(), now.Month(), now.Day(), now.Hour(), 0, 0, 0, loc).
			Add(-time.Duration(offset*sr.n) * time.Hour)
		for i := range starts {
			starts[i] = last.Add(-time.Duration(sr.n-1-i) * time.Hour)
		}
		cur = repository.Window{Since: starts[0], Until: last.Add(time.Hour)}
		prev = repository.Window{Since: starts[0].Add(-time.Duration(sr.n) * time.Hour), Until: starts[0]}
		return starts, cur, prev
	}

	last := time.Date(now.Year(), now.Month(), now.Day()-offset*sr.n, 0, 0, 0, 0, loc)
	for i := range starts {
		starts[i] = last.AddDate(0, 0, -(sr.n - 1 - i))
	}
	cur = repository.Window{Since: starts[0], Until: last.AddDate(0, 0, 1)}
	prev = repository.Window{Since: starts[0].AddDate(0, 0, -sr.n), Until: starts[0]}
	return starts, cur, prev
}

type period struct {
	rangeName string
	offset    int
	tz        string
	sr        statsRange
	loc       *time.Location
}

// parsePeriod reads ?range=7d&offset=0&tz=Asia/Kolkata. On bad input it returns the
// message for a 400.
func parsePeriod(r *http.Request) (period, string) {
	q := r.URL.Query()
	p := period{rangeName: q.Get("range"), tz: q.Get("tz")}
	if p.rangeName == "" {
		p.rangeName = "7d"
	}
	sr, ok := statsRanges[p.rangeName]
	if !ok {
		return p, "range must be one of 24h, 7d, 30d, 90d"
	}
	p.sr = sr

	if v := q.Get("offset"); v != "" {
		n, err := strconv.Atoi(v)
		if err != nil || n < 0 || n > maxOffset {
			return p, "offset must be between 0 and 52"
		}
		p.offset = n
	}

	if p.tz == "" {
		p.tz = "UTC"
	}
	loc, err := time.LoadLocation(p.tz)
	if err != nil || p.tz == "Local" {
		return p, "tz must be an IANA timezone such as Asia/Kolkata"
	}
	p.loc = loc
	return p, ""
}

func ownerKey(o repository.Owner) string {
	if o.UserId != nil {
		return "u:" + *o.UserId
	}
	return "a:" + *o.AnonymousId
}

// LinkStats serves GET /api/v1/links/{code}/stats?range=7d&offset=0&tz=Asia/Kolkata
func (s StatsHandler) LinkStats(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	log := s.logger.With("request_id", middleware.RequestID(ctx))
	code := r.PathValue("code")

	owner, ok := ownerFromContext(ctx)
	if !ok {
		log.Error("link stats: no owner in context, route is missing the OWNER middleware")
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	p, msg := parsePeriod(r)
	if msg != "" {
		httpx.Error(w, http.StatusBadRequest, msg, httpx.CodeValidationFailed)
		return
	}
	rangeName, offset, tz, sr, loc := p.rangeName, p.offset, p.tz, p.sr, p.loc
	var err error

	// the key includes the owner and is only written after OwnsLink passed; it also
	// includes the link's version, which every new click bumps
	ownerID := ownerKey(owner)
	period := rangeName + ":" + strconv.Itoa(offset)
	version, versionErr := s.cache.Version(ctx, code)
	if versionErr != nil {
		log.Warn("link stats: cache version failed", "code", code, "err", versionErr)
	}
	var resp LinkStatsResponse
	if versionErr == nil {
		err = s.cache.Get(ctx, ownerID, code, version, period, tz, &resp)
		if err == nil {
			httpx.Success(w, http.StatusOK, "Stats fetched", resp)
			return
		}
		if !errors.Is(err, cache.ErrCacheMiss) {
			log.Warn("link stats: cache get failed", "code", code, "err", err)
		}
	}

	if err := s.stats.OwnsLink(ctx, code, owner); err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			// same answer for "missing" and "not yours", so codes can't be probed
			httpx.Error(w, http.StatusNotFound, "link not found", httpx.CodeNotFound)
			return
		}
		log.Error("link stats: ownership check failed", "code", code, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	resp, err = s.build(r, code, owner, rangeName, offset, tz, sr, time.Now().In(loc))
	if err != nil {
		log.Error("link stats: query failed", "code", code, "range", rangeName, "offset", offset, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	// without a known version a cached copy could never be invalidated, so skip it
	if versionErr == nil {
		if err := s.cache.Set(ctx, ownerID, code, version, period, tz, resp); err != nil {
			log.Warn("link stats: cache set failed", "code", code, "err", err)
		}
	}

	httpx.Success(w, http.StatusOK, "Stats fetched", resp)
}

func (s StatsHandler) build(r *http.Request, code string, owner repository.Owner, rangeName string, offset int, tz string, sr statsRange, now time.Time) (LinkStatsResponse, error) {
	ctx := r.Context()
	loc := now.Location()
	starts, cur, prev := sr.buckets(now, offset)

	current, previous, err := s.stats.Summary(ctx, code, cur, prev)
	if err != nil {
		return LinkStatsResponse{}, err
	}

	series, err := s.stats.Series(ctx, code, starts, cur.Until)
	if err != nil {
		return LinkStatsResponse{}, err
	}

	bucket := "day"
	if sr.hourly {
		bucket = "hour"
	}
	resp := LinkStatsResponse{
		Code:     code,
		Range:    rangeName,
		Offset:   offset,
		Timezone: tz,
		Bucket:   bucket,
		From:     cur.Since.In(loc).Format(wallClock),
		To:       cur.Until.In(loc).Format(wallClock),
		Current:  totalsDTO(current),
		Previous: totalsDTO(previous),
		Series:   make([]SeriesPointDTO, len(series)),
	}
	for i, p := range series {
		resp.Series[i] = SeriesPointDTO{Time: p.Start.In(loc).Format(wallClock), Clicks: p.Clicks, Visitors: p.Visitors}
	}

	breakdowns := []struct {
		dim repository.Dimension
		dst *[]BreakdownDTO
	}{
		{repository.DimReferrer, &resp.Referrers},
		{repository.DimCountry, &resp.Countries},
		{repository.DimDevice, &resp.Devices},
		{repository.DimBrowser, &resp.Browsers},
		{repository.DimOS, &resp.OS},
	}
	for _, b := range breakdowns {
		rows, err := s.stats.Breakdown(ctx, code, b.dim, cur, breakdownLimit)
		if err != nil {
			return LinkStatsResponse{}, err
		}
		*b.dst = breakdownDTOs(rows)
	}

	channels, err := s.stats.Channels(ctx, code, cur)
	if err != nil {
		return LinkStatsResponse{}, err
	}
	resp.Channels = breakdownDTOs(channels)

	if resp.Heatmap, err = s.stats.Heatmap(ctx, code, cur, loc); err != nil {
		return LinkStatsResponse{}, err
	}

	top, err := s.stats.TopLinks(ctx, owner, cur, topLinksLimit)
	if err != nil {
		return LinkStatsResponse{}, err
	}
	resp.TopLinks = make([]BreakdownDTO, len(top))
	for i, t := range top {
		resp.TopLinks[i] = BreakdownDTO{Label: t.Code, Clicks: t.Clicks, Visitors: t.Visitors}
	}

	return resp, nil
}

// overviewLinksLimit bounds the links listed on the account overview.
const overviewLinksLimit = 500

// Overview serves GET /api/v1/stats/overview?range=7d&offset=0&tz=Asia/Kolkata: totals and
// a series across all of the owner's links, and every link with its own numbers. Not
// cached: the cache is versioned per link, so an account-wide entry could not be invalidated.
func (s StatsHandler) Overview(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	log := s.logger.With("request_id", middleware.RequestID(ctx))

	owner, ok := ownerFromContext(ctx)
	if !ok {
		log.Error("overview: no owner in context, route is missing the OWNER middleware")
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	p, msg := parsePeriod(r)
	if msg != "" {
		httpx.Error(w, http.StatusBadRequest, msg, httpx.CodeValidationFailed)
		return
	}

	resp, err := s.buildOverview(r, owner, p, time.Now().In(p.loc))
	if err != nil {
		log.Error("overview: query failed", "range", p.rangeName, "offset", p.offset, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}
	httpx.Success(w, http.StatusOK, "Overview fetched", resp)
}

func (s StatsHandler) buildOverview(r *http.Request, owner repository.Owner, p period, now time.Time) (OverviewResponse, error) {
	ctx := r.Context()
	starts, cur, prev := p.sr.buckets(now, p.offset)

	current, previous, err := s.stats.OwnerSummary(ctx, owner, cur, prev)
	if err != nil {
		return OverviewResponse{}, err
	}
	series, err := s.stats.OwnerSeries(ctx, owner, starts, cur.Until)
	if err != nil {
		return OverviewResponse{}, err
	}
	links, err := s.stats.LinkActivity(ctx, owner, cur, prev, starts, overviewLinksLimit)
	if err != nil {
		return OverviewResponse{}, err
	}

	bucket := "day"
	if p.sr.hourly {
		bucket = "hour"
	}
	appURL := config.MustLoad().AppUrl
	resp := OverviewResponse{
		Range:    p.rangeName,
		Offset:   p.offset,
		Timezone: p.tz,
		Bucket:   bucket,
		From:     cur.Since.In(p.loc).Format(wallClock),
		To:       cur.Until.In(p.loc).Format(wallClock),
		Current:  totalsDTO(current),
		Previous: totalsDTO(previous),
		Series:   make([]SeriesPointDTO, len(series)),
		Links:    make([]LinkActivityDTO, len(links)),
	}
	for i, pt := range series {
		resp.Series[i] = SeriesPointDTO{Time: pt.Start.In(p.loc).Format(wallClock), Clicks: pt.Clicks, Visitors: pt.Visitors}
	}
	for i, l := range links {
		resp.Links[i] = LinkActivityDTO{
			Code:           l.Code,
			Name:           l.Name,
			ShortURL:       appURL + l.Code,
			OriginalURL:    l.OriginalURL,
			CreatedAt:      l.CreatedAt,
			Clicks:         l.Clicks,
			Visitors:       l.Visitors,
			PreviousClicks: l.PreviousClicks,
			Series:         l.Series,
		}
		if resp.Links[i].Series == nil {
			resp.Links[i].Series = []int64{}
		}
	}
	return resp, nil
}

func totalsDTO(t repository.Totals) TotalsDTO {
	return TotalsDTO{Clicks: t.Clicks, Visitors: t.Visitors, DirectClicks: t.DirectClicks, BotClicks: t.BotClicks}
}

func breakdownDTOs(rows []repository.BreakdownRow) []BreakdownDTO {
	out := make([]BreakdownDTO, len(rows)) // [] rather than null in JSON
	for i, row := range rows {
		out[i] = BreakdownDTO{Label: row.Label, Clicks: row.Clicks, Visitors: row.Visitors}
	}
	return out
}
