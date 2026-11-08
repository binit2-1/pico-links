package main

import (
	"log"
	"os"
)

func main() {
	if err := runMigrationCommand(os.Args[1:]); err != nil {
		log.Fatal(err)
	}
}
