#!/usr/bin/env bash
# Ringkasan keadaan deploy di server.
set -euo pipefail

ROOT=/srv/iklass
SERVICE=iklass-app.service

echo "== versi aktif =="
readlink -f "$ROOT/current" || true
curl -fsS --max-time 3 http://127.0.0.1:5173/api/lessons || echo "(tidak merespons)"
echo
echo "== layanan =="
systemctl is-active "$SERVICE" || true
echo
echo "== release tersimpan =="
ls -1dt "$ROOT"/releases/*/ 2>/dev/null | head -10 || true
echo
echo "== database =="
ls -la "$ROOT/shared/data" 2>/dev/null || true
