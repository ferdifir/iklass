#!/usr/bin/env bash
# Rollback rilis di VPS.
#   deploy/rollback.sh           → satu rilis sebelum yang aktif
#   deploy/rollback.sh <sha>     → rilis dengan sha itu
set -euo pipefail
cd "$(dirname "$0")/.."
# shellcheck source=deploy/_remote.sh
. deploy/_remote.sh

"${DEPLOY_SSH[@]}" "/srv/iklass/bin/rollback.sh ${1:-}"
