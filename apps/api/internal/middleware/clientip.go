package middleware

import (
	"net"
	"net/http"
	"strings"
)

// ClientIPHeader is the header the hosting proxy puts the real client IP in
// (e.g. "True-Client-IP" on Render). Empty means no proxy: use RemoteAddr.
//
// Only set this when every request reaches the API through that proxy and the
// proxy overwrites the header. Otherwise clients can fake their IP with it.
var ClientIPHeader string

// ClientIP returns the IP of the caller, not of the proxy in front of the API.
func ClientIP(r *http.Request) string {
	if ClientIPHeader != "" {
		if ip := net.ParseIP(strings.TrimSpace(r.Header.Get(ClientIPHeader))); ip != nil {
			return ip.String()
		}
	}

	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}
