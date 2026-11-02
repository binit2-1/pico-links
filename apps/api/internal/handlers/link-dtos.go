package handlers

import "time"

type CreateLinkRequest struct {
	OriginalUrl string `json:"original_url"`
}

type CreateLinkResponse struct {
	Code     string `json:"code"`
	ShortURL string `json:"short_url"`
}

type CreateLinkResponseWithClickCounts struct {
	CreateLinkResponse
	OriginalURL string    `json:"original_url"`
	ClickCount  int64     `json:"click_count"`
	CreatedAt   time.Time `json:"created_at"`
}

type DeleteLinksRequest struct {
	Codes []string `json:"codes"`
}

type DeleteLinksResponse struct {
	Deleted int64 `json:"deleted"`
}
