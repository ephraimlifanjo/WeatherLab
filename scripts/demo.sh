#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
dc=(docker compose -f docker-compose.p05.yml)
umask 077
if [[ ! -s .env ]]; then
  docker run --rm -i node:22-bookworm-slim node - < scripts/keys.js >.env.tmp
  mv .env.tmp .env
fi
"${dc[@]}" build app
"${dc[@]}" up --no-build --wait -d app
"${dc[@]}" exec -T app npm test
"${dc[@]}" exec -T app npm run load:demo -- --days="${1:-1}"
"${dc[@]}" exec -T app npm run benchmark
"${dc[@]}" exec -T app npm run check:api
"${dc[@]}" --profile simulate up -d --no-deps simulator
echo 'WeatherLab   http://localhost:3000'
