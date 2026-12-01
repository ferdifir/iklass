#!/usr/bin/env bash
# Dipasang sekali di VPS, dijalankan sebagai root:
#   bash /tmp/iklass-deploy/install-remote.sh
# Idempoten: aman dijalankan ulang, tidak menyentuh data yang sudah ada.
set -euo pipefail

ROOT=/srv/iklass
SERVICE_USER=iklass
HERE=$(cd "$(dirname "$0")" && pwd)

echo "== pengguna dan direktori =="
if ! id "$SERVICE_USER" >/dev/null 2>&1; then
  useradd --system --home "$ROOT" --shell /usr/sbin/nologin "$SERVICE_USER"
fi
install -d -o "$SERVICE_USER" -g "$SERVICE_USER" -m 755 "$ROOT" "$ROOT/releases" "$ROOT/bin"
install -d -o "$SERVICE_USER" -g "$SERVICE_USER" -m 750 "$ROOT/shared" "$ROOT/shared/data"

echo "== layanan systemd =="
cat > /etc/systemd/system/iklass-app.service <<'EOF'
[Unit]
Description=Iklass (Ruang Kelas 3D)
After=network.target

[Service]
Type=simple
User=iklass
Group=iklass
WorkingDirectory=/srv/iklass/current
Environment=NODE_ENV=production
Environment=PORT=5173
Environment=DATABASE_PATH=/srv/iklass/shared/data/classroom.sqlite
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/srv/iklass/shared

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable iklass-app.service >/dev/null

echo "== repo bare dan hook =="
if [[ ! -d "$ROOT/repo.git" ]]; then
  git init --bare --initial-branch=main "$ROOT/repo.git" >/dev/null
fi
install -m 755 "$HERE/post-receive" "$ROOT/repo.git/hooks/post-receive"
install -m 755 "$HERE/rollback-remote.sh" "$ROOT/bin/rollback.sh"
install -m 755 "$HERE/status-remote.sh" "$ROOT/bin/status.sh"
chown -R root:root "$ROOT/repo.git" "$ROOT/bin"
git config --system --add safe.directory "$ROOT/repo.git" 2>/dev/null || true

echo
echo "Selesai. Tambahkan remote dari mesin lokal:"
echo "  git remote add deploy ssh://root@<host>:<port>$ROOT/repo.git"
echo "Lalu: git push deploy main"
