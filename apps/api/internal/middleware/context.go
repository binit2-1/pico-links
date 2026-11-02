package middleware

import "context"

type contextKey string

const (
	userIDKey      contextKey = "user_id"
	anonymousIDKey contextKey = "anonymous_id"
	requestIDKey   contextKey = "request_id"
)

func UserID(ctx context.Context) (string, bool) {
	id, ok := ctx.Value(userIDKey).(string)
	return id, ok
}

func RequestID(ctx context.Context) string {
	id, _ := ctx.Value(requestIDKey).(string)
	return id
}

func AnonymousID(ctx context.Context) string {
	id, _ := ctx.Value(anonymousIDKey).(string)
	return id
}

