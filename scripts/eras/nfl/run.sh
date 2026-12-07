#!/bin/bash
# The whole football eras pipeline. Usage: bash scripts/eras/nfl/run.sh [<raw dir>] [<work dir>]
#   raw dir defaults to ~/bap-era-raw/nfl (a durable copy of every input; the work dir defaults to <raw dir>/../nfl-work)
#   1. fetch.sh        raw data into <raw dir> (skips what is already there; about 15 minutes from empty, Wikipedia at 1 request / 1.5 s)
#   2. export_game.mjs the game's own ratings (today's players, legends, formulas' inputs) to <work dir>/game.json
#   3. build.py        writes src/data/eras/nfl-60s.json and nfl-90s.json, and <work dir>/build_report.json
#   4. validate.py     checks the two files and prints the evidence
#   5. report_appendix.py  pastes that output, the build log and the lists into the appendices of REPORT.md
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"; RAW="${1:-$HOME/bap-era-raw/nfl}"; WORK="${2:-$RAW/../nfl-work}"
export PATH="$HOME/.local/node/bin:$PATH"; export PYTHONDONTWRITEBYTECODE=1
mkdir -p "$WORK"
bash "$HERE/fetch.sh" "$RAW"
node "$HERE/export_game.mjs" "$WORK"
python3 "$HERE/build.py" "$RAW" "$WORK"
python3 "$HERE/validate.py" "$WORK" | tee "$WORK/validation.txt"
python3 "$HERE/report_appendix.py" "$WORK"
