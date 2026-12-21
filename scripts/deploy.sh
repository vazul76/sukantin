#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

if ! command -v docker >/dev/null 2>&1; then
  echo "ERROR: Docker belum terpasang. Ikuti langkah instalasi di DEPLOY.md." >&2
  exit 1
fi
if docker compose version >/dev/null 2>&1; then
  COMPOSE=(docker compose)
elif command -v docker-compose >/dev/null 2>&1; then
  COMPOSE=(docker-compose)
else
  echo "ERROR: Docker Compose tidak ditemukan. Pasang paket docker-compose-plugin." >&2
  exit 1
fi

if [ ! -f .env ]; then
  cp .env.example .env
  echo "File .env baru saja dibuat dari .env.example."
  echo "Silakan edit .env (DOMAIN, SESSION_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD) lalu jalankan ulang:"
  echo "  ./scripts/deploy.sh"
  exit 1
fi

env_val() {
  local key="$1"
  sed -n "s/^[[:space:]]*${key}[[:space:]]*=[[:space:]]*//p" .env \
    | tail -n 1 \
    | tr -d '\r' \
    | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//' \
          -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//"
}

DOMAIN_VAL="$(env_val DOMAIN)"
APP_URL_VAL="$(env_val APP_URL)"
SESSION_SECRET_VAL="$(env_val SESSION_SECRET)"
ADMIN_EMAIL_VAL="$(env_val ADMIN_EMAIL)"
ADMIN_PASSWORD_VAL="$(env_val ADMIN_PASSWORD)"

LAN_MODE=0
case "${1:-}" in
  --lan) LAN_MODE=1 ;;
  "") ;;
  *) echo "Pemakaian: ./scripts/deploy.sh [--lan]" >&2; exit 1 ;;
esac

if [ "$LAN_MODE" -eq 0 ]; then
  if [ -z "$DOMAIN_VAL" ] || [ "$DOMAIN_VAL" = "localhost" ]; then
    echo "ERROR: DOMAIN di .env masih kosong/localhost. Isi dengan domain publik yang mengarah ke IP server ini." >&2
    echo "       Contoh: DOMAIN=kantin.sekolah.id" >&2
    echo "       Untuk LAN langsung tanpa domain, pakai: ./scripts/deploy.sh --lan" >&2
    exit 1
  fi
else
  echo "==> Mode LAN: Caddy/HTTPS tidak dipakai; app hanya menerima port 5090."
fi

if [ -z "$SESSION_SECRET_VAL" ] || [ "$SESSION_SECRET_VAL" = "ganti-dengan-string-acak-panjang-minimal-32-karakter" ] || [ "${#SESSION_SECRET_VAL}" -lt 32 ]; then
  echo "ERROR: SESSION_SECRET di .env belum aman. Buat dengan: openssl rand -hex 32" >&2
  echo "       lalu tempel hasilnya ke baris SESSION_SECRET=... (minimal 32 karakter)." >&2
  exit 1
fi

if [ -z "$ADMIN_EMAIL_VAL" ]; then
  echo "ERROR: ADMIN_EMAIL di .env belum diisi." >&2
  exit 1
fi

if [ -z "$ADMIN_PASSWORD_VAL" ] || [ "$ADMIN_PASSWORD_VAL" = "admin123" ] || [ "${#ADMIN_PASSWORD_VAL}" -lt 8 ]; then
  echo "ERROR: ADMIN_PASSWORD di .env masih default/terlalu pendek. Gunakan minimal 8 karakter dan bukan admin123." >&2
  echo "       Password ini dipakai untuk membuat akun admin saat database pertama kali dibuat." >&2
  exit 1
fi

if [ "$LAN_MODE" -eq 0 ]; then
  if [ -n "$APP_URL_VAL" ] && [ "$APP_URL_VAL" != "https://${DOMAIN_VAL}" ]; then
    echo "PERINGATAN: APP_URL ($APP_URL_VAL) berbeda dari https://${DOMAIN_VAL}."
    echo "            Samakan APP_URL=https://${DOMAIN_VAL} di .env agar cookie admin dan tautan konsisten."
  fi
else
  if [ -z "$APP_URL_VAL" ] || [ "$APP_URL_VAL" = "http://localhost:5090" ]; then
    echo "PERINGATAN: APP_URL masih localhost. Untuk login/admin dari device lain, set APP_URL=http://IP-LAN-SERVER:5090."
    echo "            Cek IP server dengan: hostname -I"
  fi
  case "$APP_URL_VAL" in
    https://*) echo "PERINGATAN: Mode LAN memakai HTTP, tetapi APP_URL=https. Set APP_URL=http://IP-LAN-SERVER:5090 agar cookie admin tidak 'secure'." ;;
  esac
fi

mkdir -p data

if [ "$LAN_MODE" -eq 1 ]; then
  echo "==> Build image & menjalankan SUKAntin (mode LAN, port 5090)..."
  "${COMPOSE[@]}" up -d --build --remove-orphans app
else
  echo "==> Build image & menjalankan SUKAntin (app + Caddy HTTPS)..."
  "${COMPOSE[@]}" --profile proxy up -d --build --remove-orphans
fi

echo
echo "==> Status container:"
"${COMPOSE[@]}" ps

echo
if [ "$LAN_MODE" -eq 1 ]; then
  echo "Selesai. Buka:"
  echo "  Customer : ${APP_URL_VAL:-http://localhost:5090}"
  echo "  Admin    : ${APP_URL_VAL:-http://localhost:5090}/admin/login"
  echo "  Email    : ${ADMIN_EMAIL_VAL}"
  echo
  echo "Catatan:"
  echo "- Caddy/HTTPS tidak dipakai di mode LAN. Gunakan IP LAN server dan port 5090."
  echo "- Jika browser device lain tidak membuka, cek firewall host: izinkan 5090/tcp."
  echo "- Kamera scan mungkin perlu HTTPS; untuk mode LAN coba dulu tanpa kamera."
else
  echo "Selesai. Buka:"
  echo "  Customer : https://${DOMAIN_VAL}"
  echo "  Admin    : https://${DOMAIN_VAL}/admin"
  echo "  Email    : ${ADMIN_EMAIL_VAL}"
  echo
  echo "Catatan:"
  echo "- Pastikan DNS domain sudah mengarah ke IP server dan port 80/443 terbuka."
fi
echo
if [ "$LAN_MODE" -eq 1 ]; then
  echo "- Cek log bila halaman belum terbuka: ${COMPOSE[*]} logs -f app"
else
  echo "- Cek log bila halaman belum terbuka: ${COMPOSE[*]} logs -f caddy app"
fi
