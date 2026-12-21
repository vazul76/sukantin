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

if ! "${COMPOSE[@]}" exec -T -u nextjs app true >/dev/null 2>&1; then
  echo "ERROR: Container app tidak berjalan. Jalankan ./scripts/deploy.sh terlebih dahulu." >&2
  exit 1
fi

echo "Memperbarui password admin..."
"${COMPOSE[@]}" exec -T -u nextjs app node /app/scripts/set-admin-password.cjs "$@"
echo "Selesai. Silakan login ulang di /admin/login."
