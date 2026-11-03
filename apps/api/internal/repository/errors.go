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
)

// Postgres error codes we care about.
const (
	pgUniqueViolation     = "23505"
	pgForeignKeyViolation = "23503"
)

// pgCode returns the Postgres error code of err, or "" if err is not a Postgres error.
func pgCode(err error) string {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		return pgErr.Code
	}
	return ""
}
