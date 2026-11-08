package services

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"log/slog"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/mileusna/useragent"

	"github.com/binit2-1/pico-links/apps/api/internal/repository"
)

const (
	clickBufferSize    = 1024
	clickInsertTimeout = 5 * time.Second
)

// ClickRecorder inserts click events off the request path. click_events is the only
// record of clicks; events still buffered are lost if the process dies.
type ClickRecorder struct {
	ch     chan repository.ClickEvent
	stats  *repository.StatsRepo
	secret []byte
	logger *slog.Logger
	// called after a human click is stored, so cached stats for the link go stale
	onStored func(ctx context.Context, code string) error
}

func NewClickRecorder(stats *repository.StatsRepo, secret string, onStored func(ctx context.Context, code string) error, logger *slog.Logger) *ClickRecorder {
	cr := &ClickRecorder{
		ch:       make(chan repository.ClickEvent, clickBufferSize),
		stats:    stats,
		secret:   []byte(secret),
		logger:   logger,
		onStored: onStored,
	}
	go cr.run()
	return cr
}

// Record never blocks: when the buffer is full the event is dropped.
func (cr *ClickRecorder) Record(r *http.Request, code, clientIP string) {
	e := cr.event(r, code, clientIP, time.Now().UTC())
	select {
	case cr.ch <- e:
	default:
		cr.logger.Warn("click recorder: buffer full, dropping event", "code", code)
	}
}

func (cr *ClickRecorder) run() {
	for e := range cr.ch {
		// the request's context is cancelled as soon as the redirect is sent
		ctx, cancel := context.WithTimeout(context.Background(), clickInsertTimeout)
		if err := cr.stats.InsertClick(ctx, e); err != nil {
			cr.logger.Error("click recorder: insert failed", "code", e.LinkCode, "err", err)
		} else if !e.IsBot && cr.onStored != nil {
			if err := cr.onStored(ctx, e.LinkCode); err != nil {
				cr.logger.Warn("click recorder: stats invalidation failed", "code", e.LinkCode, "err", err)
			}
		}
		cancel()
	}
}

func (cr *ClickRecorder) event(r *http.Request, code, clientIP string, now time.Time) repository.ClickEvent {
	rawUA := r.UserAgent()
	ua := useragent.Parse(rawUA)

	e := repository.ClickEvent{
		LinkCode:    code,
		ClickedAt:   now,
		Referrer:    referrerHost(r.Referer(), r.Host),
		Country:     country(r.Header.Get("CF-IPCountry")),
		Browser:     nonEmpty(ua.Name),
		OS:          nonEmpty(ua.OS),
		IsBot:       IsLinkPreview(r),
		VisitorHash: cr.visitorHash(clientIP, rawUA, now),
	}

	device := "desktop"
	switch {
	case e.IsBot:
		device = "bot"
	case ua.Tablet:
		device = "tablet"
	case ua.Mobile:
		device = "mobile"
	case !ua.Desktop:
		device = "other"
	}
	e.Device = &device

	return e
}

// The date is part of the input, so a visitor can't be followed across days.
func (cr *ClickRecorder) visitorHash(ip, ua string, now time.Time) *string {
	mac := hmac.New(sha256.New, cr.secret)
	mac.Write([]byte(ip + "|" + ua + "|" + now.Format(time.DateOnly)))
	h := hex.EncodeToString(mac.Sum(nil))
	return &h
}

func referrerHost(ref, self string) *string {
	if ref == "" {
		return nil
	}
	u, err := url.Parse(ref)
	if err != nil || u.Hostname() == "" {
		return nil
	}
	host := strings.TrimPrefix(strings.ToLower(u.Hostname()), "www.")
	if selfHost, _, _ := strings.Cut(strings.ToLower(self), ":"); host == strings.TrimPrefix(selfHost, "www.") {
		return nil
	}
	return &host
}

// Cloudflare sends "XX" for unknown and "T1" for Tor.
func country(c string) *string {
	c = strings.ToUpper(strings.TrimSpace(c))
	if len(c) != 2 || c == "XX" || c == "T1" {
		return nil
	}
	return &c
}

func nonEmpty(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}
