#!/usr/bin/env python3
"""NBA eras build: real teams, rosters, draft classes and season-by-season ratings, 1965-66 to 2019-20.

usage: python3 scripts/eras/nba/build.py <raw-folder>     (run extract_game.mjs first, or use run.sh)

Python 3.9 stdlib only. Reads the Basketball-Reference-derived CSVs in <raw-folder> and the game's own
hand-made ratings (work/game_ratings.json), fits stats->attrs models on today's players, anchors them to the
game's legends, and writes src/data/eras/nba-60s.json and nba-90s.json. Method notes are in REPORT.md.
"""
import bisect, collections, csv, json, math, os, sys, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
sys.path.insert(0, HERE)
import static as ST  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, '../../..'))
RAW = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'raw')
OUT_DIR = os.path.join(ROOT, 'src/data/eras')
WORK = os.path.join(HERE, 'work')
ERAS = {'60s': (1966, 1990), '90s': (1996, 2020)}
MODEL_FIRST = 1952          # first season with minutes; legends' early stints need the 1950s
TODAY = 2026                # the season today's hand ratings describe (2027 is under way in the data)
ROSTER_MAX = 13

LOG = []


def log(*a):
    s = ' '.join(str(x) for x in a)
    print(s)
    LOG.append(s)


def num(x):
    if x is None or x == 'NA' or x == '':
        return None
    try:
        return float(x)
    except ValueError:
        return None


def norm(s):
    s = ''.join(ch for ch in unicodedata.normalize('NFKD', s) if not unicodedata.combining(ch)).lower()
    s = s.replace('.', '').replace("'", '').replace('-', ' ').strip()
    parts = [p for p in s.split() if p not in ('jr', 'sr', 'ii', 'iii', 'iv')]
    return ' '.join(parts)


def read(name):
    with open(os.path.join(RAW, name), newline='', encoding='utf-8') as f:
        return list(csv.DictReader(f))


# ───────────────────────────────────────── load ─────────────────────────────────────────
GAME = json.load(open(os.path.join(WORK, 'game_ratings.json')))
TYPES = GAME['types']
W = {'guard': dict(jumpShot=.14, speed=.14, size=.14, finishing=.14, basketballIQ=.14, passing=.08, handles=.08, perimeterDefense=.08, bounce=.03, clutch=.03),
     'big': dict(finishing=.15, size=.15, interiorDefense=.15, rebounding=.15, jumpShot=.09, bounce=.07, playmaking=.07, basketballIQ=.07, speed=.07, clutch=.03)}
for g in W:   # must be the game's own weights
    assert abs(sum(W[g].values()) - 1) < 1e-9 and set(W[g]) == set(TYPES[g])


def ovr_exact(group, vals):
    """calcBucketOVR before rounding and before the 99 cap; vals in TYPES[group] order."""
    w = W[group]
    s = sum(v * w[k] for k, v in zip(TYPES[group], vals))
    return 57 + ((s - 1) / 9) * 44


STAT = ['g', 'gs', 'mp', 'fg', 'fga', 'x3p', 'x3pa', 'ft', 'fta', 'orb', 'trb', 'ast', 'stl', 'blk', 'pf', 'pts']
_tot_all = read('nba_Player_Totals.csv')
tot_rows = [r for r in _tot_all if r['lg'] == 'NBA' and int(r['season']) >= MODEL_FIRST]
# the seasons a man played in the ABA (1968-1976, by the year they ended): his first and last, for the offseason cards
ABA_SEASONS = collections.defaultdict(set)
for r in _tot_all:
    if r['lg'] == 'ABA': ABA_SEASONS[r['player_id']].add(int(r['season']))
adv_rows = [r for r in read('nba_Advanced.csv') if r['lg'] == 'NBA' and int(r['season']) >= MODEL_FIRST]
career = {r['player_id']: r for r in read('nba_Player_Career_Info.csv')}
exp_of = {(r['player_id'], int(r['season'])): num(r['experience']) for r in read('nba_Player_Season_Info.csv') if r['lg'] == 'NBA'}
team_sum = {}
league_avg = {}
for r in read('nba_Team_Summaries.csv'):
    if r['lg'] != 'NBA':
        continue
    s = int(r['season'])
    if r['team'] == 'League Average':
        league_avg[s] = r
    elif r['abbreviation'] != 'NA':
        team_sum[(s, r['abbreviation'])] = r
SEASON_GAMES = {}
for (s, t), r in team_sum.items():
    SEASON_GAMES.setdefault(s, []).append((num(r['w']) or 0) + (num(r['l']) or 0))
SEASON_GAMES = {s: sum(v) / len(v) for s, v in SEASON_GAMES.items()}
TEAMS_IN = collections.defaultdict(list)
for (s, t) in team_sum:
    TEAMS_IN[s].append(t)


def is_multi(team):
    return team.endswith('TM') or team == 'TOT'


# player-season records: the full-season line (the xTM row when traded) + the club he finished with
PS = {}
grouped = collections.OrderedDict()
for r in tot_rows:
    grouped.setdefault((r['player_id'], int(r['season'])), []).append(r)
for (pid, s), rows in grouped.items():
    full = next((r for r in rows if is_multi(r['team'])), rows[0])
    clubs = [r for r in rows if not is_multi(r['team'])]
    last = clubs[-1]   # the file lists a traded player's clubs in the order he played for them
    rec = {'pid': pid, 's': s, 'name': full['player'], 'age': num(full['age']), 'pos': full['pos'], 'team': last['team'],
           'teams': [c['team'] for c in clubs], 'exp': exp_of.get((pid, s))}
    for k in STAT:
        rec[k] = num(full[k])
    rec['mp'] = rec['mp'] or 0.0
    rec['g'] = rec['g'] or 0.0
    rec['t_mp'] = num(last['mp']) or 0.0
    rec['t_g'] = num(last['g']) or 0.0
    rec['t_gs'] = num(last['gs'])
    PS[(pid, s)] = rec
agrouped = {}
for r in adv_rows:
    agrouped.setdefault((r['player_id'], int(r['season'])), []).append(r)
for key, rows in agrouped.items():
    if key not in PS:
        continue
    full = next((r for r in rows if is_multi(r['team'])), rows[0])
    for k in ('per', 'ws_48', 'bpm', 'dbpm', 'obpm'):
        PS[key][k] = num(full[k])
BY_PLAYER = collections.defaultdict(list)
for (pid, s) in PS:
    BY_PLAYER[pid].append(s)
for pid in BY_PLAYER:
    BY_PLAYER[pid].sort()
SEASONS = sorted({s for (_, s) in PS})

# honors
ALLSTAR = collections.defaultdict(list)
for r in read('nba_All-Star_Selections.csv'):
    if r['lg'] == 'NBA':
        ALLSTAR[int(r['season'])].append(r['player_id'])
EOS = collections.defaultdict(lambda: collections.defaultdict(list))   # season -> (type, n) -> [pid]
for r in read('nba_End_of_Season_Teams.csv'):
    if r['lg'] == 'NBA':
        EOS[int(r['season'])][(r['type'], r['number_tm'])].append(r['player_id'])
AWARD = collections.defaultdict(dict)   # season -> award -> [(share, pid, winner)]
for r in read('nba_Player_Award_Shares.csv'):
    if r['award'].startswith('nba '):
        if r['player_id'] == 'NA':   # (one winner has no id in the file: find him by name in that season)
            r['player_id'] = next((pid for (pid, ss), x in PS.items() if ss == int(r['season']) and norm(x['name']) == norm(r['player'])), 'NA')
        AWARD[int(r['season'])].setdefault(r['award'][4:], []).append((num(r['share']) or 0, r['player_id'], r['winner'] == 'TRUE'))
HON = {}
for s in SEASONS:
    h = collections.defaultdict(lambda: {'as': 0, 'nba': 0, 'def': 0, 'mvp': 0})
    for pid in ALLSTAR.get(s, []):
        h[pid]['as'] = 1
    for n, v in (('1st', 1.0), ('2nd', .7), ('3rd', .5)):
        for pid in EOS[s].get(('All-NBA', n), []):
            h[pid]['nba'] = v
    for n, v in (('1st', 1.0), ('2nd', .6)):
        for pid in EOS[s].get(('All-Defense', n), []):
            h[pid]['def'] = v
    for share, pid, _ in AWARD[s].get('mvp', []):
        h[pid]['mvp'] = share
    HON[s] = h
DRAFT = collections.defaultdict(list)
DRAFT_OF = {}
for r in read('nba_Draft_Pick_History.csv'):
    if r['lg'] != 'NBA':
        continue
    y = int(r['season'])
    DRAFT[y].append(r)
TERR_FIXED = []
for y, names in ST.TERRITORIAL.items():
    rows = DRAFT.get(y, [])
    terr = [r for r in rows if r['player'] in names]
    if len(terr) != len(names) and y >= 1955:
        print('WARNING: territorial picks not all found in %d: %s' % (y, [n for n in names if n not in [r['player'] for r in rows]]))
    spots = sorted(int(num(r['overall_pick'])) for r in terr)
    for r in rows:
        o = int(num(r['overall_pick']) or 0)
        if r in terr:
            TERR_FIXED.append('%d %s (%s)' % (y, r['player'], r['tm']))
            r['overall_pick'], r['round'] = '0', '0'
        else:
            r['overall_pick'] = str(o - sum(1 for x in spots if x < o))
for y in sorted(DRAFT):
    for r in DRAFT[y]:
        pid = r['player_id']
        first = BY_PLAYER[pid][0] if pid in BY_PLAYER else None
        # the draft he came in on: the last one held before his first season (some were drafted twice)
        if first is None or y < first:
            DRAFT_OF[pid] = (y, int(num(r['overall_pick']) or 0), r['tm'], int(num(r['round']) or 0))

# ───────────────────────────────────── groups ─────────────────────────────────────
GROUP_OF_POS = {'PG': 'guard', 'SG': 'guard', 'SF': 'guard', 'PF': 'big', 'C': 'big'}
name_to_pids = collections.defaultdict(set)
for (pid, s), r in PS.items():
    name_to_pids[norm(r['name'])].add(pid)
ALIAS = {'mo cheeks': 'maurice cheeks'}


def find_pid(name, around=None):
    n = norm(name)
    n = ALIAS.get(n, n)
    c = list(name_to_pids.get(n, []))
    if not c:
        return None
    if len(c) == 1:
        return c[0]

    def score(pid):   # minutes played near the years asked for
        return sum(PS[(pid, s)]['mp'] for s in BY_PLAYER[pid] if around is None or around[0] - 1 <= s <= around[1] + 1)
    return max(c, key=score)


def parse_years(y):
    a, b = y.replace('-', '–').split('–')
    y0 = int(a)
    if b == '':
        return y0, 2027
    y1 = int(b)
    if y1 < 100:
        y1 += (y0 // 100) * 100
        if y1 < y0:
            y1 += 100
    return y0, y1


LEGENDS = []
for L in GAME['legends']:
    y0, y1 = parse_years(L['years'])
    pid = find_pid(L['name'], (y0, y1))
    LEGENDS.append({**L, 'y0': y0, 'y1': y1, 'pid': pid})
TODAYP = []
for P in GAME['today']:
    TODAYP.append({**P, 'pid': find_pid(P['name'], (2025, 2027))})

FILE_GROUP = {}
for P in TODAYP:
    if P['pid']:
        FILE_GROUP[P['pid']] = P['group']
lg_votes = collections.defaultdict(collections.Counter)
for L in LEGENDS:
    if L['pid']:
        lg_votes[L['pid']][L['group']] += 1
for pid, c in lg_votes.items():
    FILE_GROUP[pid] = c.most_common(1)[0][0]   # the legends file outranks today's file


def fallback_group(pid):
    c = career.get(pid)
    pos = c['pos'] if c else 'F'
    ht = num(c['ht_in_in']) if c else None
    if pos in ('G', 'G-F', 'F-G'):
        return 'guard'
    if pos in ('C', 'C-F', 'F-C'):
        return 'big'
    return 'big' if (ht or 78) >= 80 else 'guard'


GROUP = {}
for pid, seasons in BY_PLAYER.items():
    if pid in FILE_GROUP:
        GROUP[pid] = FILE_GROUP[pid]
        continue
    v = collections.Counter()
    for s in seasons:
        r = PS[(pid, s)]
        g = GROUP_OF_POS.get(r['pos'])
        if g:
            v[g] += r['mp'] + 1
    GROUP[pid] = v.most_common(1)[0][0] if v else fallback_group(pid)


def season_pos(pid, s, group):
    """PG/SG/SF/PF/C for the season, kept inside the player's group."""
    r = PS[(pid, s)]
    pos = r['pos'] if r['pos'] in GROUP_OF_POS else None
    c = career.get(pid) or {}
    ht = num(c.get('ht_in_in')) or 78
    if pos is None:   # the dataset has no position for a few early rows: use the career listing, height and assists
        cp = c.get('pos', 'F')
        ast36 = (r['ast'] or 0) / r['mp'] * 36 if r['mp'] else 0
        if cp == 'G':
            pos = 'PG' if (ht <= 74 or ast36 >= 5) else 'SG'
        elif cp in ('G-F',):
            pos = 'SG'
        elif cp in ('F-G',):
            pos = 'SF'
        elif cp == 'F':
            pos = 'PF' if ht >= 80 else 'SF'
        elif cp == 'F-C':
            pos = 'PF'
        else:
            pos = 'C'
    if GROUP_OF_POS[pos] != group:
        pos = 'SF' if group == 'guard' else 'PF'
    return pos


# ───────────────────────────── blended lines and features ─────────────────────────────
SUMK = ['g', 'mp', 'fg', 'fga', 'x3p', 'x3pa', 'ft', 'fta', 'trb', 'ast', 'pf', 'pts']
OPTK = ['stl', 'blk', 'orb']                 # tracked from 1973-74
RATEK = ['per', 'ws_48', 'bpm', 'dbpm']      # minute-weighted; bpm from 1973-74
PAD_MIN = 600.0


def add_line(acc, r, w):
    for k in SUMK:
        acc[k] += w * (r[k] or 0)
    for k in OPTK:
        if r[k] is not None:
            acc[k] += w * r[k]
            acc['mp_' + k] += w * r['mp']
    for k in RATEK:
        if r.get(k) is not None and r['mp'] > 0:
            acc[k] += w * r['mp'] * r[k]
            acc['mp_' + k] += w * r['mp']


def new_acc():
    a = collections.defaultdict(float)
    return a


def rates(acc):
    mp = max(acc['mp'], 1e-9)
    out = {'mp': acc['mp'], 'g': acc['g']}
    for k in ('pts', 'trb', 'ast', 'fta', 'pf', 'fga'):
        out[k + '36'] = acc[k] / mp * 36
    for k in OPTK:
        out[k + '36'] = acc[k] / acc['mp_' + k] * 36 if acc['mp_' + k] > 0 else None
    for k in RATEK:
        out[k] = acc[k] / acc['mp_' + k] if acc['mp_' + k] > 0 else None
    out['fg'] = acc['fg'] / acc['fga'] if acc['fga'] > 0 else None
    den = 2 * (acc['fga'] + 0.44 * acc['fta'])
    out['ts'] = acc['pts'] / den if den > 0 else None
    out['mpg'] = acc['mp'] / acc['g'] if acc['g'] > 0 else 0
    out['ftp'] = (acc['ft'] + 0.72 * 50) / (acc['fta'] + 50)
    out['x3a36'] = acc['x3pa'] / mp * 36
    out['x3acc'] = (acc['x3p'] + 0.28 * 40) / (acc['x3pa'] + 40) - 0.28
    out['x3ar'] = acc['x3pa'] / acc['fga'] if acc['fga'] > 0 else 0
    return out


def ref_min(s):
    return 500.0 * SEASON_GAMES.get(s, 82) / 82.0


PCT_KEYS = ['pts36', 'trb36', 'ast36', 'fta36', 'pf36', 'per', 'ws_48', 'ts', 'fg', 'mpg', 'stl36', 'blk36', 'orb36', 'bpm', 'dbpm']
REF = {}       # season -> key -> sorted values among that season's regulars
REPL = {}      # (season, group) -> replacement-level line (per minute sums) from the regulars with the fewest minutes
WT_FIT = {}    # season -> (a, b, sd): weight on height among the regulars
for s in SEASONS:
    regs = [r for (pid, ss), r in PS.items() if ss == s and r['mp'] >= ref_min(s)]
    ref = {k: [] for k in PCT_KEYS}
    for r in regs:
        a = new_acc()
        add_line(a, r, 1)
        rt = rates(a)
        for k in PCT_KEYS:
            if rt.get(k) is not None:
                ref[k].append(rt[k])
    REF[s] = {k: sorted(v) for k, v in ref.items()}
    for grp in ('guard', 'big'):
        gr = sorted((r for r in regs if GROUP[r['pid']] == grp), key=lambda r: r['mp'] / max(r['g'], 1))
        low = gr[:max(3, len(gr) * 3 // 10)]
        a = new_acc()
        for r in low:
            add_line(a, r, 1)
        REPL[(s, grp)] = a
    pts = [(num(career[r['pid']]['ht_in_in']), num(career[r['pid']]['wt'])) for r in regs if r['pid'] in career]
    pts = [(h, w) for h, w in pts if h and w]
    mh = sum(h for h, _ in pts) / len(pts)
    mw = sum(w for _, w in pts) / len(pts)
    b = sum((h - mh) * (w - mw) for h, w in pts) / sum((h - mh) ** 2 for h, _ in pts)
    a0 = mw - b * mh
    sd = math.sqrt(sum((w - a0 - b * h) ** 2 for h, w in pts) / len(pts))
    WT_FIT[s] = (a0, b, sd)

CAREER_ACC = {}
for pid, seasons in BY_PLAYER.items():
    a = new_acc()
    for s in seasons:
        add_line(a, PS[(pid, s)], 1)
    CAREER_ACC[pid] = a


def scale_acc(acc, minutes):
    """acc rescaled to that many minutes (optional stats keep their own denominators in proportion)."""
    out = new_acc()
    if acc['mp'] <= 0:
        return out
    f = minutes / acc['mp']
    for k, v in acc.items():
        out[k] = v * f
    return out


def blended(pid, s, wprev=0.3, wnext=0.2):
    """The season's line smoothed with its neighbours, padded toward his own career and replacement level when thin."""
    acc = new_acc()
    add_line(acc, PS[(pid, s)], 1)
    if (pid, s - 1) in PS:
        add_line(acc, PS[(pid, s - 1)], wprev)
    if (pid, s + 1) in PS:
        add_line(acc, PS[(pid, s + 1)], wnext)
    raw_mp = acc['mp']
    if raw_mp < PAD_MIN:
        need = PAD_MIN - raw_mp
        prior = new_acc()
        for k, v in CAREER_ACC[pid].items():
            prior[k] += v
        rp = scale_acc(REPL[(s, GROUP[pid])], 400.0)
        for k, v in rp.items():
            prior[k] += v
        pad = scale_acc(prior, need)
        for k, v in pad.items():
            acc[k] += v
    return acc, raw_mp


def pct(s, k, x):
    v = REF[s][k]
    if x is None or not v:
        return None
    lo = bisect.bisect_left(v, x)
    hi = bisect.bisect_right(v, x)
    return (lo + hi) / 2.0 / len(v)


PERF = ['p_pts', 'p_trb', 'p_ast', 'p_fta', 'p_pf', 'p_per', 'p_ws', 'p_ts', 'p_fg', 'p_mpg', 'star_per', 'star_pts']
SHOOT = ['ftp', 'x3a36', 'x3acc', 'x3ar']
BODY = ['ht', 'wtz']
AGE = ['age', 'age2', 'young']
EXTF = ['p_stl', 'p_blk', 'p_orb', 'p_bpm', 'p_dbpm']     # exist from 1973-74 on


def feature_keys(attr, ext):
    """Inputs per attr. Honors (rare in the training set, so they extrapolate badly) only go where they mean something:
    All-Defense for the two defense grades, and everything for the overall that ranks a season. Size is the body and the boards, nothing else."""
    if attr == 'size':
        return BODY + ['p_trb'] + (['p_blk', 'p_orb'] if ext else [])
    k = PERF + SHOOT + BODY + AGE
    if attr in ('speed', 'bounce'):
        return k + (['p_stl', 'p_blk', 'p_orb'] if ext else [])
    if attr in ('perimeterDefense', 'interiorDefense'):
        k = k + ['alldef']
    if attr == 'ovr':
        k = k + ['as', 'allnba', 'alldef', 'mvp']
    return k + (EXTF if ext else [])



RATES = {}


def features(pid, s, center_weights=None):
    # (a first-year man is graded on his first year alone: next season's jump is not his yet)
    rookie = (PS[(pid, s)]['exp'] or 9) <= 1 or BY_PLAYER[pid][0] == s
    acc, raw_mp = blended(pid, s, *(center_weights or ((0.3, 0.0) if rookie else (0.3, 0.2))))
    rt = rates(acc)
    if center_weights is None:
        RATES[(pid, s)] = rt
    c = career.get(pid) or {}
    ht = num(c.get('ht_in_in')) or (79 if GROUP[pid] == 'big' else 76)
    a0, b, sd = WT_FIT[s]
    wt = num(c.get('wt')) or (a0 + b * ht)
    age = PS[(pid, s)]['age'] or 26
    h = HON[s].get(pid, {'as': 0, 'nba': 0, 'def': 0, 'mvp': 0})
    p = {k: pct(s, k, rt.get(k)) for k in PCT_KEYS}
    f = {
        'p_pts': p['pts36'], 'p_trb': p['trb36'], 'p_ast': p['ast36'], 'p_fta': p['fta36'], 'p_pf': p['pf36'], 'p_per': p['per'] if p['per'] is not None else 0.3,
        'p_ws': p['ws_48'] if p['ws_48'] is not None else 0.3, 'p_ts': p['ts'] if p['ts'] is not None else 0.3, 'p_fg': p['fg'] if p['fg'] is not None else 0.3,
        'p_mpg': p['mpg'], 'ftp': rt['ftp'], 'ht': (ht - 78) / 4.0, 'wtz': max(-3, min(3, (wt - a0 - b * ht) / sd)),
        'age': (age - 27) / 5.0, 'age2': ((age - 27) / 5.0) ** 2, 'young': max(0.0, 23 - age) / 3.0,
        'as': h['as'], 'allnba': h['nba'], 'alldef': h['def'], 'mvp': h['mvp'],
        'x3a36': rt['x3a36'], 'x3acc': rt['x3acc'], 'x3ar': rt['x3ar'],
        'p_stl': p['stl36'], 'p_blk': p['blk36'], 'p_orb': p['orb36'], 'p_bpm': p['bpm'], 'p_dbpm': p['dbpm'],
    }
    if 1995 <= s <= 1997:   # the line was moved in to 22 feet for three seasons: don't grade the extra makes as extra skill
        f['x3a36'] *= 0.75
        f['x3ar'] *= 0.75
        f['x3acc'] -= 0.02
    f['star_per'] = max(0.0, f['p_per'] - 0.8) * 5
    f['star_pts'] = max(0.0, f['p_pts'] - 0.8) * 5
    has_ext = all(f[k] is not None for k in ('p_stl', 'p_blk', 'p_orb', 'p_bpm', 'p_dbpm'))
    return f, has_ext, raw_mp


# ───────────────────────────────────── ridge ─────────────────────────────────────
def solve(A, b):
    n = len(A)
    M = [row[:] + [b[i]] for i, row in enumerate(A)]
    for i in range(n):
        piv = max(range(i, n), key=lambda r: abs(M[r][i]))
        M[i], M[piv] = M[piv], M[i]
        d = M[i][i]
        for j in range(i, n + 1):
            M[i][j] /= d
        for r in range(n):
            if r != i and M[r][i] != 0:
                f = M[r][i]
                for j in range(i, n + 1):
                    M[r][j] -= f * M[i][j]
    return [M[i][n] for i in range(n)]


class Ridge:
    def __init__(self, X, y, lam):
        n, k = len(X), len(X[0])
        self.mu = [sum(r[j] for r in X) / n for j in range(k)]
        self.sd = [math.sqrt(sum((r[j] - self.mu[j]) ** 2 for r in X) / n) or 1.0 for j in range(k)]
        Z = [[(r[j] - self.mu[j]) / self.sd[j] for j in range(k)] for r in X]
        self.b0 = sum(y) / n
        yc = [v - self.b0 for v in y]
        A = [[sum(Z[i][a] * Z[i][b] for i in range(n)) + (lam if a == b else 0) for b in range(k)] for a in range(k)]
        rhs = [sum(Z[i][a] * yc[i] for i in range(n)) for a in range(k)]
        self.beta = solve(A, rhs)

    def predict(self, x):
        return self.b0 + sum(self.beta[j] * (x[j] - self.mu[j]) / self.sd[j] for j in range(len(x)))


def r2(y, p):
    m = sum(y) / len(y)
    ss = sum((v - m) ** 2 for v in y)
    return 1 - sum((a - b) ** 2 for a, b in zip(y, p)) / ss if ss else 0


LAMBDA = 6.0
train = {'guard': [], 'big': []}
unmatched = []
for P in TODAYP:
    pid = P['pid']
    if not pid:
        unmatched.append(P['name'])
        continue
    have = [s for s in (2026, 2027, 2025) if (pid, s) in PS]
    if not have:
        unmatched.append(P['name'])
        continue
    center = 2026 if (pid, 2026) in PS and PS[(pid, 2026)]['mp'] >= 200 else max(have, key=lambda s: PS[(pid, s)]['mp'])
    # today's ratings describe the player now: lean on the season under way more than the historical smoothing does
    f, has_ext, raw = features(pid, center, (0.3, 0.6) if center == 2026 else (0.5, 0.2))
    vals = [P['attrs'][k] for k in TYPES[P['group']]]
    train[P['group']].append((P['name'], f, vals, ovr_exact(P['group'], vals)))
log('TRAINING SET (today\'s hand ratings joined to the dataset)')
log('  guards %d, bigs %d, not found in the dataset: %s' % (len(train['guard']), len(train['big']), ', '.join(unmatched) or 'none'))

MODELS = {}
FIT = []
for grp in ('guard', 'big'):
    rows = train[grp]
    for fs_name in ('core', 'ext'):
        targets = TYPES[grp] + ['ovr']
        for ti, t in enumerate(targets):
            keys = feature_keys(t, fs_name == 'ext')
            X = [[r[1][k] if r[1][k] is not None else 0.5 for k in keys] for r in rows]
            y = [r[2][ti] if t != 'ovr' else r[3] for r in rows]
            m = Ridge(X, y, LAMBDA)
            MODELS[(grp, fs_name, t)] = m
            pin = [m.predict(x) for x in X]
            cv = [0.0] * len(y)
            for fold in range(5):
                tr = [i for i in range(len(y)) if i % 5 != fold]
                te = [i for i in range(len(y)) if i % 5 == fold]
                mm = Ridge([X[i] for i in tr], [y[i] for i in tr], LAMBDA)
                for i in te:
                    cv[i] = mm.predict(X[i])
            FIT.append((grp, fs_name, t, r2(y, pin), sum(abs(a - b) for a, b in zip(y, pin)) / len(y), r2(y, cv), sum(abs(a - b) for a, b in zip(y, cv)) / len(y),
                        sum(1 for a, b in zip(y, cv) if abs(a - b) <= 1.0) / len(y)))
log('\nMODEL FIT  (ridge, lambda %.0f; "ext" adds steals/blocks/off. rebounds/BPM and is used from 1973-74, "core" before)' % LAMBDA)
log('  %-6s %-5s %-17s %6s %6s %7s %7s %9s' % ('group', 'set', 'attr', 'R2', 'MAE', 'cvR2', 'cvMAE', 'cv<=1grd'))
for grp, fsn, t, a, b, c, d, e in FIT:
    log('  %-6s %-5s %-17s %6.2f %6.2f %7.2f %7.2f %8.0f%%' % (grp, fsn, t, a, b, c, d, e * 100))

# ───────────────────────────── model every player-season ─────────────────────────────
PRED = {}   # (pid, s) -> {'attrs': [...], 'ovr': x, 'raw_mp': m}  for the player's own group
FEAT = {}


def predict(pid, s, grp):
    if (pid, s) not in FEAT:
        FEAT[(pid, s)] = features(pid, s)
    f, has_ext, raw = FEAT[(pid, s)]
    ext = has_ext and s >= 1974
    fsn = 'ext' if ext else 'core'

    def one(t):
        return MODELS[(grp, fsn, t)].predict([f[k] if f[k] is not None else 0.5 for k in feature_keys(t, ext)])
    return [one(t) for t in TYPES[grp]], one('ovr'), raw


def clip(v):
    return [min(11.0, max(0.0, x)) for x in v]


SLOT_BONUS = ((3, 4.0), (10, 3.0), (20, 2.0), (30, 1.0))
for (pid, s) in PS:
    grp = GROUP[pid]
    attrs, o, raw = predict(pid, s, grp)
    # a rookie or second-year man who barely played: his draft slot says something the box score can't yet
    r = PS[(pid, s)]
    d = DRAFT_OF.get(pid)
    if d and raw < PAD_MIN and (r['exp'] or 9) <= 2:
        o += (1 - raw / PAD_MIN) * next((b for lim, b in SLOT_BONUS if d[1] and d[1] <= lim), 0.0)
    PRED[(pid, s)] = {'attrs': attrs, 'ovr': o, 'raw_mp': raw}

# ─────────────────────── overall: this season's ranks on today's distribution ───────────────────────
TODAY_OVR = {g: sorted((ovr_exact(P['group'], [P['attrs'][k] for k in TYPES[g]]) for P in GAME['today'] if P['group'] == g), reverse=True) for g in ('guard', 'big')}
FLOOR = 60.0


def today_at(grp, idx):
    v = TODAY_OVR[grp]
    if idx <= len(v) - 1:
        lo = int(math.floor(idx))
        hi = min(lo + 1, len(v) - 1)
        return v[lo] + (v[hi] - v[lo]) * (idx - lo)
    return max(FLOOR, v[-1] - 0.06 * (idx - (len(v) - 1)))


FMAP = {}
for s in SEASONS:
    nteams = len(TEAMS_IN[s]) or 30
    for grp in ('guard', 'big'):
        ids = sorted((pid for (pid, ss) in PS if ss == s and GROUP[pid] == grp), key=lambda pid: -PRED[(pid, s)]['ovr'])
        for r, pid in enumerate(ids):
            FMAP[(pid, s)] = today_at(grp, r * 30.0 / nteams)

# the rank steps at the very top are coarse in a nine-club league (second to third best is six points), so half of the
# level comes from the same map pooled over every season (smooth in the model's overall), then eased across seasons
RANKMAP = dict(FMAP)
for grp in ('guard', 'big'):
    keys = [k for k in PS if GROUP[k[0]] == grp and k[1] <= TODAY]
    A = sorted(PRED[k]['ovr'] for k in keys)
    Bv = sorted(RANKMAP[k] for k in keys)
    for k in PS:
        if GROUP[k[0]] != grp:
            continue
        x = PRED[k]['ovr']
        i = min(len(A) - 1, max(0, int((bisect.bisect_left(A, x) + bisect.bisect_right(A, x)) / 2)))
        FMAP[k] = 0.5 * RANKMAP[k] + 0.5 * Bv[i]
BLEND = dict(FMAP)
for (pid, s) in PS:
    v, wsum = 0.7 * BLEND[(pid, s)], 0.7
    for n in (s - 1, s + 1):
        if n == s + 1 and BY_PLAYER[pid][0] == s:
            continue   # (a rookie's level is his own)
        if (pid, n) in BLEND:
            v += 0.15 * BLEND[(pid, n)]
            wsum += 0.15
    FMAP[(pid, s)] = v / wsum

# ───────────────────────── season composite: how good was this season, in league standard deviations ─────────────────────────
# PER, WS/48 and (from 1973-74) BPM as z-scores among that season's regulars, plus the award evidence that exists in
# every era (All-Star, All-NBA, MVP share), less a charge for a season mostly missed. It is what a legend's season is
# measured by against his own best, so a man who is the best big every year still has a shape (percentiles would cap).
ZREF = {}
for s in SEASONS:
    regs = [r for (pid, ss), r in PS.items() if ss == s and r['mp'] >= ref_min(s)]
    ZREF[s] = {}
    for k in ('per', 'ws_48', 'bpm'):
        v = [r[k] for r in regs if r.get(k) is not None]
        if len(v) >= 20:
            m = sum(v) / len(v)
            ZREF[s][k] = (m, math.sqrt(sum((x - m) ** 2 for x in v) / len(v)) or 1.0)
Z = {}
for (pid, s), r in PS.items():
    rt = RATES[(pid, s)]
    zs = [(rt[k] - ZREF[s][k][0]) / ZREF[s][k][1] for k in ('per', 'ws_48', 'bpm') if k in ZREF[s] and rt.get(k) is not None]
    z = sum(zs) / len(zs) if zs else 0.0
    h = HON[s].get(pid, {'as': 0, 'nba': 0, 'def': 0, 'mvp': 0})
    full = 1800.0 * SEASON_GAMES.get(s, 82) / 82.0
    Z[(pid, s)] = z + 0.2 * h['as'] + 0.3 * h['nba'] + 0.5 * h['mvp'] - 1.0 * max(0.0, 1 - r['mp'] / full)
ZRAW = dict(Z)
for (pid, s) in PS:   # eased with the seasons either side, so one odd year does not swing an arc
    v, wsum = 0.6 * ZRAW[(pid, s)], 0.6
    for n in (s - 1, s + 1):
        if (pid, n) in ZRAW:
            v += 0.2 * ZRAW[(pid, n)]
            wsum += 0.2
    Z[(pid, s)] = v / wsum


def exp_of_season(pid, s):
    e = PS[(pid, s)]['exp']
    return int(e) if e else BY_PLAYER[pid].index(s) + 1


# ───────────────────────────────── legends: anchors ─────────────────────────────────
GAP_PER_Z = 3.5          # overall points a legend gives up per standard deviation below his own best seasons
RISE_MAX = 9.8           # two grades' worth of overall: how far an MVP-level season may stand above the card
ANCH = collections.defaultdict(list)   # pid -> anchors, one per card
legend_rows = []
no_data = []
too_short = []
for L in LEGENDS:
    pid = L['pid']
    if not pid or pid not in BY_PLAYER:
        no_data.append(L['name'])
        continue
    grp = GROUP[pid]
    if grp != L['group']:
        continue   # (a second file entry in the other group: the majority file wins)
    seasons = BY_PLAYER[pid]
    cand = [s for s in seasons if L['y0'] <= s <= L['y1'] + 1 and any(ST.FR.get(t) == L['team'] for t in PS[(pid, s)]['teams'])]
    how = 'team+years'
    if not cand:
        cand = [s for s in seasons if L['y0'] < s <= L['y1']]
        how = 'years only'
    if not cand:
        cand = seasons[:]
        how = 'any season'
    if sum(PS[(pid, s)]['g'] for s in cand) < 20:
        too_short.append('%s (%s)' % (L['name'], L['team']))   # a card is not hung on a stint of a few games
        continue
    solid = [s for s in cand if PS[(pid, s)]['mp'] >= 1000] or cand
    solid = [s for s in solid if exp_of_season(pid, s) >= 3] or solid   # (the card is the finished player where the stint has one)
    peak = max(solid, key=lambda s: Z[(pid, s)])
    best = sorted((Z[(pid, s)] for s in solid), reverse=True)[:3]
    lv = [L['attrs'][k] for k in TYPES[grp]]
    lo = ovr_exact(grp, lv)
    off = [a - b for a, b in zip(lv, PRED[(pid, peak)]['attrs'])]          # for his other seasons: legend + (model then - model at peak)
    ANCH[pid].append({'peak': peak, 'off': off, 'cand': set(cand), 'zbest': sum(best) / len(best), 'res': [a - b for a, b in zip(lv, clip(PRED[(pid, peak)]['attrs']))],
                      'L': L, 'lv': lv, 'lovr': lo, 'how': how})
    legend_rows.append((L, pid, grp, peak, how))
for pid in list(ANCH):
    ANCH[pid].sort(key=lambda a: a['peak'])
    # two file entries landing on the same season: keep the one whose years are the tighter fit
    seen = {}
    for a in ANCH[pid]:
        if a['peak'] not in seen or (a['L']['y1'] - a['L']['y0']) < (seen[a['peak']]['L']['y1'] - seen[a['peak']]['L']['y0']):
            seen[a['peak']] = a
    ANCH[pid] = [seen[k] for k in sorted(seen)]


def stint_for(pid, s):
    A = ANCH[pid]
    inside = [an for an in A if s in an['cand']]
    if inside:
        return min(inside, key=lambda an: abs(an['peak'] - s)), True
    return min(A, key=lambda an: abs(an['peak'] - s)), False


def evidence(pid, s, T, card=None):
    """The awards of that season, read directly: the voters saw the games."""
    h = HON[s].get(pid, {'as': 0, 'nba': 0, 'def': 0, 'mvp': 0})
    top = 99.0 if card is None else card + RISE_MAX
    if h['mvp'] < 0.2:   # nobody outside the All-NBA teams reads like an All-NBA player
        cap = {1.0: 99.0, 0.7: 93.0, 0.5: 91.0}.get(h['nba'], 89.0 if s >= 1989 else 90.0)
        T = min(T, cap)
    if h['nba'] == 1.0:
        T = max(T, min(top, 90.0))
    elif h['nba'] == 0.7 and card is None:
        T = max(T, 87.0)
    if h['mvp'] >= 0.25:
        T = max(T, min(top, 89.0 + 9.0 * h['mvp']))
    if any(x[2] and x[1] == pid for x in AWARD[s].get('mvp', [])):
        T = max(T, min(top, 95.0))
    return T


def base_of(pid, an):
    """The level his arc hangs from: the card, plus half of what his best award season in the stint stands above it
    (a card far under an MVP season would otherwise give a saw-tooth: MVP year up, the years either side down at the card)."""
    if 'base' not in an:
        lifts = sorted((max(0.0, evidence(pid, s, an['lovr'], an['lovr']) - an['lovr']) for s in an['cand']), reverse=True)[:3]
        # (his three best award seasons, not one: a single MVP year does not raise a whole decade)
        an['base'] = an['lovr'] + 0.5 * sum(lifts) / 3.0
    return an['base']


def legend_T(pid, s):
    """Card minus a gap: how far the season sits below his own best, and never a finished player as a rookie."""
    an, inside = stint_for(pid, s)
    base = base_of(pid, an)
    d = an['zbest'] - Z[(pid, s)]
    gap = GAP_PER_Z * d
    gap = max(0.0 if inside else -5.0, min(24.0, gap))
    first = HON[s].get(pid, {}).get('nba', 0) == 1.0
    e = exp_of_season(pid, s)
    age = PS[(pid, s)]['age'] or 25
    if s == an['peak']:
        return evidence(pid, s, base - gap, an['lovr'])
    gap += 1.0 * max(0.0, 22 - age)   # a teenager is further from the finished player than his numbers say
    young_min = {1: (3.0, 6.0), 2: (1.0, 3.0), 3: (0.0, 1.0)}.get(e)
    if young_min:
        gap = max(gap, young_min[0] if first else young_min[1])
    T = base - gap
    T = max(T, min(base - 6.0, FMAP[(pid, s)] - 4.0))   # (never far under what the season itself ranks as in its league)
    # age fade: the card cannot hold an older man far above what the season itself ranks as (less for a part-time year).
    # From 30 he may sit 3 over it; from 34 that shrinks a point a year; once he has left the card's club, nothing over.
    lvl = FMAP[(pid, s)] - 4.0 * max(0.0, 1 - PS[(pid, s)]['mp'] / (2000.0 * SEASON_GAMES.get(s, 82) / 82.0))
    margins = []
    if age >= 30:
        margins.append(3.0 - max(0.0, age - 34.0))
    if not inside and s > an['peak']:
        margins.append(0.0)
    if margins:
        T = min(T, lvl + min(margins))
    T = evidence(pid, s, T, an['lovr'])
    if young_min and not first:   # (award votes don't make a rookie the finished player either)
        T = min(T, base - young_min[1] + 2.0, 91.0 if e == 1 else 99.0)
    return T


# era shape: how the owner's legends differ from the model, attr by attr, once the overall level is taken out
BINS = [(1952, 1972, 1966), (1973, 1984, 1979), (1985, 1996, 1991), (1997, 2008, 2003), (2009, 2030, 2016)]
SHAPE = {}
for grp in ('guard', 'big'):
    w = W[grp]
    for bi, (a, b, c) in enumerate(BINS):
        offs = []
        for pid, A in ANCH.items():
            if GROUP[pid] != grp:
                continue
            for an in A:
                if a <= an['peak'] <= b:
                    lvl = sum(o * w[k] for o, k in zip(an['res'], TYPES[grp]))
                    offs.append([o - lvl for o in an['res']])
        n = len(offs)
        SHAPE[(grp, bi)] = ([sum(o[i] for o in offs) / n * (n / (n + 4.0)) for i in range(10)] if n else [0.0] * 10, n)
SHAPE_RAW = dict(SHAPE)
# what is left for the newest legends is the model missing on stars, not an era effect: take it out, keep the difference
for grp in ('guard', 'big'):
    modern = SHAPE_RAW[(grp, len(BINS) - 1)][0]
    for bi in range(len(BINS)):
        v, n = SHAPE_RAW[(grp, bi)]
        SHAPE[(grp, bi)] = ([x - m for x, m in zip(v, modern)], n)
SHAPE_USE = 0.7


def shape_at(grp, s):
    cs = [c for _, _, c in BINS]
    if s <= cs[0]:
        v = SHAPE[(grp, 0)][0]
    elif s >= cs[-1]:
        v = SHAPE[(grp, len(BINS) - 1)][0]
    else:
        i = max(j for j in range(len(cs)) if cs[j] <= s)
        t = (s - cs[i]) / float(cs[i + 1] - cs[i])
        v = [x + (y - x) * t for x, y in zip(SHAPE[(grp, i)][0], SHAPE[(grp, i + 1)][0])]
    return [x * SHAPE_USE for x in v]


log('\nERA SHAPE (legend rating minus model at the legend\'s peak, overall level removed, shrunk; the era part = each row minus the newest row, applied at %.0f%% to non-legends)' % (SHAPE_USE * 100))
for grp in ('guard', 'big'):
    log('  %-5s %-9s n   %s' % (grp, 'peak in', ' '.join('%5s' % k[:5] for k in TYPES[grp])))
    for bi, (a, b, c) in enumerate(BINS):
        v, n = SHAPE_RAW[(grp, bi)]
        log('  %-5s %d-%d %2d  %s' % (grp, a, min(b, 2027), n, ' '.join('%+5.1f' % x for x in v)))

# local overall offset for non-legends: the legends near him in that season say how the owner grades that level
LEG_PTS = collections.defaultdict(list)   # (s, grp) -> [(level by rank, card-based level minus that)]
LEG_T = collections.defaultdict(list)     # (s, grp) -> legends' levels that season, best first
LEGT = {}
for pid in ANCH:
    for s in BY_PLAYER[pid]:
        t = legend_T(pid, s)
        LEGT[(pid, s)] = t
        LEG_PTS[(s, GROUP[pid])].append((FMAP[(pid, s)], t - FMAP[(pid, s)]))
        LEG_T[(s, GROUP[pid])].append(t)
for k in LEG_T:
    LEG_T[k].sort(reverse=True)
LOCAL_PRIOR = 1.5


def local_dovr(s, grp, x):
    pts = LEG_PTS.get((s, grp), [])
    num_, den = 0.0, LOCAL_PRIOR
    for xi, di in pts:
        k = math.exp(-((x - xi) / 4.0) ** 2 / 2)
        num_ += k * di
        den += k
    return num_ / den


# every player-season's overall, then the season's own awards as a last check on the order at the top
TFIN = {}
RAISED = []
for s in SEASONS:
    ids = [pid for (pid, ss) in PS if ss == s]
    for pid in ids:
        grp = GROUP[pid]
        if pid in ANCH:
            T = LEGT[(pid, s)]
        else:
            x = FMAP[(pid, s)]
            T = x + local_dovr(s, grp, x)
            lt = LEG_T.get((s, grp), [])
            if len(lt) >= 3:
                T = min(T, lt[2])   # the three best at a group in any season are men the game already calls legends
            e = exp_of_season(pid, s)   # a first or second-year man is not yet what his minutes say
            T -= {1: 0.25, 2: 0.12}.get(e, 0.0) * max(0.0, T - 76.0)
            T = evidence(pid, s, T)
        TFIN[(pid, s)] = min(99.0, max(58.0, T))
    order = sorted(ids, key=lambda pid: -TFIN[(pid, s)])

    def lift(pid, rank, why):
        need = TFIN[(order[rank - 1], s)] if len(order) >= rank else 0
        if TFIN[(pid, s)] < need:
            top = 99.0 if pid not in ANCH else stint_for(pid, s)[0]['lovr'] + RISE_MAX
            new = min(99.0, top, need + 0.3)
            RAISED.append((s, PS[(pid, s)]['name'], why, TFIN[(pid, s)], new))
            TFIN[(pid, s)] = new
    for pid in EOS[s].get(('All-NBA', '1st'), []):
        if (pid, s) in TFIN:
            lift(pid, 12, 'All-NBA first team into the top 12')
    order = sorted(ids, key=lambda pid: -TFIN[(pid, s)])
    mvp = [x[1] for x in AWARD[s].get('mvp', []) if x[2]]
    for pid in mvp:
        if (pid, s) in TFIN:
            lift(pid, 3, 'MVP into the top 3')

# ───────────────────────────── final attrs for a player-season ─────────────────────────────
# how freely each grade moves when a season's attrs are shifted to its overall: a young player is short on the head and
# the shot, not the legs; an old one has lost the legs and kept the head (career.js: the skills and reads don't age)
MOB = {None: {'jumpShot': 0.4, 'size': 0.15, 'speed': 0.6, 'bounce': 0.6},
       'young': {'jumpShot': 0.7, 'size': 0.1, 'speed': 0.3, 'bounce': 0.3, 'basketballIQ': 1.3, 'clutch': 1.3},
       'old': {'jumpShot': 0.4, 'size': 0.1, 'speed': 1.2, 'bounce': 1.2, 'basketballIQ': 0.4, 'clutch': 0.4, 'passing': 0.6, 'playmaking': 0.6}}


def settle(grp, a, T, phase=None, lb=None):
    """Shift the attrs together until the overall is T; return integers."""
    keys = TYPES[grp]
    m = [MOB[phase].get(k, 1.0) for k in keys]
    lb = lb or [0.0] * 10

    def at(d):
        return [min(11.0, max(l, v + d * mi)) for v, mi, l in zip(a, m, lb)]
    lo, hi = -16.0, 16.0
    for _ in range(40):
        mid = (lo + hi) / 2
        if ovr_exact(grp, at(mid)) < T:
            lo = mid
        else:
            hi = mid
    c = at((lo + hi) / 2)
    ints = [int(math.floor(v + 0.5)) for v in c]
    for _ in range(6):
        err = T - ovr_exact(grp, ints)
        if abs(err) <= 0.5:
            break
        sgn = 1 if err > 0 else -1
        best, bi = None, -1
        for i, k in enumerate(keys):
            if m[i] < 0.4 or not (max(0, math.ceil(lb[i] - 0.5)) <= ints[i] + sgn <= 11):
                continue
            step = W[grp][k] * 44 / 9.0
            if step > abs(err) * 2:
                continue
            sc = (c[i] - ints[i]) * sgn   # the attr that was rounded the wrong way for this the most
            if best is None or sc > best:
                best, bi = sc, i
        if bi < 0:
            break
        ints[bi] += sgn
    return ints


FINAL = {}


def final(pid, s, grp=None):
    own = GROUP[pid]
    grp = grp or own
    key = (pid, s, grp)
    if key in FINAL:
        return FINAL[key]
    T = TFIN[(pid, s)]
    age = PS[(pid, s)]['age'] or 27
    if pid in ANCH and grp == own:
        an, inside = stint_for(pid, s)
        if s == an['peak'] and abs(T - min(99.0, an['lovr'])) < 0.3:
            FINAL[key] = (list(an['lv']), 'legend')
            return FINAL[key]
        base = PRED[(pid, s)]['attrs']
        a = [min(v + o, lv + 1.0) for v, o, lv in zip(base, an['off'], an['lv'])]   # (no grade runs more than one past the card)
        phase = 'young' if (s < an['peak'] and age <= 24) else 'old' if (s > an['peak'] and age >= 32) else None
        tag = 'legend-arc'
        # a shot does not fall apart or appear from nowhere: it stays within a grade or so of the card, a little more for a big gap
        gapT = max(0.0, an['lovr'] - T)
        lbs = [max(0.0, lv - (1.0 + gapT / 6.0)) if k == 'jumpShot' else 0.0 for k, lv in zip(TYPES[grp], an['lv'])]
        FINAL[key] = (settle(grp, a, T, phase, lbs), tag)
        return FINAL[key]
    else:
        base = PRED[(pid, s)]['attrs'] if grp == own else predict(pid, s, grp)[0]
        sh = shape_at(grp, s)
        a = [v + o for v, o in zip(clip(base), sh)]
        phase = 'young' if age <= 23 else 'old' if age >= 32 else None
        tag = 'model'
    FINAL[key] = (settle(grp, a, T, phase), tag)
    return FINAL[key]


# legend error report: before = the model + overall calibration alone (no legend information for him)
def before_legend(pid, s):
    grp = GROUP[pid]
    P = PRED[(pid, s)]
    return settle(grp, clip(P['attrs']), min(99.0, max(58.0, FMAP[(pid, s)])))


log('\nLEGEND ANCHOR  (each legend\'s peak season in the matching stint; grades 0-11)')
errs_b = collections.defaultdict(list)
errs_a = collections.defaultdict(list)
ovr_b, ovr_a, within1_b, within1_a, worst = [], [], [], [], []
n_anch = 0
for pid, A in ANCH.items():
    grp = GROUP[pid]
    for an in A:
        n_anch += 1
        b = before_legend(pid, an['peak'])
        a, _ = final(pid, an['peak'])
        for k, lb, bb, aa in zip(TYPES[grp], an['lv'], b, a):
            errs_b[(grp, k)].append(abs(lb - bb))
            errs_a[(grp, k)].append(abs(lb - aa))
            within1_b.append(abs(lb - bb) <= 1)
            within1_a.append(abs(lb - aa) <= 1)
        ob, oa = ovr_exact(grp, b), ovr_exact(grp, a)
        ovr_b.append(abs(an['lovr'] - ob))
        ovr_a.append(abs(an['lovr'] - oa))
        worst.append((abs(an['lovr'] - ob), an['L']['name'], an['L']['team'], an['peak'], round(an['lovr']), round(ob)))
log('  legends in the files: %d entries; anchored: %d stints for %d players; no NBA seasons in the dataset: %s; not anchored (under 20 games in the stint): %s' % (len(LEGENDS), n_anch, len(ANCH), ', '.join(sorted(set(no_data))) or 'none', ', '.join(too_short) or 'none'))
log('  %-6s %-17s %10s %10s' % ('group', 'attr', 'MAE before', 'MAE after'))
for grp in ('guard', 'big'):
    for k in TYPES[grp]:
        log('  %-6s %-17s %10.2f %10.2f' % (grp, k, sum(errs_b[(grp, k)]) / len(errs_b[(grp, k)]), sum(errs_a[(grp, k)]) / len(errs_a[(grp, k)])))
allb = [e for v in errs_b.values() for e in v]
alla = [e for v in errs_a.values() for e in v]
log('  all attrs: MAE before %.2f -> after %.2f; within one grade before %.0f%% -> after %.0f%%' % (sum(allb) / len(allb), sum(alla) / len(alla), 100.0 * sum(within1_b) / len(within1_b), 100.0 * sum(within1_a) / len(within1_a)))
log('  overall: MAE before %.2f -> after %.2f' % (sum(ovr_b) / len(ovr_b), sum(ovr_a) / len(ovr_a)))
log('  biggest overall disagreements before anchoring (legend file vs model): ' + '; '.join('%s %s %d: file %d, model %d' % w[1:] for w in sorted(worst, reverse=True)[:12]))
log('  stints matched by years only or loosely: ' + (', '.join('%s (%s, %s)' % (L['name'], L['team'], how) for L, pid, grp, peak, how in legend_rows if how != 'team+years') or 'none'))

# ───────────────────────────────── rosters ─────────────────────────────────
LEG_NUM = {}
for L in LEGENDS:
    if L['pid'] and L.get('number') is not None:
        LEG_NUM.setdefault(L['pid'], []).append(L)


def jersey(pid, s, tid):
    for L in LEG_NUM.get(pid, []):
        if ST.FR.get(tid) == L['team'] and L['y0'] <= s <= L['y1'] + 1:
            try:
                return int(L['number'])
            except (TypeError, ValueError):
                return -1
    return -1


ROSTERS = {}     # season -> team -> [(pid, group, pos, starter)]
FLIPS = []
THIN = []
OVER13 = []
for s in range(ST.FIRST, ST.LAST + 1):
    by_team = collections.defaultdict(list)
    for (pid, ss), r in PS.items():
        if ss == s:
            by_team[r['team']].append(pid)
    ROSTERS[s] = {}
    for tid in sorted(TEAMS_IN[s]):
        ids = sorted(by_team.get(tid, []), key=lambda pid: -PS[(pid, s)]['t_mp'])
        grp_of = {pid: GROUP[pid] for pid in ids}
        # the real rotation is always in: the ten with the most minutes, anyone with 500 for this club, anyone who played
        # 1,000 that season wherever (a late trade), and a legend who played at all; then by minutes up to 13
        must = set(ids[:10]) | {p for p in ids if PS[(p, s)]['t_mp'] >= 500} | {p for p in ids if PS[(p, s)]['mp'] >= 1000 or (p in ANCH and PS[(p, s)]['mp'] >= 300)}
        keep = [p for p in ids if p in must]
        for p in ids:
            if len(keep) >= ROSTER_MAX:
                break
            if p not in must:
                keep.append(p)
        OVER13.append(max(0, len(keep) - ROSTER_MAX))
        rest = [p for p in ids if p not in keep]
        for grp, need in (('guard', 5), ('big', 4)):
            while sum(1 for p in keep if grp_of[p] == grp) < need:
                add = next((p for p in rest if grp_of[p] == grp), None)
                if add is None:
                    break
                rest.remove(add)
                keep.append(add)
        for grp, need in (('guard', 5), ('big', 4)):
            while sum(1 for p in keep if grp_of[p] == grp) < need:
                # the club really had fewer: move the nearest man across for this season (a tall wing to PF, a small PF to SF)
                other = [p for p in keep if grp_of[p] != grp]
                if len(other) <= (4 if grp == 'guard' else 5):
                    THIN.append((s, tid, grp, len(keep)))
                    break
                ht = lambda p: num((career.get(p) or {}).get('ht_in_in')) or 78   # noqa: E731
                # first a man the dataset lists there that season, never a legend if anyone else will do, then by height
                order = lambda p: (p in ANCH, GROUP_OF_POS.get(PS[(p, s)]['pos']) != grp, -ht(p) if grp == 'big' else ht(p))   # noqa: E731
                pick = min(other, key=order)
                grp_of[pick] = grp
                FLIPS.append((s, tid, PS[(pick, s)]['name'], grp))
        keep.sort(key=lambda pid: -PS[(pid, s)]['t_mp'])

        def start_score(pid):
            r = PS[(pid, s)]
            share = (r['t_gs'] / r['t_g']) if (r['t_gs'] is not None and r['t_g'] > 0) else None
            own = r['t_mp'] * (share if share is not None else 1.0)
            full_share = (r['gs'] / r['g']) if (r['gs'] is not None and r['g'] > 0) else None
            full = r['mp'] * (full_share if full_share is not None else 1.0) * 0.6
            return max(own, full)
        starters = set()
        for grp, n in (('guard', 3), ('big', 2)):
            starters.update(sorted((p for p in keep if grp_of[p] == grp), key=lambda p: -start_score(p))[:n])
        ROSTERS[s][tid] = [(pid, grp_of[pid], season_pos(pid, s, grp_of[pid]), 1 if pid in starters else 0) for pid in keep]

# ───────────────────────────────── write the era files ─────────────────────────────────
COLLEGE_CHANGED = collections.Counter()


def college_now_then(name, year):
    then = ST.college_then(name, year)
    if then != name:
        COLLEGE_CHANGED[(name, then)] += 1
    return then


def college_of(pid):
    c = (career.get(pid) or {}).get('colleges')
    if not c or c == 'NA':
        d = None
    else:
        d = c.split(',')[-1].strip()
    return d


def env(s):
    t = collections.defaultdict(float)
    for (pid, ss), rows in grouped.items():
        if ss != s:
            continue
        for r in rows:
            if is_multi(r['team']):
                continue
            for k in ('pts', 'fg', 'fga', 'ft', 'fta', 'x3p', 'x3pa', 'trb', 'ast'):
                t[k] += num(r[k]) or 0
    tg = sum((num(team_sum[(s, tid)]['w']) or 0) + (num(team_sum[(s, tid)]['l']) or 0) for tid in TEAMS_IN[s])
    la = league_avg.get(s, {})
    return {'ppg': round(t['pts'] / tg, 1), 'pace': num(la.get('pace')), 'fgPct': round(t['fg'] / t['fga'], 3), 'ftPct': round(t['ft'] / t['fta'], 3),
            'tpa': round(t['x3pa'] / tg, 1) if t['x3pa'] else 0, 'tpPct': round(t['x3p'] / t['x3pa'], 3) if t['x3pa'] else 0,
            'rpg': round(t['trb'] / tg, 1), 'apg': round(t['ast'] / tg, 1)}


def scoring_leader(s, pool):
    G = ST.fmt(s)['games']
    if s < 1970:   # the title went to total points until 1969-70
        return max(pool, key=lambda pid: PS[(pid, s)]['pts'] or 0)
    ok = [pid for pid in pool if PS[(pid, s)]['g'] >= 0.85 * G * (0.8 if s == 2020 else 1) or (PS[(pid, s)]['pts'] or 0) >= 1400.0 * G / 82]
    return max(ok, key=lambda pid: (PS[(pid, s)]['pts'] or 0) / PS[(pid, s)]['g'])


def build_era(era, first, last):
    pidx = {}
    players = []

    def idx(pid):
        if pid not in pidx:
            c = career.get(pid) or {}
            d = DRAFT_OF.get(pid)
            by = int(c['birth_date'][:4]) if c.get('birth_date') and c['birth_date'] != 'NA' else None
            nm = ST.NAME.get(pid) or PS[(pid, BY_PLAYER[pid][-1])]['name']
            pidx[pid] = len(players)
            players.append({'id': pid, 'n': nm, 'ht': int(num(c.get('ht_in_in')) or 0) or None, 'wt': int(num(c.get('wt')) or 0) or None, 'by': by, **({'bd': c['birth_date'][5:10]} if len(c.get('birth_date') or '') >= 10 else {}),
                            'hof': 1 if c.get('hof') == 'TRUE' else 0, 'col': college_now_then(college_of(pid), d[0] if d else BY_PLAYER[pid][0] - 1), 'd': [d[0], d[1], d[2]] if d else None})
        return pidx[pid]

    out = {'v': 1, 'sport': 'nba', 'era': era, 'first': first, 'last': last, 'attrs': {'guard': TYPES['guard'], 'big': TYPES['big']},
           'teams': {}, 'format': {}, 'env': {}, 'players': players, 'seasons': {}, 'draft': {}, 'honors': {}, 'lines': {}}
    for s in range(first, last + 1):
        S = str(s)
        teams = []
        for tid in sorted(TEAMS_IN[s]):
            r = team_sum[(s, tid)]
            city, nick = ST.split_name(r['team'])
            conf, div = ST.division(tid, s)
            c1, c2 = ST.colors(tid, s)
            teams.append({'id': tid, 'fr': ST.FR[tid], 'city': city, 'name': nick, 'conf': conf, 'div': div, 'w': int(num(r['w'])), 'l': int(num(r['l'])), 'color': c1, 'color2': c2})
        out['teams'][S] = teams
        out['format'][S] = ST.fmt(s)
        if s == 2020:   # the season was cut short: the most common number of games a club played
            gp = collections.Counter(t['w'] + t['l'] for t in teams)
            out['format'][S]['games'] = gp.most_common(1)[0][0]
            out['format'][S]['notes'] = 'Season stopped in March 2020 and finished in the Orlando bubble: clubs played %d to %d games (82 were scheduled; %d is the most common). A play-in decided the West eighth seed.' % (min(gp), max(gp), gp.most_common(1)[0][0])
        out['env'][S] = env(s)
        rows = []
        kept = []
        for tid in sorted(ROSTERS[s]):
            for pid, grp, pos, st in ROSTERS[s][tid]:
                attrs, _ = final(pid, s, grp)
                rows.append([idx(pid), tid, pos, st, jersey(pid, s, tid), int(PS[(pid, s)]['age'] or 0)] + attrs)
                kept.append(pid)
        out['seasons'][S] = rows
        # a season mostly missed (hurt, away, or signed late): the games he really played, under three quarters of the schedule
        gpm = {str(idx(pid)): int(PS[(pid, s)]['g']) for pid in kept if (PS[(pid, s)]['g'] or 0) < 0.75 * out['format'][S]['games']}
        if gpm: out.setdefault('gp', {})[S] = gpm
        kset = set(kept)
        # honors
        H = {}

        def first_idx(lst):
            return idx(lst[0]) if lst and lst[0] in kset else None

        def winner(a):
            w = sorted((x for x in AWARD[s].get(a, []) if x[2]), reverse=True)
            return idx(w[0][1]) if w and w[0][1] in kset else None
        H['mvp'] = winner('mvp')
        H['roy'] = winner('roy')
        co = [idx(x[1]) for x in sorted(AWARD[s].get('roy', []), reverse=True) if x[2] and x[1] in kset]
        if len(co) > 1:
            H['roy'] = co   # shared award: an array
        H['dpoy'] = winner('dpoy')
        H['smoy'] = winner('smoy')
        H['allNba'] = [[idx(p) for p in EOS[s].get(('All-NBA', n), []) if p in kset] for n in ('1st', '2nd', '3rd')]
        if not H['allNba'][2]:
            H['allNba'] = H['allNba'][:2]
        H['allDef'] = [[idx(p) for p in EOS[s].get(('All-Defense', n), []) if p in kset] for n in ('1st', '2nd')]
        if not H['allDef'][0]:
            H['allDef'] = []
        H['allStar'] = [idx(p) for p in ALLSTAR.get(s, []) if p in kset]
        H['champ'] = ST.CHAMPS[s]
        fm = ST.FINALS_MVP.get(s)
        H['finalsMvp'] = idx(fm) if fm in kset else None
        H['scoring'] = idx(scoring_leader(s, kept))
        out['honors'][S] = H
        top = sorted(kept, key=lambda pid: -PS[(pid, s)]['mp'])[:120]
        L = {}
        for pid in top:
            r = PS[(pid, s)]
            g = max(r['g'], 1)
            L[str(idx(pid))] = [int(r['g']), round(r['mp'] / g, 1), round((r['pts'] or 0) / g, 1), round((r['trb'] or 0) / g, 1), round((r['ast'] or 0) / g, 1),
                                int(round(1000 * (r['fg'] or 0) / r['fga'])) if r['fga'] else 0, int(round(1000 * (r['ft'] or 0) / r['fta'])) if r['fta'] else 0]
        out['lines'][S] = L
    # draft classes (keyed by the season the class first plays in). Everyone who reached these rosters, plus the
    # first two rounds in full; later-round picks who never played are left out to keep the file small.
    in_any = set(pidx)
    for s in range(first, last + 1):
        cls = []
        for r in DRAFT[s - 1]:
            pid = r['player_id']
            rnd = int(num(r['round']) or 0)
            pick = int(num(r['overall_pick']) or 0)
            col = None if r['college'] in ('NA', '') else college_now_then(r['college'], s - 1)
            if pid in in_any and DRAFT_OF.get(pid, (None,))[0] == s - 1:
                cls.append([pick, rnd, r['tm'], pidx[pid], '', col])
            elif rnd <= 2:
                cls.append([pick, rnd, r['tm'], -1, r['player'], col])
        out['draft'][str(s)] = cls
    # what a man was called at the time, where it differs from players[].n
    out['aka'] = {}
    for pid, spans in ST.AKA.items():
        if pid not in pidx:
            continue
        mine = [ss for ss in range(first, last + 1) if any(r[0] == pidx[pid] for r in out['seasons'][str(ss)])]
        got = [[max(a, min(mine)), min(b, max(mine)), nm] for a, b, nm in spans if mine and any(a <= ss <= b for ss in mine)]
        if got:
            out['aka'][str(pidx[pid])] = got
    # (aba: { "<players index>": [first, last] }, the ABA seasons of a man in this file, by the year each ended)
    aba = {str(i): [min(ABA_SEASONS[pid]), max(ABA_SEASONS[pid])] for pid, i in pidx.items() if ABA_SEASONS.get(pid)}
    if aba: out['aba'] = aba
    return out


os.makedirs(OUT_DIR, exist_ok=True)
SIZES = {}
for era, (a, b) in ERAS.items():
    data = build_era(era, a, b)
    path = os.path.join(OUT_DIR, 'nba-%s.json' % era)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, separators=(',', ':'), ensure_ascii=False)
    SIZES[era] = os.path.getsize(path)
    log('\nWROTE %s  %.0f KB  players %d  season rows %d' % (os.path.relpath(path, ROOT), SIZES[era] / 1024.0, len(data['players']), sum(len(v) for v in data['seasons'].values())))
log('\nAWARD LIFTS  (seasons raised after everything else so the MVP is in the top 3 and the All-NBA first team in the top 12; windows only)')
for s_, nm, why, was, new in RAISED:
    if any(a_ <= s_ <= b_ for a_, b_ in ERAS.values()):
        log('  %d %s: %s, %.1f -> %.1f' % (s_, nm, why, was, new))
exact_n = sum(1 for pid, A in ANCH.items() for an in A if final(pid, an['peak'])[1] == 'legend')
up = sorted(((TFIN[(pid, an['peak'])] - an['lovr'], an['L']['name'], an['peak'], an['lovr'], TFIN[(pid, an['peak'])]) for pid, A in ANCH.items() for an in A if TFIN[(pid, an['peak'])] > min(99, an['lovr']) + 0.3), reverse=True)
dn = sorted(((TFIN[(pid, an['peak'])] - an['lovr'], an['L']['name'], an['peak'], an['lovr'], TFIN[(pid, an['peak'])]) for pid, A in ANCH.items() for an in A if TFIN[(pid, an['peak'])] < min(99, an['lovr']) - 0.3))
log('\nCARD PEAKS LIFTED by that season\'s awards (%d): ' % len(up) + '; '.join('%s %d: card %.0f -> %.0f' % x[1:] for x in up))
log('\nCARD PEAKS HELD UNDER the card (%d; no All-NBA place that season, or a first/second-year peak): ' % len(dn) + '; '.join('%s %d: card %.0f -> %.0f' % x[1:] for x in dn))
log('\nCARDS: %d of %d anchored cards are reached exactly in the peak season; the rest are lifted by that season\'s awards or held under by the All-NBA ceiling' % (exact_n, sum(len(A) for A in ANCH.values())))
log('\nROSTER NOTES')
log('  player-seasons kept beyond 13 a club by the rotation rule (top ten by minutes, 500+ minutes for the club, 1,000+ that season, a legend with 300+): %d in %d club-seasons' % (sum(OVER13), sum(1 for x in OVER13 if x)))
log('  territorial picks marked pick 0 / round 0, the regular picks renumbered: ' + ', '.join(TERR_FIXED))
log('  school names set back to the name at the time (dataset string -> name used: rows): ' + '; '.join('%s -> %s: %d' % (a, b, n) for (a, b), n in sorted(COLLEGE_CHANGED.items())))
sf_bigs = sorted({L['name'] for L in LEGENDS if L['pid'] and L['group'] == 'big' and GROUP.get(L['pid']) == 'big' and (L['pos'] in ('SF', 'SG', 'PG') or collections.Counter(GROUP_OF_POS.get(PS[(L['pid'], ss)]['pos']) for ss in BY_PLAYER[L['pid']]).most_common(1)[0][0] == 'guard')})
log('  in the bigs group because the legends file has them there, though the dataset lists them mostly at guard/small forward: ' + ', '.join(sf_bigs))
log('  seasons moved across groups to give a club five guards / four bigs: %d' % len(FLIPS))
for f in FLIPS[:60]:
    log('    %d %s %s -> %s' % f)
log('  clubs still short after that: %s' % (THIN or 'none'))
with open(os.path.join(WORK, 'build_report.txt'), 'w', encoding='utf-8') as f:
    f.write('\n'.join(LOG) + '\n')
