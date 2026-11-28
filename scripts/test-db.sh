#!/usr/bin/env bash
# Start a throwaway local PostgreSQL (16+) and run the database tests against it.
# Needs initdb/pg_ctl on PATH (e.g. brew install postgresql@16, or apt install postgresql).
set -euo pipefail
DATA="${TMPDIR:-/tmp}/dudu7-pg"
PORT="${PGPORT_TEST:-54329}"
if [ ! -f "$DATA/PG_VERSION" ]; then
  initdb -D "$DATA" -U postgres --auth=trust >/dev/null
fi
pg_ctl -D "$DATA" -o "-p $PORT -k $DATA" -l "$DATA/log" start >/dev/null || true
sleep 2
export TEST_DATABASE_URL="postgres://postgres@localhost:$PORT/postgres?host=$DATA"
npx vitest run tests/integration
pg_ctl -D "$DATA" stop >/dev/null
