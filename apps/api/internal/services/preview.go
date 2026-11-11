package services

import (
	"net/http"
	"regexp"
	"strings"

	"github.com/mileusna/useragent"
)

// Link-preview fetchers (chat apps unfurling a pasted link, social cards, search
// crawlers) and scripted HTTP clients. iMessage sends a Safari UA that also contains
// "facebookexternalhit ... Twitterbot", so it matches too.
//
// Match the fetchers' own names (LinkedInBot, Discordbot, Pinterestbot, Slackbot),
// never a bare app name: in-app browsers tag real clicks with "[LinkedInApp]",
// "[Pinterest/iOS]", "Discord/..." and so on.
var previewAgents = regexp.MustCompile(`(?i)bot\b|bot/|crawl|spider|slurp|preview|facebookexternalhit|facebot|whatsapp|telegram|slack-imgproxy|skypeuripreview|embedly|iframely|vkshare|tumblr|bitly|mastodon/|bluesky|cardyb|kakaotalk-scrap|google-pagerenderer|googleother|headlesschrome|python-requests|python-urllib|aiohttp|curl/|wget/|go-http-client|okhttp|axios/|node-fetch|undici|libwww-perl|java/|httpclient`)

// IsLinkPreview reports whether a request to a short link comes from something other
// than a person following it: a preview bot, a crawler, a script, a HEAD probe, or a
// browser prefetch. These still get the redirect, so link cards keep working, but
// they must not count as clicks.
func IsLinkPreview(r *http.Request) bool {
	if r.Method == http.MethodHead {
		return true
	}
	if strings.Contains(strings.ToLower(r.Header.Get("Sec-Purpose")+r.Header.Get("Purpose")+r.Header.Get("X-Moz")), "prefetch") {
		return true
	}
	ua := r.UserAgent()
	if ua == "" || previewAgents.MatchString(ua) {
		return true
	}
	return useragent.Parse(ua).Bot
}
