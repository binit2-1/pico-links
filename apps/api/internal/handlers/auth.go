package handlers

import (
	"database/sql"
	"encoding/json"
	"errors"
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
	db *sql.DB
}

func NewAuthHandler(db *sql.DB) *AuthHandler {
	return &AuthHandler{
		db: db,
	}
}

func (a AuthHandler) RegisterUser(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()

	var req CreateRegisterRequest

	err := json.NewDecoder(r.Body).Decode(&req)
	if err != nil {
		httpx.Error(w, http.StatusBadRequest, "Fill the fields", httpx.CodeMalformedJSON)
		return
	}

	if !services.ValidateRegister(req.Username, req.Email, req.Password) {
		httpx.ValidationError(w, http.StatusUnprocessableEntity, "Please Enter a valid email adress", httpx.CodeValidationFailed, "Email")
		return
	}

	hashed_password, err := services.HashPassword(req.Password)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	_, err = a.db.ExecContext(
		ctx,
		`INSERT INTO Users (username, email, password) VALUES ($1, $2, $3)`,
		req.Username, req.Email, hashed_password,
	)

	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to create User", httpx.CodeInternalError)
		return
	}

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
		httpx.Error(w, http.StatusInternalServerError, "internal server error", httpx.CodeInternalError)
		return
	}

	if !services.ValidateLogin(req.Email, req.Password) {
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
		httpx.Error(w, http.StatusUnauthorized, "Invalid Email or Password", httpx.CodeUnauthenticated)
		return
	}

	accessToken, err := services.GenerateAccessToken(user.ID)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	refreshToken, err := services.GenerateRefreshToken()
	if err != nil {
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
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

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
		httpx.Error(w, http.StatusUnauthorized, "Refresh token missing", httpx.CodeUnauthenticated)
		return
	}

	oldHash := services.HashRefreshToken(cookie.Value)

	//begin transaction
	tx, err := a.db.BeginTx(ctx, nil)
	if err != nil {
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
		httpx.Error(w, http.StatusUnauthorized, "Invalid refresh token", httpx.CodeUnauthenticated)
		return
	}

	newAccessToken, err := services.GenerateAccessToken(userId)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Token generation failed", httpx.CodeInternalError)
		return
	}

	newRefreshToken, err := services.GenerateRefreshToken()
	if err != nil {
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
		httpx.Error(w, http.StatusInternalServerError, "Failed to refresh session", httpx.CodeInternalError)
		return
	}

	if err := tx.Commit(); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to refresh session", httpx.CodeInternalError)
		return
	}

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
		httpx.Error(w, http.StatusNotFound, "User Not found", httpx.CodeNotFound)
		return
	}

	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Internal Server Error", httpx.CodeInternalError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(res)

}
