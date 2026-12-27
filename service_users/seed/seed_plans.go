package main

import (
	"fmt"
	"log"
	"os"

	"github.com/joho/godotenv"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"

	"service_users.resultspro.ng/services"
)

func main() {
	godotenv.Load("../.env")
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		dsn = "root:root@tcp(127.0.0.1:8889)/resultspro_users?charset=utf8mb4&parseTime=True&loc=Local"
	}

	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{})
	if err != nil {
		log.Fatal(err)
	}

	inserted, err := services.SeedCanonicalPlans(db, true)
	if err != nil {
		log.Fatalf("Failed to seed plans: %v", err)
	}
	fmt.Printf("Seeded %d canonical plans successfully!\n", inserted)
}
