package main

import (
	"errors"
	"fmt"
	"strconv"

	"github.com/binit2-1/punyurl/apps/api/internal/config"
	"github.com/golang-migrate/migrate/v4"
	_ "github.com/golang-migrate/migrate/v4/database/postgres"
	_ "github.com/golang-migrate/migrate/v4/source/file"
)

func runMigrationCommand(args []string) error {
	if len(args) == 0 {
		return fmt.Errorf("usage: migrate <up|down|new> [name]")
	}

	switch args[0] {
	case "new":
		if len(args) != 2 {
			return fmt.Errorf("usage: migrate new <migration_name>")
		}

		return createMigration(args[1])

	case "up", "down":
		cfg := config.MustLoad()

		m, err := migrate.New("file://migrations", cfg.DbUrl)
		if err != nil {
			return fmt.Errorf("migration.New: %w", err)
		}
		defer m.Close()

		var migrationErr error

		switch args[0] {
		case "up":
			migrationErr = m.Up()
		case "down":
			migrationErr = m.Steps(-1)
		}

		if errors.Is(migrationErr, migrate.ErrNoChange) {
			return nil
		}

		return migrationErr

	case "force":
		if len(args) != 2 {
			return fmt.Errorf("usage: migrate force <version>")
		}

		version, err := strconv.Atoi(args[1])
		if err != nil {
			return fmt.Errorf("invalid migration version: %w", err)
		}

		cfg := config.MustLoad()

		m, err := migrate.New("file://migrations", cfg.DbUrl)
		if err != nil {
			return fmt.Errorf("migration.New: %w", err)
		}
		defer m.Close()

		return m.Force(version)

	default:
		return fmt.Errorf("unknown command: %s", args[0])
	}
}
