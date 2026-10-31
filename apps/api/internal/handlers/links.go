package handlers

import (
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"time"

	"github.com/binit2-1/punyurl/apps/api/internal/config"
	"github.com/binit2-1/punyurl/apps/api/internal/httpx"
	"github.com/binit2-1/punyurl/apps/api/internal/services"
)

type Links struct {
	Code        string    `json:"code"`
	OriginalUrl string    `json:"original_url"`
	CreatedAt   time.Time `json:"created_at"`
	ExpiresAt   time.Time `json:"expires_at"`
	ClickCount  int64     `json:"click_count"`
}

type LinksHandler struct {
	db *sql.DB
}

func NewLinksHandler(db *sql.DB) *LinksHandler {
	return &LinksHandler{
		db: db,
	}
}

func (lh LinksHandler) ShortenLink(w http.ResponseWriter, r *http.Request) {

	ctx := r.Context()
	app_url := config.MustLoad().AppUrl

	var req CreateLinkRequest

	err := json.NewDecoder(r.Body).Decode(&req)
	if err != nil {
		httpx.Error(w, http.StatusBadRequest, "Link is invalid", httpx.CodeMalformedJSON)
		return
	}

	if !services.ValidateUrl(req.OriginalUrl) {
		httpx.ValidationError(w, http.StatusUnprocessableEntity, "Enter Valid URL", httpx.CodeValidationFailed, "URL Field missing")
		return
	}

	code, err := services.Shortener(6)
	if err != nil {
		http.Error(w, "failed to generate code", http.StatusInternalServerError)
		return
	}

	_, err = lh.db.ExecContext(
		ctx,
		`INSERT INTO Links (code, original_url) VALUES ($1, $2)`,
		code,
		req.OriginalUrl,
	)

	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "failed to create link", httpx.CodeInternalError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)

	_ = json.NewEncoder(w).Encode(CreateLinkResponse{
		Code:     code,
		ShortURL: app_url + code,
	})

}

func (lh LinksHandler) RedirectLink(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	code := r.PathValue("code")

	var original_url string

	err := lh.db.QueryRowContext(
		ctx,
		`SELECT original_url 
		FROM links
		WHERE code=$1`,
		code,
	).Scan(&original_url)

	if errors.Is(err, sql.ErrNoRows) {
		httpx.Error(w, http.StatusNotFound, "link not found", httpx.CodeNotFound)
		return
	}

	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "internal server error", httpx.CodeInternalError)
		return
	}

	_, err = lh.db.ExecContext(
		ctx,
		`UPDATE links SET click_count = click_count + 1 WHERE code = $1`,
		code,
	)

	if err != nil {
		httpx.Error(
			w,
			http.StatusInternalServerError,
			"Failed to update click count",
			httpx.CodeInternalError,
		)
		return
	}

	http.Redirect(w, r, original_url, http.StatusFound)

}
