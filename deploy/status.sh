#!/usr/bin/env bash
# Tampilkan keadaan deploy di VPS.
set -euo pipefail
cd "$(dirname "$0")/.."
# shellcheck source=deploy/_remote.sh
. deploy/_remote.sh

"${DEPLOY_SSH[@]}" '/srv/iklass/bin/status.sh'
