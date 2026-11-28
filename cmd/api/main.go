package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/dreamsofcode-io/testcontainers/database"
	"github.com/dreamsofcode-io/testcontainers/repository"
	"github.com/jackc/pgx/v5/pgconn"
)

func main() {
	if err := run(); err != nil {
		log.Fatal(err)
	}
}

func run() error {
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		return errors.New("DATABASE_URL is required")
	}

	addr := os.Getenv("ADDR")
	if addr == "" {
		addr = "127.0.0.1:8080"
	}

	webDir := os.Getenv("WEB_DIR")
	if webDir == "" {
		webDir = "web/dist"
	}
	assets := os.DirFS(webDir)
	if _, err := fs.Stat(assets, "index.html"); err != nil {
		return err
	}

	db, err := database.Connect(dsn)
	if err != nil {
		return err
	}
	defer db.Close()

	// The repository tests run from repository/. The server runs from the repo root.
	if _, exists := os.LookupEnv("MIGRATIONS_PATH"); !exists {
		if err := os.Setenv("MIGRATIONS_PATH", "file://repository/migrations"); err != nil {
			return err
		}
	}
	migrations, err := database.Migrate(dsn)
	if err != nil {
		return err
	}
	if sourceErr, databaseErr := migrations.Close(); sourceErr != nil || databaseErr != nil {
		return errors.Join(sourceErr, databaseErr)
	}

	server := &http.Server{
		Addr:              addr,
		Handler:           routes(db, assets),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      10 * time.Second,
	}
	log.Printf("Serving Spellbook at http://%s", addr)
	return server.ListenAndServe()
}

func routes(db *sql.DB, assets fs.FS) http.Handler {
	spells := repository.New(db)
	mux := http.NewServeMux()
	mux.HandleFunc("GET /readyz", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), time.Second)
		defer cancel()
		if err := db.PingContext(ctx); err != nil {
			http.Error(w, "Database unavailable", http.StatusServiceUnavailable)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	})
	mux.HandleFunc("GET /api/spells", func(w http.ResponseWriter, r *http.Request) {
		list, err := spells.FindAll(r.Context())
		if err != nil {
			log.Printf("list spells: %v", err)
			writeError(w, http.StatusInternalServerError, "Could not load spells.")
			return
		}
		if list == nil {
			list = []repository.Spell{}
		}
		writeJSON(w, http.StatusOK, list)
	})
	mux.HandleFunc("POST /api/spells", func(w http.ResponseWriter, r *http.Request) {
		data, err := decodeSpell(http.MaxBytesReader(w, r.Body, 4096))
		if err != nil {
			writeError(w, http.StatusBadRequest, err.Error())
			return
		}
		spell, err := spells.Create(r.Context(), data)
		var pgErr *pgconn.PgError
		switch {
		case errors.As(err, &pgErr) && pgErr.Code == "23505":
			writeError(w, http.StatusConflict, "A spell with that name already exists.")
		case err != nil:
			log.Printf("create spell: %v", err)
			writeError(w, http.StatusInternalServerError, "Could not save the spell.")
		default:
			writeJSON(w, http.StatusCreated, spell)
		}
	})
	mux.Handle("GET /api/", http.NotFoundHandler())
	mux.Handle("GET /", http.FileServer(http.FS(assets)))
	return mux
}

func decodeSpell(body io.Reader) (repository.CreateData, error) {
	const maxStat = 2147483647 // PostgreSQL integer maximum.
	var input struct {
		Name   string `json:"name"`
		Damage *int   `json:"damage"`
		Mana   *int   `json:"mana"`
	}
	decoder := json.NewDecoder(body)
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&input); err != nil || decoder.Decode(new(json.RawMessage)) != io.EOF {
		return repository.CreateData{}, errors.New("Enter a valid spell.")
	}

	name := strings.TrimSpace(input.Name)
	if name == "" || strings.ContainsRune(name, 0) {
		return repository.CreateData{}, errors.New("Enter a valid spell name.")
	}
	if input.Damage == nil || input.Mana == nil || *input.Damage < 0 || *input.Damage > maxStat ||
		*input.Mana < 0 || *input.Mana > maxStat {
		return repository.CreateData{}, errors.New("Damage and mana must be whole numbers between 0 and 2147483647.")
	}
	return repository.CreateData{Name: name, Damage: *input.Damage, Mana: uint(*input.Mana)}, nil
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(value); err != nil {
		log.Printf("write response: %v", err)
	}
}
