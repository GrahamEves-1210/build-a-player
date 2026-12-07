#!/bin/bash
# Raw data for the football eras build. Open datasets + Wikipedia wikitext only (Pro-Football-Reference is not touched).
# Usage: bash scripts/eras/nfl/fetch.sh <raw dir>     Re-runnable: files already there are skipped. Wikipedia: 1 request a second.
RAW="${1:?raw dir}"; HERE="$(cd "$(dirname "$0")" && pwd)"; mkdir -p "$RAW"; cd "$RAW" || exit 1
get(){ [ -s "$1" ] || curl -sL -m 180 -o "$1" "$2"; }
NV=https://github.com/nflverse/nflverse-data/releases/download
for y in $(seq 1966 2019); do get nfl_roster_$y.csv "$NV/rosters/roster_$y.csv"; done
for y in $(seq 1970 2019); do get fdp_$y.csv "https://raw.githubusercontent.com/fantasydatapros/data/master/yearly/$y.csv"; done
get nfl_draft_picks.csv "$NV/draft_picks/draft_picks.csv"
get nfl_players.csv "$NV/players/players.csv"
for y in $(seq 2001 2019); do get nfl_depth_$y.csv "$NV/depth_charts/depth_charts_$y.csv"; done
for y in $(seq 1999 2025); do get nfl_stats_$y.csv "$NV/stats_player/stats_player_reg_$y.csv"; done
# NFL.com career tables (Kaggle kendallgillies/nflstatistics, public): season lines for every position back to the 1920s, to 2016
if [ ! -s kg/Basic_Stats.csv ]; then get kg.zip "https://www.kaggle.com/api/v1/datasets/download/kendallgillies/nflstatistics"; mkdir -p kg; (cd kg && unzip -oq ../kg.zip 'Basic_Stats.csv' 'Career_Stats_*.csv'); rm -f kg.zip; fi
# (stats 2020-25 and All-Pro 2020-25 are only for calibrating on today's players in the game's files)
# every game score since 1966 (Kaggle tobycrabtree/nfl-scores-and-betting-data, public): standings, points per game, champions
if [ ! -s ss/spreadspoke_scores.csv ]; then get ss.zip "https://www.kaggle.com/api/v1/datasets/download/tobycrabtree/nfl-scores-and-betting-data"; mkdir -p ss; (cd ss && unzip -oq ../ss.zip); rm -f ss.zip; fi
# per-game player lines back to the 1950s for every position, with bios and draft lines for all eras (Kaggle zynicide/nfl-football-player-stats,
# public, a 2017 snapshot). The 1.1 GB game file is boiled down to season lines by agg_gamelogs.py and then deleted.
if [ ! -s zy/seasons.csv ]; then get zy.zip "https://www.kaggle.com/api/v1/datasets/download/zynicide/nfl-football-player-stats"; mkdir -p zy
  (cd zy && unzip -oq ../zy.zip && mv profiles_*.json profiles.json && python3 -I "$HERE/agg_gamelogs.py" games_*.json ../ss/spreadspoke_scores.csv seasons.csv && rm -f games_*.json); rm -f zy.zip; fi
wiki(){ f="wiki_$2.json"; n=0
  while [ ! -s "$f" ] || ! grep -q '"parse"\|"missingtitle"' "$f"; do
    n=$((n+1)); [ $n -gt 8 ] && { echo "gave up: $1"; rm -f "$f"; return; }
    curl -sL -m 60 -A "era-research-script/1.0" --get "https://en.wikipedia.org/w/api.php" --data-urlencode "action=parse" --data-urlencode "page=$1" --data-urlencode "prop=wikitext" --data-urlencode "redirects=1" --data-urlencode "format=json" -o "$f"
    if grep -q '"parse"\|"missingtitle"' "$f"; then sleep 1.5; else sleep $((20*n)); fi   # rate-limited: back off and try again
  done; }
for p in "A" "B" "C–F" "G–H" "I–K" "L–M" "N–R" "S–V" "W–Z"; do wiki "List of Pro Bowl players, $p" "probowl_$(echo $p | tr -d '–')"; done
wiki "List of Pro Football Hall of Fame inductees" "hof"
wiki "Associated Press NFL Most Valuable Player" "aw_mvp"
wiki "AP NFL Offensive Player of the Year" "aw_opoy"
wiki "Associated Press NFL Defensive Player of the Year" "aw_dpoy"
wiki "AP NFL Offensive Rookie of the Year" "aw_oroy"
wiki "AP NFL Defensive Rookie of the Year" "aw_droy"
wiki "Super Bowl Most Valuable Player" "aw_sbmvp"
wiki "List of Super Bowl champions" "aw_sb"
for y in $(seq 1960 1969); do wiki "${y}_All-AFL_Team" "allafl_$y"; done
for y in $(seq 1960 1966); do wiki "${y}_American_Football_League_draft" "afldraft_$y"; done
for y in $(seq 1960 2025); do wiki "${y}_All-Pro_Team" "allpro_$y"; done
for y in $(seq 1950 2019); do wiki "${y}_NFL_draft" "nfldraft_$y"; done
# (standings, awards and stat totals come from the scores file, the award pages and the stat tables: the season pages are not needed)
echo "done $(date)" > fetch_nfl.done
