"""Streams the 1.1 GB game-log JSON of the Kaggle set zynicide/nfl-football-player-stats (a public 2017 snapshot of
per-game player lines back to the 1950s) into one small CSV of REGULAR-SEASON lines (playoff games are cut by date,
using the last regular-season date of each season in the scores file). Usage: agg_gamelogs.py <games json> <spreadspoke_scores.csv> <out csv>"""
import sys, json, csv, collections, datetime
src, scores, out = sys.argv[1], sys.argv[2], sys.argv[3]
CUT = {}; PLAYOFF = set()
def _iso(d):
    m, dd, y = d.split('/'); return '%04d-%02d-%02d' % (int(y), int(m), int(dd))
for r in csv.DictReader(open(scores, encoding='utf-8', errors='replace')):
    iso = _iso(r['schedule_date']); ys = int(r['schedule_season'])
    try: a, b = int(r['score_home']), int(r['score_away'])
    except ValueError: continue
    if r['schedule_playoff'] == 'TRUE': PLAYOFF.add((iso, min(a, b), max(a, b))); continue
    if iso > CUT.get(ys, ''): CUT[ys] = iso
# (1966-69: the NFL's playoffs began before the AFL's regular season ended, so a date cut alone lets them through:
#  a game is also dropped when its date and score are a playoff game's)
KEYS = ['passing_attempts', 'passing_completions', 'passing_yards', 'passing_touchdowns', 'passing_interceptions', 'passing_sacks',
        'rushing_attempts', 'rushing_yards', 'rushing_touchdowns', 'receiving_receptions', 'receiving_yards', 'receiving_touchdowns',
        'defense_sacks', 'defense_tackles', 'defense_tackle_assists', 'defense_interceptions', 'point_after_attemps', 'point_after_makes',
        'field_goal_attempts', 'field_goal_makes', 'punting_attempts']
agg = {}; SEEN = set()
def take(o):
    try: y = int(o['year'])
    except Exception: return
    d = o.get('date') or ''
    if y in CUT and d > CUT[y]: return   # a playoff game
    try:
        a, b = int(o.get('player_team_score')), int(o.get('opponent_score'))
        if (d, min(a, b), max(a, b)) in PLAYOFF: return
    except (TypeError, ValueError): pass
    dk = (o['player_id'], d)
    if d and dk in SEEN: return          # the snapshot repeats a game now and then
    SEEN.add(dk)
    k = (o['player_id'], y)
    a = agg.get(k)
    if a is None: a = agg[k] = [0, ''] + [0.0] * len(KEYS)
    a[0] += 1; a[1] = o.get('team') or a[1]
    for i, key in enumerate(KEYS):
        v = o.get(key)
        if v: a[2 + i] += v
dec = json.JSONDecoder(); buf = ''; n = 0
with open(src, encoding='utf-8') as f:
    f.read(1)   # the opening [
    while True:
        chunk = f.read(1 << 22)
        if not chunk and not buf.strip(' ,]\n'): break
        buf += chunk; pos = 0
        while True:
            while pos < len(buf) and buf[pos] in ' ,\n': pos += 1
            if pos >= len(buf) or buf[pos] == ']': break
            try: o, end = dec.raw_decode(buf, pos)
            except ValueError: break
            take(o); n += 1; pos = end
        buf = buf[pos:]
        if not chunk: break
with open(out, 'w', newline='') as f:
    w = csv.writer(f); w.writerow(['player_id', 'year', 'games', 'team'] + KEYS)
    for (pid, y), a in sorted(agg.items()): w.writerow([pid, y] + [int(v) if isinstance(v, float) and v == int(v) else v for v in a])
print('game lines read: %d, season lines written: %d' % (n, len(agg)))
