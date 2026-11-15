package handlers

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"time"

	"github.com/binit2-1/pico-links/apps/api/internal/httpx"
	"github.com/binit2-1/pico-links/apps/api/internal/middleware"
	"github.com/binit2-1/pico-links/apps/api/internal/repository"
	"github.com/binit2-1/pico-links/apps/api/internal/services"
	"github.com/google/uuid"
)

type AuthHandler struct {
	users    *repository.UserRepo
	sessions *repository.SessionRepo
	links    *repository.LinkRepo
	logger   *slog.Logger
}

func NewAuthHandler(users *repository.UserRepo, sessions *repository.SessionRepo, links *repository.LinkRepo, logger *slog.Logger) *AuthHandler {
	return &AuthHandler{
		users:    users,
		sessions: sessions,
		links:    links,
		logger:   logger,
	}
}

// claimGuestLinks moves links made as a guest onto the user. It sets a header
// (clearing the cookie), so call it before the response is written.
func (a AuthHandler) claimGuestLinks(w http.ResponseWriter, r *http.Request, log *slog.Logger, userID, op string) {
	c, err := r.Cookie("guest_token")
	if err != nil || uuid.Validate(c.Value) != nil {
		return
	}

	n, err := a.links.ClaimGuestLinks(r.Context(), userID, c.Value)
	if err != nil {
		log.Error(op+": claim guest links failed", "user_id", userID, "err", err)
		return
	}

	log.Info(op+": guest links claimed", "user_id", userID, "count", n)
	services.ClearGuestCookie(w) // only clear after a successful claim
}

func (a AuthHandler) RegisterUser(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	log := a.logger.With("request_id", middleware.RequestID(ctx))

	var req RegisterRequest

	err := json.NewDecoder(r.Body).Decode(&req)
	if err != nil {
		log.Warn("register: malformed request body", "err", err)
		httpx.Error(w, http.StatusBadRequest, "Fill the fields", httpx.CodeMalformedJSON)
		return
	}

	if !services.ValidateRegister(req.Username, req.Email, req.Password) {
		log.Warn("register: validation failed")
		httpx.ValidationError(w, http.StatusUnprocessableEntity, "Please Enter a valid email adress", httpx.CodeValidationFailed, "Email")
		return
	}

	hashed_password, err := services.HashPassword(req.Password)
	if err != nil {
		log.Error("register: password hashing failed", "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	userID, err := a.users.Create(ctx, req.Username, req.Email, hashed_password)

	if errors.Is(err, repository.ErrEmailTaken) {
		log.Warn("register: duplicate email", "username", req.Username)
		httpx.ValidationError(w, http.StatusConflict, "Email is already registered", httpx.CodeConflict, "email")
		return
	}

	if errors.Is(err, repository.ErrUsernameTaken) {
		log.Warn("register: duplicate username", "username", req.Username)
		httpx.ValidationError(w, http.StatusConflict, "Username is already taken", httpx.CodeConflict, "username")
		return
	}

	if err != nil {
		log.Error("register: insert user failed", "username", req.Username, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Failed to create User", httpx.CodeInternalError)
		return
	}

	log.Info("register: user created", "username", req.Username)

	a.claimGuestLinks(w, r, log, userID, "register")

	httpx.Success(w, http.StatusCreated, "User created successfully", RegisterResponse{
		Username: req.Username,
		Email:    req.Email,
	})

}

func (a AuthHandler) LoginUser(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	log := a.logger.With("request_id", middleware.RequestID(ctx))

	var req LoginRequest
	err := json.NewDecoder(r.Body).Decode(&req)
	if err != nil {
		log.Warn("login: malformed request body", "err", err)
		httpx.Error(w, http.StatusBadRequest, "Invalid request body", httpx.CodeMalformedJSON)
		return
	}

	if !services.ValidateLogin(req.Email, req.Password) {
		log.Warn("login: validation failed")
		httpx.ValidationError(w, http.StatusUnprocessableEntity, "Email and password required", httpx.CodeValidationFailed, "Email/Password")
		return
	}

	user, err := a.users.GetByEmail(ctx, req.Email)

	if errors.Is(err, repository.ErrNotFound) {
		log.Warn("login: unknown user")
		httpx.Error(w, http.StatusUnauthorized, "Invalid Email or Password", httpx.CodeInvalidCreds)
		return
	}

	if err != nil {
		log.Error("login: user lookup failed", "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	// same response as an unknown user so the API doesn't reveal which emails exist
	if !services.VerifyPassword(user.Password, req.Password) {
		log.Warn("login: wrong password", "user_id", user.ID)
		httpx.Error(w, http.StatusUnauthorized, "Invalid Email or Password", httpx.CodeInvalidCreds)
		return
	}

	accessToken, err := services.GenerateAccessToken(user.ID)
	if err != nil {
		log.Error("login: access token generation failed", "user_id", user.ID, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	refreshToken, err := services.GenerateRefreshToken()
	if err != nil {
		log.Error("login: refresh token generation failed", "user_id", user.ID, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	refreshHash := services.HashRefreshToken(refreshToken)
	expiresAt := time.Now().Add(30 * 24 * time.Hour)

	err = a.sessions.Create(ctx, user.ID, refreshHash, expiresAt)
	if err != nil {
		log.Error("login: session insert failed", "user_id", user.ID, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	log.Info("login: success", "user_id", user.ID)

	services.SetAuthCookie(w, accessToken, refreshToken, 15*60, 30*24*60*60)

	a.claimGuestLinks(w, r, log, user.ID, "login")

	httpx.Success(w, http.StatusOK, "Login successful", LoginResponse{
		Email:    user.Email,
		Username: user.Username,
	})

}

func (a AuthHandler) RefreshToken(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	log := a.logger.With("request_id", middleware.RequestID(ctx))

	cookie, err := r.Cookie("refresh_token")
	if err != nil {
		log.Debug("refresh: cookie missing")
		httpx.Error(w, http.StatusUnauthorized, "Refresh token missing", httpx.CodeUnauthenticated)
		return
	}

	oldHash := services.HashRefreshToken(cookie.Value)

	newRefreshToken, err := services.GenerateRefreshToken()
	if err != nil {
		log.Error("refresh: refresh token generation failed", "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Token generation failed", httpx.CodeInternalError)
		return
	}

	newHash := services.HashRefreshToken(newRefreshToken)

	// swap the old token for the new one; fails if the old one is invalid, revoked or expired
	userId, err := a.sessions.Rotate(ctx, oldHash, newHash, time.Now().Add(30*24*time.Hour))

	if errors.Is(err, repository.ErrNotFound) {
		log.Warn("refresh: invalid, revoked or expired refresh token")
		httpx.Error(w, http.StatusUnauthorized, "Invalid refresh token", httpx.CodeInvalidToken)
		return
	}

	if err != nil {
		log.Error("refresh: session rotate failed", "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Failed to refresh session", httpx.CodeInternalError)
		return
	}

	newAccessToken, err := services.GenerateAccessToken(userId)
	if err != nil {
		log.Error("refresh: access token generation failed", "user_id", userId, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Token generation failed", httpx.CodeInternalError)
		return
	}

	log.Info("refresh: session refreshed", "user_id", userId)

	services.SetAuthCookie(w, newAccessToken, newRefreshToken, 15*60, 30*24*60*60)

	httpx.Success(w, http.StatusOK, "Token refreshed successfully", nil)

}

// LogoutUser revokes the session behind the refresh token cookie and clears both auth cookies.
// It always succeeds from the client's point of view, so an expired access token can still log out.
func (a AuthHandler) LogoutUser(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	log := a.logger.With("request_id", middleware.RequestID(ctx))

	if cookie, err := r.Cookie("refresh_token"); err == nil && cookie.Value != "" {
		if err := a.sessions.Revoke(ctx, services.HashRefreshToken(cookie.Value)); err != nil {
			log.Error("logout: session revoke failed", "err", err)
			httpx.Error(w, http.StatusInternalServerError, "Failed to log out", httpx.CodeInternalError)
			return
		}
	}

	services.SetAuthCookie(w, "", "", -1, -1)

	log.Info("logout: success")
	httpx.Success(w, http.StatusOK, "Logged out successfully", nil)
}

func (a AuthHandler) GetMe(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	log := a.logger.With("request_id", middleware.RequestID(ctx))
	userId, ok := middleware.UserID(ctx)
	if !ok {
		log.Warn("me: user id missing from context")
		httpx.Error(w, http.StatusUnauthorized, "Unauthorized", httpx.CodeUnauthenticated)
		return
	}

	user, err := a.users.GetByID(ctx, userId)

	if errors.Is(err, repository.ErrNotFound) {
		log.Warn("me: user not found", "user_id", userId)
		httpx.Error(w, http.StatusNotFound, "User Not found", httpx.CodeNotFound)
		return
	}

	if err != nil {
		log.Error("me: user lookup failed", "user_id", userId, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	res := GetMeResponse{ID: user.ID, Username: user.Username, Email: user.Email}

	httpx.Success(w, http.StatusOK, "User fetched successfully", res)

}
