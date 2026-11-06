package cache


// Layout: punyurl:<kind>:<id>
//
//	punyurl:link:<code>                  cached original URL
//	punyurl:clicks:<code>                cached click counter
//	punyurl:ratelimit:<name>:<caller>    rate limit state (redis_rate stores it as "rate:" + this key)
const keyPrefix = "punyurl:"

func linkKey(code string) string {
	return keyPrefix + "link:" + code
}

func clickKey(code string) string {
	return keyPrefix + "clicks:" + code
}

func rateLimitKey(name, id string) string {
	return keyPrefix + "ratelimit:" + name + ":" + id
}
