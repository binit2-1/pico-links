package handlers

import (
	"net/http/httptest"
	"testing"
)

func TestParsePeriod(t *testing.T) {
	cases := []struct {
		query  string
		ok     bool
		rng    string
		offset int
		tz     string
	}{
		{"", true, "7d", 0, "UTC"},
		{"range=24h&offset=3&tz=Asia/Kolkata", true, "24h", 3, "Asia/Kolkata"},
		{"range=90d&offset=52", true, "90d", 52, "UTC"},
		{"range=1y", false, "", 0, ""},
		{"offset=53", false, "", 0, ""},
		{"offset=-1", false, "", 0, ""},
		{"offset=abc", false, "", 0, ""},
		{"tz=Local", false, "", 0, ""},
		{"tz=Mars/Base", false, "", 0, ""},
	}
	for _, c := range cases {
		p, msg := parsePeriod(httptest.NewRequest("GET", "/api/v1/stats/overview?"+c.query, nil))
		if (msg == "") != c.ok {
			t.Errorf("%q: ok = %v, want %v (msg %q)", c.query, msg == "", c.ok, msg)
			continue
		}
		if !c.ok {
			continue
		}
		if p.rangeName != c.rng || p.offset != c.offset || p.tz != c.tz || p.loc == nil {
			t.Errorf("%q: got range %q offset %d tz %q", c.query, p.rangeName, p.offset, p.tz)
		}
	}
}
