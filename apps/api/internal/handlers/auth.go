package handlers

import (
	"database/sql"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"time"

	"github.com/binit2-1/punyurl/apps/api/internal/httpx"
	"github.com/binit2-1/punyurl/apps/api/internal/middleware"
	"github.com/binit2-1/punyurl/apps/api/internal/services"
)

type User struct {
	ID       string
	Username string
	Email    string
	Password string
}

type AuthHandler struct {
	db     *sql.DB
	logger *slog.Logger
}

func NewAuthHandler(db *sql.DB, logger *slog.Logger) *AuthHandler {
	return &AuthHandler{
		db:     db,
		logger: logger,
	}
}

func (a AuthHandler) RegisterUser(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	log := a.logger.With("request_id", middleware.RequestID(ctx))

	var req CreateRegisterRequest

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

	_, err = a.db.ExecContext(
		ctx,
		`INSERT INTO Users (username, email, password) VALUES ($1, $2, $3)`,
		req.Username, req.Email, hashed_password,
	)

	if err != nil {
		log.Error("register: insert user failed", "username", req.Username, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Failed to create User", httpx.CodeInternalError)
		return
	}

	log.Info("register: user created", "username", req.Username)

	httpx.Success(w, http.StatusCreated, "User created successfully", CreateRegisterResponse{
		Username: req.Username,
		Email:    req.Email,
	})

}

func (a AuthHandler) LoginUser(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	log := a.logger.With("request_id", middleware.RequestID(ctx))

	var req CreateLoginRequest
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

	//fetch user
	var user User

	err = a.db.QueryRowContext(
		ctx,
		`SELECT id, username, email, password
		FROM users 
		WHERE LOWER(email) = LOWER($1)
		`,
		req.Email,
	).Scan(
		&user.ID,
		&user.Username,
		&user.Email,
		&user.Password,
	)

	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			log.Warn("login: unknown user")
		} else {
			log.Error("login: user lookup failed", "err", err)
		}
		httpx.Error(w, http.StatusUnauthorized, "Invalid Email or Password", httpx.CodeUnauthenticated)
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

	_, err = a.db.ExecContext(
		ctx,
		`INSERT INTO sessions (
			user_id,
			refresh_token_hash,
			expires_at
		) VALUES ($1, $2, $3)
		`,
		user.ID,
		refreshHash,
		expiresAt,
	)
	if err != nil {
		log.Error("login: session insert failed", "user_id", user.ID, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	log.Info("login: success", "user_id", user.ID)

	services.SetAuthCookie(w, accessToken, refreshToken, 15*60, 30*24*60*60)

	httpx.Success(w, http.StatusOK, "Login successful", CreateLoginResponse{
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

	//begin transaction
	tx, err := a.db.BeginTx(ctx, nil)
	if err != nil {
		log.Error("refresh: begin tx failed", "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	defer tx.Rollback()

	var userId string

	err = tx.QueryRowContext(
		ctx,
		`SELECT user_id
		FROM sessions
		WHERE refresh_token_hash=$1
		AND revoked_at IS NULL
		AND expires_at > NOW()
		FOR UPDATE`,
		oldHash,
	).Scan(
		&userId,
	)

	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			log.Warn("refresh: invalid, revoked or expired refresh token")
		} else {
			log.Error("refresh: session lookup failed", "err", err)
		}
		httpx.Error(w, http.StatusUnauthorized, "Invalid refresh token", httpx.CodeUnauthenticated)
		return
	}

	newAccessToken, err := services.GenerateAccessToken(userId)
	if err != nil {
		log.Error("refresh: access token generation failed", "user_id", userId, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Token generation failed", httpx.CodeInternalError)
		return
	}

	newRefreshToken, err := services.GenerateRefreshToken()
	if err != nil {
		log.Error("refresh: refresh token generation failed", "user_id", userId, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Token generation failed", httpx.CodeInternalError)
		return
	}

	newHash := services.HashRefreshToken(newRefreshToken)

	_, err = a.db.ExecContext(
		ctx,
		`UPDATE users 
		SET refresh_token_hash=$1,
		expires_at=$2 WHERE 
		WHERE refresh_token_hash = $3`,
		newHash,
		time.Now().Add(30*24*time.Hour),
		oldHash,
	)

	if err != nil {
		log.Error("refresh: session update failed", "user_id", userId, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Failed to refresh session", httpx.CodeInternalError)
		return
	}

	if err := tx.Commit(); err != nil {
		log.Error("refresh: commit failed", "user_id", userId, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Failed to refresh session", httpx.CodeInternalError)
		return
	}

	log.Info("refresh: session refreshed", "user_id", userId)

	services.SetAuthCookie(w, newAccessToken, newRefreshToken, 15*60, 30*24*60*60)

	httpx.Success(w, http.StatusOK, "Token refreshed successfully", nil)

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

	var res GetMeResponse
	err := a.db.QueryRowContext(
		ctx,
		`SELECT id, username, email
		FROM users
		WHERE id=$1`,
		userId,
	).Scan(
		&res.ID,
		&res.Username,
		&res.Email,
	)

	if errors.Is(err, sql.ErrNoRows) {
		log.Warn("me: user not found", "user_id", userId)
		httpx.Error(w, http.StatusNotFound, "User Not found", httpx.CodeNotFound)
		return
	}

	if err != nil {
		log.Error("me: user lookup failed", "user_id", userId, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	httpx.Success(w, http.StatusOK, "User fetched successfully", res)

}
