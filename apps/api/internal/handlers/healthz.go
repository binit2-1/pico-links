package handlers

import (
	"net/http"

	"github.com/binit2-1/pico-links/apps/api/internal/httpx"
)

func Health(w http.ResponseWriter, r *http.Request) {
	httpx.Success(w, http.StatusOK, "ok", nil)
}
