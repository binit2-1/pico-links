package config

import (
	"os"

	"github.com/joho/godotenv"
)

type Config struct {
	Port           string
	Env            string
	DbUrl          string
	AppUrl         string
	JwtSecret      string
	RedisUrl       string
	ClientIPHeader string
}

func MustLoadDatabaseURL() string {
	godotenv.Load()

	dbUrl := os.Getenv("DATABASE_URL")
	if dbUrl == "" {
		panic("DATABASE_URL is required")
	}

	return dbUrl
}

func MustLoad() Config {
	godotenv.Load()

	port := os.Getenv("PORT")
	if port == "" {
		panic("PORT is required")
	}

	env := os.Getenv("ENV")
	if env == "" {
		panic("ENV is required")
	}

	dbUrl := os.Getenv("DATABASE_URL")
	if dbUrl == "" {
		panic("DATABASE_URL is required")
	}

	appUrl := os.Getenv("APP_URL")
	if appUrl == "" {
		panic("APP_URL is required")
	}

	jwtSecret := os.Getenv("JWT_SECRET")
	if jwtSecret == "" {
		panic("JWT_SECRET is required")
	}

	redisUrl := os.Getenv("REDIS_URL")
	if redisUrl == "" {
		panic("REDIS_URL is required")
	}

	clientIpHeader := os.Getenv("CLIENT_IP_HEADER")

	return Config{
		Port:           port,
		Env:            env,
		DbUrl:          dbUrl,
		AppUrl:         appUrl,
		JwtSecret:      jwtSecret,
		RedisUrl:       redisUrl,
		ClientIPHeader: clientIpHeader,
	}

}
