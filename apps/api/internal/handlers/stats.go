package handlers

import (
	"log/slog"
	"net/http"

	"github.com/binit2-1/pico-links/apps/api/internal/httpx"
	"github.com/binit2-1/pico-links/apps/api/internal/middleware"
	"github.com/binit2-1/pico-links/apps/api/internal/repository"
)

type StatsHandler struct {
	links  *repository.LinkRepo
	logger *slog.Logger
}

func NewStatsHandler(links *repository.LinkRepo, logger *slog.Logger) *StatsHandler {
	return &StatsHandler{
		links:  links,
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
