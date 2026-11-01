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

	var req CreateRegisterRequest

	err := json.NewDecoder(r.Body).Decode(&req)
	if err != nil {
		a.logger.Warn("register: malformed request body", "err", err)
		httpx.Error(w, http.StatusBadRequest, "Fill the fields", httpx.CodeMalformedJSON)
		return
	}

	if !services.ValidateRegister(req.Username, req.Email, req.Password) {
		a.logger.Warn("register: validation failed")
		httpx.ValidationError(w, http.StatusUnprocessableEntity, "Please Enter a valid email adress", httpx.CodeValidationFailed, "Email")
		return
	}

	hashed_password, err := services.HashPassword(req.Password)
	if err != nil {
		a.logger.Error("register: password hashing failed", "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	_, err = a.db.ExecContext(
		ctx,
		`INSERT INTO Users (username, email, password) VALUES ($1, $2, $3)`,
		req.Username, req.Email, hashed_password,
	)

	if err != nil {
		a.logger.Error("register: insert user failed", "username", req.Username, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Failed to create User", httpx.CodeInternalError)
		return
	}

	a.logger.Info("register: user created", "username", req.Username)

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)

	_ = json.NewEncoder(w).Encode(CreateRegisterResponse{
		Message:  "User created succesfully",
		Username: req.Username,
		Email:    req.Email,
	})

}

func (a AuthHandler) LoginUser(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()

	var req CreateLoginRequest
	err := json.NewDecoder(r.Body).Decode(&req)
	if err != nil {
		a.logger.Warn("login: malformed request body", "err", err)
		httpx.Error(w, http.StatusInternalServerError, "internal server error", httpx.CodeInternalError)
		return
	}

	if !services.ValidateLogin(req.Email, req.Password) {
		a.logger.Warn("login: validation failed")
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
			a.logger.Warn("login: unknown user")
		} else {
			a.logger.Error("login: user lookup failed", "err", err)
		}
		httpx.Error(w, http.StatusUnauthorized, "Invalid Email or Password", httpx.CodeUnauthenticated)
		return
	}

	accessToken, err := services.GenerateAccessToken(user.ID)
	if err != nil {
		a.logger.Error("login: access token generation failed", "user_id", user.ID, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	refreshToken, err := services.GenerateRefreshToken()
	if err != nil {
		a.logger.Error("login: refresh token generation failed", "user_id", user.ID, "err", err)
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
		a.logger.Error("login: session insert failed", "user_id", user.ID, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	a.logger.Info("login: success", "user_id", user.ID)

	services.SetAuthCookie(w, accessToken, refreshToken, 15*60, 30*24*60*60)

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusAccepted)
	_ = json.NewEncoder(w).Encode(CreateLoginResponse{
		Message:  "Login successfull",
		Email:    user.Email,
		Username: user.Username,
	})

}

func (a AuthHandler) RefreshToken(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()

	cookie, err := r.Cookie("refresh_token")
	if err != nil {
		a.logger.Debug("refresh: cookie missing")
		httpx.Error(w, http.StatusUnauthorized, "Refresh token missing", httpx.CodeUnauthenticated)
		return
	}

	oldHash := services.HashRefreshToken(cookie.Value)

	//begin transaction
	tx, err := a.db.BeginTx(ctx, nil)
	if err != nil {
		a.logger.Error("refresh: begin tx failed", "err", err)
		httpx.Error(w, 500, "Internal Server Error", httpx.CodeInternalError)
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
			a.logger.Warn("refresh: invalid, revoked or expired refresh token")
		} else {
			a.logger.Error("refresh: session lookup failed", "err", err)
		}
		httpx.Error(w, http.StatusUnauthorized, "Invalid refresh token", httpx.CodeUnauthenticated)
		return
	}

	newAccessToken, err := services.GenerateAccessToken(userId)
	if err != nil {
		a.logger.Error("refresh: access token generation failed", "user_id", userId, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Token generation failed", httpx.CodeInternalError)
		return
	}

	newRefreshToken, err := services.GenerateRefreshToken()
	if err != nil {
		a.logger.Error("refresh: refresh token generation failed", "user_id", userId, "err", err)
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
		a.logger.Error("refresh: session update failed", "user_id", userId, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Failed to refresh session", httpx.CodeInternalError)
		return
	}

	if err := tx.Commit(); err != nil {
		a.logger.Error("refresh: commit failed", "user_id", userId, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Failed to refresh session", httpx.CodeInternalError)
		return
	}

	a.logger.Info("refresh: session refreshed", "user_id", userId)

	services.SetAuthCookie(w, newAccessToken, newRefreshToken, 15*60, 30*24*60*60)

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)

	_ = json.NewEncoder(w).Encode(map[string]string{
		"message": "Token refreshed successfully",
	})

}

func (a AuthHandler) GetMe(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userId, ok := ctx.Value(middleware.UserIDKey).(string)
	if !ok {
		a.logger.Warn("me: user id missing from context")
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
		a.logger.Warn("me: user not found", "user_id", userId)
		httpx.Error(w, http.StatusNotFound, "User Not found", httpx.CodeNotFound)
		return
	}

	if err != nil {
		a.logger.Error("me: user lookup failed", "user_id", userId, "err", err)
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(res)

}
