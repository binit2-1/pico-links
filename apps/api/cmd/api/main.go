package main

import (
	"fmt"
	"log"
	"net/http"
	"time"

	"github.com/binit2-1/punyurl/apps/api/internal/config"
	"github.com/binit2-1/punyurl/apps/api/internal/handlers"
)

func main() {

	cfg := config.MustLoad()

	mux := http.NewServeMux()

	fmt.Printf("Server running at %s", cfg.Port)

	mux.HandleFunc("GET /api/v1/healthz", handlers.Health)

	srv := http.Server{
		Addr:         ":" + cfg.Port,
		Handler:      mux,
		ReadTimeout:  time.Second * 10,
		WriteTimeout: time.Second * 30,
		IdleTimeout:  time.Second * 60,
	}

	if err := srv.ListenAndServe(); err != nil {
		log.Fatalf("server failed: %v", err)
	}

}
