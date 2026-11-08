.PHONY: build run seed migrate-up migrate-up-prod migrate-down migrate-new migrate-force

build: 
	@go build -o bin/main ./cmd/api

run: 
	@air

# realistic links and clicks for an existing local account (see cmd/seed); never in production
seed:
	@go run ./cmd/seed

migrate-up: 
	@go run ./cmd/migrate up

migrate-force:
	@test -n "$(version)" || (echo "Usage: make migrate-force version=1"; exit 1)
	@go run ./cmd/migrate force "$(version)"

migrate-up-prod:
	@test -n "$(PROD_DATABASE_URL)" || (echo "Usage: PROD_DATABASE_URL=<neon url> make migrate-up-prod"; exit 1)
	@DATABASE_URL="$(PROD_DATABASE_URL)" go run ./cmd/migrate up

migrate-down: 
	@go run ./cmd/migrate down

migrate-new:
	@test -n "$(name)" || (echo "Usage: make migrate-new name=create_users_table"; exit 1)
	@go run ./cmd/migrate new "$(name)"