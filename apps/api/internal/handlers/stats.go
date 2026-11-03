package handlers

import (
	"log/slog"
	"net/http"

	"github.com/binit2-1/punyurl/apps/api/internal/httpx"
	"github.com/binit2-1/punyurl/apps/api/internal/middleware"
	"github.com/binit2-1/punyurl/apps/api/internal/repository"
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
	userId := r.PathValue("id")

	// users may only read their own stats
	if authedID, _ := middleware.UserID(ctx); authedID != userId {
		log.Warn("stats: user id does not match token", "path_user_id", userId)
		httpx.Error(w, http.StatusForbidden, "Forbidden", httpx.CodeForbidden)
		return
	}

	// total clicks across all of the user's links; 0 when they have none
	total, err := s.links.TotalClicks(ctx, userId)
	if err != nil {
		log.Error("stats: click count query failed", "user_id", userId, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	httpx.Success(w, http.StatusOK, "Click count fetched", CreateStatsResponse{ClickCount: total})
}
