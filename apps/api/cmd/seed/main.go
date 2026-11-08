// Command seed gives an existing account links with realistic click history. Running
// it again replaces only the links it seeded before; the account's own links are kept.
package main

import (
	"cmp"
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"errors"
	"fmt"
	"log"
	"math"
	"math/rand/v2"
	"os"
	"strings"
	"time"

	_ "github.com/jackc/pgx/v5/stdlib"

	"github.com/binit2-1/pico-links/apps/api/internal/config"
	"github.com/binit2-1/pico-links/apps/api/internal/services"
)

// The account must already exist (register it in the app first).
const defaultSeedEmail = "binit@gmail.com"

type profile struct {
	browser, os, device string
	ua                  string
	bot                 bool
	weight              float64
}

var profiles = []profile{
	{"Safari", "iOS", "mobile", "iphone-safari", false, 24},
	{"Chrome", "Android", "mobile", "android-chrome", false, 20},
	{"Chrome", "Windows", "desktop", "win-chrome", false, 18},
	{"Chrome", "macOS", "desktop", "mac-chrome", false, 9},
	{"Safari", "macOS", "desktop", "mac-safari", false, 8},
	{"Edge", "Windows", "desktop", "win-edge", false, 7},
	{"Firefox", "Linux", "desktop", "linux-firefox", false, 4},
	{"Firefox", "Windows", "desktop", "win-firefox", false, 3},
	{"Safari", "iOS", "tablet", "ipad-safari", false, 3},
	{"Samsung Browser", "Android", "mobile", "android-samsung", false, 2},
	{"Opera", "Windows", "desktop", "win-opera", false, 1},
	{"Googlebot", "", "bot", "googlebot", true, 1},
	{"Twitterbot", "", "bot", "twitterbot", true, 0.6},
	{"facebookexternalhit", "", "bot", "facebookbot", true, 0.4},
}

type country struct {
	code   string
	offset float64
	weight float64
}

var countries = []country{
	{"US", -5, 30}, {"IN", 5.5, 18}, {"GB", 0, 8}, {"DE", 1, 7}, {"CA", -5, 5},
	{"BR", -3, 5}, {"FR", 1, 4}, {"JP", 9, 4}, {"AU", 10, 3}, {"NL", 1, 3},
	{"ES", 1, 2}, {"SG", 8, 2}, {"MX", -6, 2}, {"ID", 7, 2}, {"NG", 1, 1.5},
	{"SE", 1, 1.5}, {"PL", 1, 1.5}, {"KR", 9, 1.5}, {"", 0, 2},
}

var hourWeights = [24]float64{
	2, 1.2, 0.8, 0.6, 0.6, 0.9, 1.8, 3.2, 4.6, 5.6, 6.2, 6.4,
	6.0, 5.8, 5.6, 5.4, 5.3, 5.5, 6.0, 6.6, 6.8, 6.0, 4.4, 3.0,
}

type weighted struct {
	value  string
	weight float64
}

type spike struct {
	day   int
	boost float64 // halves each following day
}

type seedLink struct {
	name, url  string
	ageDays    int
	baseDaily  float64
	trend      float64 // total change over the link's life: 1 = flat, 2 = doubles, 0.5 = halves
	weekendDip float64
	spikes     []spike
	referrers  []weighted
}

var links = []seedLink{
	{
		name: "Launch post", url: "https://blog.example.dev/introducing-picolinks",
		ageDays: 75, baseDaily: 34, trend: 0.7, weekendDip: 0.7,
		spikes: []spike{{2, 7}, {40, 2.5}},
		referrers: []weighted{
			{"news.ycombinator.com", 26}, {"", 22}, {"twitter.com", 14}, {"google.com", 10},
			{"reddit.com", 9}, {"linkedin.com", 7}, {"github.com", 6}, {"lobste.rs", 3}, {"t.co", 3},
		},
	},
	{
		name: "Portfolio", url: "https://jane.example.dev",
		ageDays: 120, baseDaily: 9, trend: 1.4, weekendDip: 0.55,
		referrers: []weighted{
			{"linkedin.com", 38}, {"", 25}, {"github.com", 15}, {"google.com", 12}, {"twitter.com", 6}, {"read.cv", 4},
		},
	},
	{
		name: "Newsletter signup", url: "https://newsletter.example.dev/subscribe?utm_source=picolinks",
		ageDays: 60, baseDaily: 14, trend: 2.6, weekendDip: 0.8,
		spikes: []spike{{21, 3}, {42, 3.5}},
		referrers: []weighted{
			{"", 36}, {"twitter.com", 20}, {"x.com", 10}, {"substack.com", 12}, {"linkedin.com", 9}, {"bsky.app", 8}, {"threads.net", 5},
		},
	},
	{
		name: "Conference talk slides", url: "https://speakerdeck.example.dev/go-at-scale",
		ageDays: 30, baseDaily: 3, trend: 0.8, weekendDip: 0.6,
		spikes: []spike{{9, 14}},
		referrers: []weighted{
			{"", 58}, {"twitter.com", 14}, {"linkedin.com", 12}, {"youtube.com", 9}, {"bsky.app", 7},
		},
	},
	{
		name: "Product Hunt launch", url: "https://www.producthunt.com/posts/picolinks",
		ageDays: 14, baseDaily: 10, trend: 0.5, weekendDip: 0.85,
		spikes: []spike{{1, 8}},
		referrers: []weighted{
			{"producthunt.com", 48}, {"", 18}, {"twitter.com", 14}, {"linkedin.com", 8}, {"news.ycombinator.com", 6}, {"reddit.com", 6},
		},
	},
	{
		name: "Discord invite", url: "https://discord.gg/picolinks-dev",
		ageDays: 90, baseDaily: 7, trend: 0.85, weekendDip: 1.25,
		spikes: []spike{{30, 4}},
		referrers: []weighted{
			{"discord.com", 34}, {"reddit.com", 22}, {"", 20}, {"github.com", 14}, {"twitter.com", 10},
		},
	},
	{
		name: "Resume (PDF)", url: "https://jane.example.dev/resume.pdf",
		ageDays: 45, baseDaily: 2.5, trend: 1, weekendDip: 0.4,
		referrers: []weighted{
			{"", 40}, {"linkedin.com", 30}, {"mail.google.com", 15}, {"wellfound.com", 10}, {"greenhouse.io", 5},
		},
	},
	{
		name: "", url: "https://github.com/example/picolinks/releases/tag/v1.0.0",
		ageDays: 6, baseDaily: 6, trend: 1.1, weekendDip: 0.75,
		referrers: []weighted{
			{"github.com", 50}, {"", 20}, {"twitter.com", 15}, {"reddit.com", 15},
		},
	},
}

const repeatClickRate = 0.22

type visitor struct {
	id      int
	profile profile
	country country
}

type event struct {
	at      time.Time
	ref     string
	visitor visitor
}

func main() {
	env := strings.ToLower(os.Getenv("ENV"))
	if env == "production" || env == "prod" {
		log.Fatal("seed: refusing to run with ENV=" + env)
	}

	db, err := sql.Open("pgx", config.MustLoadDatabaseURL())
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()

	ctx := context.Background()
	if err := seed(ctx, db); err != nil {
		log.Fatal("seed: ", err)
	}
}

func seed(ctx context.Context, db *sql.DB) error {
	seedEmail := cmp.Or(os.Getenv("SEED_EMAIL"), defaultSeedEmail)
	rng := rand.New(rand.NewPCG(20261108, 42))
	now := time.Now().UTC()

	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	var userID string
	err = tx.QueryRowContext(ctx, `SELECT id FROM users WHERE email = $1`, seedEmail).Scan(&userID)
	if errors.Is(err, sql.ErrNoRows) {
		return fmt.Errorf("no account for %s: register it in the app, then run the seed again", seedEmail)
	}
	if err != nil {
		return err
	}

	urls := make([]string, len(links))
	for i, l := range links {
		urls[i] = l.url
	}
	// click_events cascade with their links
	if _, err := tx.ExecContext(ctx,
		`DELETE FROM links WHERE user_id = $1 AND original_url = ANY($2)`, userID, urls,
	); err != nil {
		return fmt.Errorf("remove previously seeded links: %w", err)
	}

	total := 0
	for _, l := range links {
		code, err := services.Shortener(6)
		if err != nil {
			return err
		}
		createdAt := now.AddDate(0, 0, -l.ageDays).Add(-time.Duration(rng.IntN(12*60)) * time.Minute)

		var name *string
		if l.name != "" {
			name = &l.name
		}
		if _, err := tx.ExecContext(ctx,
			`INSERT INTO links (code, original_url, name, user_id, created_at) VALUES ($1, $2, $3, $4, $5)`,
			code, l.url, name, userID, createdAt,
		); err != nil {
			return fmt.Errorf("create link %q: %w", l.name, err)
		}

		events := generate(rng, l, createdAt, now)
		if err := insertEvents(ctx, tx, code, events); err != nil {
			return fmt.Errorf("insert clicks for %q: %w", l.name, err)
		}
		humans := 0
		for _, e := range events {
			if !e.visitor.profile.bot {
				humans++
			}
		}
		// bots get redirected but never counted, same as the API
		if _, err := tx.ExecContext(ctx, `UPDATE links SET click_count = $2 WHERE code = $1`, code, humans); err != nil {
			return err
		}

		label := l.name
		if label == "" {
			label = "(unnamed)"
		}
		fmt.Printf("  %-24s /%s  %6d clicks over %d days\n", label, code, len(events), l.ageDays)
		total += len(events)
	}

	if err := tx.Commit(); err != nil {
		return err
	}
	fmt.Printf("seeded %d links, %d clicks for %s\n", len(links), total, seedEmail)
	return nil
}

func generate(rng *rand.Rand, l seedLink, createdAt, now time.Time) []event {
	expected := l.baseDaily * float64(l.ageDays) * 1.6
	pool := make([]visitor, max(40, int(expected/2.2)))
	for i := range pool {
		pool[i] = visitor{
			id:      i,
			profile: profiles[pick(rng, profileWeights)],
			country: countries[pick(rng, countryWeights)],
		}
	}
	refWeights := make([]float64, len(l.referrers))
	for i, r := range l.referrers {
		refWeights[i] = r.weight
	}

	var events []event
	for day := 0; day <= l.ageDays; day++ {
		progress := float64(day) / float64(max(1, l.ageDays))
		rate := l.baseDaily * math.Pow(l.trend, progress)

		date := createdAt.AddDate(0, 0, day)
		if wd := date.Weekday(); wd == time.Saturday || wd == time.Sunday {
			rate *= l.weekendDip
		}
		for _, s := range l.spikes {
			if day >= s.day {
				rate *= 1 + (s.boost-1)*math.Pow(0.5, float64(day-s.day))
			}
		}
		rate *= math.Exp(rng.NormFloat64() * 0.25)

		var today []visitor
		for range poisson(rng, rate) {
			var v visitor
			if len(today) > 0 && rng.Float64() < repeatClickRate {
				v = today[rng.IntN(len(today))]
			} else {
				v = pool[zipf(rng, len(pool))]
				today = append(today, v)
			}

			hour := pick(rng, hourWeights[:])
			localMidnight := time.Date(date.Year(), date.Month(), date.Day(), 0, 0, 0, 0, time.UTC)
			at := localMidnight.
				Add(time.Duration(hour)*time.Hour + time.Duration(rng.IntN(3600))*time.Second).
				Add(-time.Duration(v.country.offset * float64(time.Hour)))
			if at.Before(createdAt) || at.After(now) {
				continue
			}
			if v.profile.bot {
				v.country = countries[0]
			}
			events = append(events, event{at: at, ref: l.referrers[pick(rng, refWeights)].value, visitor: v})
		}
	}
	return events
}

func insertEvents(ctx context.Context, tx *sql.Tx, code string, events []event) error {
	const cols, batch = 9, 500
	for start := 0; start < len(events); start += batch {
		chunk := events[start:min(start+batch, len(events))]
		var sb strings.Builder
		sb.WriteString(`INSERT INTO click_events (link_code, clicked_at, referrer, country, device, browser, os, visitor_hash, is_bot) VALUES `)
		args := make([]any, 0, len(chunk)*cols)
		for i, e := range chunk {
			if i > 0 {
				sb.WriteString(",")
			}
			n := i * cols
			fmt.Fprintf(&sb, "($%d,$%d,$%d,$%d,$%d,$%d,$%d,$%d,$%d)", n+1, n+2, n+3, n+4, n+5, n+6, n+7, n+8, n+9)
			p := e.visitor.profile
			args = append(args,
				code, e.at, null(e.ref), null(e.visitor.country.code), p.device, p.browser, null(p.os),
				visitorHash(code, e.visitor, e.at), p.bot,
			)
		}
		if _, err := tx.ExecContext(ctx, sb.String(), args...); err != nil {
			return err
		}
	}
	return nil
}

// visitorHash mirrors the API's: stable for one person on one UTC day, new the next.
func visitorHash(code string, v visitor, at time.Time) string {
	sum := sha256.Sum256(fmt.Appendf(nil, "%s|%d|%s|%s", code, v.id, v.profile.ua, at.Format(time.DateOnly)))
	return hex.EncodeToString(sum[:])
}

var profileWeights, countryWeights []float64

func init() {
	for _, p := range profiles {
		profileWeights = append(profileWeights, p.weight)
	}
	for _, c := range countries {
		countryWeights = append(countryWeights, c.weight)
	}
}

func pick(rng *rand.Rand, weights []float64) int {
	var sum float64
	for _, w := range weights {
		sum += w
	}
	r := rng.Float64() * sum
	for i, w := range weights {
		if r < w {
			return i
		}
		r -= w
	}
	return len(weights) - 1
}

func zipf(rng *rand.Rand, n int) int {
	return min(n-1, int(float64(n)*math.Pow(rng.Float64(), 1.8)))
}

func poisson(rng *rand.Rand, lambda float64) int {
	if lambda > 30 {
		return max(0, int(math.Round(lambda+math.Sqrt(lambda)*rng.NormFloat64())))
	}
	l, k, p := math.Exp(-lambda), 0, 1.0
	for {
		p *= rng.Float64()
		if p <= l {
			return k
		}
		k++
	}
}

func null(s string) any {
	if s == "" {
		return nil
	}
	return s
}
