package handlers

import (
	"database/sql"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"time"

	"github.com/binit2-1/punyurl/apps/api/internal/config"
	"github.com/binit2-1/punyurl/apps/api/internal/db"
	"github.com/binit2-1/punyurl/apps/api/internal/httpx"
	"github.com/binit2-1/punyurl/apps/api/internal/middleware"
	"github.com/binit2-1/punyurl/apps/api/internal/services"
)

const (
	codeLength         = 6
	maxCodeAttempts    = 5 // retries when a random code collides with an existing one
	linksPrimaryKeyIdx = "links_pkey"
)

type Links struct {
	Code        string    `json:"code"`
	OriginalUrl string    `json:"original_url"`
	CreatedAt   time.Time `json:"created_at"`
	ExpiresAt   time.Time `json:"expires_at"`
	ClickCount  int64     `json:"click_count"`
}

type LinksHandler struct {
	db     *sql.DB
	logger *slog.Logger
}

func NewLinksHandler(db *sql.DB, logger *slog.Logger) *LinksHandler {
	return &LinksHandler{
		db:     db,
		logger: logger,
	}
}

func (lh LinksHandler) ShortenLink(w http.ResponseWriter, r *http.Request) {

	ctx := r.Context()
	log := lh.logger.With("request_id", middleware.RequestID(ctx))
	app_url := config.MustLoad().AppUrl

	// exactly one owner is set; the other stays NULL (satisfies links_owner_check)
	var userID, anonID any
	if id, ok := middleware.UserID(ctx); ok {
		userID = id
		log = log.With("user_id", id)
	} else if id := middleware.AnonymousID(ctx); id != "" {
		anonID = id
		log = log.With("anonymous_id", id)
	} else {
		// ResolveOwner always sets one of them, so reaching this means the route is not wrapped
		log.Error("shorten: no owner in context, route is missing the OWNER middleware")
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	var req CreateLinkRequest

	err := json.NewDecoder(r.Body).Decode(&req)
	if err != nil {
		log.Warn("shorten: malformed request body", "err", err)
		httpx.Error(w, http.StatusBadRequest, "Link is invalid", httpx.CodeMalformedJSON)
		return
	}

	if !services.ValidateUrl(req.OriginalUrl) {
		log.Warn("shorten: invalid url", "url", req.OriginalUrl)
		httpx.ValidationError(w, http.StatusUnprocessableEntity, "Enter Valid URL", httpx.CodeValidationFailed, "original_url")
		return
	}

	// a random 6 char code can collide with an existing one, so retry a few times
	for attempt := 1; attempt <= maxCodeAttempts; attempt++ {
		code, err := services.Shortener(codeLength)
		if err != nil {
			log.Error("shorten: code generation failed", "err", err)
			httpx.Error(w, http.StatusInternalServerError, "failed to generate code", httpx.CodeInternalError)
			return
		}

		_, err = lh.db.ExecContext(
			ctx,
			`INSERT INTO links (code, original_url, user_id, anonymous_id) VALUES ($1, $2, $3, $4)`,
			code,
			req.OriginalUrl,
			userID,
			anonID,
		)

		if err == nil {
			log.Info("shorten: link created", "code", code, "attempt", attempt)
			httpx.Success(w, http.StatusCreated, "Link created successfully", CreateLinkResponse{
				Code:     code,
				ShortURL: app_url + code,
			})
			return
		}

		if constraint, ok := db.UniqueViolation(err); ok && constraint == linksPrimaryKeyIdx {
			log.Warn("shorten: code collision, retrying", "code", code, "attempt", attempt)
			continue
		}

		// token is valid but the user no longer exists (e.g. deleted or DB reset)
		if constraint, ok := db.ForeignKeyViolation(err); ok {
			log.Warn("shorten: owner does not exist", "constraint", constraint, "err", err)
			httpx.Error(w, http.StatusUnauthorized, "Session is no longer valid, please log in again", httpx.CodeInvalidToken)
			return
		}

		log.Error("shorten: insert link failed", "code", code, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "failed to create link", httpx.CodeInternalError)
		return
	}

	log.Error("shorten: exhausted code attempts", "attempts", maxCodeAttempts)
	httpx.Error(w, http.StatusInternalServerError, "failed to generate a unique code", httpx.CodeInternalError)
}

func (lh LinksHandler) RedirectLink(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	log := lh.logger.With("request_id", middleware.RequestID(ctx))
	code := r.PathValue("code")

	var original_url string

	// look the link up and count the click in one atomic statement
	err := lh.db.QueryRowContext(
		ctx,
		`UPDATE links
		SET click_count = click_count + 1
		WHERE code = $1
		RETURNING original_url`,
		code,
	).Scan(&original_url)

	if errors.Is(err, sql.ErrNoRows) {
		log.Info("redirect: code not found", "code", code)
		httpx.Error(w, http.StatusNotFound, "link not found", httpx.CodeNotFound)
		return
	}

	if err != nil {
		log.Error("redirect: link lookup failed", "code", code, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "internal server error", httpx.CodeInternalError)
		return
	}

	log.Debug("redirect: redirecting", "code", code)
	http.Redirect(w, r, original_url, http.StatusFound)

}

func (lh LinksHandler) GetAllLinks(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	log := lh.logger.With("request_id", middleware.RequestID(ctx))
	userId := r.PathValue("id")

	if authedID, _ := middleware.UserID(ctx); authedID != userId {
		log.Warn("links: user id does not match token", "path_user_id", userId)
		httpx.Error(w, http.StatusForbidden, "Forbidden", httpx.CodeForbidden)
		return
	}

	appURL := config.MustLoad().AppUrl
	res := []CreateLinkResponseWithClickCounts{}

	rows, err := lh.db.QueryContext(
		ctx,
		`SELECT code, original_url, click_count, created_at
		FROM links WHERE user_id=$1
		ORDER BY created_at DESC`,
		userId,
	)

	if err != nil {
		log.Error("links: database lookup failed", "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	defer rows.Close()

	for rows.Next() {
		var item CreateLinkResponseWithClickCounts

		err := rows.Scan(
			&item.Code, &item.OriginalURL, &item.ClickCount, &item.CreatedAt,
		)
		if err != nil {
			log.Error("links: row scan failed", "err", err)
			httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
			return
		}

		item.ShortURL = appURL + item.Code
		res = append(res, item)
	}

	if err = rows.Err(); err != nil {
		log.Error("links: rows iteration error", "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	log.Info("links: fetched all links", "count", len(res))
	httpx.Success(w, http.StatusOK, "Links fetched", res)

}


func (lh LinksHandler) DeleteLinks(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	log := lh.logger.With("request_id", middleware.RequestID(ctx))
	userId := r.PathValue("id")

	if authedID, _ := middleware.UserID(ctx); authedID != userId {
		log.Warn("links: user id does not match token", "path_user_id", userId)
		httpx.Error(w, http.StatusForbidden, "Forbidden", httpx.CodeForbidden)
		return
	}

	var req DeleteLinksRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		log.Warn("delete links: malformed request body", "err", err)
		httpx.Error(w, http.StatusBadRequest, "Invalid request body", httpx.CodeMalformedJSON)
		return
	}

	if len(req.Codes) == 0 {
		httpx.ValidationError(w, http.StatusBadRequest, "No links selected", httpx.CodeValidationFailed, "codes")
		return
	}

	result, err := lh.db.ExecContext(
		ctx,
		`DELETE FROM links WHERE user_id=$1 AND code = ANY($2)`,
		userId, req.Codes,
	)
	if err != nil {
		log.Error("links: delete failed", "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	deleted, _ := result.RowsAffected()
	log.Info("links: deleted links", "count", deleted)
	httpx.Success(w, http.StatusOK, "Links deleted", DeleteLinksResponse{Deleted: deleted})
}
