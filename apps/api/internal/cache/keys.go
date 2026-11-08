package cache

import "fmt"

// Layout: picolinks:<kind>:<id>
//
//	picolinks:link:<code>                  cached original URL
//	picolinks:ratelimit:<name>:<caller>    rate limit state (redis_rate stores it as "rate:" + this key)
//	picolinks:stats:<owner>:<code>:v<n>:<period>:<tz>  cached stats response (short TTL)
//	picolinks:statsver:<code>              bumped on every human click; part of the stats key
const keyPrefix = "picolinks:"

// legacyKeyPrefix is the prefix used before the app was renamed from Puny URL. Its keys
// are only deleted now, alongside the removed click counter (see LinkCache.Delete).
const legacyKeyPrefix = "punyurl:"

func linkKey(code string) string {
	return keyPrefix + "link:" + code
}

// clickKey is the removed Redis click counter; kept so Delete can clear leftovers.
func clickKey(code string) string {
	return keyPrefix + "clicks:" + code
}

func legacyLinkKey(code string) string {
	return legacyKeyPrefix + "link:" + code
}

func legacyClickKey(code string) string {
	return legacyKeyPrefix + "clicks:" + code
}

func rateLimitKey(name, id string) string {
	return keyPrefix + "ratelimit:" + name + ":" + id
}

// owner is "u:<user id>" or "a:<anonymous id>" so a cached response is only ever
// served to the owner it was built for.
func statsKey(owner, code string, version int64, period, tz string) string {
	return fmt.Sprintf("%sstats:%s:%s:v%d:%s:%s", keyPrefix, owner, code, version, period, tz)
}

func statsVersionKey(code string) string {
	return keyPrefix + "statsver:" + code
}
