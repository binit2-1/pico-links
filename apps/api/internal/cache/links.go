package cache

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/redis/go-redis/v9"
)

type LinkCache struct {
	client *redis.Client
}

func NewLinkCache(client *redis.Client) *LinkCache {
	return &LinkCache{
		client: client,
	}
}

const linkCacheTTL = 24 * time.Hour

// Click counters written under the old "punyurl:" prefix may hold clicks that never
// reached Postgres. These scripts move such a counter to its new key (RENAME keeps
// the value and TTL) atomically before using it, so no click is lost across the rename.
// KEYS[1] = new click key, KEYS[2] = legacy click key.
var (
	incrClickScript = redis.NewScript(`
if redis.call('EXISTS', KEYS[1]) == 0 and redis.call('EXISTS', KEYS[2]) == 1 then
  redis.call('RENAME', KEYS[2], KEYS[1])
end
return redis.call('INCR', KEYS[1])
`)
	getClickScript = redis.NewScript(`
local v = redis.call('GET', KEYS[1])
if v then return v end
if redis.call('EXISTS', KEYS[2]) == 1 then
  redis.call('RENAME', KEYS[2], KEYS[1])
  return redis.call('GET', KEYS[1])
end
return false
`)
)

func (c *LinkCache) Get(ctx context.Context, code string) (string, error) {
	val, err := c.client.Get(ctx, linkKey(code)).Result()
	if errors.Is(err, redis.Nil) {
		return "", ErrCacheMiss
	}
	if err != nil {
		return "", fmt.Errorf("redis.Get: %w", err)
	}
	return val, nil
}

func (c *LinkCache) Set(ctx context.Context, code, originalUrl string) error {
	err := c.client.Set(ctx, linkKey(code), originalUrl, linkCacheTTL).Err()
	if err != nil {
		return fmt.Errorf("redis.Set: %w", err)
	}

	return nil
}

func (c *LinkCache) Delete(ctx context.Context, code ...string) error {
	keys := make([]string, 0, len(code)*4)

	for _, code := range code {
		keys = append(keys,
			linkKey(code),
			clickKey(code),
			// drop pre-rename leftovers too, so a reused code can't inherit old clicks
			legacyLinkKey(code),
			legacyClickKey(code),
		)
	}
	err := c.client.Del(ctx, keys...).Err()
	if err != nil {
		return fmt.Errorf("redis.Del: %v", err)
	}

	return nil
}

// click increment
func (c *LinkCache) IncrementClick(ctx context.Context, code string) error {
	err := incrClickScript.Run(ctx, c.client, []string{clickKey(code), legacyClickKey(code)}).Err()
	if err != nil {
		return fmt.Errorf("redis.incr: %w", err)
	}

	return nil
}

// SetClicks seeds the cached counter with the value read from Postgres.
func (c *LinkCache) SetClicks(ctx context.Context, code string, count int64) error {
	err := c.client.Set(ctx, clickKey(code), count, linkCacheTTL).Err()
	if err != nil {
		return fmt.Errorf("redis.Set: %w", err)
	}

	return nil
}

func (c *LinkCache) GetLinkClicks(ctx context.Context, code string) (int64, error) {
	count, err := getClickScript.Run(ctx, c.client, []string{clickKey(code), legacyClickKey(code)}).Int64()
	if errors.Is(err, redis.Nil) {
		return 0, ErrCacheMiss
	}

	if err != nil {
		return 0, fmt.Errorf("redis.Get: %w", err)
	}

	return count, nil
}
