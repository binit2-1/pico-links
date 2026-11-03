package handlers

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strconv"
	"time"

	"github.com/binit2-1/punyurl/apps/api/internal/config"
	"github.com/binit2-1/punyurl/apps/api/internal/httpx"
	"github.com/binit2-1/punyurl/apps/api/internal/middleware"
	"github.com/binit2-1/punyurl/apps/api/internal/repository"
	"github.com/binit2-1/punyurl/apps/api/internal/services"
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
	logger *slog.Logger
}

func NewLinksHandler(links *repository.LinkRepo, logger *slog.Logger) *LinksHandler {
	return &LinksHandler{
		links:  links,
		logger: logger,
	}
}

func (lh LinksHandler) ShortenLink(w http.ResponseWriter, r *http.Request) {

	ctx := r.Context()
	log := lh.logger.With("request_id", middleware.RequestID(ctx))
	app_url := config.MustLoad().AppUrl

	// exactly one owner is set; the other stays NULL (satisfies links_owner_check)
	var owner repository.Owner
	if id, ok := middleware.UserID(ctx); ok {
		owner.UserId = &id
		log = log.With("user_id", id)
	} else if id := middleware.AnonymousID(ctx); id != "" {
		owner.AnonymousId = &id
		log = log.With("anonymous_id", id)
	} else {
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

	// a random 6 char code can collide with an existing one, so retry a few times
	for attempt := 1; attempt <= maxCodeAttempts; attempt++ {
		code, err := services.Shortener(codeLength)
		if err != nil {
			log.Error("shorten: code generation failed", "err", err)
			httpx.Error(w, http.StatusInternalServerError, "failed to generate code", httpx.CodeInternalError)
			return
		}

		err = lh.links.Create(ctx, code, req.OriginalUrl, owner)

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

	// look the link up and count the click in one atomic statement
	original_url, err := lh.links.ResolveAndCount(ctx, code)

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

	log.Debug("redirect: redirecting", "code", code)
	http.Redirect(w, r, original_url, http.StatusFound)

}

func (lh LinksHandler) GetAllLinks(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	log := lh.logger.With("request_id", middleware.RequestID(ctx))
	userId, ok := middleware.UserID(ctx)
	if !ok {
		log.Error("user_id: user id fetch failed")
		httpx.Error(w, http.StatusUnauthorized, "Unauthorized", httpx.CodeUnauthenticated)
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
	links, err := lh.links.ListByUser(ctx, userId, page, limit)
	if err != nil {
		log.Error("links: database lookup failed", "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	total, err := lh.links.CountByUser(ctx, userId)
	if err != nil {
		log.Error("links: count failed", "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	items := make([]LinkResponse, 0, len(links))
	for _, l := range links {
		items = append(items, LinkResponse{
			Code:        l.Code,
			ShortURL:    appURL + l.Code,
			OriginalURL: l.OriginalURL,
			ClickCount:  l.ClickCount,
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

	deleted, err := lh.links.DeleteByUser(ctx, userId, req.Codes)
	if err != nil {
		log.Error("links: delete failed", "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	log.Info("links: deleted links", "count", deleted)
	httpx.Success(w, http.StatusOK, "Links deleted", DeleteLinksResponse{Deleted: deleted})
}
