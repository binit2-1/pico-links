package cache

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/redis/go-redis/v9"
)

// TTL only, no per-click invalidation: a busy link would wipe the entry constantly.
const statsCacheTTL = 60 * time.Second

type StatsCache struct {
	client *redis.Client
}

func NewStatsCache(client *redis.Client) *StatsCache {
	return &StatsCache{client: client}
}

func (c *StatsCache) Get(ctx context.Context, owner, code, rng, tz string, dst any) error {
	b, err := c.client.Get(ctx, statsKey(owner, code, rng, tz)).Bytes()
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

func (c *StatsCache) Set(ctx context.Context, owner, code, rng, tz string, v any) error {
	b, err := json.Marshal(v)
	if err != nil {
		return fmt.Errorf("json.Marshal: %w", err)
	}
	if err := c.client.Set(ctx, statsKey(owner, code, rng, tz), b, statsCacheTTL).Err(); err != nil {
		return fmt.Errorf("redis.Set: %w", err)
	}
	return nil
}
