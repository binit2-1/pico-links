package middleware

import (
	"context"
	"log/slog"
	"net/http"

	"github.com/binit2-1/pico-links/apps/api/internal/services"
	"github.com/google/uuid"
)

// OWNER resolves who is making the request. It never rejects: a valid access
// token makes the caller a user, anything else makes them a guest (a guest_token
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
			log.Debug("owner: access token rejected, falling back to guest", "err", err)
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
