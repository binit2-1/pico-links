package middleware

import (
	"context"
	"log/slog"
	"net/http"

	"github.com/binit2-1/pico-links/apps/api/internal/httpx"
	"github.com/binit2-1/pico-links/apps/api/internal/services"
)

func AUTH(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {

		cookie, err := r.Cookie("access_token")
		if err != nil {
			slog.Debug("auth: access token cookie missing", "request_id", RequestID(r.Context()), "path", r.URL.Path)
			httpx.Error(w, http.StatusUnauthorized, "Unauthorized", httpx.CodeUnauthenticated)
			return
		}

		claims, err := services.ValidateAccessToken(cookie.Value)
		if err != nil {
			slog.Warn("auth: access token rejected", "request_id", RequestID(r.Context()), "path", r.URL.Path, "err", err)
			httpx.Error(w, http.StatusUnauthorized, "Invalid or expired token", httpx.CodeInvalidToken)
			return
		}

		ctx := context.WithValue(r.Context(), userIDKey, claims.UserId)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func Protect(handler http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		AUTH(handler).ServeHTTP(w, r)
	}
}
