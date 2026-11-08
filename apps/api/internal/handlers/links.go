package handlers

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strconv"
	"time"

	"github.com/binit2-1/pico-links/apps/api/internal/cache"
	"github.com/binit2-1/pico-links/apps/api/internal/config"
	"github.com/binit2-1/pico-links/apps/api/internal/httpx"
	"github.com/binit2-1/pico-links/apps/api/internal/middleware"
	"github.com/binit2-1/pico-links/apps/api/internal/repository"
	"github.com/binit2-1/pico-links/apps/api/internal/services"
)

const (
	codeLength      = 6
	maxCodeAttempts = 5 // retries when a random code collides with an existing one
)

type Links struct {
	Code        string    `json:"code"`
	OriginalUrl string    `json:"original_url"`
	CreatedAt   time.Time `json:"created_at"`
	ExpiresAt   time.Time `json:"expires_at"`
	ClickCount  int64     `json:"click_count"`
}

type LinksHandler struct {
	links  *repository.LinkRepo
	cache  *cache.LinkCache
	clicks *services.ClickRecorder
	logger *slog.Logger
}

func NewLinksHandler(links *repository.LinkRepo, cache *cache.LinkCache, clicks *services.ClickRecorder, logger *slog.Logger) *LinksHandler {
	return &LinksHandler{
		links:  links,
		cache:  cache,
		clicks: clicks,
		logger: logger,
	}
}

func ownerFromContext(ctx context.Context) (repository.Owner, bool) {
	var owner repository.Owner
	if id, ok := middleware.UserID(ctx); ok {
		owner.UserId = &id
		return owner, true
	}
	if id := middleware.AnonymousID(ctx); id != "" {
		owner.AnonymousId = &id
		return owner, true
	}
	return owner, false
}

func (lh LinksHandler) ShortenLink(w http.ResponseWriter, r *http.Request) {

	ctx := r.Context()
	log := lh.logger.With("request_id", middleware.RequestID(ctx))
	app_url := config.MustLoad().AppUrl

	owner, ok := ownerFromContext(ctx)
	if !ok {
		// ResolveOwner always sets one of them, so reaching this means the route is not wrapped
		log.Error("shorten: no owner in context, route is missing the OWNER middleware")
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	var req ShortenLinkRequest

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

	name, ok := services.NormalizeLinkName(req.Name)
	if !ok {
		httpx.ValidationError(w, http.StatusUnprocessableEntity, "Name must be 80 characters or fewer", httpx.CodeValidationFailed, "name")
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

		err = lh.links.Create(ctx, code, req.OriginalUrl, name, owner)

		if err == nil {
			log.Info("shorten: link created", "code", code, "attempt", attempt)
			httpx.Success(w, http.StatusCreated, "Link created successfully", ShortenLinkResponse{
				Code:     code,
				ShortURL: app_url + code,
			})
			return
		}

		if errors.Is(err, repository.ErrCodeTaken) {
			log.Warn("shorten: code collision, retrying", "code", code, "attempt", attempt)
			continue
		}

		// token is valid but the user no longer exists (e.g. deleted or DB reset)
		if errors.Is(err, repository.ErrOwnerGone) {
			log.Warn("shorten: owner does not exist", "err", err)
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
	// preview bots, crawlers and prefetches get the redirect but aren't counted
	preview := services.IsLinkPreview(r)

	original_url, err := lh.cache.Get(ctx, code)
	if err != nil {
		if !errors.Is(err, cache.ErrCacheMiss) {
			log.Warn("redirect: cache get failed", "code", code, "err", err)
		}
		if preview {
			original_url, err = lh.links.Resolve(ctx, code)
		} else {
			// look the link up and count the click in one atomic statement
			original_url, err = lh.links.ResolveAndCount(ctx, code)
		}

		if errors.Is(err, repository.ErrNotFound) {
			log.Info("redirect: code not found", "code", code)
			httpx.Error(w, http.StatusNotFound, "link not found", httpx.CodeNotFound)
			return
		}

		if err != nil {
			log.Error("redirect: link lookup failed", "code", code, "err", err)
			httpx.Error(w, http.StatusInternalServerError, "internal server error", httpx.CodeInternalError)
			return
		}

		if err := lh.cache.Set(ctx, code, original_url); err != nil {
			log.Warn("redirect: cache set failed", "code", code, "err", err)
		}
	}

	if !preview {
		if err := lh.cache.IncrementClick(ctx, code); err != nil {
			log.Warn("failed to increment click count", "err", err)
		}
	}

	// one row per visit for the analytics charts; queued, so the redirect never waits
	lh.clicks.Record(r, code, middleware.ClientIP(r))

	log.Debug("redirect: redirecting", "code", code)
	http.Redirect(w, r, original_url, http.StatusFound)

}

func (lh LinksHandler) GetAllLinks(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	log := lh.logger.With("request_id", middleware.RequestID(ctx))
	owner, ok := ownerFromContext(ctx)
	if !ok {
		log.Error("links: no owner in context, route is missing the OWNER middleware")
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	page := 1
	limit := 10

	if p := r.URL.Query().Get("page"); p != "" {
		value, err := strconv.Atoi(p)
		if err != nil || value < 1 {
			log.Error("page: page number invalid", "err", err)
			httpx.Error(w, http.StatusBadRequest, "Invalid page number", httpx.CodeValidationFailed)
			return
		}
		page = value
	}

	if l := r.URL.Query().Get("limit"); l != "" {
		value, err := strconv.Atoi(l)
		if err != nil || value < 1 || value > 100 {
			log.Error("link: link number invalid", "err", err)
			httpx.Error(w, http.StatusBadRequest, "Limit must be between 1 and 100", httpx.CodeValidationFailed)
			return
		}
		limit = value
	}

	appURL := config.MustLoad().AppUrl
	links, err := lh.links.ListByOwner(ctx, owner, page, limit)
	if err != nil {
		log.Error("links: database lookup failed", "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	total, err := lh.links.CountByOwner(ctx, owner)
	if err != nil {
		log.Error("links: count failed", "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	items := make([]LinkResponse, 0, len(links))
	for _, l := range links {
		clicks, err := lh.cache.GetLinkClicks(ctx, l.Code)
		if err != nil {
			if !errors.Is(err, cache.ErrCacheMiss) {
				log.Warn("links: cache click lookup failed", "code", l.Code, "err", err)
			}
			clicks = l.ClickCount // miss or error: use the Postgres value
			// seed Redis so later INCRs continue from the real total
			if err := lh.cache.SetClicks(ctx, l.Code, clicks); err != nil {
				log.Warn("links: cache click seed failed", "code", l.Code, "err", err)
			}
		}

		items = append(items, LinkResponse{
			Code:        l.Code,
			ShortURL:    appURL + l.Code,
			OriginalURL: l.OriginalURL,
			Name:        l.Name,
			ClickCount:  clicks,
			CreatedAt:   l.CreatedAt,
		})
	}

	log.Info("links: fetched links", "count", len(items), "page", page, "limit", limit)
	httpx.Success(w, http.StatusOK, "Links fetched", ListLinksResponse{
		Links: items,
		Pagination: Pagination{
			Page:       page,
			Limit:      limit,
			Total:      total,
			TotalPages: int((total + int64(limit) - 1) / int64(limit)),
		},
	})

}

// RenameLink sets or clears the name of one of the caller's links.
func (lh LinksHandler) RenameLink(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	log := lh.logger.With("request_id", middleware.RequestID(ctx))
	owner, ok := ownerFromContext(ctx)
	if !ok {
		log.Error("rename: no owner in context, route is missing the OWNER middleware")
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	code := r.PathValue("code")

	var req RenameLinkRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		log.Warn("rename: malformed request body", "err", err)
		httpx.Error(w, http.StatusBadRequest, "Invalid request body", httpx.CodeMalformedJSON)
		return
	}

	name, ok := services.NormalizeLinkName(req.Name)
	if !ok {
		httpx.ValidationError(w, http.StatusUnprocessableEntity, "Name must be 80 characters or fewer", httpx.CodeValidationFailed, "name")
		return
	}

	err := lh.links.RenameByOwner(ctx, owner, code, name)
	if errors.Is(err, repository.ErrNotFound) {
		httpx.Error(w, http.StatusNotFound, "link not found", httpx.CodeNotFound)
		return
	}
	if err != nil {
		log.Error("rename: update failed", "code", code, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	log.Info("rename: link renamed", "code", code, "named", name != nil)
	httpx.Success(w, http.StatusOK, "Link renamed", RenameLinkResponse{Code: code, Name: name})
}

func (lh LinksHandler) DeleteLinks(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	log := lh.logger.With("request_id", middleware.RequestID(ctx))
	owner, ok := ownerFromContext(ctx)
	if !ok {
		log.Error("links: no owner in context, route is missing the OWNER middleware")
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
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

	deleted, err := lh.links.DeleteByOwner(ctx, owner, req.Codes)
	if err != nil {
		log.Error("links: delete failed", "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	err = lh.cache.Delete(ctx, req.Codes...)
	if err != nil {
		log.Warn("links: cache invalidation failed", "err", err)
	}

	log.Info("links: deleted links", "count", deleted)
	httpx.Success(w, http.StatusOK, "Links deleted", DeleteLinksResponse{Deleted: deleted})
}
