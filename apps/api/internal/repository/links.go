package repository

import (
	"context"
	"database/sql"
	"errors"
	"time"
)

type LinkRepo struct {
	db *sql.DB
}

func NewLinkRepo(db *sql.DB) *LinkRepo {
	return &LinkRepo{db: db}
}

// Owner: set exactly one field, the other stays nil (saved as NULL).
type Owner struct {
	UserId      *string
	AnonymousId *string
}

type Link struct {
	Code        string
	OriginalURL string
	ClickCount  int64
	CreatedAt   time.Time
}

func (r *LinkRepo) Create(ctx context.Context, code, originalURL string, o Owner) error {
	_, err := r.db.ExecContext(ctx,
		`INSERT INTO links (code, original_url, user_id, anonymous_id) VALUES ($1, $2, $3, $4)`,
		code, originalURL, o.UserId, o.AnonymousId,
	)

	switch pgCode(err) {
	case pgUniqueViolation:
		return ErrCodeTaken
	case pgForeignKeyViolation:
		return ErrOwnerGone
	}
	return err
}

// ResolveAndCount returns the original URL for a code and adds one click.
func (r *LinkRepo) ResolveAndCount(ctx context.Context, code string) (string, error) {
	var url string
	err := r.db.QueryRowContext(ctx,
		`UPDATE links SET click_count = click_count + 1 WHERE code = $1 RETURNING original_url`,
		code,
	).Scan(&url)

	if errors.Is(err, sql.ErrNoRows) {
		return "", ErrNotFound
	}
	return url, err
}

func (r *LinkRepo) ListByUser(ctx context.Context, userID string, page, limit int) ([]*Link, error) {

	offset := (page - 1) * limit

	rows, err := r.db.QueryContext(ctx,
		`SELECT code, original_url, click_count, created_at
		 FROM links WHERE user_id = $1 ORDER BY created_at DESC
		 LIMIT $2 OFFSET $3`,
		userID,
		limit,
		offset,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	links := make([]*Link, 0, limit)
	for rows.Next() {
		var l Link
		if err := rows.Scan(&l.Code, &l.OriginalURL, &l.ClickCount, &l.CreatedAt); err != nil {
			return nil, err
		}
		links = append(links, &l)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return links, nil
}

// CountByUser returns how many links the user owns.
func (r *LinkRepo) CountByUser(ctx context.Context, userID string) (int64, error) {
	var total int64
	err := r.db.QueryRowContext(ctx,
		`SELECT COUNT(*) FROM links WHERE user_id = $1`,
		userID,
	).Scan(&total)
	return total, err
}

// DeleteByUser deletes the given codes, but only if they belong to the user.
func (r *LinkRepo) DeleteByUser(ctx context.Context, userID string, codes []string) (int64, error) {
	res, err := r.db.ExecContext(ctx,
		`DELETE FROM links WHERE user_id = $1 AND code = ANY($2)`,
		userID, codes,
	)
	if err != nil {
		return 0, err
	}
	return res.RowsAffected()
}

func (r *LinkRepo) TotalClicks(ctx context.Context, userID string) (int64, error) {
	var total int64
	err := r.db.QueryRowContext(ctx,
		`SELECT COALESCE(SUM(click_count), 0) FROM links WHERE user_id = $1`,
		userID,
	).Scan(&total)
	return total, err
}

// ClaimGuestLinks moves a guest's links to a user after they log in.
func (r *LinkRepo) ClaimGuestLinks(ctx context.Context, userID, anonID string) (int64, error) {
	res, err := r.db.ExecContext(ctx,
		`UPDATE links SET user_id = $1, anonymous_id = NULL WHERE anonymous_id = $2`,
		userID, anonID,
	)
	if err != nil {
		return 0, err
	}
	return res.RowsAffected()
}
