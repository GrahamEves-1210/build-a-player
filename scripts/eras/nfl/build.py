#!/usr/bin/env python3
"""Football eras build. Usage:  python3 scripts/eras/nfl/build.py <raw dir> [<work dir>]
Reads the raw folder (see fetch.sh) and <work>/game.json (see export_game.mjs), writes
src/data/eras/nfl-60s.json, src/data/eras/nfl-90s.json and <work>/build_report.json."""
import sys, os, json, collections, time, re
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import sources, model, assemble, attrs as attrmod, league as LG
from lib import quantile, clamp, norm, h01
from model import ovr_of, sched, GROUPS
from assemble import STARTERS, KEEP, ORDER

ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
ERAS = (('60s', 1966, 1990), ('90s', 1995, 2019))
POSMAP = {'quarterback': 'QB', 'running back': 'RB', 'halfback': 'RB', 'fullback': 'RB', 'back': 'RB', 'wide receiver': 'WR', 'flanker': 'WR', 'split end': 'WR', 'end': 'E', 'tight end': 'TE',
          'tackle': 'T', 'offensive tackle': 'T', 'guard': 'G', 'offensive guard': 'G', 'center': 'C', 'defensive end': 'DE', 'defensive tackle': 'DT', 'nose tackle': 'DT', 'middle guard': 'DT',
          'linebacker': 'LB', 'defensive back': 'DB', 'cornerback': 'DB', 'safety': 'DB', 'kicker': 'K', 'placekicker': 'K', 'punter': 'P', 'offensive lineman': 'OL', 'defensive lineman': 'DL'}


def main():
    raw = sys.argv[1]; work = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, 'work')
    t0 = time.time(); logl = []
    def log(*a):
        line = ' '.join(str(x) for x in a); logl.append(line); print(line)
    G = json.load(open(os.path.join(work, 'game.json')))
    db = sources.DB(raw, log); M = model.Model(db, G, log); A = assemble.Assembly(M, log); AT = attrmod.Attrs(M, log)
    today = {t['short']: t for t in G['teams']}

    # ── today's distribution: what a starter and a backup look like in the game ──
    S_today = {}; B_today = {}
    for g in GROUPS:
        byt = collections.defaultdict(list)
        for p in G['now'][g]:
            if all(k in p['attrs'] for k in model.W[g]): byt[p['team']].append(ovr_of(g, p['attrs']))
        S_today[g] = sorted(o for t in byt.values() for o in sorted(t, reverse=True)[:STARTERS[g]])
        B = sorted(o for t in byt.values() for o in sorted(t, reverse=True)[STARTERS[g]:])
        B_today[g] = B if len(B) >= 20 else [quantile(S_today[g], 0.3 * i / 39.0) - 3 for i in range(40)]

    # ── overall per season: legends fixed, everyone else shaped to today's league ──
    lift_stat = collections.defaultdict(list)
    for y in range(1966, 2020):
        for g in GROUPS:
            if g == 'k': continue
            for starters in (1, 0):
                L = [r for fr in LG.franchises(y) for r in A.rows[(y, fr)] if r['g'] == g and r['st'] == starters and not r.get('dual')]
                L.sort(key=lambda r: (-r['raw'], r['p'].i)); n = len(L)
                T = S_today[g] if starters else B_today[g]
                for i, r in enumerate(L):
                    pin = r['p'].x['pin'].get(y) if not r.get('moved') else None
                    r['pin'] = pin if (pin and pin[0]['pos'] == g) else None
                    r['fixed'] = bool(r['pin'] and r['pin'][2] and r['pin'][1] >= 0.97)       # a legend at his peak with that club: the file's rating, untouched
                    q = 1 - (i + 0.5) / n; tq = quantile(T, q)
                    if r['fixed']: r['fin'] = r['raw']; continue
                    room = 6.0 if q <= 0.5 else 6.0 - 4.5 * (q - 0.5) / 0.5       # the top of the scale belongs to the evidence, not to the reshaping
                    fin = min(tq, r['raw'] + room) if tq > r['raw'] else tq
                    if r['pin'] and r['pin'][2]: fin = min(fin, r['pin'][0]['ovr'] - (1 if r['pin'][1] < 0.9 else 0))      # below his peak, inside the stint: never above the file's rating
                    r['fin'] = fin; lift_stat[(g, starters)].append(fin - r['raw'])
                # keep the order around the fixed legends. The reshaping moves the non-legends as a body (off), so a man
                # is "below" a legend only if he still is after that move; the move is not allowed to carry anyone past
                # a legend at the top of the scale
                moves = [r['fin'] - r['raw'] for r in L if not r['fixed']]
                off = sum(moves) / len(moves) if moves else 0.0
                fx = [r for r in L if r['fixed']]
                for i, r in enumerate(L):
                    if r['fixed']: continue
                    q = 1 - (i + 0.5) / n
                    adj = r['raw'] + (off * (1.0 if q <= 0.5 else (1 - q) / 0.5) if off > 0 else off)
                    above = [f['fin'] for f in fx if f['raw'] > adj]; below = [f['fin'] for f in fx if f['raw'] < adj]
                    if above and r['fin'] > min(above) - 0.6: r['fin'] = min(above) - 0.6
                    if below and r['fin'] < max(below): r['fin'] = max(below)
    log('reshaping to today\'s distribution, mean move (OVR points) starters/backups: ' + ' '.join('%s %+.1f/%+.1f' % (g, sum(lift_stat[(g, 1)]) / max(1, len(lift_stat[(g, 1)])), sum(lift_stat[(g, 0)]) / max(1, len(lift_stat[(g, 0)]))) for g in GROUPS if g != 'k'))

    # ── the season's own honours are direct evidence for that season ─────────
    TOPN = {'qb': 4, 'te': 4, 'k': 4, 'rb': 6, 'lb': 6, 'wr': 8, 'ol': 8, 'dl': 8, 'db': 8}
    RISE = 10        # a legend's honoured season may read above his legends-file card: two grades on every rating is about ten overall
    hstat = collections.Counter()
    # stat titles: the league leader (each league in 1966-69) in passer rating, passing yards / touchdowns, rushing yards /
    # touchdowns, receiving yards / catches / touchdowns
    titles = collections.defaultdict(dict)
    for y in range(1966, 2020):
        al = LG.alignment(y); pools = collections.defaultdict(list)
        for p in db.people:
            if y in p.sea and y in p.st: pools[al[p.sea[y]['fr']][0] if y <= 1969 else 'NFL'].append(p)
        for lg, ps in pools.items():
            def lead(g, f, lvl, minv=1):
                best = max((f(p.st[y]) for p in ps if p.x['g'][y] in g), default=0)
                if best >= minv:
                    for p in ps:
                        if p.x['g'][y] in g and f(p.st[y]) >= best: titles[y][p.i] = max(titles[y].get(p.i, 0), lvl)
            lead(('qb',), lambda s_: model.passer_rating(s_) if s_.get('pa', 0) >= 12 * sched(y) else 0, 92)
            lead(('qb',), lambda s_: s_.get('py', 0), 90); lead(('qb',), lambda s_: s_.get('ptd', 0), 90)
            lead(('rb',), lambda s_: s_.get('ry', 0), 92); lead(('rb',), lambda s_: s_.get('rtd', 0), 90)
            lead(('wr', 'te'), lambda s_: s_.get('recy', 0), 92); lead(('wr', 'te'), lambda s_: s_.get('rec', 0), 90); lead(('wr', 'te'), lambda s_: s_.get('rectd', 0), 90)
    def tag(r, y):
        p = r['p']; h = p.hon.get(y) or {}; aw = db.awards.get(y, {})
        r['title'] = titles[y].get(p.i, 0) if r['g'] == p.x['g'].get(y) else 0; r['pb'] = bool(h.get('pb')); r['ap2'] = bool(h.get('ap1') or h.get('ap2'))
        r['amvp'] = aw.get('aflMvp') == p.i
        r['ap1'] = bool(h.get('ap1ap')); r['hon'] = bool(h.get('ap1') or h.get('ap2') or h.get('pb'))
        r['mvp'] = aw.get('mvp') == p.i; r['aw'] = aw.get('opoy') == p.i or aw.get('dpoy') == p.i; r['poy'] = r['aw'] or r['amvp'] or r['title'] > 0; r['roy'] = aw.get('oroy') == p.i or aw.get('droy') == p.i
        card = r['pin'][0]['ovr'] if (r.get('pin') and r['pin'][2]) else None
        r['cap'] = min(99.0, card + RISE) if card is not None else 99.0
    # the owner's rule: a legend progresses up to his full state, and the full state is the game's card. The best season of
    # each card stint in the data is the anchor: it reads the card at least, whatever his honours, and no hold touches it
    stints = collections.defaultdict(list)
    for (y, fr), rows in A.rows.items():
        for r in rows:
            if r['g'] != 'k' and not r.get('dual') and r.get('pin') and r['pin'][2]: stints[(r['p'].i, id(r['pin'][0]))].append((y, r))
    for key, L_ in stints.items():
        p = db.people[key[0]]
        def k_(t):
            y, r = t; h = p.hon.get(y) or {}
            return (1 if (y - p.first >= 2 and M.age(p, y) < 36) else 0, round(r['pin'][1], 2), 2 if h.get('ap1ap') else 1 if (h.get('ap1') or h.get('ap2') or h.get('pb')) else 0, -abs(M.age(p, y) - 27))
        e_ = L_[0][1]['pin'][0]; ins_ = [yy for yy in p.sea if any(a_ <= yy <= b_ for a_, b_ in e_['spans']) and p.sea[yy]['fr'] == e_['fr']]
        if all(M.age(p, yy) >= 35 for yy in ins_):
            # the whole stint in the data is an old man's: no anchor, the seasons stand on their own evidence and the age fade
            for yy, r in L_:
                h = p.hon.get(yy) or {}
                if not (h.get('ap1') or h.get('ap2') or h.get('pb')): r['fin'] = min(r['fin'], 89.0)
            hstat['card stints seen only at 35+ (no anchor)'] += 1; continue
        y, r = max(L_, key=k_); r['anchor'] = True; r['fin'] = max(r['fin'], float(r['pin'][0]['ovr'])); hstat['legend anchor seasons'] += 1
    for y in range(1966, 2020):
        mult = 2 if y <= 1969 else 1
        for g in GROUPS:
            if g == 'k': continue
            L = [r for fr in LG.franchises(y) for r in A.rows[(y, fr)] if r['g'] == g and not r.get('dual')]
            for r in L: tag(r, y); r['fin'] = float(int(round(r['fin'])))
            for r in L:
                card = r['pin'][0]['ovr'] if (r.get('pin') and r['pin'][2]) else 0
                # an MVP season reads 95+ (and above the man's own card), a player of the year 93+, a first-team All-Pro 90+
                # a line or defense legend's card belongs to his honoured seasons: without a first-team honour he is not at it
                # (a step under the card, by how far under a first team the season was: a 98's Pro Bowl years are 93s,
                # not the 89 a 90's are. Until 12-08 the ceilings were 90 / 89 / 88 for every card, and a 98 safety
                # read 89 89 90 89 88 and then 98: Ronnie Lott 1982-86)
                if card and g in ('ol', 'dl', 'lb', 'db') and not (r['ap1'] or r['mvp'] or r['poy']) and not r.get('anchor'):
                    ceil = max(90.0 if r['ap2'] else 89.0 if r['pb'] else 88.0, card - (4 if r['ap2'] else 5 if r['pb'] else 7))
                    if r['fin'] > ceil: r['fin'] = ceil; hstat['legend without a first-team honour held under his card'] += 1
                isaw = r['aw']
                want = max(95.0, card + 2) if (r['mvp'] or r['amvp']) else max(93.0, card + 1) if isaw else float(r['title']) if r['title'] else 90.0 if r['ap1'] else (88.0 if g == 'qb' else 0) if (r['pb'] and (card or g == 'qb')) else 0
                if r['title'] and r['ap1']: want = max(want, 92.0)
                if want and not r.get('moved') and r['fin'] < min(want, r['cap']): r['fin'] = min(want, r['cap']); hstat['raised to the honour floor'] += 1
            # the first team is the best of that season: its best man is not outranked by anyone who is not a legend in his
            # own years, and those men sit under him
            aps = [r for r in L if (r['ap1'] or r['mvp'] or r['poy']) and not r.get('moved')]
            if aps:
                best = max(aps, key=lambda r: r['fin'])
                rest = [r for r in L if not (r['ap1'] or r['mvp'] or r['poy']) and not (r.get('pin') and r['pin'][2])]
                top_rest = max((r['fin'] for r in rest), default=0)
                if top_rest > best['fin']: best['fin'] = min(best['cap'], top_rest, best['fin'] + 3); hstat['first team raised to the season\'s best'] += 1
                for r in rest:
                    lim = best['fin'] - (0 if r['hon'] else 1)
                    if r['fin'] > lim: r['fin'] = lim; hstat['held under the first team'] += 1
    # ── a line or defense man's arc reads like a career, not like a ballot (fourth pass) ──────────────────────────────
    # No stat line says how good a lineman or a defender was, so the honours rules above set his seasons: a first team at
    # the card, a second team at 90, a Pro Bowl 89, nothing 88. On their own they make a saw (Butkus 99 99 99 90 99,
    # Lawrence Taylor 99 in 1986 and 1988 and 90 in 1987, Bruce Smith 99 99 90 99). A great player does not lose two
    # grades in the one year a voter picked someone else and get them back the next. So:
    #   (a) a healthy season between two of his own reads at most 4 under the lower of them, two such seasons in a row at
    #       most 5 (a real year out hurt, under 60% of the schedule where the games are known, keeps its dip: Ray Lewis
    #       2002 and 2005);
    #   (b) a legend's season with a club he has no card for keeps the same honours ceiling his card seasons have (Deacon
    #       Jones in San Diego at 33 was a Pro Bowl end, not the 98 of his Rams prime);
    #   (c) a skill man's season he barely played (under 40% of the schedule, or not at all) is read off the years around
    #       it the same way (a): Manning's 2011 was a 77 on no line, the year between an 89 and a 92.
    def hurt(p, y):
        g_ = (p.st.get(y) or {}).get('g')
        return bool(g_) and g_ < 0.6 * sched(y)
    def out(p, y, g):
        st = p.st.get(y) or {}
        return g in ('qb', 'rb', 'wr', 'te') and (st.get('g') or 0) < 0.4 * sched(y)
    smooth = collections.Counter()
    byp0 = collections.defaultdict(dict)
    for (y, fr), rows in A.rows.items():
        for r in rows:
            if r['g'] != 'k' and not r.get('dual') and 'fin' in r: byp0[r['p'].i][y] = r
    for i, Y in byp0.items():
        p = db.people[i]
        cards = [e['ovr'] for e in p.x.get('leg', []) if e.get('pos') in ('ol', 'dl', 'lb', 'db') and not e.get('open')]
        for y, r in Y.items():
            if cards and r['g'] in ('ol', 'dl', 'lb', 'db') and not (r.get('pin') and r['pin'][2]) and not (r.get('ap1') or r.get('mvp') or r.get('poy')):
                ceil = 90.0 if r.get('ap2') else 89.0 if r.get('pb') else 88.0
                if r['fin'] > ceil: r['fin'] = ceil; smooth['legend away from his card club held to the honours ceiling'] += 1
        line = all(r['g'] in ('ol', 'dl', 'lb', 'db') for r in Y.values())
        for _ in range(2):
            for y in sorted(Y):
                a, b, r = Y.get(y - 1), Y.get(y + 1), Y[y]
                if not a or not b: continue
                # (a back, a receiver, a quarterback: his seasons come from his line. Only a year he barely played, under
                # 40% of the schedule or not at all (Manning's 2011, Luck's 2017), is read off the years around it: he was
                # still the player he was, on the shelf. The file's gp says he missed it)
                if not line and not out(p, y, r['g']): continue
                if line and hurt(p, y): continue
                lo = min(a['fin'], b['fin']) - 4.0
                if r['fin'] < lo: r['fin'] = lo; smooth['a dip between two of his own seasons eased'] += 1
            # (two healthy years in a row between two of his own: at most 5 under the lower of those)
            for y in (sorted(Y) if line else []):
                a, b, c_, d_ = Y.get(y - 1), Y[y], Y.get(y + 1), Y.get(y + 2)
                if not a or not c_ or not d_ or hurt(p, y) or hurt(p, y + 1): continue
                lo = min(a['fin'], d_['fin']) - 5.0
                for r in (b, c_):
                    if r['fin'] < lo: r['fin'] = lo; smooth['a two-year dip between his own seasons eased'] += 1
    log('line and defense arcs: ' + ', '.join('%s %d' % kv for kv in sorted(smooth.items())))
    # ── rookies sit under their peak, second-year men a little under, and nobody is at his best at 36 ──
    byp = collections.defaultdict(list)
    for (y, fr), rows in A.rows.items():
        for r in rows:
            if r['g'] != 'k' and not r.get('dual') and 'fin' in r: byp[r['p'].i].append((y, r))
    for i, L in byp.items():
        p = db.people[i]
        for y, r in L:
            exp = y - p.first
            later = [x['fin'] for yy, x in L if yy - p.first >= 2]
            if r.get('anchor'): continue
            if exp <= 1 and (later or exp == 0):
                peak = max(later + [r['fin']])
                big = r.get('ap1') or r.get('mvp') or r.get('poy') or r.get('roy')
                d = (3 if big else 5) if exp == 0 else (0 if big else 2)
                if not later: d = 2 if (exp == 0 and not big) else 0          # his later seasons are past the end of the data: only a rookie's small step
                if r['fin'] > peak - d: r['fin'] = peak - d; hstat['rookie / second-year step'] += 1
            ag = M.age(p, y)
            if ag >= 36 and not (r.get('ap1') or r.get('mvp') or r.get('poy') or (r['g'] == 'qb' and r.get('hon'))):
                young = [x['fin'] for yy, x in L if M.age(p, yy) < 36]
                ref = max(young) if young else (min(91.0, r['pin'][0]['ovr']) if r.get('pin') else None)      # (first seen at 36+: a very good old player, no more)
                if ref is not None and r['fin'] > ref - 2 - (ag - 36): r['fin'] = ref - 2 - (ag - 36); hstat['36 or older, under his best'] += 1
    # ── a line or defense man's arc climbs and fades like a career (fifth pass, 12-08) ──────────────────────────────
    # Honours are all the evidence there is for these men, and a ballot is a step function: Lott 88 to 98 in one year,
    # Ray Lewis three 89s and then a 98 at 34, Reggie White a 99 at 36 on a Defensive Player of the Year. So:
    #   (d) past his prime (PEAK_AGE's end, plus a year) he fades a point a year from the best he was in it: an honour
    #       late in his career is a great old player's year, not a new peak (the honour rules below still put a first
    #       team in his season's top group). The season that reads his card is never touched.
    #   (e) on the way up, a healthy season is at most 3 under the one after it: the climb to the card is a climb.
    fade = collections.Counter()
    for i, L in byp.items():
        p = db.people[i]
        if not all(r['g'] in ('ol', 'dl', 'lb', 'db') for y, r in L): continue
        L = sorted(L, key=lambda t: t[0])
        hi = model.PEAK_AGE[L[0][1]['g']][1]
        prime = [r['fin'] for y, r in L if M.age(p, y) <= hi + 1]
        if prime:
            ref = max(prime)
            for y, r in L:
                over = M.age(p, y) - hi - 1
                # (a first team stays a first team's season: 90 at least, the honour floor)
                cap = max(ref - over, 90.0 if (r.get('ap1') or r.get('mvp') or r.get('poy')) else 0.0)
                if over > 0 and not r.get('anchor') and r['fin'] > cap: r['fin'] = cap; fade['past his prime, a point a year'] += 1
        cards = [e['ovr'] for e in p.x.get('leg', []) if e.get('pos') in ('ol', 'dl', 'lb', 'db') and not e.get('open')]
        if cards:
            for k in range(len(L) - 2, -1, -1):
                (y, r), (y2, r2) = L[k], L[k + 1]
                if y2 != y + 1 or hurt(p, y) or M.age(p, y2) > hi + 1: continue
                # (his first season in the league: a rookie's step, 6 at most: Ray Lewis was a starter at 21, not an 81)
                step = 6 if y == p.first else 3
                if r['fin'] < r2['fin'] - step: r['fin'] = r2['fin'] - step; fade['the climb to his best, 3 a year at most (a rookie 6)'] += 1
    log('line and defense careers: ' + ', '.join('%s %d' % kv for kv in sorted(fade.items())))
    # first team inside the top N, player of the year top three, MVP on top (after the age rules, so it is what the file says)
    for y in range(1966, 2020):
        mult = 2 if y <= 1969 else 1
        for g in GROUPS:
            if g == 'k': continue
            L = [r for fr in LG.franchises(y) for r in A.rows[(y, fr)] if r['g'] == g and not r.get('dual')]
            for r in L: r['fin'] = float(int(round(r['fin'])))
            for r in [x for _ in range(4) for x in sorted(L, key=lambda r: -r['fin'])]:
                if not (r['ap1'] or r['mvp'] or r['poy']) or r.get('moved'): continue
                others = sorted((x['fin'] for x in L if x is not r), reverse=True)
                n = 1 if r['mvp'] else 3 if r['poy'] else TOPN[g] * mult
                need = others[n - 1] if len(others) >= n else 0
                if r['fin'] < need: r['fin'] = min(99.0, need); hstat['lifted into the top group'] += 1
    log('honours and age rules: ' + ', '.join('%s %d' % kv for kv in sorted(hstat.items())))

    # ── ratings ──────────────────────────────────────────────────────────────
    miss = collections.Counter(); anchor = []
    for (y, fr), rows in A.rows.items():
        for r in rows:
            p = r['p']; g = r['g']
            if g == 'k':
                pin = p.x['pin'].get(y); pin = pin if (pin and pin[0]['pos'] == 'k' and pin[2]) else None
                r['a'], r['ovr'] = AT.kicker(p, y, pin); r['pin'] = pin; r['fin'] = r['ovr']; continue
            if r.get('dual'): continue
            wt = p.sea[y]['wt'] or p.wt
            r['a'], r['ovr'] = AT.season(p, y, g, r['sub'], r['fin'], r['pin'], wt)
            miss[abs(r['ovr'] - int(round(r['fin'])))] += 1
    # kicker legends reach their card too: the best season of the stint in the data is the card
    kst = collections.defaultdict(list)
    for (y, fr), rows in A.rows.items():
        for r in rows:
            if r['g'] == 'k' and r.get('pin'): kst[(r['p'].i, id(r['pin'][0]))].append((y, r))
    for key, L_ in kst.items():
        p = db.people[key[0]]; e_ = L_[0][1]['pin'][0]
        ins_ = [yy for yy in p.sea if any(a_ <= yy <= b_ for a_, b_ in e_['spans']) and p.sea[yy]['fr'] == e_['fr']]
        if all(M.age(p, yy) >= 35 for yy in ins_):
            for yy, r in L_:
                h = p.hon.get(yy) or {}; k_ = 0
                while r['ovr'] > 89 and not (h.get('ap1') or h.get('ap2') or h.get('pb')) and k_ < 30:
                    x = ('power', 'accuracy', 'clutch')[k_ % 3]; k_ += 1
                    if r['a'][x] > 0: r['a'][x] -= 1; r['ovr'] = ovr_of('k', r['a'])
            continue
        y, r = max(L_, key=lambda t: (t[1]['ovr'], -t[0])); card = r['pin'][0]
        if r['ovr'] < card['ovr']: r['a'] = dict(card['attrs']); r['ovr'] = card['ovr']
    # kickers: the same honours rule, on the three ratings
    def kbump(r, target):
        order = ['accuracy', 'clutch', 'power']; k = 0
        while r['ovr'] < target and any(r['a'][x] < 11 for x in order) and k < 60:
            x = order[k % 3]; k += 1
            if r['a'][x] < 11: r['a'][x] += 1; r['ovr'] = ovr_of('k', r['a'])
    for y in range(1966, 2020):
        K = [r for fr in LG.franchises(y) for r in A.rows[(y, fr)] if r['g'] == 'k']
        for r in K: tag(r, y)
        for r in sorted(K, key=lambda r: -r['ovr']):
            if not (r['ap1'] or r['mvp']): continue
            others = sorted((x['ovr'] for x in K if x is not r), reverse=True)
            want = max(95 if r['mvp'] else 88, others[0] if r['mvp'] else others[(4 * (2 if y <= 1969 else 1)) - 1])
            if r['ovr'] < want: kbump(r, want); hstat['kicker raised'] += 1
        for r in K: r['fin'] = r['ovr']
    log('solver: target OVR hit exactly on %d rows, off by 1 on %d, by 2+ on %d' % (miss[0], miss[1], sum(v for k, v in miss.items() if k >= 2)))

    # legend anchor check: the best season of each legend stint inside the files must BE the legend file's ratings
    anchors = []; late_stints = []
    for p, e in M.legend_rows:
        if e.get('open'): continue          # a card written from today's play is a ceiling, not an anchor
        ins = [y for y in p.sea if any(a <= y <= b for a, b in e['spans']) and p.sea[y]['fr'] == e['fr']]
        if ins and all(M.age(p, y) >= 35 for y in ins): late_stints.append('%s %s %s (card %d, %d-%d at %d-%d)' % (e['name'], e['pos'].upper(), e['fr'], e['ovr'], min(ins), max(ins), M.age(p, min(ins)), M.age(p, max(ins)))); continue
        best = None
        for y in p.sea:
            if not any(a <= y <= b for a, b in e['spans']) or p.sea[y]['fr'] != e['fr']: continue
            for r in A.rows.get((y, p.sea[y]['fr']), []):
                if r['p'] is p and r['g'] == e['pos'] and not r.get('dual'):
                    d = sum(abs(r['a'][k] - e['attrs'][k]) for k in e['attrs'] if k in r['a']) if r['ovr'] <= e['ovr'] else -(r['ovr'] - e['ovr'])
                    rho = p.x['rho'].get(y, 0)
                    if best is None or d < best[0]: best = (d, y, r['ovr'], rho)
        if best: anchors.append({'name': e['name'], 'pos': e['pos'], 'fr': e['fr'], 'legend_ovr': e['ovr'], 'best_season': best[1], 'ovr': best[2], 'attr_diff': best[0], 'spans': e['spans']})
    for a in anchors:
        if a['ovr'] > a['legend_ovr']: a['attr_diff'] = 0; a['above'] = 1      # an honoured season read above the card
    exact = sum(1 for a in anchors if a['attr_diff'] == 0)
    log('card stints whose only seasons in the data are at 35 or older (no anchor, judged on the season): %d: %s' % (len(late_stints), '; '.join(late_stints)))
    log('legend anchors: %d legend stints have a season in the files; %d reach the legend ratings in their best season (on the card exactly, or above it in an honoured season); mean |OVR gap| of the rest %.2f' % (
        len(anchors), exact, sum(abs(a['ovr'] - a['legend_ovr']) for a in anchors if a['attr_diff']) / max(1, len(anchors) - exact)))

    # how each spot was decided (for the report)
    subev = collections.defaultdict(collections.Counter)
    for (y, fr), rows in A.rows.items():
        if not (1966 <= y <= 1990 or 1995 <= y <= 2019): continue
        dec = '%ds' % (y // 10 * 10)
        for r in rows:
            p = r['p']; g = r['g']; h = p.sea[y]['hint']; st = p.st.get(y) or {}
            if g == 'ol' and r['st']:
                src = 'curated (league.CURATED_OL)' if r.get('cur') else 'legend file' if p.x['ol_ev'] == 3 else 'depth chart / All-Pro listing' if (p.x['ol_ev'] == 2 or st.get('dcpos') in ('LT', 'RT', 'LG', 'RG', 'C')) else 'centre (listed C)' if r['sub'] == 'C' else 'side assumed'
                subev[('ol', dec)][src] += 1
            elif g == 'db':
                subev[('db', dec)]['roster file / legends / honours lists' if (h in ('cb', 's') or p.x['db_ev'] >= 1) else 'weight and club balance (assumed)'] += 1
            elif g == 'dl':
                subev[('dl', dec)]['roster file / legends' if (h in ('edge', 'dt') and r['sub'] == h) or any(e['pos'] == 'dl' for e in p.x.get('leg', [])) else 'moved inside/outside to fill the front or by weight (assumed)'] += 1
    # ── output ───────────────────────────────────────────────────────────────
    os.makedirs(os.path.join(ROOT, 'src', 'data', 'eras'), exist_ok=True)
    rep = {'log': logl, 'model': M.report, 'eras': {}, 'anchors_off': [a for a in anchors if a['attr_diff']], 'fills': A.fills, 'short': A.short, 'duals': A.duals, 'kmoves': A.kmoves, 'notes': db.notes,
           'today': {g: {'starters': S_today[g], 'backups': B_today[g]} for g in GROUPS}, 'ap_miss': db.ap_miss,
           'sub_evidence': {'%s %s' % k: dict(v) for k, v in sorted(subev.items())}}
    # honours whose club or position on the award line is not the matched man's that season
    hm = []
    SIDE = {'qb': 'o', 'rb': 'o', 'wr': 'o', 'te': 'o', 'ol': 'o', 'dl': 'd', 'lb': 'd', 'db': 'd', 'k': 'k'}
    for p in db.people:
        for y, h in p.hon.items():
            if y not in p.sea or not (1966 <= y <= 1990 or 1995 <= y <= 2019): continue
            fr = p.sea[y]['fr']; frs = [fr] + list(p.sea[y].get('also', [])) + [r_['fr'] for r_ in p.x.get('alt', {}).get(y, [])]; g = p.x['g'][y]
            if h.get('ap_fr') and h['ap_fr'] not in frs: hm.append('%d All-Pro "%s" (%s) matched %s of %s' % (y, h.get('ap_nm'), h['ap_fr'], p.name, fr))
            elif h.get('ap_g') and SIDE[h['ap_g']] != SIDE[g]: hm.append('%d All-Pro "%s" listed %s, matched %s is a %s' % (y, h.get('ap_nm'), h['ap_g'], p.name, g))
            if h.get('pb') and h.get('pb_frs') and not any(f_ in h['pb_frs'] for f_ in frs): hm.append('%d Pro Bowl "%s" (%s) matched %s of %s' % (y, h.get('pb_nm'), '/'.join(h['pb_frs']), p.name, fr))
            elif h.get('pb') and h.get('pb_g') and SIDE[h['pb_g']] != SIDE[g] and 'k' not in (SIDE[h['pb_g']], SIDE[g]): hm.append('%d Pro Bowl "%s" listed %s, matched %s is a %s' % (y, h.get('pb_nm'), h['pb_g'], p.name, g))
    rep['honor_mismatch'] = sorted(hm)
    log('honours whose club / side of the ball does not fit the matched man: %d' % len(hm))
    for era, y0, y1 in ERAS:
        out, info = emit(db, M, A, G, today, era, y0, y1)
        path = os.path.join(ROOT, 'src', 'data', 'eras', 'nfl-%s.json' % era)
        with open(path, 'w') as f: json.dump(out, f, separators=(',', ':'), ensure_ascii=False)
        info['bytes'] = os.path.getsize(path); rep['eras'][era] = info
        log('%s: %d bytes, %d players, %d season rows, %d draft rows' % (path, info['bytes'], len(out['players']), sum(len(v) for v in out['seasons'].values()), sum(len(v) for v in out['draft'].values())))
    json.dump(rep, open(os.path.join(work, 'build_report.json'), 'w'), default=str)
    log('done in %.1fs' % (time.time() - t0))


def pid(p, used):
    base = p.gsis if p.gsis.startswith('00-') else p.pfr if p.pfr else '%s-%s' % (re.sub(r'[^a-z0-9]+', '-', p.nn).strip('-'), p.by or 0)
    i = base; n = 2
    while i in used: i = '%s-%d' % (base, n); n += 1
    used.add(i); return i


def emit(db, M, A, G, today, era, y0, y1):
    types = G['types']; players = []; index = {}; used = set(); aka = {}; info = {'jersey_known': 0, 'rows': 0, 'college_then': collections.Counter(), 'g_capped': 0}
    def idx(p):
        if p.i not in index:
            index[p.i] = len(players)
            leg = p.x.get('leg')
            d = None
            if p.draft:
                dy = p.draft[0]; fr = p.draft[2]; ident = LG.ident(fr, max(dy, 1966)) if fr in LG.IDENT else None
                d = [dy, p.draft[1], ident[0] if ident else fr]
            nm = leg[0]['name'] if leg else p.name
            for nn_, f0, best, spans in LG.AKA:
                if p.nn == nn_ and abs(min(p.sea) - f0) <= 1:
                    nm = best
                    sp = [[a, b, t] for a, b, t in spans if a <= y1 and b >= y0]
                    if sp: aka[str(index[p.i])] = sp
            col, ch = LG.college_then(p.col or '', p.draft[0] if p.draft else (p.first or 0))
            if ch: info['college_then'][(p.col, col)] += 1
            players.append({'id': pid(p, used), 'n': nm, 'ht': p.ht, 'wt': p.wt, 'by': p.by, **({'bd': p.bdate[5:10]} if len(p.bdate or '') >= 10 else {}), 'hof': p.hof, 'col': col or '', 'd': d})   # (bd: the birthday, MM-DD: an age at a retirement)
        return index[p.i]
    out = {'v': 1, 'sport': 'nfl', 'era': era, 'first': y0, 'last': y1, 'attrs': {g: types[g] for g in ORDER}, 'teams': {}, 'format': {}, 'env': {}, 'players': players, 'seasons': {}, 'draft': {}, 'honors': {}, 'lines': {}}
    for y in range(y0, y1 + 1):
        Y = str(y); al = LG.alignment(y); teams = []
        for fr in sorted(LG.franchises(y), key=lambda f: (al[f][0], al[f][1], f)):
            tid, city, name = LG.ident(fr, y); c1, c2 = LG.color(fr, y, today); rec = db.rec[y][fr]
            teams.append({'id': tid, 'fr': fr, 'city': city, 'name': name, 'conf': al[fr][0], 'div': al[fr][1], 'w': rec[0], 'l': rec[1], 't': rec[2], 'color': c1, 'color2': c2})
        out['teams'][Y] = teams
        f = LG.playoff_format(y); out['format'][Y] = f
        e = M.env[y]
        out['env'][Y] = {'ppg': round(e['ppg'], 1), 'passYpg': round(e['passYpg'], 1), 'rushYpg': round(e['rushYpg'], 1), 'cmpPct': round(e['cmpPct'], 1), 'passAttPg': round(e['passAttPg'], 1),
                         'rushAttPg': round(e['rushAttPg'], 1), 'intPct': round(e['intPct'], 2), 'sackPg': round(e['sackPg'], 2), 'fgPct': round(e['fgPct'], 1), 'ypc': round(e['ypc'], 2)}
        rows = []; lines = {}; gpm = {}
        for t in teams:
            for r in A.rows[(y, t['fr'])]:
                p = r['p']; i = idx(p); g = r['g']
                if r.get('dual'):
                    pass
                jersey = p.sea[y]['jersey']
                if jersey < 0:
                    for L in p.x.get('leg', []):
                        if L['fr'] == t['fr'] and L.get('num') is not None and any(a <= y <= b for a, b in L['spans']): jersey = int(L['num'])
                if jersey < 0:      # the number he wore for this club in the seasons the roster files do list
                    js = [v['jersey'] for yy, v in p.sea.items() if v['fr'] == t['fr'] and v['jersey'] >= 0]
                    if js: jersey = collections.Counter(js).most_common(1)[0][0]
                if jersey < 0 and p.num >= 0 and y >= 2010: jersey = p.num
                info['rows'] += 1; info['jersey_known'] += 1 if jersey >= 0 else 0
                rows.append([i, t['id'], g, r['sub'] if g in ('ol', 'dl', 'db') else '', r['st'], jersey, M.age(p, y)] + [int(r['a'][k]) for k in types[g]])
                st = p.st.get(y)
                if st and (st.get('pa', 0) >= 20 or st.get('ra', 0) >= 20 or st.get('rec', 0) >= 8) and str(i) not in lines:
                    gs = st.get('gs') if g in ('qb', 'rb', 'wr', 'te') and y >= 1970 else None
                    if st.get('g', 0) > f['games']: info['g_capped'] += 1
                    lines[str(i)] = [int(min(st.get('g', 0), f['games'])), int(gs) if gs is not None else -1, int(st.get('py', 0)), int(st.get('ptd', 0)), int(st.get('pint', 0)), int(st.get('ry', 0)), int(st.get('rtd', 0)), int(st.get('rec', 0)), int(st.get('recy', 0)), int(st.get('rectd', 0))]
                # (a season mostly missed: the games he really played, where the record has them, under three quarters of the schedule)
                gm = (p.st.get(y) or {}).get('g')
                if not gm and g in ('qb', 'rb', 'wr', 'te') and not r.get('moved'): gm = 0      # (the game logs have every snap a skill man played: none is none)
                if gm is not None and gm < 0.75 * f['games'] and str(i) not in gpm: gpm[str(i)] = int(min(gm, f['games']))
        out['seasons'][Y] = rows; out['lines'][Y] = lines
        if gpm: out.setdefault('gp', {})[Y] = gpm
    # honours (only men who are in the file)
    for y in range(y0, y1 + 1):
        Y = str(y); aw = db.awards.get(y, {}); h = {}
        def gi(k):
            i = aw.get(k)
            return index.get(i) if i is not None else None
        for k in ('mvp', 'opoy', 'dpoy', 'oroy', 'droy', 'sbMvp'): h[k] = gi(k)
        a1 = []; a2 = []; pb = []
        for p in db.people:
            hh = p.hon.get(y)
            if not hh or p.i not in index or y not in p.sea: continue
            if hh.get('ap1ap'): a1.append(index[p.i])      # the AP's first team (its All-AFL team for AFL clubs)
            elif hh['ap1'] > 0 or hh['ap2'] > 0: a2.append(index[p.i])
            if hh['pb']: pb.append(index[p.i])
        fr = db.champ.get(y)
        h.update(allPro1=sorted(a1), allPro2=sorted(a2), proBowl=sorted(pb), champ=LG.ident(fr, y)[0] if fr else None)
        if y <= 1969:      # two leagues, two sets of honours
            h['aflMvp'] = gi('aflMvp'); h['aflRoy'] = gi('aflRoy')
            h['nflChamp'] = LG.ident(LG.LEAGUE_CHAMPS[y][0], y)[0]; h['aflChamp'] = LG.ident(LG.LEAGUE_CHAMPS[y][1], y)[0]
        out['honors'][Y] = h
    # drafts
    def pos_code(s_):
        s_ = (s_ or '').strip(); k = s_.lower()
        return POSMAP.get(k, s_.upper() if len(s_) <= 4 else s_[:3].upper())
    def draft_rows(lst, y):
        res = []
        for pick, rnd, fr, p, nm, pos, col, lg in sorted(lst, key=lambda r: r[0]):
            ident = LG.ident(fr, y) if fr in LG.IDENT else None
            i = index.get(p.i, -1) if p is not None else -1
            if rnd > 7 and i < 0: continue
            col2, ch = LG.college_then(col or '', y)
            if ch: info['college_then'][(col, col2)] += 1
            res.append([pick, rnd, ident[0] if ident else (fr or ''), i, '' if i >= 0 else nm, pos_code(pos), col2 or ''])
        return res
    for y in range(y0, y1 + 1):
        out['draft'][str(y)] = draft_rows(db.draft.get(y, []), y)
    if y0 <= 1966:
        out['draftAFL'] = {'1966': draft_rows([r for r in db.afl_draft.get(1966, []) if r[7] == 'AFL'], 1966)}
        out['draftAFLRedshirt'] = {'1966': draft_rows([r for r in db.afl_draft.get(1966, []) if r[7] == 'AFL-RS'], 1966)}      # the futures draft, numbered apart
    out['aka'] = aka; info['college_then'] = ['%s -> %s (%d)' % (a, b, n) for (a, b), n in info['college_then'].most_common()]; info['aka'] = len(aka)
    return out, info


if __name__ == '__main__':
    main()
