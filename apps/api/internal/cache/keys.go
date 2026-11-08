package cache

// Layout: picolinks:<kind>:<id>
//
//	picolinks:link:<code>                  cached original URL
//	picolinks:clicks:<code>                cached click counter
//	picolinks:ratelimit:<name>:<caller>    rate limit state (redis_rate stores it as "rate:" + this key)
//	picolinks:stats:<owner>:<code>:<range>:<tz>  cached stats response (short TTL)
const keyPrefix = "picolinks:"

// legacyKeyPrefix is the prefix used before the app was renamed from Puny URL.
// Click counters can hold clicks that never reached Postgres, so they are carried
// over to the new prefix the first time they are read or incremented (see
// links.go). Cached URLs and rate-limit state are disposable and simply refill.
// Once no "punyurl:clicks:*" keys remain in any Redis, this can be deleted.
const legacyKeyPrefix = "punyurl:"

func linkKey(code string) string {
	return keyPrefix + "link:" + code
}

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
func statsKey(owner, code, rng, tz string) string {
	return keyPrefix + "stats:" + owner + ":" + code + ":" + rng + ":" + tz
}
