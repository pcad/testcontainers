#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../.."
repo_root=$PWD
work_dir=$(mktemp -d)
project="spellbook-e2e-${work_dir##*.}"
export COMPOSE_PROJECT_NAME
COMPOSE_PROJECT_NAME=$(printf '%s' "$project" | tr '[:upper:]' '[:lower:]')
export COMPOSE_FILE="$repo_root/web/e2e/compose.yml:$repo_root/web/e2e/app.compose.yml"
export E2E_PORT="${E2E_PORT:-4173}"
database_started=false

cleanup() {
  local status=$?
  local cleanup_status=0
  if "$database_started"; then
    if [[ "$status" -ne 0 ]]; then
      docker compose logs --no-color || true
    fi
    docker compose down --volumes || cleanup_status=$?
  fi
  rmdir "$work_dir"
  if [[ "$status" -ne 0 ]]; then
    exit "$status"
  fi
  exit "$cleanup_status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

if [[ -z "${E2E_IMAGE:-}" ]]; then
  export E2E_IMAGE=spellbook:e2e-local
  docker build --tag "$E2E_IMAGE" .
else
  docker image inspect "$E2E_IMAGE" >/dev/null
fi

database_started=true
docker compose up -d --wait --wait-timeout 60 postgres

cd web
npm exec -- playwright test "$@"
