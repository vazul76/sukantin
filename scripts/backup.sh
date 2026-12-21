#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

if ! command -v docker >/dev/null 2>&1; then
  echo "ERROR: Docker belum terpasang." >&2
  exit 1
fi
if docker compose version >/dev/null 2>&1; then
  COMPOSE=(docker compose)
elif command -v docker-compose >/dev/null 2>&1; then
  COMPOSE=(docker-compose)
else
  echo "ERROR: Docker Compose tidak ditemukan." >&2
  exit 1
fi

if [ ! -f .env ]; then
  echo "ERROR: File .env belum ada. Jalankan ./scripts/deploy.sh dulu." >&2
  exit 1
fi

if ! "${COMPOSE[@]}" exec -T -u nextjs app true >/dev/null 2>&1; then
  echo "ERROR: Container app tidak berjalan. Jalankan ./scripts/deploy.sh terlebih dahulu." >&2
  exit 1
fi

BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
mkdir -p "$BACKUP_DIR"

STAMP="$(date +%Y%m%d-%H%M%S)"
OUT="$BACKUP_DIR/sukantin-$STAMP.tar.gz"
TMP="$OUT.tmp"

cleanup() {
  rm -f "$TMP"
}
trap cleanup EXIT

echo "Membuat backup database (SQLite online backup) + folder uploads..."
"${COMPOSE[@]}" exec -T -u nextjs app sh /app/scripts/backup-in-container.sh > "$TMP"
mv "$TMP" "$OUT"
chmod 600 "$OUT"
trap - EXIT

SIZE="$(du -h "$OUT" | cut -f1)"
echo "Backup tersimpan: $OUT ($SIZE)"

if [ "$KEEP_DAYS" -gt 0 ] 2>/dev/null; then
  find "$BACKUP_DIR" -maxdepth 1 -type f -name 'sukantin-*.tar.gz' -mtime +"$KEEP_DAYS" -delete 2>/dev/null || true
  echo "Backup lebih tua dari ${KEEP_DAYS} hari di folder $BACKUP_DIR akan dibersihkan otomatis."
fi

echo "Salin file backup ini ke lokasi lain (di luar server) secara berkala agar aman."
