package repository

import (
	"context"
	"database/sql"
	"errors"
	"time"
)

type SessionRepo struct {
	db *sql.DB
}

func NewSessionRepo(db *sql.DB) *SessionRepo {
	return &SessionRepo{db: db}
}

func (r *SessionRepo) Create(ctx context.Context, userID, refreshHash string, expiresAt time.Time) error {
	_, err := r.db.ExecContext(ctx,
		`INSERT INTO sessions (user_id, refresh_token_hash, expires_at) VALUES ($1, $2, $3)`,
		userID, refreshHash, expiresAt,
	)
	return err
}

// Active reports whether a refresh token belongs to a live session (not revoked or expired).
func (r *SessionRepo) Active(ctx context.Context, refreshHash string) (bool, error) {
	var ok bool
	err := r.db.QueryRowContext(ctx,
		`SELECT EXISTS (SELECT 1 FROM sessions
		                 WHERE refresh_token_hash = $1 AND revoked_at IS NULL AND expires_at > NOW())`,
		refreshHash,
	).Scan(&ok)
	return ok, err
}

// Rotate swaps the old refresh token hash for a new one and returns the session's user id.
// It is a single statement, so two requests can't both use the same old token.
// Returns ErrNotFound if the token is unknown, revoked or expired.
func (r *SessionRepo) Rotate(ctx context.Context, oldHash, newHash string, expiresAt time.Time) (string, error) {
	var userID string
	err := r.db.QueryRowContext(ctx,
		`UPDATE sessions
		 SET refresh_token_hash = $1, expires_at = $2
		 WHERE refresh_token_hash = $3 AND revoked_at IS NULL AND expires_at > NOW()
		 RETURNING user_id`,
		newHash, expiresAt, oldHash,
	).Scan(&userID)

	if errors.Is(err, sql.ErrNoRows) {
		return "", ErrNotFound
	}
	return userID, err
}

// Revoke marks the session with this refresh token hash as revoked so it can't be rotated again.
// Revoking an unknown or already revoked token is not an error.
func (r *SessionRepo) Revoke(ctx context.Context, refreshHash string) error {
	_, err := r.db.ExecContext(ctx,
		`UPDATE sessions SET revoked_at = NOW() WHERE refresh_token_hash = $1 AND revoked_at IS NULL`,
		refreshHash,
	)
	return err
}
