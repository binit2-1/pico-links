package repository

import (
	"errors"

	"github.com/jackc/pgx/v5/pgconn"
)

// Errors the handlers can check with errors.Is.
var (
	ErrNotFound  = errors.New("not found")
	ErrCodeTaken = errors.New("short code already taken")
	ErrOwnerGone = errors.New("owner does not exist")

	ErrEmailTaken    = errors.New("email already registered")
	ErrUsernameTaken = errors.New("username already taken")
)

// Postgres error codes we care about.
const (
	pgUniqueViolation     = "23505"
	pgForeignKeyViolation = "23503"
)

// Name of the unique constraint on users.username (see migration 000004).
const constraintUsersUsername = "users_username_unique"

// pgCode returns the Postgres error code of err, or "" if err is not a Postgres error.
func pgCode(err error) string {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		return pgErr.Code
	}
	return ""
}

// pgConstraint returns the name of the constraint that failed, or "".
func pgConstraint(err error) string {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		return pgErr.ConstraintName
	}
	return ""
}
