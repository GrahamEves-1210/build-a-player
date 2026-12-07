"""Team by team, season by season: who is kept, who starts, and at which spot."""
import collections
from lib import h01, clamp
import league as LG
from model import sched, SKILL

STARTERS = {'k': 1, 'qb': 1, 'rb': 1, 'wr': 3, 'te': 1, 'ol': 5, 'db': 4, 'dl': 4, 'lb': 3}
KEEP = {'k': 1, 'qb': 2, 'rb': 2, 'wr': 4, 'te': 2, 'ol': 5, 'db': 5, 'dl': 5, 'lb': 4}
CAP = {'qb': 3, 'rb': 3, 'wr': 5, 'te': 2, 'ol': 6, 'dl': 6, 'lb': 5, 'db': 6, 'k': 1}   # kept per club (keep + 1 or so: the files have to stay small)
ORDER = ('qb', 'rb', 'wr', 'te', 'ol', 'dl', 'lb', 'db', 'k')
ADJ = {'te': ('wr', 'ol', 'rb'), 'wr': ('rb', 'te', 'db'), 'rb': ('wr', 'te', 'lb'), 'qb': ('rb', 'wr', 'db'), 'ol': ('dl', 'te'), 'dl': ('lb', 'ol'), 'lb': ('dl', 'db'), 'db': ('lb', 'wr', 'rb'), 'k': ('qb', 'wr', 'rb', 'db', 'lb', 'ol', 'dl', 'te')}


def usage(M, p, y, g):
    """0..1 share of the job that season, and whether it is known from a real count"""
    st = p.st.get(y) or {}; sc = sched(y); e = M.envy(y)
    gs = st.get('gs')
    if g == 'qb':
        if gs is not None and y >= 1970: return min(1.0, max(gs / sc, st.get('pa', 0) / (e['pa_t'] or 400) * 0.9)), True
        return min(1.0, st.get('pa', 0) / (e['pa_t'] or 400)), bool(st)
    if g == 'rb':
        u = min(1.0, (st.get('ra', 0) + st.get('rec', 0)) / (17.0 * sc))
        return u, bool(st)
    if g == 'wr':
        u = min(1.0, st.get('recy', 0) / (0.22 * (e['py_t'] or 3000)))
        if gs is not None and y >= 1970: u = 0.5 * u + 0.5 * min(1.0, gs / sc)
        return u, bool(st)
    if g == 'te':
        u = min(1.0, st.get('recy', 0) / (0.13 * (e['py_t'] or 3000)))
        if gs is not None and y >= 1970: u = 0.4 * u + 0.6 * min(1.0, gs / sc)
        elif st.get('g'): u = 0.7 * u + 0.3 * min(1.0, st['g'] / sc)
        return u, bool(st)
    if g == 'k':
        return min(1.0, st.get('fga', 0) / 25.0 + st.get('xpa', 0) / 60.0), bool(st)
    if 'dcs' in st: return st['dcs'], True
    if gs: return min(1.0, gs / sc), True
    if y >= 1970 and st.get('g'): return 0.25 + 0.35 * min(1.0, st['g'] / sc), False
    return 0.4, False


class Assembly:
    def __init__(s, M, log=print):
        s.M = M; s.db = M.db; s.log = log; s.short = []; s.fills = []; s.duals = []; s.kmoves = []; s.curated = 0
        s.rows = {}      # (y, fr) -> list of dict rows
        s._career_subs()
        for y in range(1966, 2020):
            by = collections.defaultdict(list)
            for p in s.db.people:
                r = p.sea.get(y)
                if r: by[r['fr']].append(p)
            for fr in LG.franchises(y): s.rows[(y, fr)] = s._team(y, fr, by.get(fr, []))

    # ── a player's usual spot across his career ──────────────────────────────
    def _career_subs(s):
        db = s.db
        for p in db.people:
            if not p.sea: continue
            leg = {e['pos']: e for e in p.x.get('leg', []) if e.get('sub')}
            z = (p.x.get('zpos') or '').upper().replace('OT', 'T').replace('OG', 'G')
            ztok = [t for t in z.replace('/', '-').split('-') if t]
            hints = collections.Counter(v['hint'] for v in p.sea.values() if v['hint'])
            dcp = collections.Counter(p.st[y]['dcpos'] for y in p.st if p.st[y].get('dcpos'))
            # OL: base type and side
            ol_t = None; side = None; ev = 0
            if 'ol' in leg:
                L = leg['ol']['sub']; ol_t = 'C' if L == 'C' else L[1]; side = L[0] if L != 'C' else None; ev = 3
            c = collections.Counter({k: v for k, v in hints.items() if k in ('T', 'G', 'C')})
            if ol_t is None and c: ol_t = c.most_common(1)[0][0]
            if ol_t is None:
                for t in ztok:
                    if t in ('T', 'G', 'C'): ol_t = t; break
            if ol_t is None: ol_t = 'T' if (p.ht or 0) >= 77 else 'G'
            if side is None:
                d = collections.Counter({k: v for k, v in dcp.items() if k in ('LT', 'RT', 'LG', 'RG')})
                if d: side = d.most_common(1)[0][0][0]; ev = 2
            if side is None:
                aps = collections.Counter(v[0] for v in db.ap_side.get(p.i, {}).values() if v[:2] in ('L:', 'R:') and ('tackle' in v or 'guard' in v))
                if aps: side = aps.most_common(1)[0][0]; ev = 2
            p.x['ol_t'] = ol_t; p.x['ol_side'] = side; p.x['ol_ev'] = ev
            # DL
            dl = None
            if 'dl' in leg: dl = leg['dl']['sub']
            c = collections.Counter({k: v for k, v in hints.items() if k in ('edge', 'dt')})
            if dl is None and c: dl = c.most_common(1)[0][0]
            if dl is None:
                for t in ztok:
                    if t in ('DE', 'OLB', 'LB'): dl = 'edge'; break
                    if t in ('DT', 'NT', 'MG'): dl = 'dt'; break
            if dl is None: dl = 'dt' if (p.wt or 0) >= (258 if (p.first or 2000) < 1980 else 280) else 'edge'
            p.x['dl_sub'] = dl
            # DB
            dbs = None; dev = 0
            if 'db' in leg: dbs = leg['db']['sub']; dev = 3
            c = collections.Counter({k: v for k, v in hints.items() if k in ('cb', 's')})
            if dbs is None and c: dbs = c.most_common(1)[0][0]; dev = 2
            if dbs is None:
                pp = db.pb_pos.get(p.i, [])
                if any(q in ('CB',) for q in pp): dbs = 'cb'; dev = 2
                elif any(q in ('S', 'FS', 'SS') for q in pp): dbs = 's'; dev = 2
            if dbs is None:
                aps = [v for v in db.ap_side.get(p.i, {}).values()]
                if any('corner' in v.lower() or v == 'CB' for v in aps): dbs = 'cb'; dev = 2
                elif any(v == 'S' or 'safety' in v.lower() for v in aps): dbs = 's'; dev = 2
            if dbs is None:
                for t in ztok:
                    if t == 'CB': dbs = 'cb'; dev = 1; break
                    if t in ('S', 'FS', 'SS'): dbs = 's'; dev = 1; break
            p.x['db_sub'] = dbs; p.x['db_ev'] = dev

    # ── one club, one season ─────────────────────────────────────────────────
    def _team(s, y, fr, people):
        M = s.M; groups = collections.defaultdict(list)
        for p in people:
            r = p.sea[y]; g = p.x['g'][y]; st = p.st.get(y) or {}
            if r['status'] == 'DEV': continue
            if r.get('punter') and st.get('fga', 0) < 5: continue          # a punter who did not place-kick
            played = st.get('g', 0) > 0 or st.get('dcs', 0) > 0
            if r['status'] in ('CUT', 'RET') and not played: continue
            u, known = usage(M, p, y, g); raw = p.x['raw'][y]
            K = {'qb': 30, 'rb': 18, 'wr': 18, 'te': 14, 'k': 40}.get(g, 14 if known else 6)
            score = raw + K * u - (3 if r['status'] in ('CUT', 'RET', 'TRD', 'TRC', 'TRT', 'TRL') else 0)
            groups[g].append({'p': p, 'g': g, 'raw': raw, 'u': u, 'known': known, 'score': score, 'sub': '', 'st': 0})
        # the man who actually kicked (1960s clubs often had a lineman, a back or the quarterback do it)
        kick = sorted(((p.st.get(y, {}).get('fga', 0), p) for p in people if p.st.get(y, {}).get('fga', 0) >= 5), key=lambda t: (-t[0], t[1].i))
        if kick and kick[0][1].x['g'][y] != 'k' and not any(r['p'].st.get(y, {}).get('fga', 0) >= kick[0][0] * 0.6 for r in groups['k']):
            kp = kick[0][1]; g0 = kp.x['g'][y]
            mine = [r for r in groups[g0] if r['p'] is kp]
            if mine:
                rank = sorted(groups[g0], key=lambda r: (-r['score'], r['p'].i)).index(mine[0])
                kr = dict(mine[0], g='k', score=999, u=1.0, known=True)
                if rank < STARTERS[g0] and mine[0]['u'] >= 0.45: kr['dual'] = g0; s.duals.append((y, fr, kp.name, g0))     # he started at his position too: listed at both
                else: groups[g0].remove(mine[0]); s.kmoves.append((y, fr, kp.name, g0))
                groups['k'].append(kr)
        # short at a group in the roster file: only real men of that club that year, from the nearest position, and only
        # men that position can spare (done before anyone is listed, so nobody is listed twice)
        for g in ORDER:
            need = KEEP[g] - len(groups[g])
            if need <= 0: continue
            # the club's kicker was listed at this position (Blanda, Oakland's kicker and its second quarterback): he is both
            for kr in list(groups['k']):
                kp = kr['p']
                if need > 0 and g != 'k' and kp.sea[y]['g'] == g and kp.x['g'][y] == 'k' and not kr.get('dual'):
                    F = 64 if g == 'qb' else 66; rawg = F + (M.predict(kp, g) - F) * 0.72
                    groups[g].append({'p': kp, 'g': g, 'raw': rawg, 'u': 0.1, 'known': True, 'score': rawg, 'sub': '', 'st': 0, 'moved': 'k', 'twoway': 1})
                    need -= 1; s.duals.append((y, fr, kp.name, 'k+' + g))
            if need <= 0: continue
            for ag in ADJ[g]:
                pool = sorted(groups[ag], key=lambda r: (-r['score'], r['p'].i))
                spare = pool[max(KEEP[ag], CAP[ag] if len(pool) > CAP[ag] + need - 1 else KEEP[ag]):]
                if g == 'te': spare = sorted(spare, key=lambda r: -(r['p'].wt or 0))
                while need > 0 and spare:
                    r = spare.pop(0); groups[ag].remove(r)
                    r = dict(r, g=g, raw=min(r['raw'], 70 + 4 * h01(r['p'].i, y, 'fill')), u=0.0, known=False, moved=ag); r['score'] = r['raw']
                    groups[g].append(r); need -= 1; s.fills.append((y, fr, g, r['p'].name, ag))
                if need <= 0: break
            if need > 0: s.short.append((y, fr, g, len(groups[g])))
        out = []
        for g in ORDER:
            L = sorted(groups[g], key=lambda r: (-r['score'], r['p'].i))
            keep_n = CAP[g]
            L = L[:keep_n] + [r for r in L[keep_n:] if r['p'].draft and len(r['p'].draft) > 3 and r['p'].draft[3] == 1 and y - r['p'].draft[0] <= 0 and r['p'].sea[y]['status'] not in ('CUT',)] + [r for r in L[keep_n:] if r['p'].i in s.db.awards.get(y, {}).values() or (r['p'].hon.get(y) or {}).get('ap1ap')]      # a first-round pick is on his club's list as a rookie
            getattr(s, '_sub_' + g, lambda *a: None)(y, fr, L)
            if g not in ('ol', 'dl', 'db'):
                for r in L[:STARTERS[g]]: r['st'] = 1
            out.extend(L)
        return out

    def _sub_ol(s, y, fr, L):
        for r in L:      # a curated spot (league.CURATED_OL) outranks everything; before 2001 only, the depth charts take over after
            c = LG.curated_ol(r['p'].nn, fr, y)
            r['cur'] = c
            if c: s.curated += 1; r['score'] += 4
        ty = lambda r: ('C' if r['cur'] == 'C' else r['cur'][1]) if r.get('cur') else r['p'].x['ol_t']
        L.sort(key=lambda r: (-r['score'], r['p'].i))
        T = [r for r in L if ty(r) == 'T']; Gd = [r for r in L if ty(r) == 'G']; C = [r for r in L if ty(r) == 'C']
        def move(src, dst, n, key=None):
            while len(dst) < n and len(src) > (2 if src is not C else 1):
                r = (sorted(src[2 if src is not C else 1:], key=key) if key else src[2 if src is not C else 1:])[0]; src.remove(r); dst.append(r)
        move(Gd, T, 2, key=lambda r: -(r['p'].ht or 0)); move(C, T, 2); move(T, Gd, 2, key=lambda r: (r['p'].ht or 0)); move(C, Gd, 2); move(Gd, C, 1); move(T, C, 1)
        # still short somewhere: take whoever is left, best first
        rest = [r for r in L if r not in T[:2] and r not in Gd[:2] and r not in C[:1]]
        while len(T) < 2 and rest: T.append(rest.pop(0))
        while len(Gd) < 2 and rest:
            r = rest.pop(0)
            if r in T[2:]: T.remove(r)
            Gd.append(r)
        while len(C) < 1 and rest:
            r = rest.pop(0)
            for X in (T, Gd):
                if r in X[2:]: X.remove(r)
            C.append(r)
        def sides(pair, kind):
            a, b = pair[0], pair[1] if len(pair) > 1 else None
            pa, pb = a['p'].x['ol_side'], b['p'].x['ol_side'] if b else None
            ea, eb = a['p'].x['ol_ev'], b['p'].x['ol_ev'] if b else 0
            if a.get('cur') and a['cur'] != 'C': pa, ea = a['cur'][0], 5
            if b and b.get('cur') and b['cur'] != 'C': pb, eb = b['cur'][0], 5
            if pa and pb and pa != pb: sa = pa
            elif pa and (not pb or ea >= eb): sa = pa
            elif pb: sa = 'R' if pb == 'L' else 'L'
            elif kind == 'T' and y >= 1985: sa = 'L' if (b is None or a['raw'] >= b['raw']) else 'R'     # the better pass protector guards the blind side
            else: sa = 'L' if h01(a['p'].i, kind) < 0.5 else 'R'
            a['sub'] = sa + kind
            if b: b['sub'] = ('R' if sa == 'L' else 'L') + kind
        if T: sides(T[:2], 'T')
        if Gd: sides(Gd[:2], 'G')
        for r in C: r['sub'] = 'C'
        for r in T[:2] + Gd[:2] + C[:1]: r['st'] = 1
        for r in T[2:]: r['sub'] = (r['p'].x['ol_side'] or ('L' if h01(r['p'].i, 'T') < 0.5 else 'R')) + 'T'
        for r in Gd[2:]: r['sub'] = (r['p'].x['ol_side'] or ('L' if h01(r['p'].i, 'G') < 0.5 else 'R')) + 'G'
        for r in L:
            if not r['sub']: r['sub'] = 'C' if r['p'].x['ol_t'] == 'C' else ('L' if h01(r['p'].i, 'x') < 0.5 else 'R') + (r['p'].x['ol_t'] or 'G')

    def _sub_dl(s, y, fr, L):
        for r in L:
            h = r['p'].sea[y]['hint']
            leg, inside = s.M.legend_for(r['p'], y, 'dl') if r['p'].x.get('leg') else (None, False)
            r['sub'] = leg['sub'] if leg and leg.get('sub') in ('edge', 'dt') else h if h in ('edge', 'dt') else r['p'].x['dl_sub']
            r['fixed'] = bool(leg) or r['p'].sea[y].get('rush')
        E = [r for r in L if r['sub'] == 'edge']; D = [r for r in L if r['sub'] == 'dt']
        while len(D) < 2 and len(E) > 2:      # a 3-4 front: its heaviest end plays inside
            c = [r for r in E if not r['fixed']] 
            if not c: break
            r = max(c, key=lambda r: (r['p'].wt or 0)); E.remove(r); D.append(r); r['sub'] = 'dt'
            D.sort(key=lambda r: -r['score'])
        while len(E) < 2 and len(D) > 2:
            c = [r for r in D[1:] if not r['fixed']]
            if not c: break
            r = min(c, key=lambda r: (r['p'].wt or 999)); D.remove(r); E.append(r); r['sub'] = 'edge'
            E.sort(key=lambda r: -r['score'])
        st = E[:2] + D[:2]
        for r in sorted([r for r in L if r not in st], key=lambda r: -r['score']):
            if len(st) >= 4: break
            st.append(r)
        for r in st: r['st'] = 1

    def _sub_db(s, y, fr, L):
        amb = []
        for r in L:
            p = r['p']; h = p.sea[y]['hint']
            leg, inside = s.M.legend_for(p, y, 'db') if p.x.get('leg') else (None, False)
            if leg and leg.get('sub') in ('cb', 's'): r['sub'] = leg['sub']
            elif h in ('cb', 's'): r['sub'] = h
            elif p.x['db_sub']: r['sub'] = p.x['db_sub']
            else: amb.append(r)
        # no listing anywhere: the heavier men are the safeties, keeping two of each
        amb.sort(key=lambda r: (-(r['p'].wt or 0), -(r['p'].ht or 0), r['p'].i))
        ncb = sum(1 for r in L if r['sub'] == 'cb'); ns = sum(1 for r in L if r['sub'] == 's')
        for i, r in enumerate(amb):
            left = len(amb) - i
            if ns < 2 and (ncb >= 2 or left > (2 - ncb)): r['sub'] = 's'; ns += 1
            elif ncb < 2: r['sub'] = 'cb'; ncb += 1
            else:
                r['sub'] = 's' if ((r['p'].wt or 0) >= 195 and ns <= ncb) else 'cb'
                if r['sub'] == 's': ns += 1
                else: ncb += 1
        CB = [r for r in L if r['sub'] == 'cb']; S = [r for r in L if r['sub'] == 's']
        while len(CB) < 2 and len(S) > 2:
            r = min(S[2:], key=lambda r: (r['p'].wt or 999)); S.remove(r); r['sub'] = 'cb'; CB.append(r)
        while len(S) < 2 and len(CB) > 2:
            r = max(CB[2:], key=lambda r: (r['p'].wt or 0)); CB.remove(r); r['sub'] = 's'; S.append(r)
        st = CB[:2] + S[:2]
        for r in sorted([r for r in L if r not in st], key=lambda r: -r['score']):
            if len(st) >= 4: break
            st.append(r)
        for r in st: r['st'] = 1
