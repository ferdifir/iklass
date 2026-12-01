#!/usr/bin/env bash
# Jalankan pemeriksaan lalu push ke remote deploy (hanya dari branch main).
#   deploy/push.sh            → check + push
#   deploy/push.sh --no-check → push saja
set -euo pipefail
cd "$(dirname "$0")/.."

branch=$(git rev-parse --abbrev-ref HEAD)
if [[ "$branch" != "main" ]]; then
  echo "deploy hanya dari main (sekarang: $branch)"
  echo "gabungkan dulu: git switch main && git merge $branch"
  exit 1
fi

if [[ "${1:-}" != "--no-check" ]]; then
  node --check server.js
  npm run build
fi

git push deploy main
