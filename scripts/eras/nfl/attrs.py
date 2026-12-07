"""From an overall to the position's ratings: a profile (the position's typical shape in the game's files, the player's
own evidence, small seeded variation), the era, his age, then a solve so the game's own OVR formula returns the overall."""
import math, collections
from lib import hnorm, h01, clamp
from model import W, ovr_of, PEAK_AGE, SKILL, sched, jsround

PHYS = {'qb': {'legs': 1, 'arm': .3}, 'rb': {'speed': 1, 'burst': 1, 'elusiveness': .7}, 'wr': {'speed': 1, 'vertical': .8, 'afterCatch': .5}, 'te': {'speed': 1, 'vertical': .8, 'afterCatch': .4},
        'ol': {'mobility': 1}, 'dl': {'getOff': .8, 'speed': 1, 'bend': .7}, 'lb': {'range': 1}, 'db': {'speed': 1, 'fluidity': .7}, 'k': {}}
MENT = {'qb': {'processing': 1, 'leadership': 1, 'vision': .8, 'pocket-presence': .8}, 'rb': {'vision': 1, 'carrying': .5}, 'wr': {'awareness': 1, 'routeRunning': .6}, 'te': {'awareness': 1, 'routeRunning': .5, 'blocking': .4},
        'ol': {'discipline': 1, 'blitzPickup': 1}, 'dl': {'playRecognition': 1, 'blockShed': .4}, 'lb': {'playRecognition': 1, 'leadership': 1, 'zoneInstincts': .5}, 'db': {'zoneIQ': 1, 'playRecognition': 1}, 'k': {}}
FIXED = {'qb': ('size',), 'rb': ('size',), 'wr': ('size',), 'te': ('size',), 'ol': ('size',), 'dl': ('size',), 'lb': ('size',), 'db': ('size',), 'k': ()}


def wavg(pos, a):
    w = W[pos]; return sum(a[k] * w[k] for k in w) / sum(w.values())


class Attrs:
    def __init__(s, M, log=print):
        s.M = M; s.G = M.G; s.types = M.types; s.log = log
        s._profiles(); s._norms()

    # typical shape per position and spot, from the game's own files (today's players + legends)
    def _profiles(s):
        s.mu = {}; s.sd = {}
        def key(pos, p):
            sub = p.get('subpos') or p.get('pos') or ''
            if pos == 'ol': return 'C' if sub == 'C' else sub[1:] if sub in ('LT', 'RT', 'LG', 'RG') else ''
            if pos in ('dl', 'db'): return sub if sub in ('edge', 'dt', 'cb', 's') else ''
            return ''
        for pos in W:
            acc = collections.defaultdict(list)
            for src in ('now', 'legends'):
                for p in s.G[src][pos]:
                    a = p['attrs']
                    if any(k not in a for k in W[pos]): continue
                    m = wavg(pos, a); acc[key(pos, p)].append({k: a[k] - m for k in W[pos]})
            for sub, L in acc.items():
                mu = {k: sum(z[k] for z in L) / len(L) for k in W[pos]}
                sd = {k: math.sqrt(sum((z[k] - mu[k]) ** 2 for z in L) / len(L)) for k in W[pos]}
                s.mu[(pos, sub)] = mu; s.sd[(pos, sub)] = sd
            if (pos, '') not in s.mu:
                allz = [z for L in acc.values() for z in L]
                s.mu[(pos, '')] = {k: sum(z[k] for z in allz) / len(allz) for k in W[pos]}; s.sd[(pos, '')] = {k: 1.2 for k in W[pos]}
        ks = s.G['now']['k']
        s.k_today = {k: sum(p['attrs'][k] for p in ks) / len(ks) for k in ('power', 'accuracy', 'clutch')}

    # league norms the evidence is measured against, by season
    def _norms(s):
        db = s.M.db; N = collections.defaultdict(lambda: collections.defaultdict(float))
        for p in db.people:
            for y, st in p.st.items():
                if y not in p.sea: continue
                g = p.x['g'][y]; n = N[y]
                if g == 'wr': n['wr_rec'] += st.get('rec', 0); n['wr_y'] += st.get('recy', 0)
                if g == 'rb': n['rb_ra'] += st.get('ra', 0); n['rb_ry'] += st.get('ry', 0)
                if g == 'k' and st.get('fgl'): n['k_long'] += st['fgl']; n['k_n'] += 1
        s.N = N
        # typical longest field goal of a season by era (NFL.com has it for some kickers from the 1970s; before that an assumption)
        s.long_era = {}
        for y in range(1960, 2020):
            ys = [yy for yy in range(y - 3, y + 4) if N[yy]['k_n'] >= 5]
            tot = sum(N[yy]['k_long'] for yy in ys); cnt = sum(N[yy]['k_n'] for yy in ys)
            s.long_era[y] = tot / cnt if cnt >= 15 else None
        first = min(y for y, v in s.long_era.items() if v)
        for y in range(1960, 2020):
            if s.long_era[y] is None:
                s.long_era[y] = s.long_era[first] - (1.5 if y < 1970 else 0.5) if y < first else s.long_era[max(yy for yy in s.long_era if s.long_era[yy] and yy < y)]

    # ── the player's own evidence: a fixed shape for his career ──────────────
    def evidence(s, p, g, sub):
        c = p.x.setdefault('ev', {})
        if (g, sub) in c: return c[(g, sub)]
        M = s.M; e = collections.defaultdict(float); T = collections.defaultdict(float); L = collections.defaultdict(float)
        for y, st in p.st.items():
            if y < 1950: continue
            env = M.envy(y); gp = st.get('g', 0)
            for k in ('pa', 'pc', 'py', 'ptd', 'pint', 'sk', 'ra', 'ry', 'rec', 'recy', 'rectd', 'rtd', 'sacks', 'dint', 'tkl'): T[k] += st.get(k, 0)
            T['g'] += gp; T['sc'] += sched(y)
            pa = st.get('pa', 0)
            L['cmp'] += pa * env['cmpPct'] / 100.0; L['ypa'] += pa * env['passYpg'] / (env['passAttPg'] or 1); L['int'] += pa * env['intPct'] / 100.0
            L['ypc'] += st.get('ra', 0) * env['ypc']
            L['int'+'g'] += gp * env['intPct'] / 100.0 * env['passAttPg']       # interceptions a whole defense made in the games he played
            n = s.N.get(y) or {}
            if n.get('wr_rec'): L['ypr'] += st.get('rec', 0) * n['wr_y'] / n['wr_rec']
            if y >= 1982: T['g82'] += gp; T['sacks82'] += st.get('sacks', 0)
        G16 = 16.0 * T['g'] / max(T['g'], 1)
        gms = max(T['g'], 1.0)
        if g == 'qb' and T['pa'] >= 60:
            pa = T['pa']; reg = pa / (pa + 300.0)
            e['accuracy'] = clamp(((T['pc'] - L['cmp']) / pa * 100) / 2.2 * reg, -2.5, 2.5)
            ypc_p = T['py'] / max(T['pc'], 1); ypc_l = L['ypa'] * pa / max(L['cmp'], 1)
            e['arm'] = clamp(((ypc_p - ypc_l) / 0.9 * 0.6 + (T['py'] / pa - L['ypa'] / pa) / 0.6 * 0.5) * reg, -2.0, 2.5)
            e['processing'] = clamp(-((T['pint'] - L['int']) / pa * 100) / 0.8 * reg, -1.5, 1.5)
            rpg = T['ry'] / gms
            e['legs'] = clamp((rpg - 7.0) / 6.0, -1.5, 4.5); e['playmaking'] = clamp((T['ptd'] / pa * 100 - 4.3) / 1.2 * reg + 0.3 * e['legs'], -1.5, 2.0)
        elif g == 'rb':
            w = ((p.wt or 212) - 212) / 14.0
            e['strength'] = clamp(0.8 * w, -2, 2.5); e['speed'] = clamp(-0.5 * w, -1.5, 1.5); e['elusiveness'] = clamp(-0.5 * w, -1.5, 1.5); e['balance'] = clamp(0.3 * w, -1, 1)
            if T['ra'] >= 80:
                reg = T['ra'] / (T['ra'] + 250.0); x = clamp((T['ry'] / T['ra'] - L['ypc'] / T['ra']) / 0.4 * reg, -2, 2.5)
                e['speed'] += 0.5 * x; e['elusiveness'] += 0.5 * x; e['vision'] += 0.4 * x; e['burst'] += 0.3 * x
            if T['g'] >= 8: e['hands'] = clamp((T['rec'] / gms - 1.5) / 0.8, -2.0, 3.5)
        elif g == 'wr' and T['rec'] >= 15:
            reg = T['rec'] / (T['rec'] + 60.0); x = clamp((T['recy'] / T['rec'] - L['ypr'] / T['rec']) / 1.6 * reg, -2, 2.5) if L['ypr'] else 0
            e['speed'] = 0.7 * x; e['vertical'] = 0.4 * x; e['afterCatch'] = 0.3 * x; e['routeRunning'] = -0.3 * x
            v = clamp((T['rec'] / gms - 2.6) / 1.1, -1.5, 2.5)
            e['hands'] = 0.5 * v; e['routeRunning'] += 0.5 * v; e['release'] = 0.2 * v
        elif g == 'te':
            x = clamp((T['recy'] / gms - 22.0) / 12.0, -1.5, 3.0) if T['g'] >= 8 else -0.5
            e['blocking'] = -0.8 * x; e['hands'] = 0.5 * x; e['routeRunning'] = 0.6 * x; e['speed'] = 0.3 * x; e['afterCatch'] = 0.3 * x; e['strength'] = -0.3 * x
        elif g == 'ol':
            e['length'] = clamp(((p.ht or 76) - 76) * 0.9 + (0.6 if sub in ('LT', 'RT') else 0), -2.5, 2.5)
        elif g == 'dl':
            norm_ = 6.5 if sub == 'edge' else 3.0
            if T['g82'] >= 16:
                x = clamp((T['sacks82'] * 16.0 / T['g82'] - norm_) / 3.0, -1.5, 2.5)
                for k in ('getOff', 'bend', 'finesseMoves'): e[k] = 0.6 * x
                e['strength'] = -0.3 * x; e['blockShed'] = -0.3 * x; e['playRecognition'] = -0.2 * x
        elif g == 'lb':
            w = ((p.wt or 236) - 236) / 12.0; e['power'] = clamp(0.5 * w, -1.2, 1.5); e['range'] = clamp(-0.5 * w, -1.5, 1.2)
            if T['g82'] >= 16: e['passRush'] = clamp((T['sacks82'] * 16.0 / T['g82'] - 1.5) / 1.5, -1.0, 3.0)
            if T['g'] >= 16 and L['intg'] > 0: e['zoneInstincts'] = clamp((T['dint'] / L['intg'] - 0.055) / 0.045, -1.0, 2.5)
            if any(v['hint'] in ('mlb', 'ilb') for v in p.sea.values()): e['leadership'] += 0.6; e['tackling'] += 0.4; e['passRush'] -= 0.5
        elif g == 'db':
            w = ((p.wt or 195) - 195) / 12.0; e['runSupport'] = clamp(0.5 * w, -1.2, 1.5); e['speed'] = clamp(-0.4 * w, -1.2, 1.0)
            if T['g'] >= 16 and L['intg'] > 0: e['hands'] = clamp((T['dint'] / L['intg'] - 0.13) / 0.07, -1.5, 3.0)      # his share of a defense's interceptions, so the pass-happy and the run-heavy years compare
        c[(g, sub)] = dict(e); return c[(g, sub)]

    def era_shift(s, g, y):
        """absolute skills move with the league: completion percentage for accuracy, the scrambling of the day for legs"""
        if g == 'qb':
            env = s.M.envy(y); return {'accuracy': clamp((env['cmpPct'] - 64.5) / 3.2, -4.0, 0.3), 'legs': clamp(-1.6 + (y - 1966) * (1.6 / 45.0), -1.6, 0)}
        if g == 'te':
            b = clamp((1990 - y) / 20.0, -0.6, 1.2); return {'blocking': 0.9 * b, 'routeRunning': -0.4 * b, 'speed': -0.3 * b}
        return {}

    def base_profile(s, p, g, sub):
        psub = ('C' if sub == 'C' else sub[1:]) if g == 'ol' and sub else sub
        mu = s.mu.get((g, psub)) or s.mu[(g, '')]; sd = s.sd.get((g, psub)) or s.sd[(g, '')]
        ev = s.evidence(p, g, sub)
        return {k: mu[k] + 0.55 * sd[k] * hnorm(p.i, g, k) + ev.get(k, 0) for k in W[g]}

    # ── solve: integers 0..11 whose OVR is the target ────────────────────────
    def solve(s, g, z, target, fixed, seed, cap=None):
        keys = s.types[g]
        def build(Lv):
            a = {}
            for k in keys:
                if k in fixed: a[k] = fixed[k]
                else:
                    v = jsround(Lv + z[k]); hi = 11 if cap is None else min(11, cap.get(k, 11))
                    a[k] = int(clamp(v, 0, hi))
            return a
        lo, hi = -8.0, 20.0
        for _ in range(26):
            mid = (lo + hi) / 2
            if ovr_of(g, build(mid)) < target: lo = mid
            else: hi = mid
        a = build(hi); o = ovr_of(g, a)
        free = [k for k in keys if k not in fixed]
        order = sorted(free, key=lambda k: h01(seed, k))
        it = 0
        while o != target and it < 40:
            it += 1; step = 1 if o < target else -1; best = None
            for k in order:
                v = a[k] + step
                if v < 0 or v > (11 if cap is None else min(11, cap.get(k, 11))): continue
                a[k] = v; o2 = ovr_of(g, a); a[k] = v - step
                d = abs(o2 - target)
                if o2 == o: d += 0.5                      # no move in the OVR: only as a way through
                if best is None or d < best[0] - 1e-9: best = (d, k, o2)
            if best is None: break
            a[best[1]] += step; o = best[2]
            order = order[1:] + order[:1]
        return a, o

    def phase(s, p, g, y):
        lo, hi = PEAK_AGE[g]; return clamp((s.M.age(p, y) - (lo + hi) / 2.0) / 5.0, -1.0, 1.3)

    def season(s, p, y, g, sub, target, pin=None, wt=None):
        """ratings for one man in one season. pin = (legend entry, rho) when the legends file governs."""
        target = int(clamp(round(target), 40, 99)); ph = s.phase(p, g, y)
        ht, w = p.ht, (wt or p.wt)
        if pin:
            L, rho, inside = pin[0], pin[1], pin[2]; A = L["attrs"]
            if inside and target == L['ovr'] and L['pos'] == g: return dict(A), L['ovr']
            if inside and target > L['ovr'] and L['pos'] == g:
                # an honoured season above the card: the same man, every rating a step or two better
                m = wavg(g, A); z = {k: A[k] - m for k in W[g]}
                return s.solve(g, z, target, {'size': A['size']} if 'size' in A else {}, (p.i, y))
            if L['pos'] == g:
                m = wavg(g, A); z = {k: A[k] - m for k in W[g]}
                fixed = {'size': A['size']} if 'size' in A else {}
                for k in W[g]: z[k] += -0.7 * ph * PHYS[g].get(k, 0) + 0.5 * min(ph, 0.6) * MENT[g].get(k, 0)
                cap = {k: min(11, A[k] + (1 if MENT[g].get(k) and ph > 0.3 else 0)) for k in W[g]} if inside else None
                a, o = s.solve(g, z, min(target, L['ovr']) if inside else target, fixed, (p.i, y), cap=cap)
                return a, o
        z = dict(s.base_profile(p, g, sub))
        for k, v in s.era_shift(g, y).items(): z[k] += v
        for k in W[g]: z[k] += -0.8 * ph * PHYS[g].get(k, 0) + 0.8 * ph * MENT[g].get(k, 0)
        fixed = {}
        if g != 'k':
            if g in SKILL and pin and pin[0]['pos'] == g and 'size' in pin[0]['attrs']: fixed['size'] = pin[0]['attrs']['size']
            else: fixed['size'] = s.M.size(g, ht, w, sub)
        return s.solve(g, z, target, fixed, (p.i, y))

    # ── kickers: straight from the kicking record, era and all ───────────────
    def kicker(s, p, y, pin=None):
        if pin:
            L, rho = pin[0], pin[1]; A = dict(L["attrs"]); ag = s.M.age(p, y); yrs = y - p.first
            # the legend's ratings are his best years with the club: a rookie is a step short, and the leg goes after 36
            if yrs == 0: A['accuracy'] = max(0, A['accuracy'] - 1); A['clutch'] = max(0, A['clutch'] - 1)
            a0 = max(36, min(lo for lo, hi in L['spans']) - p.by + 3)     # (a stint that began late, like Blanda's in Oakland at 40, is graded on those years)
            if ag > a0: A['power'] = max(0, A['power'] - int((ag - a0 + 1) / 2)); A['accuracy'] = max(0, A['accuracy'] - int((ag - a0 - 1) / 2)) if ag > a0 + 2 else A['accuracy']
            return A, ovr_of('k', A)
        M = s.M; m = a = 0.0; lg = 0.0; n = 0; longs = []; f50 = 0.0
        for yy, wgt in ((y - 1, 0.6), (y, 1.0), (y + 1, 0.6)):
            st = p.st.get(yy)
            if not st or not st.get('fga'): continue
            m += wgt * st['fgm']; a += wgt * st['fga']; lg += wgt * st['fga'] * M.envy(yy)['fgPct'] / 100.0
            if st.get('fgl'): longs.append(st['fgl'])
            f50 += wgt * st.get('fg50m', 0)
        era = M.envy(y)['fgPct']
        pct = 100.0 * (m + 18 * era / 100.0) / (a + 18) if a else era - 4
        acc = s.k_today['accuracy'] + (pct - 85.0) / 2.2 if pct >= 80 else (s.k_today['accuracy'] - 5 / 2.2) - (80 - pct) / 8.5
        rng = (sum(longs) / len(longs)) if longs else s.long_era[min(max(y, 1960), 2019)] + 2.2 * hnorm(p.i, 'leg') + (pct - era) * 0.12
        rng += min(f50, 4) * 0.5 if longs else 0
        power = s.k_today['power'] + (rng - 56.0) / 2.2
        pbs = sum(1 for h in p.hon.values() if h['pb'] or h['ap1'])
        clutch = 5.6 + 1.5 * hnorm(p.i, 'clutch') + min(pbs, 3) * 0.7
        A = {'power': int(clamp(jsround(power), 0, 11)), 'accuracy': int(clamp(jsround(acc), 0, 11)), 'clutch': int(clamp(jsround(clutch), 2, 10))}
        return A, ovr_of('k', A)
