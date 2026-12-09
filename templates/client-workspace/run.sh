#!/usr/bin/env bash
# Usage: ./run.sh requirements/<feature>.md [failures/<run>.json]
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
req="$here/$1"
name="$(basename "$1" .md)"
args=("$req" --context "$here/context.md" --out "$here/out/$name")
if [[ $# -ge 2 ]]; then args+=(--failures "$here/$2"); fi
set -a; [[ -f "$here/.env" ]] && source "$here/.env"; set +a
cd "$here/genqa-studio" && npm run pipeline -- "${args[@]}"
