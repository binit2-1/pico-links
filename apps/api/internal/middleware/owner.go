package middleware

import (
	"context"
	"log/slog"
	"net/http"

	"github.com/binit2-1/pico-links/apps/api/internal/httpx"
	"github.com/binit2-1/pico-links/apps/api/internal/services"
	"github.com/google/uuid"
)

// SessionActive reports whether a refresh token hash belongs to a live session. Set in
// main; when nil, a refresh_token cookie is ignored and the caller is a guest.
var SessionActive func(ctx context.Context, refreshHash string) (bool, error)

// OWNER resolves who is making the request. A valid access token makes the caller a
// user. A signed-in user whose access token expired (the cookie lives 15 minutes) but
// whose refresh token is still live gets a 401, so the client refreshes and retries
// instead of being served an empty guest view. Anyone else is a guest (a guest_token
// cookie is minted if the caller doesn't have a valid one).
func OWNER(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		log := slog.With("request_id", RequestID(r.Context()), "path", r.URL.Path)

		// logged-in user
		if c, err := r.Cookie("access_token"); err == nil {
			claims, err := services.ValidateAccessToken(c.Value)
			if err == nil {
				log.Debug("owner: resolved user", "user_id", claims.UserId)
				next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), userIDKey, claims.UserId)))
				return
			}
			// expired tokens are routine (15 min lifetime), so not a warning
			log.Debug("owner: access token rejected", "err", err)
		}

		if c, err := r.Cookie("refresh_token"); err == nil && c.Value != "" && SessionActive != nil {
			active, err := SessionActive(r.Context(), services.HashRefreshToken(c.Value))
			if err != nil {
				log.Error("owner: session lookup failed", "err", err)
				httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
				return
			}
			if active {
				httpx.Error(w, http.StatusUnauthorized, "Session expired, refresh the access token", httpx.CodeInvalidToken)
				return
			}
			// revoked or expired session: carry on as a guest
		}

		// guest: reuse a valid cookie, otherwise mint a new one
		var guestID string
		c, err := r.Cookie("guest_token")
		switch {
		case err == nil && uuid.Validate(c.Value) == nil:
			guestID = c.Value
			log.Debug("owner: resolved guest", "anonymous_id", guestID)
		default:
			if err == nil {
				log.Warn("owner: malformed guest_token cookie, issuing a new one")
			}
			guestID = uuid.NewString()
			services.SetGuestCookie(w, guestID, 365*24*60*60)
			log.Info("owner: new guest issued", "anonymous_id", guestID)
		}

		ctx := context.WithValue(r.Context(), anonymousIDKey, guestID)

		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func ResolveOwner(handler http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		OWNER(handler).ServeHTTP(w, r)
	}
}
