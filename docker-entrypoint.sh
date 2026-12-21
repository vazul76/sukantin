#!/bin/sh
set -eu

# Container mulai sebagai root agar bisa memperbaiki kepemilikan volume ./data,
# lalu menjalankan aplikasi sebagai user non-root (nextjs).
if [ "$(id -u)" = "0" ]; then
  mkdir -p /data /data/uploads /data/backups
  chown -R nextjs:nextjs /data
  exec gosu nextjs "$@"
fi

exec "$@"
