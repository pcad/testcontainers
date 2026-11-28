#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../.."
repo_root=$PWD
work_dir=$(mktemp -d)
project="spellbook-e2e-${work_dir##*.}"
project=$(printf '%s' "$project" | tr '[:upper:]' '[:lower:]')
compose=(docker compose -p "$project" -f "$repo_root/web/e2e/compose.yml")
database_started=false

cleanup() {
  local status=$?
  local cleanup_status=0
  if "$database_started"; then
    if [[ "$status" -ne 0 ]]; then
      "${compose[@]}" logs --no-color postgres || true
    fi
    "${compose[@]}" down --volumes || cleanup_status=$?
  fi
  rm -f "$work_dir/spellbook-api"
  rmdir "$work_dir"
  if [[ "$status" -ne 0 ]]; then
    exit "$status"
  fi
  exit "$cleanup_status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

npm --prefix web run build
go build -o "$work_dir/spellbook-api" ./cmd/api

database_started=true
"${compose[@]}" up -d --wait --wait-timeout 60
endpoint=$("${compose[@]}" port postgres 5432)
export DATABASE_URL="postgres://spellbook:spellbook-test@$endpoint/spellbook?sslmode=disable"
export MIGRATIONS_PATH="file://$repo_root/repository/migrations"
export WEB_DIR="$repo_root/web/dist"
export SPELLBOOK_API="$work_dir/spellbook-api"
export ADDR="127.0.0.1:${E2E_PORT:-4173}"

cd web
npm exec -- playwright test "$@"
