#!/bin/bash
# Optional: saves the Wikipedia pages wiki_verify.py checks the history tables against.
# usage: bash scripts/eras/nba/wiki_fetch.sh <out-folder>      (one request every 3 seconds, stops on any error)
OUT="${1:?usage: wiki_fetch.sh <out-folder>}"
mkdir -p "$OUT"; cd "$OUT"
get(){ # page, file, prop
  [ -s "$2" ] && return 0
  curl -sL -m 90 -A "era-research-script/1.0" --get "https://en.wikipedia.org/w/api.php" --data-urlencode "action=parse" --data-urlencode "page=$1" --data-urlencode "prop=$3" --data-urlencode "redirects=1" --data-urlencode "format=json" -o "$2"
  if ! head -c 20 "$2" | grep -q '{"parse"'; then echo "error on $1: $(head -c 120 "$2")"; rm -f "$2"; sleep 60; return 1; fi
  sleep 3
}
for y in $(seq 1965 2019); do
  y2=$(printf '%02d' $(( (y+1) % 100 ))); e=$((y+1))
  get "${y}–${y2}_NBA_season" "season_$e.json" "text|wikitext" || get "${y}–${y2}_NBA_season" "season_$e.json" "text|wikitext" || exit 1
  get "${e}_NBA_Finals" "finals_$e.json" "wikitext" || get "${e}_NBA_Finals" "finals_$e.json" "wikitext" || exit 1
  get "${e}_NBA_playoffs" "playoffs_$e.json" "wikitext" || get "${e}_NBA_playoffs" "playoffs_$e.json" "wikitext" || exit 1
done
echo done > fetch.done
