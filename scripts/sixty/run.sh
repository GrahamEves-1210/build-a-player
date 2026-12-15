#!/usr/bin/env bash
# SIXTY FEET checks: bundles each with Vite's esbuild (core.js reads the rosters through extensionless imports).
#   bash scripts/sixty/run.sh            every check in scripts/sixty
#   bash scripts/sixty/run.sh --quick    the same, smaller samples
set -e
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
for f in "$ROOT"/scripts/sixty/*-check.mjs; do
  echo "== $(basename "$f")"
  bash "$ROOT/scripts/franchise2/run.sh" "scripts/sixty/$(basename "$f")" "$@"
done
