package services

import "net/url"

func Validate(originalUrl string) bool {
	if originalUrl == "" {
		return false
	}

	u, err := url.ParseRequestURI(originalUrl)
	if err != nil {
		return false
	}

	return (u.Scheme == "http" || u.Scheme == "https") && u.Hostname() != ""
}
