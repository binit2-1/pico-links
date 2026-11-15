package repository

import (
	"context"
	"database/sql"
	"errors"
)

type UserRepo struct {
	db *sql.DB
}

func NewUserRepo(db *sql.DB) *UserRepo {
	return &UserRepo{db: db}
}

type User struct {
	ID       string
	Username string
	Email    string
	Password string // hashed; only filled by GetByEmail
}

func (r *UserRepo) Create(ctx context.Context, username, email, hashedPassword string) (string, error) {
	var id string
	err := r.db.QueryRowContext(ctx,
		`INSERT INTO users (username, email, password) VALUES ($1, $2, $3) RETURNING id`,
		username, email, hashedPassword,
	).Scan(&id)

	if pgCode(err) == pgUniqueViolation {
		if pgConstraint(err) == constraintUsersUsername {
			return "", ErrUsernameTaken
		}
		return "", ErrEmailTaken
	}
	return id, err
}

// GetByEmail is used for login, so it includes the password hash.
func (r *UserRepo) GetByEmail(ctx context.Context, email string) (User, error) {
	var u User
	err := r.db.QueryRowContext(ctx,
		`SELECT id, username, email, password FROM users WHERE LOWER(email) = LOWER($1)`,
		email,
	).Scan(&u.ID, &u.Username, &u.Email, &u.Password)

	if errors.Is(err, sql.ErrNoRows) {
		return User{}, ErrNotFound
	}
	return u, err
}

func (r *UserRepo) GetByID(ctx context.Context, id string) (User, error) {
	var u User
	err := r.db.QueryRowContext(ctx,
		`SELECT id, username, email FROM users WHERE id = $1`,
		id,
	).Scan(&u.ID, &u.Username, &u.Email)

	if errors.Is(err, sql.ErrNoRows) {
		return User{}, ErrNotFound
	}
	return u, err
}
