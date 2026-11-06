package middleware

import (
	"log/slog"
	"math"
	"net"
	"net/http"
	"strconv"

	"github.com/binit2-1/punyurl/apps/api/internal/cache"
	"github.com/binit2-1/punyurl/apps/api/internal/httpx"
)

// RateLimit must run after OWNER so the user ID (if any) is in the context.
func RateLimit(rl *cache.RateLimiter, next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		res, err := rl.Allow(r.Context(), callerID(r))
		if err != nil {
			// fail open: a Redis outage shouldn't take down shortening
			slog.Error("ratelimit: check failed, allowing", "request_id", RequestID(r.Context()), "err", err)
			next(w, r)
			return
		}

		w.Header().Set("X-RateLimit-Limit", strconv.Itoa(res.Limit.Rate))
		w.Header().Set("X-RateLimit-Remaining", strconv.Itoa(res.Remaining))

		if res.Allowed == 0 {
			w.Header().Set("Retry-After", strconv.Itoa(int(math.Ceil(res.RetryAfter.Seconds()))))
			httpx.Error(w, http.StatusTooManyRequests, "Too many requests, slow down", httpx.CodeRateLimited)
			return
		}
		next(w, r)
	}
}

// Users are keyed by user ID. Guests are keyed by IP, not guest_token, because
// clearing cookies mints a new guest ID and would reset the limit.
func callerID(r *http.Request) string {
	if uid, ok := UserID(r.Context()); ok {
		return "user:" + uid
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		host = r.RemoteAddr
	}
	return "ip:" + host
}
