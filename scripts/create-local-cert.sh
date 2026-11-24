#!/usr/bin/env bash
set -euo pipefail

lan_ip="${LAN_IP:-$(ip route get 1.1.1.1 | awk '{ for (i = 1; i <= NF; i++) if ($i == "src") { print $(i + 1); exit } }')}"
if command -v mkcert >/dev/null 2>&1; then
  mkcert_bin="$(command -v mkcert)"
else
  mkcert_bin="$HOME/.local/bin/mkcert"
fi
if [[ ! -x "$mkcert_bin" ]]; then
  echo "mkcert tidak ditemukan. Pasang mkcert, lalu jalankan ulang npm run cert:local." >&2
  exit 1
fi
mkdir -p certs
"$mkcert_bin" -cert-file certs/iklass.pem -key-file certs/iklass-key.pem localhost 127.0.0.1 ::1 "$lan_ip"
