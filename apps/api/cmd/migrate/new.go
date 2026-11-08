package main

import (
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
)

const migrationsDir = "migrations"

var validMigrationName = regexp.MustCompile(`^[a-z0-9]+(?:_[a-z0-9]+)*$`)

func createMigration(name string) error {
	name = strings.ToLower(strings.TrimSpace(name))

	if !validMigrationName.MatchString(name) {
		return fmt.Errorf("invalid migration name: use lowercase letters, numbers and underscores")
	}

	entries, err := os.ReadDir(migrationsDir)
	if err != nil {
		return fmt.Errorf("read migrations directory: %w", err)
	}

	var lastVersion uint64

	for _, entry := range entries {
		if entry.IsDir() || !strings.HasSuffix(entry.Name(), ".up.sql") {
			continue
		}

		parts := strings.SplitN(entry.Name(), "_", 2)
		if len(parts) != 2 {
			continue
		}

		version, err := strconv.ParseUint(parts[0], 10, 64)
		if err != nil {
			continue
		}

		if version > lastVersion {
			lastVersion = version
		}
	}

	if lastVersion == ^uint64(0) {
		return fmt.Errorf("migration version limit reached")
	}

	version := lastVersion + 1
	prefix := fmt.Sprintf("%06d_%s", version, name)

	upFile := filepath.Join(migrationsDir, prefix+".up.sql")
	downFile := filepath.Join(migrationsDir, prefix+".down.sql")

	for _, path := range []string{upFile, downFile} {
		file, err := os.OpenFile(path, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0644)
		if err != nil {
			return fmt.Errorf("create %s: %w", path, err)
		}

		if err := file.Close(); err != nil {
			return fmt.Errorf("close %s: %w", path, err)
		}
	}

	fmt.Printf("Created:\n%s\n%s\n", upFile, downFile)
	return nil
}
