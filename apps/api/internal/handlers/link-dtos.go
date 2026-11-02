package handlers

type CreateLinkRequest struct {
	OriginalUrl string `json:"original_url"`
}

type CreateLinkResponse struct {
	Code     string `json:"code"`
	ShortURL string `json:"short_url"`
}

type CreateLinkResponseWithClickCounts struct {
	CreateLinkResponse
	ClickCount int64 `json:"click_count"`
}
