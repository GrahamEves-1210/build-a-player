#!/usr/bin/env bash
# SIXTY FEET checks: bundles each with Vite's esbuild (core.js reads the rosters through extensionless imports).
#   bash scripts/sixty/run.sh              every check: resolve, seat, balance, then the two-client runs against
#                                          wrangler dev (a full game watched with a 15 s drop; the quick-match queue; three quits; a 25 s drop)
#   bash scripts/sixty/run.sh --quick      the same, smaller samples
#   bash scripts/sixty/run.sh --no-live    without the wrangler dev runs
set -e
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
export PATH="$HOME/.local/node/bin:$PATH"
QUICK=""; LIVE=1
for a in "$@"; do
  [ "$a" = "--quick" ] && QUICK="--quick"
  [ "$a" = "--no-live" ] && LIVE=0
done
run() { bash "$ROOT/scripts/franchise2/run.sh" "$@"; }
for f in resolve-check seat-check; do
  echo "== $f"
  run "scripts/sixty/$f.mjs" $QUICK
done
echo "== balance"
run scripts/sixty/balance.mjs $QUICK
if [ "$LIVE" = 1 ]; then
  echo "== duel-live --watch --drop=15000"
  run scripts/sixty/duel-live.mjs --watch --drop=15000 --beat=0.3 --port=8831
  echo "== duel-live --lobby"
  run scripts/sixty/duel-live.mjs --lobby --port=8839
  echo "== duel-live --quit"
  run scripts/sixty/duel-live.mjs --quit --port=8835
  echo "== duel-live --drop=25000"
  run scripts/sixty/duel-live.mjs --drop=25000 --beat=0.5 --port=8837
fi
echo "== all sixty checks passed"
