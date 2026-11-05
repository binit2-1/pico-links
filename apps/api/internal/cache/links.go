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

func linkKey(code string) string {
	return "punyurl:link:" + code
}

func clickKey(code string) string {
	return "punyurl:clicks:" + code
}

const linkCacheTTL = 24 * time.Hour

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
	keys := make([]string, 0, len(code)*2)

	for _, code := range code {
		keys = append(keys,
			linkKey(code),
			clickKey(code),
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
	err := c.client.Incr(ctx, clickKey(code)).Err()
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
	count, err := c.client.Get(ctx, clickKey(code)).Int64()
	if errors.Is(err, redis.Nil) {
		return 0, ErrCacheMiss
	}

	if err != nil {
		return 0, fmt.Errorf("redis.Get: %w", err)
	}

	return count, nil
}
