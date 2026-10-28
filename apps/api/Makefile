.PHONY: build run migrate-up migrate-down migrate-new

build: 
	@go build -o bin/main ./cmd/api

run: 
	@air

migrate-up: 
	@go run ./cmd/migrate up

migrate-down: 
	@go run ./cmd/migrate down

migrate-new:
	@test -n "$(name)" || (echo "Usage: make migrate-new name=create_users_table"; exit 1)
	@go run ./cmd/migrate new "$(name)"