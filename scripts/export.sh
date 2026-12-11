#!/usr/bin/env bash
# Copy only kit files from this machine. Preview with bash scripts/export.sh --dry-run.
set -euo pipefail
source "$(dirname "$0")/paths.sh"
exec node "$REPO/scripts/export.js" "$APP" "$CORE_TPL" "$BIN" "$MODS" "$LAYOUTS" "$@"
