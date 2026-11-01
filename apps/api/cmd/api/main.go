package main

import (
	"fmt"
	"log"
	"net/http"
	"time"

	"github.com/binit2-1/punyurl/apps/api/internal/config"
	"github.com/binit2-1/punyurl/apps/api/internal/db"
	"github.com/binit2-1/punyurl/apps/api/internal/handlers"
	"github.com/binit2-1/punyurl/apps/api/internal/middleware"
)

func main() {

	cfg := config.MustLoad()
	db, err := db.Connect(cfg.DbUrl)
	if err != nil {
		log.Fatalf("main.db.Connect: %v", err)
	}
	fmt.Println("Database Connected")

	lh := handlers.NewLinksHandler(db)
	a := handlers.NewAuthHandler(db)

	mux := http.NewServeMux()

	handler := middleware.CORS(mux)

	//health
	mux.HandleFunc("GET /api/v1/healthz", handlers.Health)

	//auth
	mux.HandleFunc("POST /api/v1/auth/register", a.RegisterUser)
	mux.HandleFunc("POST /api/v1/auth/login", a.LoginUser)
	mux.HandleFunc("GET /api/v1/auth/refresh", a.RefreshToken)

	//protected routes
	mux.HandleFunc("GET /api/v1/auth/me", middleware.Protect(a.GetMe))

	//links
	mux.HandleFunc("POST /api/v1/links/shorten", lh.ShortenLink)
	mux.HandleFunc("GET /{code}", lh.RedirectLink)

	srv := http.Server{
		Addr:         ":" + cfg.Port,
		Handler:      handler,
		ReadTimeout:  time.Second * 10,
		WriteTimeout: time.Second * 30,
		IdleTimeout:  time.Second * 60,
	}

	fmt.Printf("Server running at %s", cfg.Port)

	if err := srv.ListenAndServe(); err != nil {
		log.Fatalf("server failed: %v", err)
	}

}
