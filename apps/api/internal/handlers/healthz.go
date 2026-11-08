package handlers

import (
	"net/http"

	"github.com/binit2-1/pico-links/apps/api/internal/httpx"
)

func Health(w http.ResponseWriter, r *http.Request) {
	httpx.Success(w, http.StatusOK, "ok", nil)
}

// Ping is a keep-alive endpoint for external uptime monitors. It is deliberately not the
// platform health check path, so it counts as ordinary inbound traffic.
func Ping(w http.ResponseWriter, r *http.Request) {
	httpx.Success(w, http.StatusOK, "pong", nil)
}
