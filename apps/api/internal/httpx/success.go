package httpx

import (
	"encoding/json"
	"net/http"
)

type successEnvelop struct {
	Success successPayload `json:"success"`
}

type successPayload struct {
	Message string `json:"message"`
	Data    any    `json:"data,omitempty"`
}

func Success(w http.ResponseWriter, status int, message string, data any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(successEnvelop{Success: successPayload{
		Message: message,
		Data:    data,
	}})
}
