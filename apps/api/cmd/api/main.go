package main

import (
	"fmt"
	"log"
	"net/http"
	"time"

	"github.com/binit2-1/punyurl/apps/api/internal/config"
	"github.com/binit2-1/punyurl/apps/api/internal/db"
	"github.com/binit2-1/punyurl/apps/api/internal/handlers"
)

func main() {

	cfg := config.MustLoad()
	_, err := db.Connect(cfg.DbUrl)
	if err != nil {
		log.Fatalf("main.db.Connect: %v", err)
	}
	fmt.Println("Database Connected")

	mux := http.NewServeMux()

	mux.HandleFunc("GET /api/v1/healthz", handlers.Health)

	srv := http.Server{
		Addr:         ":" + cfg.Port,
		Handler:      mux,
		ReadTimeout:  time.Second * 10,
		WriteTimeout: time.Second * 30,
		IdleTimeout:  time.Second * 60,
	}

	fmt.Printf("Server running at %s", cfg.Port)

	if err := srv.ListenAndServe(); err != nil {
		log.Fatalf("server failed: %v", err)
	}

}
