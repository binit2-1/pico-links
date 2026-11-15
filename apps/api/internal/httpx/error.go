package httpx

import (
	"encoding/json"
	"net/http"
)

type Code string

const (
	CodeInvalidID        Code = "invalid_id"
	CodeNotFound         Code = "not_found"
	CodeInternalError    Code = "internal_error"
	CodeMalformedJSON    Code = "malformed_json"
	CodeValidationFailed Code = "validation_failed"
	CodeUnauthenticated  Code = "unauthenticated"     // no credentials supplied
	CodeInvalidToken     Code = "invalid_token"       // token present but invalid, expired or revoked
	CodeInvalidCreds     Code = "invalid_credentials" // wrong email/password
	CodeForbidden        Code = "forbidden"
	CodeConflict         Code = "conflict"
	CodeRateLimited      Code = "rate_limited"
	CodeGuestLimitReached     Code = "guest_limit_reached"
)

type errorEnvelop struct {
	Error errorPayload `json:"error"`
}

type errorPayload struct {
	Code    Code   `json:"code"`
	Message string `json:"message"`
	Field   string `json:"field,omitempty"`
}

func Error(w http.ResponseWriter, status int, message string, code Code) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(errorEnvelop{Error: errorPayload{
		Code:    code,
		Message: message,
	}})
}

func ValidationError(w http.ResponseWriter, status int, message string, code Code, field string) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(errorEnvelop{Error: errorPayload{
		Code:    code,
		Message: message,
		Field:   field,
	}})
}
