#!/usr/bin/env bash
# Dump the Supabase database to a dated file.
# SUPABASE_DB_URL: Supabase dashboard > Project Settings > Database > Connection string (URI).
set -euo pipefail
: "${SUPABASE_DB_URL:?Set SUPABASE_DB_URL}"
OUT="backups/dudu7-$(date +%Y%m%d-%H%M).sql"
mkdir -p backups
pg_dump "$SUPABASE_DB_URL" --schema=public --no-owner --no-privileges -f "$OUT"
echo "Saved $OUT"
