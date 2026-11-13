#!/bin/sh
# One command for the local stack: API daemon + Expo on 8082.
# The API boots into ./api.log; cold Turso startup can take ~20-120s.
set -e
cd "$(dirname "$0")/.."

sh scripts/free-port.sh 8787 apps/api
sh scripts/free-port.sh 8082 apps/app

(bun run dev > api.log 2>&1 &)

i=0
while ! curl -s -f -o /dev/null http://localhost:8787/health; do
  i=$((i + 1))
  if [ "$i" -ge 120 ]; then
    echo "dev-app: API did not become healthy within 120s. Last log lines:" >&2
    tail -n 30 api.log >&2
    exit 1
  fi
  if [ $((i % 5)) -eq 0 ]; then
    echo "dev-app: still waiting for the API on :8787 (~${i}s)…"
  fi
  sleep 1
done

echo "dev-app: API healthy on :8787 — starting the app (Ctrl-C stops Metro; the API keeps running)"
exec bun run --cwd apps/app start --lan --port 8082
