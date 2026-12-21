#!/bin/sh
set -eu

# Dijalankan di dalam container app oleh scripts/backup.sh.
DATA_DIR="${DATA_DIR:-/data}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

node /app/scripts/backup-db.cjs "$DATA_DIR/sukantin.db" "$TMP/sukantin.db"

if [ -d "$DATA_DIR/uploads" ]; then
  cp -a "$DATA_DIR/uploads" "$TMP/uploads"
fi

tar -czf - -C "$TMP" .
