#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mode="${1:-all}"
main_was_running=0
if [[ -n "$(docker compose ps -q)" ]]; then
  main_was_running=1
fi
cleanup() {
  result=$?
  trap - EXIT
  cleanup_result=0
  if [[ "$result" != 0 ]]; then
    docker compose logs --tail=100 || true
  fi
  docker compose down --volumes || cleanup_result=1
  if [[ "$main_was_running" == 1 ]]; then
    unset COMPOSE_PROJECT_NAME
    docker compose up --wait -d || cleanup_result=1
  fi
  if [[ "$result" == 0 ]]; then result="$cleanup_result"; fi
  exit "$result"
}
trap cleanup EXIT
export COMPOSE_PROJECT_NAME="ci-lab-test-$(date +%s)-$$"
if [[ "$main_was_running" == 1 ]]; then
  env -u COMPOSE_PROJECT_NAME docker compose down
fi
printf 'Isolated Compose project: %s\n' "$COMPOSE_PROJECT_NAME"
docker compose up --build --wait -d
case "$mode" in
  account)
    npm test --prefix account
    npm run test:e2e --prefix account
    ;;
  auth)
    npm test --prefix auth
    npm run test:e2e --prefix auth
    ;;
  transaction)
    npm test --prefix transaction
    npm run test:e2e --prefix transaction
    ;;
  integration)
    node --test scripts/integration-auth.mjs
    node --test scripts/integration.mjs
    node --test scripts/integration-auth-recovery.mjs
    node --test scripts/recovery.mjs
    ;;
  all)
    npm test --prefix account
    npm run test:e2e --prefix account
    npm test --prefix auth
    npm run test:e2e --prefix auth
    npm test --prefix transaction
    npm run test:e2e --prefix transaction
    node --test scripts/integration-auth.mjs
    node --test scripts/integration.mjs
    node --test scripts/integration-auth-recovery.mjs
    node --test scripts/recovery.mjs
    ;;
  *)
    printf 'Unknown test mode: %s\n' "$mode" >&2
    exit 2
    ;;
esac
