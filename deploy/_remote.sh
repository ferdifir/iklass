#!/usr/bin/env bash
# Membaca host dari remote git bernama "deploy".
# Hasil: DEPLOY_TARGET (root@host) dan DEPLOY_PORT.
set -euo pipefail

url=$(git remote get-url deploy 2>/dev/null || true)
if [[ -z "$url" ]]; then
  echo "remote 'deploy' belum ada. Tambahkan dulu:" >&2
  echo "  git remote add deploy ssh://root@<host>:<port>/srv/iklass/repo.git" >&2
  exit 1
fi

case "$url" in
  ssh://*)
    rest=${url#ssh://}
    authority=${rest%%/*}
    ;;
  *)
    echo "format remote tidak dikenal: $url" >&2
    exit 1
    ;;
esac

DEPLOY_TARGET=${authority%%:*}
DEPLOY_PORT=${authority##*:}
if [[ "$DEPLOY_TARGET" == "$DEPLOY_PORT" ]]; then
  DEPLOY_PORT=22
fi

DEPLOY_SSH=(ssh -o BatchMode=yes -p "$DEPLOY_PORT" "$DEPLOY_TARGET")
