#!/usr/bin/env python3
"""Checks and read-outs for src/data/eras/nba-60s.json and nba-90s.json.  usage: python3 scripts/eras/nba/validate.py"""
import collections, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '../../..'))
W = {'guard': dict(jumpShot=.14, speed=.14, size=.14, finishing=.14, basketballIQ=.14, passing=.08, handles=.08, perimeterDefense=.08, bounce=.03, clutch=.03),
     'big': dict(finishing=.15, size=.15, interiorDefense=.15, rebounding=.15, jumpShot=.09, bounce=.07, playmaking=.07, basketballIQ=.07, speed=.07, clutch=.03)}
GRP = {'PG': 'guard', 'SG': 'guard', 'SF': 'guard', 'PF': 'big', 'C': 'big'}
TEAM_COUNT = {1966: 9, 1967: 10, 1968: 12, 1969: 14, 1970: 14, 1971: 17, 1972: 17, 1973: 17, 1974: 17, 1975: 18, 1976: 18, 1977: 22, 1978: 22, 1979: 22, 1980: 22}
for y in range(1981, 1989): TEAM_COUNT[y] = 23
TEAM_COUNT[1989] = 25
for y in range(1990, 1996): TEAM_COUNT[y] = 27
for y in range(1996, 2005): TEAM_COUNT[y] = 29
for y in range(2005, 2021): TEAM_COUNT[y] = 30
CHAMPS_CHECK = {1966: 'BOS', 1967: 'PHI', 1970: 'NYK', 1971: 'MIL', 1975: 'GSW', 1977: 'POR', 1978: 'WSB', 1979: 'SEA', 1983: 'PHI', 1989: 'DET', 1990: 'DET',
                1996: 'CHI', 1999: 'SAS', 2004: 'DET', 2006: 'MIA', 2008: 'BOS', 2011: 'DAL', 2016: 'CLE', 2019: 'TOR', 2020: 'LAL'}
# a handful of real records and award winners to cross-check (own knowledge)
RECORD_CHECK = {(1966, 'BOS'): (54, 26), (1967, 'PHI'): (68, 13), (1972, 'LAL'): (69, 13), (1973, 'PHI'): (9, 73), (1986, 'BOS'): (67, 15), (1996, 'CHI'): (72, 10),
                (1999, 'SAS'): (37, 13), (2012, 'CHI'): (50, 16), (2016, 'GSW'): (73, 9), (2012, 'CHA'): (7, 59)}
AWARD_CHECK = {(1966, 'mvp'): 'Wilt Chamberlain', (1966, 'roy'): 'Rick Barry', (1970, 'mvp'): 'Willis Reed', (1970, 'roy'): 'Kareem Abdul-Jabbar', (1978, 'mvp'): 'Bill Walton',
               (1980, 'roy'): 'Larry Bird', (1980, 'finalsMvp'): 'Magic Johnson', (1985, 'roy'): 'Michael Jordan', (1988, 'dpoy'): 'Michael Jordan', (1986, 'mvp'): 'Larry Bird',
               (1996, 'mvp'): 'Michael Jordan', (1996, 'roy'): 'Damon Stoudamire', (1996, 'dpoy'): 'Gary Payton', (1996, 'smoy'): 'Toni Kukoč', (1997, 'roy'): 'Allen Iverson',
               (2001, 'mvp'): 'Allen Iverson', (2004, 'roy'): 'LeBron James', (2004, 'finalsMvp'): 'Chauncey Billups', (2011, 'mvp'): 'Derrick Rose', (2016, 'mvp'): 'Stephen Curry',
               (2016, 'scoring'): 'Stephen Curry', (1966, 'scoring'): 'Wilt Chamberlain', (1987, 'scoring'): 'Michael Jordan', (2020, 'mvp'): 'Giannis Antetokounmpo', (2020, 'scoring'): 'James Harden',
               (1975, 'finalsMvp'): 'Rick Barry', (2006, 'scoring'): 'Kobe Bryant', (1990, 'roy'): 'David Robinson', (1984, 'smoy'): 'Kevin McHale'}

fails = []
out = []


def p(*a):
    s = ' '.join(str(x) for x in a)
    print(s)
    out.append(s)


def check(ok, msg):
    if not ok:
        fails.append(msg)
        p('  FAIL: ' + msg)


def ovr(group, keys, vals):
    s = sum(v * W[group][k] for k, v in zip(keys, vals))
    return min(99, int(round(57 + ((s - 1) / 9) * 44 + 1e-9)))


ERA = {}
for era in ('60s', '90s'):
    path = os.path.join(ROOT, 'src/data/eras/nba-%s.json' % era)
    ERA[era] = json.load(open(path, encoding='utf-8'))
    ERA[era]['_size'] = os.path.getsize(path)
game_path = os.path.join(HERE, 'work/game_ratings.json')
GAME = json.load(open(game_path)) if os.path.exists(game_path) else None


def rows_of(D, s):
    """season rows as dicts with overall"""
    res = []
    for r in D['seasons'][str(s)]:
        g = GRP[r[2]]
        res.append({'i': r[0], 'n': D['players'][r[0]]['n'], 'id': D['players'][r[0]]['id'], 't': r[1], 'pos': r[2], 'st': r[3], 'num': r[4], 'age': r[5], 'g': g, 'a': r[6:],
                    'ovr': ovr(g, D['attrs'][g], r[6:])})
    return res


p('STRUCTURE')
for era, D in ERA.items():
    n_rows = 0
    for s in range(D['first'], D['last'] + 1):
        S = str(s)
        for k in ('teams', 'format', 'env', 'seasons', 'draft', 'honors', 'lines'):
            check(S in D[k], '%s %s missing in %s' % (era, S, k))
        teams = D['teams'][S]
        ids = [t['id'] for t in teams]
        check(len(ids) == TEAM_COUNT[s], '%d: %d teams, history says %d' % (s, len(ids), TEAM_COUNT[s]))
        check(len(set(ids)) == len(ids), '%d duplicate team ids' % s)
        for t in teams:
            check(t['fr'] and t['conf'] in ('East', 'West') and t['div'] and t['color'].startswith('#') and t['color2'].startswith('#') and t['w'] + t['l'] > 0, '%d %s team fields' % (s, t['id']))
        G = D['format'][S]['games']
        if s != 2020:
            # (2012-13: Boston and Indiana played 81, their April 16 game was cancelled and never made up)
            check(all(t['w'] + t['l'] == G or (s == 2013 and t['id'] in ('BOS', 'IND') and t['w'] + t['l'] == 81) for t in teams), '%d: W+L differs from format.games %d: %s' % (s, G, [(t['id'], t['w'] + t['l']) for t in teams if t['w'] + t['l'] != G]))
        check(sum(t['w'] for t in teams) == sum(t['l'] for t in teams), '%d league wins != losses' % s)
        rows = D['seasons'][S]
        n_rows += len(rows)
        seen = set()
        per_team = collections.defaultdict(list)
        for r in rows:
            check(len(r) == 16, '%d row length' % s)
            check(0 <= r[0] < len(D['players']), '%d bad player index' % s)
            check(r[1] in ids, '%d %s not a team that season' % (s, r[1]))
            check(r[2] in GRP, '%d bad pos %s' % (s, r[2]))
            check(r[0] not in seen, '%d duplicate player %s' % (s, D['players'][r[0]]['n']))
            seen.add(r[0])
            check(all(isinstance(v, int) and 0 <= v <= 11 for v in r[6:]), '%d attrs out of range for %s' % (s, D['players'][r[0]]['n']))
            check(sum(r[6:]) > 0, '%d all-zero attrs for %s' % (s, D['players'][r[0]]['n']))
            check(isinstance(r[5], int) and 17 <= r[5] <= 45, '%d age %s' % (s, r[5]))
            per_team[r[1]].append(r)
        for tid in ids:
            tr = per_team[tid]
            ng = sum(1 for r in tr if GRP[r[2]] == 'guard')
            nb = len(tr) - ng
            check(ng >= 5 and nb >= 4, '%d %s has %d guards / %d bigs' % (s, tid, ng, nb))
            st = [r for r in tr if r[3] == 1]
            check(len(st) == 5, '%d %s has %d starters' % (s, tid, len(st)))
            check(sum(1 for r in st if GRP[r[2]] == 'guard') == 3, '%d %s starters are not 3 guards + 2 bigs' % (s, tid))
            check(8 <= len(tr) <= 17, '%d %s roster size %d' % (s, tid, len(tr)))
        H = D['honors'][S]
        check(H['champ'] in ids, '%d champion %s not a team' % (s, H['champ']))
        check(H['mvp'] is not None and H['roy'] is not None and H['scoring'] is not None, '%d missing mvp/roy/scoring' % s)
        check((H['dpoy'] is not None) == (s >= 1983) and (H['smoy'] is not None) == (s >= 1983), '%d dpoy/smoy presence' % s)
        check((H['finalsMvp'] is not None) == (s >= 1969), '%d finals mvp presence' % s)
        check(len(H['allNba']) == (3 if s >= 1989 else 2) and all(len(x) == 5 for x in H['allNba']), '%d All-NBA teams %s' % (s, [len(x) for x in H['allNba']]))
        if s >= 1969:
            check(len(H['allDef']) == 2 and all(len(x) >= 5 for x in H['allDef']), '%d All-Defense %s' % (s, [len(x) for x in H['allDef']]))
        check((len(H['allStar']) >= 20) == (s != 1999), '%d all-stars %d' % (s, len(H['allStar'])))
        roys = H['roy'] if isinstance(H['roy'], list) else [H['roy']]
        check((len(roys) == 2) == (s in (1971, 2000)), '%d rookie of the year count %d' % (s, len(roys)))
        for i in [H['mvp'], H['scoring'], H['finalsMvp'], H['dpoy'], H['smoy']] + roys + H['allStar'] + [x for t in H['allNba'] for x in t]:
            check(i is None or i in seen, '%d honor index %s not on a roster that season' % (s, i))
        if s in CHAMPS_CHECK:
            check(H['champ'] == CHAMPS_CHECK[s], '%d champion %s, expected %s' % (s, H['champ'], CHAMPS_CHECK[s]))
        for d in D['draft'][S]:
            check(len(d) == 6 and (d[3] == -1 or 0 <= d[3] < len(D['players'])) and (d[3] != -1 or d[4]), '%d draft row %s' % (s, d))
        picks = [d[0] for d in D['draft'][S] if d[0] > 0]
        check(picks and min(picks) == 1 and len(set(picks)) == len(picks), '%d draft picks do not run from 1 without repeats' % s)
        check(all((d[0] == 0) == (d[1] == 0) for d in D['draft'][S]) and (s == 1966 or not any(d[0] == 0 for d in D['draft'][S])), '%d territorial marking' % s)
        check(100 <= len(D['lines'][S]) <= 120, '%d lines %d' % (s, len(D['lines'][S])))
        check((D['env'][S]['tpa'] > 0) == (s >= 1980) and D['format'][S]['threePoint'] == (s >= 1980), '%d three-point flags' % s)
    for k, spans in D.get('aka', {}).items():
        check(0 <= int(k) < len(D['players']) and all(len(x) == 3 and D['first'] <= x[0] <= x[1] <= D['last'] and x[2] != D['players'][int(k)]['n'] for x in spans), '%s aka entry %s' % (era, k))
    for (s, t), (w, l) in RECORD_CHECK.items():
        if D['first'] <= s <= D['last']:
            tm = next(x for x in D['teams'][str(s)] if x['id'] == t)
            check((tm['w'], tm['l']) == (w, l), '%d %s record %d-%d, expected %d-%d' % (s, t, tm['w'], tm['l'], w, l))
    for (s, k), name in AWARD_CHECK.items():
        if D['first'] <= s <= D['last']:
            i = D['honors'][str(s)][k]
            got = D['players'][i[0] if isinstance(i, list) else i]['n'] if i is not None else None
            check(got == name, '%d %s is %s, expected %s' % (s, k, got, name))
    p('  %s: %.0f KB, seasons %d-%d, %d players, %d season rows, %d draft rows' % (era, D['_size'] / 1024.0, D['first'], D['last'], len(D['players']), n_rows, sum(len(v) for v in D['draft'].values())))
def on_roster(name, s, team):
    D = ERA['60s'] if s <= 1990 else ERA['90s']
    return any(D['players'][r[0]]['n'] == name and r[1] == team for r in D['seasons'][str(s)])


for name, s, team in (('Kevin Garnett', 2015, 'MIN'), ('Steve Kerr', 1996, 'CHI'), ('Rick Barry', 1966, 'SFW'), ('Enes Kanter', 2020, 'BOS'), ('Ron Artest', 2004, 'IND')):
    check(on_roster(name, s, team), '%s is not on the %d %s roster' % (name, s, team))
b65 = [d for d in ERA['60s']['draft']['1966'] if d[3] != -1 and ERA['60s']['players'][d[3]]['n'] == 'Rick Barry']
check(b65 and b65[0][0] == 2, '1965 draft: Rick Barry should be the No. 2 pick, is %s' % (b65 and b65[0][0]))
gp20 = collections.Counter(t['w'] + t['l'] for t in ERA['90s']['teams']['2020'])
check(ERA['90s']['format']['2020']['games'] == gp20.most_common(1)[0][0], '2020 format.games is not the modal games played')
p('  NAMES OF THE TIME (aka: listed name -> [first season, last season, name then])')
for era, D in ERA.items():
    for k, spans in sorted(D.get('aka', {}).items(), key=lambda kv: D['players'][int(kv[0])]['n']):
        p('    %s  %-22s %s' % (era, D['players'][int(k)]['n'], '; '.join('%d-%d %s' % tuple(x) for x in spans)))
p('  1965 draft (class of 1966), first twelve rows: ' + '; '.join('%s %s' % ('T' if d[0] == 0 else d[0], ERA['60s']['players'][d[3]]['n'] if d[3] != -1 else d[4]) for d in sorted(ERA['60s']['draft']['1966'], key=lambda d: d[0])[:12]))
p('  2020 format.games %d (clubs played %s)' % (ERA['90s']['format']['2020']['games'], ', '.join('%d: %d clubs' % kv for kv in sorted(gp20.items()))))
p('  team counts per season: ' + ' '.join('%d:%d' % (s, len(D['teams'][str(s)])) for D in ERA.values() for s in range(D['first'], D['last'] + 1) if s in (1966, 1968, 1971, 1977, 1981, 1989, 1990, 1996, 2004, 2005, 2020)))
p('  games per season: ' + ' '.join('%d:%d' % (s, D['format'][str(s)]['games']) for D in ERA.values() for s in range(D['first'], D['last'] + 1) if s in (1966, 1967, 1968, 1990, 1996, 1999, 2012, 2020)))
p('  structure checks: %s' % ('ALL PASSED' if not fails else '%d FAILED' % len(fails)))


def D_for(s):
    return ERA['60s'] if s <= 1990 else ERA['90s']


p('\nTOP 10 OVERALL BY SEASON')
for s in (1966, 1972, 1980, 1986, 1996, 2003, 2010, 2016):
    rows = sorted(rows_of(D_for(s), s), key=lambda r: -r['ovr'])[:10]
    p('  %d: ' % s + ', '.join('%s %d' % (r['n'], r['ovr']) for r in rows))

p('\nMVP CHECK  (every season: the real MVP must be in the top 3 by overall, the real All-NBA first team inside the top 12)')
mvp_miss, nba_miss, mvp_rank = [], [], collections.Counter()
for D in ERA.values():
    for s in range(D['first'], D['last'] + 1):
        rows = sorted(rows_of(D, s), key=lambda r: -r['ovr'])
        rank = {}
        for r in rows:   # a tie shares the better rank
            rank[r['i']] = 1 + sum(1 for x in rows if x['ovr'] > r['ovr'])
        H = D['honors'][str(s)]
        mvp_rank[rank[H['mvp']]] += 1
        if rank[H['mvp']] > 3:
            mvp_miss.append('%d %s is #%d' % (s, D['players'][H['mvp']]['n'], rank[H['mvp']]))
        for i in H['allNba'][0]:
            if rank[i] > 12:
                nba_miss.append('%d %s is #%d' % (s, D['players'][i]['n'], rank[i]))
        check(rank[H['mvp']] <= 3, '%d MVP %s ranks %d' % (s, D['players'][H['mvp']]['n'], rank[H['mvp']]))
        check(all(rank[i] <= 12 for i in H['allNba'][0]), '%d All-NBA first team outside the top 12' % s)
p('  50 seasons: MVP ranked first in %d, second in %d, third in %d, lower in %d' % (mvp_rank[1], mvp_rank[2], mvp_rank[3], sum(v for k, v in mvp_rank.items() if k > 3)))
p('  MVP misses: ' + ('; '.join(mvp_miss) or 'none'))
p('  All-NBA first team misses: ' + ('; '.join(nba_miss) or 'none'))
for D in ERA.values():
    for s in range(D['first'], D['last'] + 1):
        rows = sorted(rows_of(D, s), key=lambda r: -r['ovr'])
        H = D['honors'][str(s)]
        p('  %d  MVP %-22s %d | top 5: %s' % (s, D['players'][H['mvp']]['n'], next(r['ovr'] for r in rows if r['i'] == H['mvp']), ', '.join('%s %d' % (r['n'], r['ovr']) for r in rows[:5])))

p('\nNO. 1 PICKS  (draft year, player: first-season overall -> best season overall in this file)')
for D in ERA.values():
    items = []
    for s in range(D['first'], D['last'] + 1):
        d = next((d for d in D['draft'][str(s)] if d[0] == 1), None)
        if d is None:
            continue
        if d[3] == -1:
            items.append('%d %s (never on these rosters)' % (s - 1, d[4]))
            continue
        seq = []
        for y in range(D['first'], D['last'] + 1):
            r = next((r for r in D['seasons'][str(y)] if r[0] == d[3]), None)
            if r:
                g = GRP[r[2]]
                seq.append((y, ovr(g, D['attrs'][g], r[6:])))
        if not seq:
            items.append('%d %s (first plays after this file ends)' % (s - 1, D['players'][d[3]]['n']))
            continue
        best = max(seq, key=lambda x: x[1])
        items.append('%d %s: %d (%d) -> %d (%d)' % (s - 1, D['players'][d[3]]['n'], seq[0][1], seq[0][0], best[1], best[0]))
    for i in range(0, len(items), 4):
        p('  ' + ';  '.join(items[i:i + 4]))

p('\nOVERALL DISTRIBUTION  (share of the rostered players in each band; up to 13 a club)')
BANDS = [(90, 100), (85, 90), (80, 85), (75, 80), (70, 75), (0, 70)]


def dist(ovrs, nteams):
    n = len(ovrs)
    return ' '.join('%4.1f%%' % (100.0 * sum(1 for o in ovrs if a <= o < b) / n) for a, b in BANDS) + '   90+ per club %.2f' % (sum(1 for o in ovrs if o >= 90) / float(nteams))


p('  %-22s %s' % ('', '  90+  85-89 80-84 75-79 70-74   <70'))
if GAME:
    tv = [ovr(P['group'], GAME['types'][P['group']], [P['attrs'][k] for k in GAME['types'][P['group']]]) for P in GAME['today']]
    p('  %-22s %s   (n %d, median %d)' % ('the game today', dist(tv, 30), len(tv), sorted(tv)[len(tv) // 2]))
    for g in ('guard', 'big'):
        v = sorted((ovr(P['group'], GAME['types'][g], [P['attrs'][k] for k in GAME['types'][g]]) for P in GAME['today'] if P['group'] == g), reverse=True)
        p('  %-22s best %s' % ('  today, ' + g + 's', v[:12]))
for s in (1966, 1970, 1975, 1980, 1985, 1990, 1996, 2000, 2005, 2010, 2015, 2020):
    D = D_for(s)
    rows = rows_of(D, s)
    nt = len(D['teams'][str(s)])
    per = collections.defaultdict(list)
    for r in rows:
        per[r['t']].append(r['ovr'])
    top8 = [o for v in per.values() for o in sorted(v, reverse=True)[:13]]
    st = sorted(r['ovr'] for r in rows if r['st'])
    bn = sorted(r['ovr'] for r in rows if not r['st'])
    p('  %-22s %s   (n %d, median %d; starters median %d, range %d-%d; bench median %d)' % ('%d' % s, dist(top8, nt), len(top8), sorted(top8)[len(top8) // 2], st[len(st) // 2], st[0], st[-1], bn[len(bn) // 2]))

p('\nWHAT THE CAREER SIM READS  (career.js fit(): a club\'s best three guards, best two bigs, next four; league medians. The sim is tuned to 83 / 80.5 / 75.5)')


def fit_meds(players):
    per = collections.defaultdict(lambda: {'guard': [], 'big': []})
    for t, g, o in players:
        per[t][g].append(o)
    G, Bg, Bn = [], [], []
    for t, d in per.items():
        gs, bs = sorted(d['guard'], reverse=True), sorted(d['big'], reverse=True)
        G.append(sum(gs[:3]) / 3.0)
        Bg.append(sum(bs[:2]) / 2.0)
        rest = sorted(gs[3:] + bs[2:], reverse=True)[:4]
        Bn.append(sum(rest) / max(1, len(rest)))
    med = lambda v: sorted(v)[len(v) // 2]   # noqa: E731
    return '%.1f / %.1f / %.1f   (best club %.1f / %.1f, worst %.1f / %.1f)' % (med(G), med(Bg), med(Bn), max(G), max(Bg), min(G), min(Bg))


if GAME:
    p('  the game today   ' + fit_meds([(P['team'], P['group'], ovr(P['group'], GAME['types'][P['group']], [P['attrs'][k] for k in GAME['types'][P['group']]])) for P in GAME['today']]))
for s in (1966, 1970, 1975, 1980, 1985, 1990, 1996, 2000, 2005, 2010, 2015, 2020):
    p('  %d             ' % s + fit_meds([(r['t'], r['g'], r['ovr']) for r in rows_of(D_for(s), s)]))

p('\nLEAGUE-AVERAGE JUMP SHOT BY SEASON  (starters only / everyone; guards group and bigs group)')
line = []
for s in list(range(1966, 1991, 3)) + list(range(1996, 2021, 3)):
    rows = rows_of(D_for(s), s)

    def avg(sel):
        v = [r['a'][0] for r in rows if sel(r)]
        return sum(v) / len(v)
    p('  %d  guards %.2f / %.2f   bigs %.2f / %.2f   all %.2f      (size: guards %.2f bigs %.2f; bigs rebounding %.2f, finishing %.2f, interior D %.2f)' % (
        s, avg(lambda r: r['g'] == 'guard' and r['st']), avg(lambda r: r['g'] == 'guard'), avg(lambda r: r['g'] == 'big' and r['st']), avg(lambda r: r['g'] == 'big'), avg(lambda r: True),
        sum(r['a'][7] for r in rows if r['g'] == 'guard') / sum(1 for r in rows if r['g'] == 'guard'), sum(r['a'][7] for r in rows if r['g'] == 'big') / sum(1 for r in rows if r['g'] == 'big'),
        sum(r['a'][2] for r in rows if r['g'] == 'big') / sum(1 for r in rows if r['g'] == 'big'), sum(r['a'][1] for r in rows if r['g'] == 'big') / sum(1 for r in rows if r['g'] == 'big'),
        sum(r['a'][4] for r in rows if r['g'] == 'big') / sum(1 for r in rows if r['g'] == 'big')))
if GAME:
    tg = [P['attrs']['jumpShot'] for P in GAME['today'] if P['group'] == 'guard']
    tb = [P['attrs']['jumpShot'] for P in GAME['today'] if P['group'] == 'big']
    p('  the game today: guards %.2f, bigs %.2f, all %.2f' % (sum(tg) / len(tg), sum(tb) / len(tb), (sum(tg) + sum(tb)) / (len(tg) + len(tb))))
p('  best jump shots, 1966: ' + ', '.join('%s %d' % (r['n'], r['a'][0]) for r in sorted(rows_of(ERA['60s'], 1966), key=lambda r: -r['a'][0])[:8]))
p('  best jump shots, 1972: ' + ', '.join('%s %d' % (r['n'], r['a'][0]) for r in sorted(rows_of(ERA['60s'], 1972), key=lambda r: -r['a'][0])[:8]))
p('  best jump shots, 1996: ' + ', '.join('%s %d' % (r['n'], r['a'][0]) for r in sorted(rows_of(ERA['90s'], 1996), key=lambda r: -r['a'][0])[:8]))
p('  best jump shots, 2016: ' + ', '.join('%s %d' % (r['n'], r['a'][0]) for r in sorted(rows_of(ERA['90s'], 2016), key=lambda r: -r['a'][0])[:8]))

p('\nCAREER ARCS  (season age team pos overall | the attrs that should move)')
ARCS = [('abdulka01', ['finishing', 'speed', 'bounce', 'basketballIQ']), ('birdla01', ['jumpShot', 'passing', 'speed', 'basketballIQ']), ('johnsma02', ['passing', 'jumpShot', 'speed', 'basketballIQ']),
        ('jordami01', ['jumpShot', 'finishing', 'speed', 'bounce', 'basketballIQ']), ('bryanko01', ['jumpShot', 'finishing', 'speed', 'bounce', 'basketballIQ']),
        ('duncati01', ['finishing', 'interiorDefense', 'speed', 'bounce', 'basketballIQ']), ('jamesle01', ['jumpShot', 'finishing', 'speed', 'bounce', 'basketballIQ']),
        ('curryst01', ['jumpShot', 'handles', 'speed', 'basketballIQ']), ('duranke01', ['jumpShot', 'finishing', 'speed', 'basketballIQ']), ('nowitdi01', ['jumpShot', 'finishing', 'speed', 'basketballIQ'])]
for pid, keys in ARCS:
    for era, D in ERA.items():
        idx = next((i for i, pl in enumerate(D['players']) if pl['id'] == pid), None)
        if idx is None:
            continue
        p('  %s (%s file)   %s' % (D['players'][idx]['n'], era, ' '.join(k[:6] for k in keys)))
        segs = []
        for s in range(D['first'], D['last'] + 1):
            for r in D['seasons'][str(s)]:
                if r[0] == idx:
                    g = GRP[r[2]]
                    segs.append('%d %d %s %s %d | %s' % (s, r[5], r[1], r[2], ovr(g, D['attrs'][g], r[6:]), ' '.join(str(r[6 + D['attrs'][g].index(k)]) if k in D['attrs'][g] else '-' for k in keys)))
        for i in range(0, len(segs), 4):
            p('    ' + '    '.join(segs[i:i + 4]))

p('\nOLD MEN  (every player rated 88+ at age 35 or older, with his whole arc in that file: season age overall)')
for era, D in ERA.items():
    olds = {}
    for s in range(D['first'], D['last'] + 1):
        for r in rows_of(D, s):
            if r['age'] >= 35 and r['ovr'] >= 88:
                olds[r['i']] = r['n']
    for i, n in sorted(olds.items(), key=lambda kv: kv[1]):
        seq = []
        for s in range(D['first'], D['last'] + 1):
            for r in D['seasons'][str(s)]:
                if r[0] == i:
                    g = GRP[r[2]]
                    seq.append('%d %d %d' % (s % 100, r[5], ovr(g, D['attrs'][g], r[6:])))
        p('  %s (%s): ' % (n, era) + ', '.join(seq))
p('  arcs asked for: ')
for pid in ('olajuha01', 'unselwe01', 'rosede01'):
    for era, D in ERA.items():
        i = next((k for k, pl in enumerate(D['players']) if pl['id'] == pid), None)
        if i is None:
            continue
        seq = []
        for s in range(D['first'], D['last'] + 1):
            for r in D['seasons'][str(s)]:
                if r[0] == i:
                    g = GRP[r[2]]
                    seq.append('%d %d %d' % (s % 100, r[5], ovr(g, D['attrs'][g], r[6:])))
        if seq:
            p('  %s (%s): ' % (D['players'][i]['n'], era) + ', '.join(seq))

p('\nDRAFT CLASSES  (top 10 picks: pick, club, player, overall in his first season on these rosters)')
for y in (1966, 1970, 1980, 1985, 1997, 1999, 2004, 2010):
    for D in ERA.values():
        key = str(y + 1)   # the class drafted in year y first plays in season y+1
        if key not in D['draft']:
            continue
        items = []
        for d in sorted(D['draft'][key], key=lambda d: d[0])[:10]:
            if d[3] == -1:
                items.append('%d %s %s (never on these rosters)' % (d[0], d[2], d[4]))
                continue
            first = None
            for s in range(D['first'], D['last'] + 1):
                r = next((r for r in D['seasons'][str(s)] if r[0] == d[3]), None)
                if r:
                    g = GRP[r[2]]
                    first = (s, ovr(g, D['attrs'][g], r[6:]))
                    break
            items.append('%d %s %s %s' % (d[0], d[2], D['players'][d[3]]['n'], ('%d' % first[1] + ('' if first[0] == y + 1 else ' (first played %d)' % first[0])) if first else '(after this file ends)'))
        p('  %d draft: ' % y + '; '.join(items))

p('\nRESULT: %s' % ('all checks passed' if not fails else '%d checks FAILED' % len(fails)))
with open(os.path.join(HERE, 'work/validate_report.txt'), 'w', encoding='utf-8') as f:
    f.write('\n'.join(out) + '\n')
sys.exit(1 if fails else 0)
