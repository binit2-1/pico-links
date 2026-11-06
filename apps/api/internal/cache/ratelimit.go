package cache

import (
	"context"
	"fmt"

	"github.com/go-redis/redis_rate/v10"
	"github.com/redis/go-redis/v9"
)

type RateLimiter struct {
	limiter *redis_rate.Limiter
	limit   redis_rate.Limit
	name    string
}

func NewRateLimiter(client *redis.Client, limit redis_rate.Limit, name string) *RateLimiter {
	return &RateLimiter{
		limiter: redis_rate.NewLimiter(client),
		limit:   limit,
		name:    name,
	}
}

func (rl *RateLimiter) Allow(ctx context.Context, id string) (*redis_rate.Result, error) {
	res, err := rl.limiter.Allow(ctx, rateLimitKey(rl.name, id), rl.limit)
	if err != nil {
		return nil, fmt.Errorf("redis_rate.Allow: %w", err)
	}
	return res, nil
}
