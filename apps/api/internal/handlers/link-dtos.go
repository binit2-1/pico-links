package handlers

import "time"

type ShortenLinkRequest struct {
	OriginalUrl string  `json:"original_url"`
	Name        *string `json:"name,omitempty"` 
}

type ShortenLinkResponse struct {
	Code     string `json:"code"`
	ShortURL string `json:"short_url"`
}

type LinkResponse struct {
	Code        string    `json:"code"`
	ShortURL    string    `json:"short_url"`
	OriginalURL string    `json:"original_url"`
	Name        *string   `json:"name"` 
	ClickCount  int64     `json:"click_count"`
	CreatedAt   time.Time `json:"created_at"`
}


type RenameLinkRequest struct {
	Name *string `json:"name"`
}

type RenameLinkResponse struct {
	Code string  `json:"code"`
	Name *string `json:"name"`
}

type DeleteLinksRequest struct {
	Codes []string `json:"codes"`
}

type DeleteLinksResponse struct {
	Deleted int64 `json:"deleted"`
}

type Pagination struct {
	Page       int   `json:"page"`
	Limit      int   `json:"limit"`
	Total      int64 `json:"total"`
	TotalPages int   `json:"total_pages"`
}

type ListLinksResponse struct {
	Links      []LinkResponse `json:"links"`
	Pagination Pagination     `json:"pagination"`
}
