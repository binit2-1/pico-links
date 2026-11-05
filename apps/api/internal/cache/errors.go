package cache

import "errors"

var (
	// ErrCacheMiss means the code is not in the cache; fall back to the database.
	ErrCacheMiss = errors.New("cache: miss")
	// ErrCachedNotFound means the code is cached as non-existent (negative cache hit).
	ErrCachedNotFound = errors.New("cache: link known not to exist")
)
