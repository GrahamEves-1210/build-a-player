#!/usr/bin/env bash
# Bundle the daily tournament checks with Vite's esbuild and run it in Node.
#   bash scripts/tourney/run.sh [scripts/tourney/room-check.mjs]   (bracket, schedule, hub)
set -e
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SRC="${1:-scripts/tourney/hub-check.mjs}"
OUT="${TMPDIR:-/tmp}/bap-tourney-$(basename "$SRC" .mjs).bundle.mjs"
"$ROOT/node_modules/.bin/esbuild" "$ROOT/$SRC" --bundle --platform=node --format=esm --log-level=warning \
  --define:import.meta.env={\"DEV\":false} --log-override:duplicate-object-key=silent --loader:.json=json --outfile="$OUT"
node --max-old-space-size=1536 "$OUT"
