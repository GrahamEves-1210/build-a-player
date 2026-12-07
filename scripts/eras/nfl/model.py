"""Ratings model: the game's own OVR formulas, calibration on the game's files, season values, career arcs and
the raw overall of every player-season. Attribute distribution lives in attrs.py."""
import os, math, collections
from lib import norm, rows, num, ols, fit_stats, clamp, years_of, hnorm, h01, last_of
import league as LG

SKILL = ('qb', 'rb', 'wr', 'te')
GROUPS = ('qb', 'rb', 'wr', 'te', 'ol', 'dl', 'lb', 'db', 'k')

# ── the game's formulas (src/utils/simulation.js calcOVR*, src/data/ols.js olOVR, ks.js kOVR, *SizeGrade) ──────
W = {
    'qb': {'accuracy': .17, 'processing': .16, 'arm': .15, 'legs': .15, 'playmaking': .10, 'vision': .09, 'pocket-presence': .07, 'size': .07, 'leadership': .04},
    'rb': {'speed': .14, 'burst': .14, 'strength': .14, 'size': .11, 'balance': .13, 'elusiveness': .15, 'hands': .11, 'vision': .12, 'carrying': .05},
    'wr': {'hands': .14, 'routeRunning': .14, 'speed': .14, 'size': .14, 'awareness': .10, 'afterCatch': .10, 'bodyControl': .08, 'vertical': .08, 'release': .08},
    'te': {'hands': .16, 'routeRunning': .15, 'size': .12, 'awareness': .11, 'afterCatch': .11, 'blocking': .09, 'strength': .09, 'vertical': .09, 'speed': .08},
    'db': {'speed': .14, 'size': .06, 'fluidity': .10, 'press': .11, 'hands': .10, 'zoneIQ': .13, 'manCoverage': .15, 'playRecognition': .14, 'runSupport': .07},
    'dl': {'getOff': .16, 'bend': .13, 'blockShed': .13, 'powerMoves': .12, 'finesseMoves': .12, 'strength': .10, 'playRecognition': .11, 'speed': .07, 'size': .06},
    'lb': {'range': .15, 'tackling': .15, 'playRecognition': .14, 'zoneInstincts': .12, 'blockShed': .11, 'power': .09, 'passRush': .08, 'leadership': .08, 'size': .08},
    'ol': {'passPro': .18, 'runBlock': .15, 'anchor': .14, 'pancake': .10, 'mobility': .10, 'blitzPickup': .09, 'discipline': .08, 'size': .08, 'length': .08},
    'k': {'accuracy': .42, 'power': .33, 'clutch': .25},
}
CURVE = {'qb': (58, 2.2, .24, 2.5, .8), 'rb': (62, 2.0, .19, 2.0, .5)}
for _g in GROUPS: CURVE.setdefault(_g, (60, 2.1, .21, 2.0, .5))

def jsround(x): return int(math.floor(x + 0.5))

def ovr_of(pos, a):
    """a: dict attr -> int. The same number the game shows (SPORT.nfl.realOvr)."""
    w = W[pos]; tw = sum(w.values()); avg = sum(a[k] * w[k] for k in w) / tw
    c0, c1, c2, b9, b8 = CURVE[pos]; base = c0 + c1 * avg + c2 * avg * avg
    if pos == 'k':
        top = 88 + (base - 88) * 0.54 if base > 88 else base
        return min(99, max(0, jsround(top) + 3))
    mn = min(a[k] for k in w)
    return min(99, max(0, jsround(base + (b9 if mn >= 9 else b8 if mn >= 8 else 0))))

def _g(v, lo, hi): return clamp((v - lo) / (hi - lo) * 11, 0, 11)
def ol_size(h, w): return int(clamp(jsround((w + 4 * (h - 77) - 280) / 6.5), 0, 11))
def dl_size(h, w, spot): 
    lb, inch = ((257, 345), (72, 78)) if spot == 'dt' else ((233, 280), (73, 78))
    return jsround(_g(w, *lb) * 0.85 + _g(h, *inch) * 0.15)
def lb_size(h, w): return jsround(_g(w, 212, 252) * 0.5 + _g(h, 70, 76) * 0.5)
def db_size(h, w, spot):
    lb, wt = ((185, 218), 0.8) if spot == 's' else ((175, 210), 0.7)
    return jsround(_g(w, *lb) * wt + _g(h, 69, 75) * (1 - wt))

def sched(y): return LG.playoff_format(y)['games'] if y >= 1966 else (12 if y <= 1960 else 14)
def wsum(n): return sum(max(0.05, 1 - 0.05 * k) for k in range(max(1, int(n))))

PEAK_AGE = {'qb': (27, 32), 'rb': (23, 27), 'wr': (25, 29), 'te': (25, 29), 'ol': (26, 31), 'dl': (25, 29), 'lb': (25, 29), 'db': (24, 28), 'k': (26, 35)}
# The AFL was a thinner league that caught up by its last seasons: its honours and its stat lines are discounted, less each year
def AFL_W(y): return 0.5 if y <= 1965 else 0.6 if y <= 1967 else 0.8      # weight of an All-AFL / AFL All-Star pick against an NFL one
def AFL_V(y): return 0.82 if y <= 1964 else 0.88 if y <= 1967 else 0.94   # multiplier on an AFL season's stat value
NONLEG_KNEE = 89.0
# names the game's files spell differently from the roster files
LEG_ALIAS = {'domanick davis': 'domanick williams', 'chad ochocinco': 'chad johnson', 'chris collinsworth': 'cris collinsworth', 'mean joe greene': 'joe greene'}
FLOOR = {'qb': 64, 'rb': 67, 'wr': 66, 'te': 66, 'ol': 66, 'dl': 66, 'lb': 66, 'db': 66, 'k': 70}


class Model:
    def __init__(s, db, game, log=print):
        s.db, s.G, s.log = db, game, log; s.report = {}
        s.types = game['types']
        s._check_formulas(); s._size_fits()
        s.env = {}
        for y in range(1966, 2026): s.env[y] = s._env(y)
        s._legends(); s._groups(); s._values(); s._arcs(); s._impute_av(); s._today(); s._fit(); s._raw()

    # ── formulas reproduce the game's numbers ────────────────────────────────
    def _check_formulas(s):
        bad = tot = 0
        for src in ('now', 'legends'):
            for pos, lst in s.G[src].items():
                for p in lst:
                    if p.get('ovr') is None: continue
                    a = dict(p['attrs'])
                    if any(k not in a for k in W[pos]): continue
                    tot += 1
                    if ovr_of(pos, a) != p['ovr']: bad += 1
        s.report['formula_check'] = '%d of %d game OVRs reproduced exactly' % (tot - bad, tot)
        s.log('formula check: ' + s.report['formula_check'])
        chk = []
        for pos, f in (('ol', lambda p: ol_size(p['height'], p['weight'])), ('dl', lambda p: dl_size(p['height'], p['weight'], p.get('subpos'))),
                       ('lb', lambda p: lb_size(p['height'], p['weight'])), ('db', lambda p: db_size(p['height'], p['weight'], p.get('subpos')))):
            lst = [p for src in ('now', 'legends') for p in s.G[src][pos] if p.get('height') and 'size' in p['attrs']]
            ok = sum(1 for p in lst if f(p) == p['attrs']['size']); chk.append('%s %d/%d' % (pos, ok, len(lst)))
        s.report['size_check'] = ' '.join(chk); s.log('size formulas vs files: ' + s.report['size_check'])

    def _size_fits(s):
        """QB/RB/WR/TE size is hand-entered from a stated height/weight rule: recover the rule by least squares on the game's files."""
        s.sizefit = {}; rep = {}
        for pos in SKILL:
            lst = [p for src in ('now', 'legends') for p in s.G[src][pos] if p.get('height') and p.get('weight') and 'size' in p['attrs']]
            X = [[1.0, p['height'], p['weight']] for p in lst]; y = [p['attrs']['size'] for p in lst]
            b = ols(X, y); st = fit_stats(X, y, b); s.sizefit[pos] = b; rep[pos] = dict(st, coef=[round(v, 4) for v in b])
        s.report['size_fit'] = rep
        s.log('size fits (size ~ height, weight): ' + ' '.join('%s r2=%.2f mae=%.2f' % (k, v['r2'], v['mae']) for k, v in rep.items()))

    def size(s, pos, h, w, sub=''):
        if not h or not w: h, w = h or 73, w or 215
        if pos == 'ol': return ol_size(h, w)
        if pos == 'dl': return dl_size(h, w, sub)
        if pos == 'lb': return lb_size(h, w)
        if pos == 'db': return db_size(h, w, sub)
        if pos == 'k': return None
        b = s.sizefit[pos]; return int(clamp(jsround(b[0] + b[1] * h + b[2] * w), 0, 11))

    # ── league environment per season (real totals) ──────────────────────────
    def _env(s, y):
        db = s.db; T = collections.defaultdict(float)
        if y <= 2019:
            for p in db.people:
                st = p.st.get(y)
                if not st: continue
                for k in ('pa', 'pc', 'py', 'ptd', 'pint', 'sk', 'ra', 'ry', 'rtd', 'fga', 'fgm', 'rec', 'recy'): T[k] += st.get(k, 0)
                if st.get('pc', 0) > 0 or st.get('pa', 0) < 15: T['pa_c'] += st.get('pa', 0)     # (attempts of lines that carry completions)
            rec = db.rec.get(y, {}); teams = len(LG.franchises(y)); tg = sum(r[0] + r[1] + r[2] for r in rec.values()) or teams * sched(y); pts = sum(r[3] for r in rec.values()); gfile = sum(r[5] for r in rec.values()) or tg
        else:
            for r in rows(os.path.join(db.raw, f'nfl_stats_{y}.csv')):
                for k, col in (('pa', 'attempts'), ('pc', 'completions'), ('py', 'passing_yards'), ('ptd', 'passing_tds'), ('pint', 'passing_interceptions'), ('ra', 'carries'), ('ry', 'rushing_yards')): T[k] += num(r.get(col))
            teams = 32; tg = 32 * (16 if y == 2020 else 17); pts = 0; gfile = tg
        pa = T['pa'] or 1
        # sacks: individual sack counts in the sources are complete only from the late 1980s. Before 1988 the per-game figure is the
        # league sack rate of the day (about 8.6% of dropbacks through 1977, easing to 7.6% by 1987: an estimate) on the real attempts
        if y < 1988:
            rate = 0.086 if y <= 1977 else 0.086 - 0.001 * (y - 1977)
            T['sk'] = T['pa'] * rate / (1 - rate)
        return {'teams': teams, 'tg': tg, 'pa_t': T['pa'] / teams, 'py_t': T['py'] / teams, 'aya': (T['py'] + 20 * T['ptd'] - 45 * T['pint']) / pa, 'ypc': T['ry'] / (T['ra'] or 1),
                'ppg': pts / gfile if gfile else 0, 'passYpg': T['py'] / tg, 'rushYpg': T['ry'] / tg, 'cmpPct': 100 * T['pc'] / (T['pa_c'] or pa), 'passAttPg': T['pa'] / tg, 'rushAttPg': T['ra'] / tg,
                'intPct': 100 * T['pint'] / pa, 'sackPg': T['sk'] / tg, 'fgPct': 100 * T['fgm'] / (T['fga'] or 1), 'fga': T['fga']}

    def envy(s, y): return s.env[min(max(y, 1966), 2025)]

    # ── legends: who they are in the data ────────────────────────────────────
    def _legends(s):
        db = s.db; miss = collections.defaultdict(list); n = 0; s.legend_rows = []
        for pos, lst in s.G['legends'].items():
            for L in lst:
                spans = years_of(L.get('years') or '')
                if not spans: continue
                lo, hi = min(a for a, b in spans), max(b for a, b in spans)
                if hi < 1960 or lo > 2019: continue
                cands = list(db.by_nn.get(LEG_ALIAS.get(norm(L['name']), norm(L['name'])), []))
                if not cands:
                    parts = norm(L['name']).split()
                    cands = [p for p in db.by_last.get(parts[-1], []) if p.nn.split()[0][:2] == parts[0][:2] and any(v['fr'] == L['team'] and lo - 1 <= y <= hi + 1 for y, v in p.sea.items())]
                def score(p):
                    return sum(1 for y, v in p.sea.items() if any(a <= y <= b for a, b in spans) and v['fr'] == L['team']) * 10 + sum(1 for y in p.sea if lo <= y <= hi) + (1 if (p.first or 9999) <= hi and (p.last or 0) >= lo else 0)
                cands = sorted(cands, key=score, reverse=True)
                if not cands or score(cands[0]) == 0:
                    if hi >= 1966: miss[pos].append('%s (%s %s)' % (L['name'], L['team'], L['years']))
                    continue
                p = cands[0]; a = dict(L['attrs'])
                if any(k not in a for k in W[pos]): continue
                sub = (L.get('subpos') or L.get('pos') or '')
                e = {'open': hi > 2019, 'pos': pos, 'fr': L['team'], 'spans': spans, 'attrs': a, 'ovr': ovr_of(pos, a), 'sub': sub if pos in ('ol', 'dl', 'db') else '', 'num': L.get('number'), 'name': L['name'], 'ht': L.get('height'), 'wt': L.get('weight')}
                p.x.setdefault('leg', []).append(e); s.legend_rows.append((p, e)); n += 1
        s.report['legends_matched'] = n; s.report['legends_unmatched'] = dict(miss)
        s.log('legend entries matched to a player: %d; with years inside 1966-2019 but not found: %d' % (n, sum(len(v) for v in miss.values())))

    def legend_for(s, p, y, g=None):
        """the legend entry that governs season y: the stint he is in (same club), else the nearest stint of the same position group"""
        L = p.x.get('leg')
        if not L: return None, False
        fr = p.sea[y]['fr'] if y in p.sea else None
        best = None
        for e in L:
            if g and e['pos'] != g: continue
            if e.get('open'): continue          # a card written from TODAY's play: a ceiling for his early seasons, not their rating
            inside = any(a <= y <= b for a, b in e['spans'])
            d = 0 if inside else min(min(abs(y - a), abs(y - b)) for a, b in e['spans'])
            key = (0 if (inside and fr == e['fr']) else 1 if fr == e['fr'] else 2, d, -e['ovr'])
            if best is None or key < best[0]: best = (key, e)
        if best is None: return None, False
        return best[1], best[0][0] == 0

    # ── position group per season ────────────────────────────────────────────
    def _groups(s):
        nrush = 0
        for p in s.db.people:
            g = {y: v['g'] for y, v in p.sea.items()}
            legpos = set(e['pos'] for e in p.x.get('leg', []))
            # the great rush linebackers live in dl-legends.js as EDGE: follow the game's files
            if 'dl' in legpos and 'lb' not in legpos:
                for y in g:
                    if g[y] == 'lb': g[y] = 'dl'; p.sea[y]['hint'] = 'edge'
            elif 'lb' not in legpos:
                lbs = [y for y in g if g[y] == 'lb' and y >= 1982 and p.st.get(y, {}).get('g', 0) >= 8]
                if lbs:
                    sk = [p.st[y].get('sacks', 0) * 16.0 / max(p.st[y]['g'], 8) for y in lbs]
                    if max(sk) >= 8 and sum(sk) / len(sk) >= 4.5 and all(p.sea[y]['hint'] in ('olb', '') for y in lbs):
                        nrush += 1
                        for y in g:
                            if g[y] == 'lb': g[y] = 'dl'; p.sea[y]['hint'] = 'edge'; p.sea[y]['rush'] = 1
            for e in p.x.get('leg', []):
                if e['pos'] == 'k':
                    for y in g:
                        if any(a <= y <= b for a, b in e['spans']) and p.sea[y]['fr'] == e['fr']: g[y] = 'k'
            p.x['g'] = g
            c = collections.Counter(g.values()); p.x['pg'] = c.most_common(1)[0][0] if c else None
        s.report['rush_olb_to_edge'] = nrush
        s.log('outside linebackers moved to EDGE on their sack record (1982+): %d' % nrush)

    # ── season value from the real stat line (skill positions), in rough approximate-value units ──
    def value(s, g, st, y):
        e = s.envy(y); k = 16.0 / sched(y) if y <= 2019 else 16.0 / (16 if y == 2020 else 17)
        if g == 'qb':
            pa = st.get('pa', 0)
            if pa < 1: return 0.0
            aya = (st.get('py', 0) + 20 * st.get('ptd', 0) - 45 * st.get('pint', 0)) / pa
            share = min(pa / (e['pa_t'] or 400), 1.1)
            reg = pa / (pa + 60.0)                      # small samples lean to league average
            diff = clamp((aya - e['aya']) * reg, -2.4, 4.2)
            return max(0.0, 5.5 * share * (diff + 1.8) + (0.006 * st.get('ry', 0) + 0.2 * st.get('rtd', 0)) * k)      # (a quarterback is rated as a passer first: Bobby Douglass 1972)
        if g == 'rb':
            scr = st.get('ry', 0) + 0.9 * st.get('recy', 0)
            eff = (st.get('ry', 0) / st['ra'] - e['ypc']) * min(st['ra'], 300) / 300.0 * 2.0 if st.get('ra', 0) >= 40 else 0
            return max(0.0, (scr / 125.0 + 0.25 * (st.get('rtd', 0) + st.get('rectd', 0))) * k + eff)
        share = st.get('recy', 0) / (e['py_t'] or 3000)
        td = 0.3 * (st.get('rectd', 0) + st.get('rtd', 0)) * k
        if g == 'wr': return max(0.0, 34 * share + td + st.get('ry', 0) * k / 250.0)
        if g == 'te':
            gs = st.get('gs'); sh = gs / sched(y) if gs is not None and y <= 2019 else 0.5 * st.get('g', 0) / sched(min(y, 2019))
            return max(0.0, 40 * share + td + 2.5 * min(sh, 1.0))
        return 0.0

    def _values(s):
        for p in s.db.people:
            pg = p.x.get('pg')
            v = {}
            for y, st in p.st.items():
                g = p.x['g'].get(y, pg)
                if g in SKILL:
                    val = s.value(g, st, y); gm = st.get('g', 0); sc = sched(y)
                    if 4 <= gm < 0.7 * sc: val = max(val, val * (sc / gm) * 0.85)     # an injury year is not a bad year
                    if y <= 1969 and ((y in p.sea and LG.alignment(max(y, 1966)).get(p.sea[y]['fr'], ('',))[0] == 'AFL') or (y < 1966 and p.sea and LG.alignment(1966).get(p.sea[min(p.sea)]['fr'], ('',))[0] == 'AFL' and p.first >= 1960)): val *= AFL_V(y)
                    v[y] = val
            p.x['v'] = v

    # ── career arc: how close to his own peak he is in each season, 0..1 ─────
    def age(s, p, y):
        if not p.by: return 26
        try: m = int(p.bdate[5:7])
        except Exception: m = 1
        return y - p.by - (1 if m >= 9 else 0)

    def honor_floor(s, h, g):
        if g in SKILL: fl = 1.0 if h['ap1'] >= 1 else 0.95 if h['ap1'] > 0 else 0.90 if h['ap2'] > 0 else 0.78 if h['pb'] else 0
        else: fl = 1.0 if h['ap1'] >= 1 else 0.96 if h['ap1'] > 0 else 0.92 if h['ap2'] > 0 else 0.87 if h['pb'] else 0
        if h.get('afl') and fl > 0: fl -= 0.03 if fl >= 1.0 else 0.02      # (All-AFL: a step under an NFL All-Pro)
        return fl

    def share(s, g, st, y):
        e = s.envy(y)
        if g == 'qb': return min(1.0, st.get('pa', 0) / (e['pa_t'] or 400))
        if g == 'rb': return min(1.0, (st.get('ra', 0) + st.get('rec', 0)) / (17.0 * sched(y)))
        if g == 'wr': return min(1.0, st.get('recy', 0) / (0.22 * (e['py_t'] or 3000)))
        return min(1.0, max(st.get('recy', 0) / (0.13 * (e['py_t'] or 3000)), (st.get('gs') or 0) / sched(y)))

    def skill_rho(s, p, g, P):
        """season by season, how far below his peak: the drop in season value turned into OVR points with the fitted
        value curve, blended with the age arc when he barely played (a backup's stat line says little about him)"""
        b = s.beta[g]; b1, b2 = max(b[1], 0.0), max(b[2], 0.0); F = FLOOR[g]; span = max(P - F, 6.0)
        sm = p.x['sm']; vpk = max(sm.values())
        if b1 + b2 <= 0: b1 = span / max(vpk, 1.0)
        fq = lambda q: b1 * q + b2 * math.sqrt(max(q, 0.0))
        rho = {}
        for y in range(p.first, p.last + 1):
            a = p.x['a'][y]; dage = span * (1 - a)
            if y in sm:
                st = p.st.get(y) or {}; we = 0.6 + 0.3 * s.share(g, st, y)
                drop = we * (fq(vpk) - fq(sm[y])) + (1 - we) * dage
                if y - p.first <= 1: drop += 0.5 * dage          # a first- or second-year man has not yet shown what the honours later say he was
            else: drop = dage + 0.12 * span
            rho[y] = clamp(1 - drop / span, 0.05, 1.0)
        for y, h in p.hon.items():
            if y in rho: rho[y] = max(rho[y], s.honor_floor(h, g))
        mx = max(rho.values()) or 1.0
        return {y: v / mx for y, v in rho.items()}

    def _arcs(s):
        UP = [0.70, 0.84, 0.94, 0.985]; DOWN = [0.80, 0.88, 0.94, 0.98]
        for p in s.db.people:
            if not p.sea: continue
            f = min(p.first or 9999, min(p.sea)); l = max(p.last or 0, max(p.sea)); p.first, p.last = f, l
            pg = p.x['pg']; lo, hi = PEAK_AGE[pg]; v = p.x.get('v', {}); n = l - f + 1
            a = {}
            for y in range(f, l + 1):
                e = y - f; r = l - y; ag = s.age(p, y)
                x = (UP[e] if e < len(UP) else 1.0) * (DOWN[r] if r < len(DOWN) and n >= 5 else 1.0 if r >= len(DOWN) else 0.95 + 0.0125 * r)
                if ag > hi: x *= max(0.75, 1 - 0.025 * (ag - hi))
                if ag < lo - 3: x *= 0.96
                a[y] = x
            rho = {}
            if pg in SKILL and v and max(v.values()) > 0:
                sm = {}
                for y in range(f, l + 1):
                    if y in v:
                        a1 = v.get(y - 1, v[y]); b1 = v.get(y + 1, v[y]); sm[y] = 0.6 * v[y] + 0.2 * a1 + 0.2 * b1
                for y in range(f + 1, l):      # a season lost to injury sits between its neighbours
                    if y not in sm and y in p.sea and y - 1 in sm and y + 1 in sm: sm[y] = 0.475 * (sm[y - 1] + sm[y + 1])
                pk = max(sm.values()) or 1.0
                p.x['sm'] = sm
                for y in range(f, l + 1):
                    e = sm[y] / pk if y in sm else None
                    rho[y] = (0.65 * e + 0.35 * a[y]) if e is not None else a[y] * 0.8
            elif pg == 'k':
                for y in range(f, l + 1): rho[y] = 1.0
            else:
                us = {}; pr = {}
                for y in range(f, l + 1):
                    st = p.st.get(y)
                    if not st: continue
                    if 'dcs' in st: us[y] = st['dcs']
                    elif st.get('gs'): us[y] = min(1.0, st['gs'] / sched(y))
                    elif y >= 1970 and st.get('g'): us[y] = 0.35 + 0.5 * min(1.0, st['g'] / sched(y))
                    if y >= 1982 and pg in ('dl', 'lb', 'db'):
                        pr[y] = st.get('sacks', 0) * (1.0 if pg != 'db' else 0.5) + st.get('dint', 0) * (1.0 if pg != 'dl' else 0.3) + (st.get('tkl', 0) / (22.0 if pg != 'dl' else 14.0) if y >= 2001 else 0)
                mu = max(us.values()) if us else 0; mp = max(pr.values()) if pr else 0
                for y in range(f, l + 1):
                    x = a[y]
                    if y in us and mu > 0: x *= 0.62 + 0.38 * (us[y] / mu)
                    if y in pr and mp >= 6: x = 0.6 * x + 0.4 * (0.62 + 0.38 * pr[y] / mp)
                    rho[y] = x
            # honours say which seasons were the peak
            if pg in SKILL or pg == 'k':
                for y, h in p.hon.items():
                    if y not in rho: continue
                    fl = s.honor_floor(h, pg)
                    if fl > rho[y]: rho[y] = fl
            else:
                # no stat line for a lineman or (before 1982) a defender: an honoured season IS the evidence, and a season
                # without one sits below it
                for y in list(rho):
                    h = p.hon.get(y)
                    lvl = 0.86
                    if h: lvl = 1.0 if h['ap1'] >= 1 else 0.97 if h['ap1'] > 0 else 0.95 if h['ap2'] > 0 else 0.92 if h['pb'] else 0.86
                    if h and h.get('afl') and lvl > 0.86: lvl -= 0.02
                    prev = p.hon.get(y - 1)
                    if lvl == 0.86 and prev and (prev['ap1'] or prev['ap2'] or prev['pb']): lvl = 0.89     # the year after an honour
                    rho[y] = lvl * (0.88 + 0.12 * rho[y]) if lvl > 0.86 else lvl * rho[y]
            mx = max(rho.values()) or 1.0
            p.x['rho'] = {y: clamp(x / mx, 0.05, 1.0) for y, x in rho.items()}
            p.x['a'] = a

    # ── career value for players with no approximate value on file ───────────
    def career_counts(s, p):
        pb = sum(h['pb'] for h in p.hon.values()); ap1 = sum(1 for h in p.hon.values() if h['ap1'] > 0); ap2 = sum(1 for h in p.hon.values() if h['ap2'] > 0 and not h['ap1'])
        return pb, ap1, ap2

    def _impute_av(s):
        rep = {}
        for g in ('ol', 'dl', 'lb', 'db'):
            X = []; y = []
            def feat(p):
                n = p.last - p.first + 1; pb, ap1, ap2 = s.career_counts(p)
                return [1.0, n, n * n / 10.0, pb, ap1, ap2, p.hof, 1.0 if n >= 8 else 0.0]
            for p in s.db.people:
                if p.x.get('pg') != g or not p.dp or not p.sea: continue
                if not (1980 <= int(p.dp['season']) <= 2010) or p.dp['w_av'] in ('', 'NA'): continue
                X.append(feat(p)); y.append(num(p.dp['w_av']))
            b = ols(X, y, ridge=1e-4); rep[g] = fit_stats(X, y, b)
            for p in s.db.people:
                if p.x.get('pg') != g or not p.sea: continue
                if p.dp and p.dp['w_av'] not in ('', 'NA'): p.x['wav'] = num(p.dp['w_av']); p.x['wav_real'] = 1
                else: p.x['wav'] = max(0.0, sum(a * c for a, c in zip(feat(p), b)))
        s.report['av_impute'] = rep
        s.log('career-AV imputation (w_av ~ seasons, honours; fitted on 1980-2010 draftees): ' + ' '.join('%s n=%d r2=%.2f mae=%.1f' % (g, v['n'], v['r2'], v['mae']) for g, v in rep.items()))

    # ── features for the peak-overall model ──────────────────────────────────
    def window(s, hon_by_year, q_by_year, years):
        """best 4-season window: Pro Bowls, first-team All-Pros and (skill) the top-2 season values inside it"""
        best = None
        ys = sorted(years)
        for y0 in ys:
            w = [y for y in ys if y0 <= y <= y0 + 3]
            H = [(y, hon_by_year.get(y, {})) for y in w]
            pbw = sum(AFL_W(y) if h.get('afl') else 1 for y, h in H if h.get('pb')); ap1w = sum(AFL_W(y) if h.get('afl') else 1 for y, h in H if h.get('ap1', 0) > 0)
            ap2w = sum(AFL_W(y) if h.get('afl') else 1 for y, h in H if h.get('ap2', 0) > 0 and not h.get('ap1', 0))
            qs = sorted((q_by_year.get(y, 0) for y in w), reverse=True)[:2]; q = sum(qs) / len(qs) if qs else 0
            key = pbw + 2 * ap1w + ap2w + q / 6.0
            if best is None or key > best[0]: best = (key, pbw, ap1w, ap2w, q)
        return best[1:] if best else (0, 0, 0, 0.0)

    def feats(s, g, q, pbw, ap1w, ap2w, pbx, hof, mid=2024):
        return [1.0, q, math.sqrt(max(q, 0)), pbw, ap1w, ap2w, min(pbx, 6), hof, clamp((mid - 1990) / 30.0, -1.2, 1.2)]

    def player_feats(s, p, g, years=None):
        years = [y for y in (years or range(p.first, p.last + 1))]
        if g in SKILL:
            sm = p.x.get('sm', {}); pbw, ap1w, ap2w, q = s.window(p.hon, sm, years)
        else:
            pbw, ap1w, ap2w, _ = s.window(p.hon, {}, years)
            n = p.last - p.first + 1; q = p.x.get('wav', 0) / wsum(n)
        pbt = sum((AFL_W(y) if h.get('afl') else 1) for y, h in p.hon.items() if h['pb'])
        ys = [y for y in years if y in p.sea] or years
        return s.feats(g, q, pbw, ap1w, ap2w, pbt - pbw, p.hof, sum(ys) / len(ys))

    # ── today's players in the game's files: the low and middle of the scale ──
    def _today(s):
        db = s.db; s.today = {g: [] for g in GROUPS}
        pbn = collections.defaultdict(set)
        for nn, yrs, grp in db.pb_rows:
            for y in yrs: pbn[nn].add(y)
        ap = collections.defaultdict(dict)
        for y, lst in db.ap_raw.items():
            for nn, first in lst:
                if first: ap[nn][y] = 1
                else: ap[nn].setdefault(y, 0)
        dp = {}
        for r in db.dp_rows:
            if int(num(r['to'])) >= 2024: dp[norm(r['pfr_player_name'])] = r
        st = collections.defaultdict(dict)
        for y in range(2019, 2026):
            for r in rows(os.path.join(db.raw, f'nfl_stats_{y}.csv')):
                d = {'pa': num(r.get('attempts')), 'py': num(r.get('passing_yards')), 'ptd': num(r.get('passing_tds')), 'pint': num(r.get('passing_interceptions')),
                     'ra': num(r.get('carries')), 'ry': num(r.get('rushing_yards')), 'rtd': num(r.get('rushing_tds')), 'rec': num(r.get('receptions')), 'recy': num(r.get('receiving_yards')), 'rectd': num(r.get('receiving_tds')), 'g': num(r.get('games'))}
                st[norm(r.get('player_display_name') or '')][y] = d
        s.today_stats_years = sorted(set(y for d in st.values() for y in d))
        WIN = range(2022, 2026)
        for g in GROUPS:
            if g == 'k': continue
            for P_ in s.G['now'][g]:
                a = P_['attrs']
                if any(k not in a for k in W[g]): continue
                nn = norm(P_['name']); o = ovr_of(g, a)
                hon = {y: {'pb': 1 if y in pbn.get(nn, ()) else 0, 'ap1': ap.get(nn, {}).get(y, 0), 'ap2': 1 if ap.get(nn, {}).get(y) == 0 else 0} for y in range(2005, 2026)}
                pbt = len(pbn.get(nn, ()))
                if g in SKILL:
                    vs = {y: s.value(g, d, y) for y, d in st.get(nn, {}).items() if y in WIN}
                    if not vs: continue
                    pbw, ap1w, ap2w, q = s.window(hon, vs, WIN)
                else:
                    r = dp.get(nn)
                    if not r or r['w_av'] in ('', 'NA'): continue
                    n = min(2025, int(num(r['to']))) - int(r['season']) + 1
                    if n < 1: continue
                    q = num(r['w_av']) / wsum(n); pbw, ap1w, ap2w, _ = s.window(hon, {}, WIN)
                s.today[g].append((P_['name'], o, s.feats(g, q, pbw, ap1w, ap2w, pbt - pbw, 0)))

    def _fit(s):
        s.beta = {}; rep = {}
        for g in GROUPS:
            if g == 'k': continue
            X = []; y = []; tag = []
            for p, e in s.legend_rows:
                if e['pos'] != g or not p.sea or e.get('open'): continue
                yrs = [yy for yy in range(p.first, p.last + 1) if any(a <= yy <= b for a, b in e['spans'])]
                if not yrs: continue
                X.append(s.player_feats(p, g, yrs)); y.append(e['ovr']); tag.append('L')
            for name, o, f in s.today[g]:
                X.append(f); y.append(o); tag.append('T')
            b = ols(X, y, ridge=1e-3); s.beta[g] = b
            st = fit_stats(X, y, b)
            for t in ('L', 'T'):
                idx = [i for i in range(len(y)) if tag[i] == t]
                if idx:
                    res = [y[i] - sum(a * c for a, c in zip(X[i], b)) for i in idx]
                    st['n_' + t] = len(idx); st['bias_' + t] = round(sum(res) / len(res), 2); st['mae_' + t] = round(sum(abs(r) for r in res) / len(res), 2)
            st['coef'] = [round(v, 3) for v in b]; rep[g] = st
            s.log('peak-OVR fit %s: n=%d (legends %d, today %d) r2=%.2f mae=%.2f | legends mae %.2f bias %+.2f | today mae %.2f bias %+.2f' % (g, st['n'], st.get('n_L', 0), st.get('n_T', 0), st['r2'], st['mae'], st.get('mae_L', 0), st.get('bias_L', 0), st.get('mae_T', 0), st.get('bias_T', 0)))
        s.report['ovr_fit'] = rep
        s.report['ovr_fit_features'] = ['1', 'q (skill: mean of his two best season values in his best 4-year window; line/defense: career AV per season)', 'sqrt(q)', 'Pro Bowls in window', 'first-team All-Pro in window', 'second-team only in window', 'other Pro Bowls (max 6)', 'Hall of Fame', 'era: (mid-career year - 1990)/30, the files rate the old players a little harder']

    def predict(s, p, g):
        if g == 'k': return 80.0
        f = s.player_feats(p, g); v = sum(a * c for a, c in zip(f, s.beta[g]))
        # he is not one of the four the files keep for his franchise: the top of the scale is theirs
        if not any(e['pos'] == g for e in p.x.get('leg', [])) and v > NONLEG_KNEE: v = NONLEG_KNEE + (v - NONLEG_KNEE) * 0.5
        return clamp(v, 58, 99)

    # ── raw overall per season ───────────────────────────────────────────────
    def _raw(s):
        for p in s.db.people:
            if not p.sea: continue
            raw = {}; pin = {}
            pg = p.x['pg']
            P0 = s.predict(p, pg) if pg != 'k' else 80
            p.x['peak'] = P0
            if pg in SKILL and p.x.get('sm') and max(p.x['sm'].values()) > 0:
                Pr = max([e['ovr'] for e in p.x.get('leg', []) if e['pos'] == pg] or [P0])
                p.x['rho'] = s.skill_rho(p, pg, Pr)
            # legend stints: the arc is re-based so the best season of each stint is the legend file's rating
            stint_max = {}
            for y in p.x['rho']:
                e, inside = s.legend_for(p, y, p.x['g'].get(y, pg)) if p.x.get('leg') else (None, False)
                if e is not None and (inside or y not in p.sea) and any(a <= y <= b for a, b in e['spans']):
                    k = id(e); stint_max[k] = max(stint_max.get(k, 0), p.x['rho'][y])
            for y in p.sea:
                g = p.x['g'][y]; rho = p.x['rho'].get(y, 0.8)
                e, inside = s.legend_for(p, y, g) if p.x.get('leg') else (None, False)
                F = FLOOR[g]
                if e is not None:
                    # the arc is measured against the best season of the legend stint: inside the stint it tops out at the
                    # file's rating; with another club he can be above it if his record there was better (Jurgensen in Washington)
                    Pk = e['ovr']; sm_ = stint_max.get(id(e)); rel = rho / sm_ if sm_ else rho
                    rel = min(1.0, rel) if inside else min(1.12, rel)
                    raw[y] = min(99.0, Pk + 3.0, F + (Pk - F) * rel); pin[y] = (e, rel, inside)
                    if not inside and g in SKILL and y in p.x.get('sm', {}):
                        # with another club, the season's own line is the judge (Steve Young at Tampa Bay)
                        b = s.beta[g]; q = p.x.get('v', {}).get(y, p.x['sm'][y]); est = b[0] + b[1] * q + b[2] * math.sqrt(max(q, 0)) + b[8] * clamp((y - 1990) / 30.0, -1.2, 1.2)
                        raw[y] = min(raw[y], max(F, est))
                else:
                    Pk = P0 if g == pg else s.predict(p, g)
                    raw[y] = F + (Pk - F) * rho
                    op = [x['ovr'] for x in p.x.get('leg', []) if x.get('open') and x['pos'] == g]
                    if op: raw[y] = min(raw[y], max(op)); p.x.setdefault('ceil', {})[y] = max(op)
            p.x['raw'] = raw; p.x['pin'] = pin


def passer_rating(st):
    a = st.get('pa', 0)
    if a <= 0 or st.get('pc', 0) <= 0: return 0.0
    f = lambda x: clamp(x, 0, 2.375)
    return 100 * (f((st['pc'] / a - 0.3) * 5) + f((st.get('py', 0) / a - 3) * 0.25) + f(st.get('ptd', 0) / a * 20) + f(2.375 - st.get('pint', 0) / a * 25)) / 6
