#!/usr/bin/env bash
# Rollback ke release sebelumnya, atau ke sha tertentu.
#   /srv/iklass/bin/rollback.sh            → satu versi sebelum yang aktif
#   /srv/iklass/bin/rollback.sh <sha>      → release dengan sha itu
set -euo pipefail

ROOT=/srv/iklass
SERVICE=iklass-app.service
target=${1:-}

if [[ -z "$target" ]]; then
  current=$(readlink -f "$ROOT/current" 2>/dev/null || true)
  target=$(ls -1dt "$ROOT"/releases/*/ 2>/dev/null | sed 's:/*$::' | grep -v "^$current$" | head -1 || true)
else
  [[ -d "$target" ]] || target="$ROOT/releases/$target"
fi

if [[ -z "$target" || ! -f "$target/server.js" || ! -d "$target/node_modules" || ! -f "$target/dist/index.html" ]]; then
  echo "rollback: release tidak ditemukan"
  exit 1
fi

echo "rollback: $(basename "$target")"
ln -sfn "$target" "$ROOT/current.new"
mv -Tf "$ROOT/current.new" "$ROOT/current"
systemctl restart "$SERVICE"

for _ in $(seq 1 20); do
  sleep 1
  body=$(curl -fsS --max-time 2 http://127.0.0.1:5173/api/lessons 2>/dev/null || true)
  if [[ "$body" == \[* ]]; then
    echo "rollback: aktif $(basename "$target")"
    exit 0
  fi
done

echo "rollback: aplikasi tidak sehat setelah rollback"
systemctl status "$SERVICE" --no-pager -n 10 || true
exit 1
