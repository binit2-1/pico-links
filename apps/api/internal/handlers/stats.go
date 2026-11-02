package handlers

import (
	"database/sql"
	"log/slog"
	"net/http"

	"github.com/binit2-1/punyurl/apps/api/internal/httpx"
	"github.com/binit2-1/punyurl/apps/api/internal/middleware"
)

type StatsHandler struct {
	db     *sql.DB
	logger *slog.Logger
}

func NewStatsHandler(db *sql.DB, logger *slog.Logger) *StatsHandler {
	return &StatsHandler{
		db:     db,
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

	var res CreateStatsResponse

	// total clicks across all of the user's links; 0 when they have none
	err := s.db.QueryRowContext(
		ctx,
		`SELECT COALESCE(SUM(click_count), 0) FROM links WHERE user_id=$1`,
		userId,
	).Scan(&res.ClickCount)

	if err != nil {
		log.Error("stats: click count query failed", "user_id", userId, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	httpx.Success(w, http.StatusOK, "Click count fetched", res)
}
