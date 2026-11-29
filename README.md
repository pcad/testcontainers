# Testcontainers Go and browser testing

The Go packages at the repo root exercise PostgreSQL, Redis, and Kafka. Spellbook adds a TypeScript frontend in `web/` and a Go HTTP server in `cmd/api/`. The server serves the built frontend and the spell API on the same origin.

## Run the browser test locally

With Docker running and Node.js 24 installed, run these from the repo root:

```sh
npm --prefix web ci
npm --prefix web exec -- playwright install chromium
npm --prefix web run test:e2e
```

The test command builds the app image, starts a fresh PostgreSQL 16 instance, and runs Playwright against the app container. The API runs the existing migrations during startup. Playwright waits for the readiness endpoint, creates a spell in Chromium, reloads the page, and checks that the spell and its stats are still present. The command removes the test containers and database volume at the end. Set `E2E_IMAGE` to test an image already available in your local Docker engine.

Use `npm --prefix web run test:e2e -- --headed` to watch Chromium. If port 4173 is busy, prefix the command with `E2E_PORT=4174`. The HTML report is written to `web/playwright-report/`.

With Java installed, run `npm --prefix web run report:e2e` after the browser tests to generate a standalone Allure report at `web/allure-report/index.html`.
Each completed browser test includes a screenshot in its Allure attachments.

## Open the app yourself

From the repo root, with Go and frontend dependencies installed:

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

The `build-frontend` job builds the frontend once and uploads `web/dist/` as the `spellbook-frontend` artifact. The `build` matrix combines that artifact with the Go API and migrations on native Linux amd64 and arm64 runners. Once both image builds succeed, three test suites can run in parallel:

- `unit` runs the API validation unit tests.
- `integration` runs the existing Go integration suite with Redis, PostgreSQL, and Kafka.
- `browser-e2e` runs Playwright against each saved image on its matching architecture. The workflow run's **Summary** shows the test counts, test time, failed test names, and a link to each available Allure report. To view the full report, unzip the download and open `index.html`. If setup fails before Playwright writes results, see the job logs.

### Publish a release image

Tag the commit you want to release and push the tag to your fork:

```sh
git tag v0.1.1
git push fork refs/tags/v0.1.1
```

After the unit, integration, and both browser jobs pass, the `publish` job pushes the tested images under `v0.1.1-amd64` and `v0.1.1-arm64`, then publishes an image index as `ghcr.io/<owner>/testcontainers:v0.1.1`. Docker selects the image for your platform automatically. The release job summary includes a pull command pinned to the index digest, which preserves the exact two tested images even if the version tag is later reassigned.

### Publish a private npm package

On `pcad/testcontainers`, the same release tag also triggers `publish-npm` after the tests pass. It downloads the same `spellbook-frontend` artifact that went into both tested images and publishes it as `@pcad/spellbook-web` to GitHub Packages. The Git tag sets the npm version. Stable releases update the `latest` npm dist-tag, and prereleases update `next`.

To install it in another project, add this scope and token mapping to that project's `.npmrc`:

```ini
@pcad:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
```

With `NODE_AUTH_TOKEN` set to a GitHub classic personal access token with `read:packages` and access to the private package, run `npm install @pcad/spellbook-web@0.1.1`. The installed package contains static frontend assets that expect the Spellbook API on the same origin.
