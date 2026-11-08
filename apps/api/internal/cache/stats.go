package cache

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/redis/go-redis/v9"
)

// Entries are never deleted. Each human click bumps the link's version, which is part
// of the key, so the next read misses and rebuilds; superseded entries expire by TTL.
const (
	statsCacheTTL   = 60 * time.Second
	statsVersionTTL = 24 * time.Hour
)

type StatsCache struct {
	client *redis.Client
}

func NewStatsCache(client *redis.Client) *StatsCache {
	return &StatsCache{client: client}
}

// Version returns the link's current stats version, 0 when it has none yet.
func (c *StatsCache) Version(ctx context.Context, code string) (int64, error) {
	v, err := c.client.Get(ctx, statsVersionKey(code)).Int64()
	if errors.Is(err, redis.Nil) {
		return 0, nil
	}
	if err != nil {
		return 0, fmt.Errorf("redis.Get: %w", err)
	}
	return v, nil
}

// Bump makes every cached stats response for the link stale.
func (c *StatsCache) Bump(ctx context.Context, code string) error {
	pipe := c.client.TxPipeline()
	pipe.Incr(ctx, statsVersionKey(code))
	pipe.Expire(ctx, statsVersionKey(code), statsVersionTTL)
	if _, err := pipe.Exec(ctx); err != nil {
		return fmt.Errorf("redis.Incr: %w", err)
	}
	return nil
}

func (c *StatsCache) Get(ctx context.Context, owner, code string, version int64, period, tz string, dst any) error {
	b, err := c.client.Get(ctx, statsKey(owner, code, version, period, tz)).Bytes()
	if errors.Is(err, redis.Nil) {
		return ErrCacheMiss
	}
	if err != nil {
		return fmt.Errorf("redis.Get: %w", err)
	}
	if err := json.Unmarshal(b, dst); err != nil {
		return fmt.Errorf("json.Unmarshal: %w", err)
	}
	return nil
}

func (c *StatsCache) Set(ctx context.Context, owner, code string, version int64, period, tz string, v any) error {
	b, err := json.Marshal(v)
	if err != nil {
		return fmt.Errorf("json.Marshal: %w", err)
	}
	if err := c.client.Set(ctx, statsKey(owner, code, version, period, tz), b, statsCacheTTL).Err(); err != nil {
		return fmt.Errorf("redis.Set: %w", err)
	}
	return nil
}
