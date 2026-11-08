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
			// leftovers from the old click counter and the pre-rename prefix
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
