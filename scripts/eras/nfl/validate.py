#!/usr/bin/env python3
"""Checks the two era files and prints the evidence for REPORT.md.
Usage: python3 scripts/eras/nfl/validate.py [<work dir with game.json>]   (run build.py first)"""
import sys, os, json, collections, gzip
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from model import ovr_of, W, ol_size, dl_size, lb_size, db_size
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
work = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'work')
G = json.load(open(os.path.join(work, 'game.json')))
STARTERS = {'k': 1, 'qb': 1, 'rb': 1, 'wr': 3, 'te': 1, 'ol': 5, 'db': 4, 'dl': 4, 'lb': 3}
KEEP = {'k': 1, 'qb': 2, 'rb': 2, 'wr': 4, 'te': 2, 'ol': 5, 'db': 5, 'dl': 5, 'lb': 4}
TEAMS = lambda y: 24 if y == 1966 else 25 if y == 1967 else 26 if y <= 1975 else 28 if y <= 1994 else 30 if y <= 1998 else 31 if y <= 2001 else 32
ORDER = ('qb', 'rb', 'wr', 'te', 'ol', 'dl', 'lb', 'db', 'k')
fails = []
def check(ok, msg):
    if not ok: fails.append(msg)

def q(v, p):
    v = sorted(v); return v[min(len(v) - 1, int(p * len(v)))] if v else 0

D = {}
for era in ('60s', '90s'):
    path = os.path.join(ROOT, 'src', 'data', 'eras', 'nfl-%s.json' % era)
    raw = open(path, 'rb').read(); D[era] = json.loads(raw)
    print('FILE nfl-%s.json: %d bytes (%.2f MB), gzip %d bytes' % (era, len(raw), len(raw) / 1e6, len(gzip.compress(raw))))

def ovr(d, row):
    g = row[2]; keys = d['attrs'][g]; return ovr_of(g, dict(zip(keys, row[7:])))

print('\n== 1. STRUCTURE ==')
for era, d in D.items():
    P = d['players']; nrow = 0; bad_attr = 0; dup = 0; ids = set(p['id'] for p in P)
    check(len(ids) == len(P), era + ': player ids not unique')
    tc = []; grp_fail = collections.Counter(); st_fail = collections.Counter(); slot_fail = collections.Counter(); dual = 0
    for y in range(d['first'], d['last'] + 1):
        Y = str(y); teams = d['teams'][Y]; tid = [t['id'] for t in teams]
        check(len(teams) == TEAMS(y), '%s %d: %d teams, history says %d' % (era, y, len(teams), TEAMS(y)))
        check(len(set(tid)) == len(tid), '%s %d: team ids repeat' % (era, y))
        tc.append(len(teams))
        g_ = d['format'][Y]['games']
        for t in teams:
            if y not in (1982, 1987): check(t['w'] + t['l'] + t['t'] == g_, '%s %d %s: %d-%d-%d is not %d games' % (era, y, t['id'], t['w'], t['l'], t['t'], g_))
            else: check(t['w'] + t['l'] + t['t'] == g_, '%s %d %s strike-year games %d' % (era, y, t['id'], t['w'] + t['l'] + t['t']))
        for i_, ln in d['lines'][Y].items():
            check(ln[0] <= g_, '%s %d: stat line of %s has %d games in a %d-game season' % (era, y, P[int(i_)]['n'], ln[0], g_))
        by = collections.defaultdict(list)
        for r in d['seasons'][Y]:
            nrow += 1; g = r[2]
            check(0 <= r[0] < len(P), 'bad player index'); check(r[1] in tid, '%s %d: row for unknown team %s' % (era, y, r[1]))
            check(len(r) == 7 + len(d['attrs'][g]), 'row length')
            if any((not isinstance(a, int)) or a < 0 or a > 11 for a in r[7:]): bad_attr += 1
            by[r[1]].append(r)
        for t in tid:
            L = by[t]; seen = collections.Counter(r[0] for r in L); dual += sum(1 for v in seen.values() if v > 1)
            for g in ORDER:
                n = sum(1 for r in L if r[2] == g); s = sum(1 for r in L if r[2] == g and r[4] == 1)
                if n < KEEP[g]: grp_fail[g] += 1
                if s != STARTERS[g]: st_fail[g] += 1
            if sorted(r[3] for r in L if r[2] == 'ol' and r[4]) != ['C', 'LG', 'LT', 'RG', 'RT']: slot_fail['ol one starter per slot'] += 1
            if collections.Counter(r[3] for r in L if r[2] == 'dl' and r[4]) != {'edge': 2, 'dt': 2}: slot_fail['dl 2 edge + 2 dt'] += 1
            if collections.Counter(r[3] for r in L if r[2] == 'db' and r[4]) != {'cb': 2, 's': 2}: slot_fail['db 2 cb + 2 s'] += 1
            for r in L:
                if r[2] in ('ol', 'dl', 'db'): check(r[3] in {'ol': ('LT', 'LG', 'C', 'RG', 'RT'), 'dl': ('edge', 'dt'), 'db': ('cb', 's')}[r[2]], 'bad sub %s' % r[3])
        for k in ('mvp', 'champ'): check(d['honors'][Y].get(k) is not None, '%s %d: no %s' % (era, y, k))
        check(len(d['draft'][Y]) >= 150, '%s %d: only %d draft rows' % (era, y, len(d['draft'][Y])))
    check(bad_attr == 0, '%s: %d rows with a rating outside 0-11' % (era, bad_attr))
    check(not grp_fail, '%s: team-seasons under the keep minimum: %s' % (era, dict(grp_fail)))
    check(not st_fail, '%s: team-seasons with the wrong starter count: %s' % (era, dict(st_fail)))
    print('%s: %d players, %d season rows, %d team-seasons; teams per season %s' % (era, len(P), nrow, sum(tc), ' '.join('%d:%d' % (y, n) for y, n in zip(range(d['first'], d['last'] + 1), tc) if y in (d['first'], 1967, 1968, 1970, 1976, 1995, 1999, 2002, d['last']))))
    print('   ratings outside 0-11: %d | under keep minimum: %s | wrong starter count: %s | slot rules not met (roster did not allow): %s | men listed twice on a club (kicker who also started at a position): %d' % (bad_attr, dict(grp_fail) or 'none', dict(st_fail) or 'none', dict(slot_fail) or 'none', dual))
    jn = sum(1 for y in d['seasons'] for r in d['seasons'][y] if r[5] >= 0)
    print('   jersey numbers known: %d of %d rows | honours filled (mvp/opoy/dpoy/oroy/droy/sbMvp): %s' % (jn, nrow, ' '.join('%s %d/%d' % (k, sum(1 for y in d['honors'] if d['honors'][y].get(k) is not None), len(d['honors'])) for k in ('mvp', 'opoy', 'dpoy', 'oroy', 'droy', 'sbMvp'))))
    # size rule
    szbad = 0
    for y in d['seasons']:
        for r in d['seasons'][y]:
            g = r[2]
            if g in ('ol', 'dl', 'lb', 'db'):
                p = P[r[0]]; a = dict(zip(d['attrs'][g], r[7:]))
                # (the row's size uses that season's listed weight, so allow one grade against the career weight in players[])
                exp = ol_size(p['ht'], p['wt']) if g == 'ol' else dl_size(p['ht'], p['wt'], r[3]) if g == 'dl' else lb_size(p['ht'], p['wt']) if g == 'lb' else db_size(p['ht'], p['wt'], r[3])
                if abs(exp - a['size']) > 3: szbad += 1
    print('   OL/DL/LB/DB size more than 3 grades from the formula on the career bio (legends keep the file\'s size; weights change by season): %d rows' % szbad)

print('\n== 2. RELOCATIONS / EXPANSION (team id, city, name by season) ==')
def trail(fr):
    out = []; last = None
    for era, d in D.items():
        for y in range(d['first'], d['last'] + 1):
            t = [t for t in d['teams'][str(y)] if t['fr'] == fr]
            cur = '%s %s %s' % (t[0]['id'], t[0]['city'], t[0]['name']) if t else 'absent'
            if cur != last: out.append('%d %s' % (y, cur)); last = cur
    return ' -> '.join(out)
for fr in ('NE', 'LV', 'IND', 'ARI', 'LAR', 'CLE', 'BAL', 'TEN', 'HOU', 'LAC', 'SEA', 'TB', 'CAR', 'JAX', 'NO', 'CIN'): print('  %s: %s' % (fr, trail(fr)))
d = D['60s']
for y in (1966, 1969, 1970, 1976, 1977, 1982, 1987):
    f = d['format'][str(y)]; print('  %d: %d games, seeds %s, byes %d, rounds %s' % (y, f['games'], f.get('seedsBy') or f['seeds'], f['byes'], f.get('roundsBy') or f['rounds']))
    if y in (1966, 1976): print('     ' + ' | '.join('%s: %s' % (dv, ' '.join('%s %d-%d-%d' % (t['id'], t['w'], t['l'], t['t']) for t in d['teams'][str(y)] if t['div'] == dv)) for dv in sorted(set(t['div'] for t in d['teams'][str(y)]))))
d = D['90s']
for y in (1995, 2002, 2019):
    f = d['format'][str(y)]; print('  %d: %d games, seeds %s, byes %d, rounds %s' % (y, f['games'], f['seeds'], f['byes'], f['rounds']))
print('  champions: ' + ' '.join('%s:%s' % (y, D[e]['honors'][y]['champ']) for e in D for y in sorted(D[e]['honors'])))

print('\n== 3. TOP 5 OVERALL BY POSITION ==')
for era, y in (('60s', 1966), ('60s', 1967), ('60s', 1972), ('60s', 1973), ('60s', 1978), ('60s', 1984), ('60s', 1986), ('90s', 1995), ('90s', 1998), ('90s', 2000), ('90s', 2004), ('90s', 2007), ('90s', 2013)):
    d = D[era]; print('  ' + str(y))
    for g in ORDER:
        L = sorted(((ovr(d, r), d['players'][r[0]]['n'], r[1]) for r in d['seasons'][str(y)] if r[2] == g), reverse=True)[:5]
        print('    %s: %s' % (g.upper(), ', '.join('%s %s %d' % (n, t, o) for o, n, t in L)))

print('\n== 4. CAREER ARCS (season:team OVR) ==')
def arc(era, name):
    d = D[era]; ids = [i for i, p in enumerate(d['players']) if p['n'] == name]
    best = None
    for i in ids:
        rows = [(int(y), r) for y in d['seasons'] for r in d['seasons'][y] if r[0] == i and not (r[2] == 'k' and any(r2[0] == i and r2[2] != 'k' for r2 in d['seasons'][y]))]
        if best is None or len(rows) > len(best[1]): best = (i, rows)
    if not best: print('  %s: NOT FOUND' % name); return
    i, rows = best; p = d['players'][i]
    print('  %s (%s, b.%d, draft %s): %s' % (name, rows[0][1][2].upper(), p['by'], p['d'], ' '.join('%d:%s %d' % (y, r[1], ovr(d, r)) for y, r in sorted(rows))))
for n in ('Joe Namath', 'Roger Staubach', 'Walter Payton', 'Joe Montana', 'Jerry Rice', 'Lawrence Taylor'): arc('60s', n)
for n in ('Peyton Manning', 'Tom Brady', 'Randy Moss', 'Ray Lewis', 'LaDainian Tomlinson', 'Ed Reed', 'Aaron Donald'): arc('90s', n)

print('\n== 5. DRAFT CLASSES: first 10 picks, rookie-year overall -> peak overall in the file ==')
for era, y in (('60s', 1966), ('60s', 1970), ('60s', 1975), ('60s', 1981), ('60s', 1983), ('90s', 1996), ('90s', 1998), ('90s', 2001), ('90s', 2004), ('90s', 2011)):
    d = D[era]; out = []
    for row in d['draft'][str(y)][:10]:
        pick, rnd, team, i, nm, pos, col = row
        if i < 0: out.append('%d %s %s (%s) no kept roster season' % (pick, team, nm, pos)); continue
        ov = sorted((int(yy), ovr(d, r)) for yy in d['seasons'] for r in d['seasons'][yy] if r[0] == i)
        rook = [o for yy, o in ov if yy <= y + 1]
        out.append('%d %s %s (%s) %s -> %d' % (pick, team, d['players'][i]['n'], pos, ('%d' % ov[0][1]) + ('' if ov[0][0] == y else ' in %d' % ov[0][0]), max(o for _, o in ov)))
    print('  %d (%d rows in file): %s' % (y, len(d['draft'][str(y)]), '; '.join(out)))

print('\n== 6. ERA TREND: league-average QB accuracy / legs (starters), K power / accuracy, OL starter weight and size ==')
for era, d in D.items():
    ln = []
    for y in range(d['first'], d['last'] + 1, 3):
        R = d['seasons'][str(y)]; kq = d['attrs']['qb']; kk = d['attrs']['k']; ko = d['attrs']['ol']
        qb = [r for r in R if r[2] == 'qb' and r[4]]; ks = [r for r in R if r[2] == 'k']; ol = [r for r in R if r[2] == 'ol' and r[4]]
        av = lambda rows, keys, k: sum(r[7 + keys.index(k)] for r in rows) / max(1, len(rows))
        ln.append('%d qbAcc %.1f qbLegs %.1f qbOVR %.0f | kPow %.1f kAcc %.1f kOVR %.0f | olWt %.0f olSize %.1f | env cmp%% %.1f fg%% %.1f ppg %.1f' % (y, av(qb, kq, 'accuracy'), av(qb, kq, 'legs'), sum(ovr(d, r) for r in qb) / len(qb), av(ks, kk, 'power'), av(ks, kk, 'accuracy'), sum(ovr(d, r) for r in ks) / len(ks),
                  sum(d['players'][r[0]]['wt'] for r in ol) / len(ol), av(ol, ko, 'size'), d['env'][str(y)]['cmpPct'], d['env'][str(y)]['fgPct'], d['env'][str(y)]['ppg']))
    print('  ' + '\n  '.join(ln))
now = G['now']
print('  today (game files): qbAcc %.1f qbLegs %.1f (starters) | kPow %.1f kAcc %.1f | olSize %.1f' % (
    sum(p['attrs']['accuracy'] for p in now['qb'] if p.get('starter')) / 32, sum(p['attrs']['legs'] for p in now['qb'] if p.get('starter')) / 32,
    sum(p['attrs']['power'] for p in now['k']) / len(now['k']), sum(p['attrs']['accuracy'] for p in now['k']) / len(now['k']), sum(p['attrs']['size'] for p in now['ol']) / len(now['ol'])))

print('\n== 7. OVERALL DISTRIBUTION vs TODAY (percentiles 5/25/50/75/90/max; starters, then the rest) ==')
PCT = (0.05, 0.25, 0.5, 0.75, 0.9)
for g in ORDER:
    byt = collections.defaultdict(list)
    for p in now[g]:
        if all(k in p['attrs'] for k in W[g]): byt[p['team']].append(ovr_of(g, p['attrs']))
    S = [o for t in byt.values() for o in sorted(t, reverse=True)[:STARTERS[g]]]; B = [o for t in byt.values() for o in sorted(t, reverse=True)[STARTERS[g]:]]
    line = '  %s today: starters %s max %d | rest (n=%d) %s' % (g.upper(), '/'.join(str(q(S, p)) for p in PCT), max(S), len(B), '/'.join(str(q(B, p)) for p in PCT) if B else '-')
    print(line)
    for era, y in (('60s', 1966), ('60s', 1978), ('60s', 1990), ('90s', 1995), ('90s', 2007), ('90s', 2019)):
        d = D[era]; st = [ovr(d, r) for r in d['seasons'][str(y)] if r[2] == g and r[4]]; bk = [ovr(d, r) for r in d['seasons'][str(y)] if r[2] == g and not r[4]]
        print('     %d: starters %s max %d | rest %s' % (y, '/'.join(str(q(st, p)) for p in PCT), max(st), '/'.join(str(q(bk, p)) for p in PCT) if bk else '-'))

print('\n== 8. HONOURS CHECK (the season\'s real honours against that season\'s ratings) ==')
TOPN = {'qb': 4, 'te': 4, 'k': 4, 'rb': 6, 'lb': 6, 'wr': 8, 'ol': 8, 'dl': 8, 'db': 8}
FLOOR_AP = {'k': 86}
hon_fail = []; tally = collections.Counter()
for era, d in D.items():
    P = d['players']
    for Y in sorted(d['honors']):
        y = int(Y); h = d['honors'][Y]; R = d['seasons'][Y]
        byp = collections.defaultdict(list)
        for r in R: byp[r[0]].append(r)
        first_seen = {}
        def row_of(i, prefer_k=False):
            rs = byp.get(i, [])
            if not rs: return None
            ks = [r for r in rs if r[2] == 'k']; ps = [r for r in rs if r[2] != 'k']
            return (ks or ps)[0] if prefer_k else (ps or ks)[0]
        def rank(r):
            o = ovr(d, r); return 1 + sum(1 for x in R if x[2] == r[2] and ovr(d, x) > o), o, max(ovr(d, x) for x in R if x[2] == r[2])
        def young(i):
            p = P[i]; yrs = [int(yy) for yy in d['seasons'] if any(r[0] == i for r in d['seasons'][yy])]
            dy = p['d'][0] if p['d'] else None
            return (dy is not None and y - dy <= 1) or (dy is None and min(yrs) == y and y > d['first'])
        i = h.get('mvp')
        if i is not None:
            r = row_of(i, prefer_k=(y == 1982)); rk, o, top = rank(r); tally['mvp'] += 1
            if o < top - 1: hon_fail.append('%s MVP %s %s %d, position top %d' % (Y, P[i]['n'], r[2].upper(), o, top)); tally['mvp miss'] += 1
            if o < 95: tally['mvp under 95'] += 1
        for k in ('opoy', 'dpoy'):
            i = h.get(k)
            if i is None: continue
            r = row_of(i); rk, o, top = rank(r); tally[k] += 1
            if rk > 3: hon_fail.append('%s %s %s %s %d, rank %d' % (Y, k.upper(), P[i]['n'], r[2].upper(), o, rk)); tally[k + ' miss'] += 1
        mult = 2 if y <= 1969 else 1          # two leagues, two first teams
        for i in h['allPro1']:
            r = row_of(i, prefer_k=any(x[2] == 'k' for x in byp.get(i, [])) and not any(x[2] != 'k' and x[4] for x in byp.get(i, [])))
            if r is None: continue
            rk, o, top = rank(r); g = r[2]; tally['allPro1'] += 1
            yg = young(i)
            if rk > TOPN[g] * mult: hon_fail.append('%s All-Pro %s %s %d, rank %d (top %d wanted)' % (Y, P[i]['n'], g.upper(), o, rk, TOPN[g] * mult)); tally['allPro1 outside top N'] += 1
            elif o < FLOOR_AP.get(g, 88) and not yg: hon_fail.append('%s All-Pro %s %s only %d' % (Y, P[i]['n'], g.upper(), o)); tally['allPro1 under a strong starter'] += 1
            if o >= 90: tally['allPro1 at 90+'] += 1
print('  ' + ' | '.join('%s %d' % kv for kv in sorted(tally.items())))
print('  misses: %d' % len(hon_fail))
for f in hon_fail[:80]: print('    - ' + f)
for f in hon_fail: check(False, 'honours: ' + f)

print('\n== 10. HONOURS GO TO THE RIGHT MAN (side of the ball in the file; club and position on the award line from the build) ==')
OFFS = ('qb', 'rb', 'wr', 'te', 'ol'); DEFS = ('dl', 'lb', 'db'); nwrong = 0
for era, d in D.items():
    for Y in sorted(d['honors']):
        h = d['honors'][Y]
        for k, side in (('opoy', OFFS), ('oroy', OFFS), ('dpoy', DEFS), ('droy', DEFS)):
            i = h.get(k)
            if i is None: continue
            gs = [r[2] for r in d['seasons'][Y] if r[0] == i]
            if gs and not any(g in side for g in gs): nwrong += 1; check(False, '%s %s goes to %s, a %s' % (Y, k, d['players'][i]['n'], gs[0]))
        for k in ('mvp', 'opoy', 'dpoy', 'oroy', 'droy', 'sbMvp', 'aflMvp', 'aflRoy'):
            i = h.get(k)
            if i is not None and not any(r[0] == i for r in d['seasons'][Y]): nwrong += 1; check(False, '%s %s: %s has no row that season' % (Y, k, d['players'][i]['n']))
    print('  %s first-team All-Pro per season: %s' % (era, ' '.join('%s:%d' % (Y, len(d['honors'][Y]['allPro1'])) for Y in sorted(d['honors']))))
try:
    hm = json.load(open(os.path.join(work, 'build_report.json'))).get('honor_mismatch', [])
except Exception: hm = ['build_report.json not found']
print('  award on the wrong side of the ball or to a man with no row: %d' % nwrong)
print('  All-Pro / Pro Bowl lines whose club or side does not fit the matched man: %d' % len(hm))
for x in hm[:60]: print('    - ' + x)
d = D['60s']; print('  1966-69 league honours: ' + '; '.join('%s NFL mvp %s champ %s | AFL mvp %s roy %s champ %s' % (Y, d['players'][d['honors'][Y]['mvp']]['n'], d['honors'][Y]['nflChamp'], d['players'][d['honors'][Y]['aflMvp']]['n'] if d['honors'][Y].get('aflMvp') is not None else '-', d['players'][d['honors'][Y]['aflRoy']]['n'] if d['honors'][Y].get('aflRoy') is not None else '-', d['honors'][Y]['aflChamp']) for Y in ('1966', '1967', '1968', '1969')))
print('  aka: ' + '; '.join('%s %s' % (D[e]['players'][int(i)]['n'], v) for e in D for i, v in D[e].get('aka', {}).items()))
a_ = D['60s']['draftAFL']['1966']; print('  draftAFL 1966: %d rows, picks %d..%d in order %s; first ten: %s | redshirt draft: %d rows' % (len(a_), a_[0][0], a_[-1][0], all(a_[k][0] < a_[k + 1][0] for k in range(len(a_) - 1)), ', '.join('%d %s %s' % (r[0], r[2], r[4] or D['60s']['players'][r[3]]['n']) for r in a_[:10]), len(D['60s'].get('draftAFLRedshirt', {}).get('1966', []))))
miss1 = []
for era, d in D.items():
    for Y in sorted(d['draft']):
        for row in d['draft'][Y]:
            if row[1] != 1: continue
            i = row[3]
            if i < 0 or not any(r[0] == i for r in d['seasons'][Y]): miss1.append('%s %d %s %s' % (Y, row[0], row[2], row[4] or d['players'][i]['n']))
print('  first-round picks with no row in their draft year (did not play that season, or not in the roster file): %d %s' % (len(miss1), '; '.join(miss1[:70])))

print('\n== 9. ROOKIE YEAR -> PEAK (first overall picks, then famous names) ==')
def rp(d, i):
    ov = sorted((int(yy), ovr(d, r), r[6]) for yy in d['seasons'] for r in d['seasons'][yy] if r[0] == i and not (r[2] == 'k' and any(x[0] == i and x[2] != 'k' for x in d['seasons'][yy])))
    return ov
for era, d in D.items():
    out = []
    for Y in sorted(d['draft']):
        row = d['draft'][Y][0]; i = row[3]
        if i < 0: out.append('%s %s: not kept' % (Y, row[4])); continue
        ov = rp(d, i); pk = max(ov, key=lambda t: t[1])
        out.append('%s %s %d%s -> %d (%d)' % (Y, d['players'][i]['n'], ov[0][1], '' if ov[0][0] == int(Y) else ' in %d' % ov[0][0], pk[1], pk[0]))
    print('  first overall, %s: %s' % (era, '; '.join(out)))
FAMOUS = {'60s': ['Joe Namath', 'Gale Sayers', 'Dick Butkus', 'O.J. Simpson', 'Mean Joe Greene', 'Terry Bradshaw', 'Franco Harris', 'Jack Lambert', 'Walter Payton', 'Earl Campbell', 'Tony Dorsett', 'Joe Montana', 'Lawrence Taylor', 'Ronnie Lott', 'Eric Dickerson', 'Dan Marino', 'John Elway', 'Jerry Rice', 'Reggie White', 'Bruce Smith', 'Barry Sanders', 'Deion Sanders', 'Emmitt Smith', 'Mike Singletary', 'Anthony Muñoz', 'Randy White', 'Alan Page', 'Ken Stabler', 'Steve Largent', 'Kellen Winslow'],
          '90s': ['Peyton Manning', 'Tom Brady', 'Randy Moss', 'Ray Lewis', 'LaDainian Tomlinson', 'Ed Reed', 'Aaron Donald', 'Terrell Owens', 'Marvin Harrison', 'Jonathan Ogden', 'Charles Woodson', 'Brian Urlacher', 'Drew Brees', 'Aaron Rodgers', 'Adrian Peterson', 'Calvin Johnson', 'Larry Fitzgerald', 'Troy Polamalu', 'Julius Peppers', 'DeMarcus Ware', 'JJ Watt', 'Rob Gronkowski', 'Patrick Mahomes', 'Russell Wilson', 'Von Miller', 'Luke Kuechly', 'Darrelle Revis', 'Tony Gonzalez', 'Champ Bailey', 'Joe Thomas']}
for era, d in D.items():
    out = []
    for nm in FAMOUS[era]:
        ids = [i for i, p in enumerate(d['players']) if p['n'] == nm]
        if not ids: out.append(nm + ': not found'); continue
        ov = max((rp(d, i) for i in ids), key=len); p = d['players'][max(ids, key=lambda i: len(rp(d, i)))]
        pk = max(ov, key=lambda t: t[1]); dy = p['d'][0] if p['d'] else None
        if dy is not None and ov[0][0] - dy > 1: out.append('%s (drafted %d, first season in file %d: %d) peak %d (%d)' % (nm, dy, ov[0][0], ov[0][1], pk[1], pk[0]))
        else: out.append('%s %d:%d -> %d (%d), last %d:%d at %d' % (nm, ov[0][0], ov[0][1], pk[1], pk[0], ov[-1][0], ov[-1][1], ov[-1][2]))
    print('  famous, %s: %s' % (era, '; '.join(out)))
old36 = []
for era, d in D.items():
    best = collections.defaultdict(int); rows = collections.defaultdict(list)
    for yy in d['seasons']:
        for r in d['seasons'][yy]:
            if r[2] == 'k': continue
            o = ovr(d, r); rows[r[0]].append((int(yy), o, r[6], r[2])); best[r[0]] = max(best[r[0]], o)
    for i, L in rows.items():
        for yy, o, ag, g in L:
            if ag >= 36 and o >= best[i] and len(L) >= 4 and any(o2 < o for _, o2, _, _ in L): old36.append('%s %d age %d %s %d' % (d['players'][i]['n'], yy, ag, g.upper(), o))
print('  men 36 or older at their best rating in the file (not kickers): %d %s' % (len(old36), '; '.join(old36[:25])))

print('\n== RESULT ==')
if fails:
    print('FAILED checks: %d' % len(fails))
    for f in fails[:60]: print('  - ' + f)
else:
    print('all hard checks passed (team counts, games played, row integrity, keep minimums, starter counts, ratings 0-11, an MVP and a champion every season, 150+ draft rows a year)')
