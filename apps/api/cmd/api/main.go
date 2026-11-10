package main

import (
	"log/slog"
	"net/http"
	"os"
	"time"

	"github.com/go-redis/redis_rate/v10"

	"github.com/binit2-1/pico-links/apps/api/internal/cache"
	"github.com/binit2-1/pico-links/apps/api/internal/config"
	"github.com/binit2-1/pico-links/apps/api/internal/db"
	"github.com/binit2-1/pico-links/apps/api/internal/handlers"
	"github.com/binit2-1/pico-links/apps/api/internal/logger"
	"github.com/binit2-1/pico-links/apps/api/internal/middleware"
	"github.com/binit2-1/pico-links/apps/api/internal/repository"
	"github.com/binit2-1/pico-links/apps/api/internal/services"
)

func main() {

	cfg := config.MustLoad()

	logger := logger.New(cfg.Env)
	middleware.ClientIPHeader = cfg.ClientIPHeader
	slog.SetDefault(logger)

	//psql
	db, err := db.Connect(cfg.DbUrl)
	if err != nil {
		logger.Error("database connection failed", "err", err)
		os.Exit(1)
	}
	logger.Info("database connected")

	//redis
	client, err := cache.ConnectCache(cfg.RedisUrl)
	if err != nil {
		logger.Error("cache connection failed", "err", err)
		os.Exit(1)
	}
	logger.Info("cache connected")

	linkRepo := repository.NewLinkRepo(db)
	userRepo := repository.NewUserRepo(db)
	sessionRepo := repository.NewSessionRepo(db)
	middleware.SessionActive = sessionRepo.Active
	statsRepo := repository.NewStatsRepo(db)

	//caches
	linkCache := cache.NewLinkCache(client)
	statsCache := cache.NewStatsCache(client)
	shortenLimiter := cache.NewRateLimiter(client, redis_rate.PerMinute(10), "shorten")
	loginLimiter := cache.NewRateLimiter(client, redis_rate.PerMinute(5), "login")
	registerLimiter := cache.NewRateLimiter(client, redis_rate.PerHour(5), "register")

	// the JWT secret keys the daily visitor hash; it never leaves the server
	clicks := services.NewClickRecorder(statsRepo, cfg.JwtSecret, statsCache.Bump, logger)

	lh := handlers.NewLinksHandler(linkRepo, linkCache, clicks, logger)
	a := handlers.NewAuthHandler(userRepo, sessionRepo, linkRepo, logger)
	s := handlers.NewStatsHandler(linkRepo, statsRepo, statsCache, logger)

	mux := http.NewServeMux()

	handler := middleware.WithRequestID(middleware.Logging(logger)(middleware.CORS(mux)))

	//health
	mux.HandleFunc("GET /api/v1/healthz", handlers.Health)
	mux.HandleFunc("GET /api/v1/ping", handlers.Ping)

	//auth
	mux.HandleFunc("POST /api/v1/auth/register", middleware.RateLimit(registerLimiter, a.RegisterUser))
	mux.HandleFunc("POST /api/v1/auth/login", middleware.RateLimit(loginLimiter, a.LoginUser))
	mux.HandleFunc("POST /api/v1/auth/refresh", a.RefreshToken)
	mux.HandleFunc("POST /api/v1/auth/logout", middleware.Protect(a.LogoutUser))

	//protected routes
	mux.HandleFunc("GET /api/v1/auth/me", middleware.Protect(a.GetMe))
	mux.HandleFunc("GET /api/v1/stats", middleware.Protect(s.Stats))

	//links (users and guests)
	mux.HandleFunc("GET /api/v1/links", middleware.ResolveOwner(lh.GetAllLinks))
	mux.HandleFunc("POST /api/v1/links/shorten", middleware.ResolveOwner(middleware.RateLimit(shortenLimiter, lh.ShortenLink)))
	mux.HandleFunc("DELETE /api/v1/links", middleware.ResolveOwner(lh.DeleteLinks))
	mux.HandleFunc("PATCH /api/v1/links/{code}", middleware.ResolveOwner(lh.RenameLink))
	mux.HandleFunc("GET /api/v1/links/{code}/stats", middleware.ResolveOwner(s.LinkStats))
	mux.HandleFunc("GET /api/v1/stats/overview", middleware.ResolveOwner(s.Overview))
	mux.HandleFunc("GET /{code}", lh.RedirectLink)

	srv := http.Server{
		Addr:         ":" + cfg.Port,
		Handler:      handler,
		ReadTimeout:  time.Second * 10,
		WriteTimeout: time.Second * 30,
		IdleTimeout:  time.Second * 60,
	}

	logger.Info("server starting", "port", cfg.Port, "env", cfg.Env)

	if err := srv.ListenAndServe(); err != nil {
		logger.Error("server failed", "err", err)
		os.Exit(1)
	}

}
