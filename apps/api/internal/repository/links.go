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

// filter returns the column and value that identify this owner in the links table.
func (o Owner) filter() (column, value string) {
	if o.UserId != nil {
		return "user_id", *o.UserId
	}
	if o.AnonymousId != nil {
		return "anonymous_id", *o.AnonymousId
	}
	return "", ""
}

type Link struct {
	Code        string
	OriginalURL string
	Name        *string // nil when the link has no name
	ClickCount  int64
	CreatedAt   time.Time
}

// Create inserts a link. name is optional; pass nil for an unnamed link.
func (r *LinkRepo) Create(ctx context.Context, code, originalURL string, name *string, o Owner) error {
	_, err := r.db.ExecContext(ctx,
		`INSERT INTO links (code, original_url, name, user_id, anonymous_id) VALUES ($1, $2, $3, $4, $5)`,
		code, originalURL, name, o.UserId, o.AnonymousId,
	)

	switch pgCode(err) {
	case pgUniqueViolation:
		return ErrCodeTaken
	case pgForeignKeyViolation:
		return ErrOwnerGone
	}
	return err
}

// Resolve returns the original URL for a code without counting a click.
func (r *LinkRepo) Resolve(ctx context.Context, code string) (string, error) {
	var url string
	err := r.db.QueryRowContext(ctx, `SELECT original_url FROM links WHERE code = $1`, code).Scan(&url)
	if errors.Is(err, sql.ErrNoRows) {
		return "", ErrNotFound
	}
	return url, err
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

// ListByOwner returns one page of the owner's links, newest first.
func (r *LinkRepo) ListByOwner(ctx context.Context, o Owner, page, limit int) ([]*Link, error) {
	col, id := o.filter()
	if col == "" {
		return nil, ErrNotFound
	}

	offset := (page - 1) * limit

	rows, err := r.db.QueryContext(ctx,
		`SELECT code, original_url, name, click_count, created_at
		 FROM links WHERE `+col+` = $1 ORDER BY created_at DESC
		 LIMIT $2 OFFSET $3`,
		id,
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
		var name sql.NullString
		if err := rows.Scan(&l.Code, &l.OriginalURL, &name, &l.ClickCount, &l.CreatedAt); err != nil {
			return nil, err
		}
		if name.Valid {
			l.Name = &name.String
		}
		links = append(links, &l)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return links, nil
}

// CountByOwner returns how many links the owner has.
func (r *LinkRepo) CountByOwner(ctx context.Context, o Owner) (int64, error) {
	col, id := o.filter()
	if col == "" {
		return 0, ErrNotFound
	}
	var total int64
	err := r.db.QueryRowContext(ctx,
		`SELECT COUNT(*) FROM links WHERE `+col+` = $1`,
		id,
	).Scan(&total)
	return total, err
}

// DeleteByOwner deletes the given codes, but only if they belong to the owner.
func (r *LinkRepo) DeleteByOwner(ctx context.Context, o Owner, codes []string) (int64, error) {
	col, id := o.filter()
	if col == "" {
		return 0, ErrNotFound
	}
	res, err := r.db.ExecContext(ctx,
		`DELETE FROM links WHERE `+col+` = $1 AND code = ANY($2)`,
		id, codes,
	)
	if err != nil {
		return 0, err
	}
	return res.RowsAffected()
}


func (r *LinkRepo) RenameByOwner(ctx context.Context, o Owner, code string, name *string) error {
	col, id := o.filter()
	if col == "" {
		return ErrNotFound
	}
	res, err := r.db.ExecContext(ctx,
		`UPDATE links SET name = $1 WHERE `+col+` = $2 AND code = $3`,
		name, id, code,
	)
	if err != nil {
		return err
	}
	n, err := res.RowsAffected()
	if err != nil {
		return err
	}
	if n == 0 {
		return ErrNotFound
	}
	return nil
}

func (r *LinkRepo) TotalClicks(ctx context.Context, userID string) (int64, error) {
	var total int64
	err := r.db.QueryRowContext(ctx,
		`SELECT COALESCE(SUM(click_count), 0) FROM links WHERE user_id = $1`,
		userID,
	).Scan(&total)
	return total, err
}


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
