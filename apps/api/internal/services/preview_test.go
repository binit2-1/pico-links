package services

import (
	"net/http/httptest"
	"testing"
)

func TestIsLinkPreview(t *testing.T) {
	previews := map[string]string{
		"slack":     "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)",
		"discord":   "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)",
		"whatsapp":  "WhatsApp/2.23.20.0 A",
		"telegram":  "TelegramBot (like TwitterBot)",
		"x":         "Twitterbot/1.0",
		"facebook":  "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
		"imessage":  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_11_1) AppleWebKit/601.2.4 (KHTML, like Gecko) Version/9.0.1 Safari/601.2.4 facebookexternalhit/1.1 Facebot Twitterbot/1.0",
		"pinterest": "Pinterest/0.2 (+http://www.pinterest.com/bot.html)",
		"slack img": "Slack-ImgProxy (+https://api.slack.com/robots)",
		"linkedin":  "LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)",
		"teams":     "Mozilla/5.0 (Windows NT 6.1; WOW64) SkypeUriPreview Preview/0.5",
		"bluesky":   "Mozilla/5.0 (compatible; Bluesky Cardyb/1.1; +mailto:support@bsky.app)",
		"mastodon":  "http.rb/5.1.1 (Mastodon/4.2.1; +https://mastodon.social/)",
		"google":    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
		"curl":      "curl/8.5.0",
		"go":        "Go-http-client/2.0",
		"empty":     "",
		"headless":  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/130.0.0.0 Safari/537.36",
	}
	for name, ua := range previews {
		r := httptest.NewRequest("GET", "/abc123", nil)
		r.Header.Set("User-Agent", ua)
		if !IsLinkPreview(r) {
			t.Errorf("%s: %q should be a preview", name, ua)
		}
	}

	people := map[string]string{
		"chrome":           "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
		"iphone safari":    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
		"firefox":          "Mozilla/5.0 (X11; Linux x86_64; rv:131.0) Gecko/20100101 Firefox/131.0",
		"android":          "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36",
		"instagram app":    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 309.0.0.0 (iPhone15,2; iOS 17_0; en_US)",
		"linkedin ios":     "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]/9.29.6636",
		"linkedin android": "Mozilla/5.0 (Linux; Android 14; SM-S911B Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/124.0.6367.82 Mobile Safari/537.36 [LinkedInApp]/4.1.910",
		"pinterest app":    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [Pinterest/iOS]",
		"discord app":      "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/124.0 Mobile Safari/537.36 Discord/230.0",
		"edge":             "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0",
		"samsung":          "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36",
	}
	for name, ua := range people {
		r := httptest.NewRequest("GET", "/abc123", nil)
		r.Header.Set("User-Agent", ua)
		if IsLinkPreview(r) {
			t.Errorf("%s: %q should count as a click", name, ua)
		}
	}

	chrome := people["chrome"]
	head := httptest.NewRequest("HEAD", "/abc123", nil)
	head.Header.Set("User-Agent", chrome)
	if !IsLinkPreview(head) {
		t.Error("HEAD requests should not count")
	}
	prefetch := httptest.NewRequest("GET", "/abc123", nil)
	prefetch.Header.Set("User-Agent", chrome)
	prefetch.Header.Set("Sec-Purpose", "prefetch")
	if !IsLinkPreview(prefetch) {
		t.Error("prefetches should not count")
	}
}
