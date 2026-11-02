package db

import (
	"errors"

	"github.com/jackc/pgx/v5/pgconn"
)

// Postgres SQLSTATE codes we care about.
const (
	pgForeignKeyViolation = "23503"
	pgUniqueViolation     = "23505"
)

func pgError(err error) *pgconn.PgError {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		return pgErr
	}
	return nil
}

// UniqueViolation reports whether err is a unique-constraint violation and
// returns the name of the constraint that was violated.
func UniqueViolation(err error) (constraint string, ok bool) {
	if pgErr := pgError(err); pgErr != nil && pgErr.Code == pgUniqueViolation {
		return pgErr.ConstraintName, true
	}
	return "", false
}

// ForeignKeyViolation reports whether err is a foreign-key violation and
// returns the name of the constraint that was violated.
func ForeignKeyViolation(err error) (constraint string, ok bool) {
	if pgErr := pgError(err); pgErr != nil && pgErr.Code == pgForeignKeyViolation {
		return pgErr.ConstraintName, true
	}
	return "", false
}
