package middleware

import (
	"context"
	"log/slog"
	"net/http"

	"github.com/binit2-1/punyurl/apps/api/internal/httpx"
	"github.com/binit2-1/punyurl/apps/api/internal/services"
)

type contextKey string

const UserIDKey contextKey = "user_id"

func AUTH(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		cookie, err := r.Cookie("access_token")
		if err != nil {
			slog.Debug("auth: access token cookie missing", "path", r.URL.Path)
			httpx.Error(w, http.StatusUnauthorized, "Unauthorized", httpx.CodeUnauthenticated)
			return
		}

		claims, err := services.ValidateAccessToken(cookie.Value)
		if err != nil {
			slog.Warn("auth: access token rejected", "path", r.URL.Path, "err", err)
			httpx.Error(w, http.StatusUnauthorized, "Invalid or expired token", httpx.CodeUnauthenticated)
			return
		}

		ctx = context.WithValue(ctx, UserIDKey, claims.UserId)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func Protect(handler http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		AUTH(handler).ServeHTTP(w, r)
	}
}
