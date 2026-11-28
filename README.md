# Testcontainers Go and browser testing

The Go packages at the repo root exercise PostgreSQL, Redis, and Kafka. Spellbook adds a TypeScript frontend in `web/` and a Go HTTP server in `cmd/api/`. The server serves the built frontend and the spell API on the same origin.

## Run the browser test locally

With Docker running and Go and Node.js 24 installed, run these from the repo root:

```sh
npm --prefix web ci
npm --prefix web exec -- playwright install chromium
npm --prefix web run test:e2e
```

The test command builds the frontend and API, starts a fresh PostgreSQL 16 instance, and runs Playwright against the built app. The API runs the existing migrations during startup. Playwright waits for the readiness endpoint, creates a spell in Chromium, reloads the page, and checks that the spell and its stats are still present. The command removes the test database and its volume at the end.

Use `npm --prefix web run test:e2e -- --headed` to watch Chromium. If port 4173 is busy, prefix the command with `E2E_PORT=4174`. The HTML report is written to `web/playwright-report/`.

## Open the app yourself

From the repo root, after installing frontend dependencies:

```sh
npm --prefix web run build
docker compose -p spellbook-local -f web/e2e/compose.yml up -d --wait
db_endpoint=$(docker compose -p spellbook-local -f web/e2e/compose.yml port postgres 5432)
DATABASE_URL="postgres://spellbook:spellbook-test@$db_endpoint/spellbook?sslmode=disable" go run ./cmd/api
```

Open <http://127.0.0.1:8080>. When you're done, stop the server with Ctrl+C and remove the local test database:

```sh
docker compose -p spellbook-local -f web/e2e/compose.yml down --volumes
```

## GitHub Actions

The `build` job type-checks and builds the frontend, compiles the Go API, and uploads both as the `spellbook-app` artifact. Once the build succeeds, three test jobs can run in parallel:

- `unit` runs the API validation unit tests.
- `integration` runs the existing Go integration suite with Redis, PostgreSQL, and Kafka.
- `browser-e2e` downloads the built app and runs Playwright against it. It uploads the Playwright report on failure.
