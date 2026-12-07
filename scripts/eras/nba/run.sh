#!/bin/bash
# NBA eras data: the whole pipeline. usage: bash scripts/eras/nba/run.sh [folder with the nba_*.csv files]
# (the folder defaults to ~/bap-era-raw, where the raw CSVs are kept)
set -e
cd "$(dirname "$0")/../../.."
export PATH="$HOME/.local/node/bin:$PATH"
RAW="${1:-$HOME/bap-era-raw}"
node scripts/eras/nba/extract_game.mjs          # the game's own ratings -> work/game_ratings.json
python3 scripts/eras/nba/build.py "$RAW"        # model, anchors, rosters -> src/data/eras/nba-60s.json, nba-90s.json
python3 scripts/eras/nba/validate.py            # checks and read-outs -> work/validate_report.txt
