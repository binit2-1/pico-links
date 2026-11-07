package services

import (
	"net/mail"
	"net/url"
	"strings"
	"unicode/utf8"
)

func ValidateUrl(originalUrl string) bool {
	if originalUrl == "" {
		return false
	}

	u, err := url.ParseRequestURI(originalUrl)
	if err != nil {
		return false
	}

	return (u.Scheme == "http" || u.Scheme == "https") && u.Hostname() != ""
}


const MaxLinkNameLength = 80

func NormalizeLinkName(name *string) (normalized *string, ok bool) {
	if name == nil {
		return nil, true
	}
	trimmed := strings.TrimSpace(*name)
	if trimmed == "" {
		return nil, true
	}
	if utf8.RuneCountInString(trimmed) > MaxLinkNameLength {
		return nil, false
	}
	return &trimmed, true
}

func ValidateRegister(username, email, password string) bool {

	//email validation
	if len(email) < 3 || len(email) > 254 {
		return false
	}

	addr, err := mail.ParseAddress(email)
	if err != nil {
		return false
	}

	//TODO: username and password validation

	return addr.Address == email

}

func ValidateLogin(email, password string) bool {
	email = strings.ToLower(strings.TrimSpace(email))
	if len(email) == 0 {
		return false
	}

	if len(password) == 0 {
		return false
	}

	return true

}
