"""Reads every raw source into one in-memory picture: people, the seasons they were on a roster, their season lines,
their honours, the drafts and the game scores. Nothing is rated here."""
import os, re, collections, datetime, json
from lib import norm, rows, wikitext, num, last_of
import league as LG

Y0, Y1 = 1966, 2019

GROUP = {'QB': 'qb', 'RB': 'rb', 'HB': 'rb', 'FB': 'rb', 'WR': 'wr', 'TE': 'te', 'OT': 'ol', 'T': 'ol', 'G': 'ol', 'OG': 'ol', 'C': 'ol', 'OL': 'ol',
         'DE': 'dl', 'DT': 'dl', 'NT': 'dl', 'DL': 'dl', 'LB': 'lb', 'OLB': 'lb', 'ILB': 'lb', 'MLB': 'lb',
         'CB': 'db', 'S': 'db', 'SS': 'db', 'FS': 'db', 'SAF': 'db', 'DB': 'db', 'K': 'k', 'PK': 'k'}
SUBHINT = {'OT': 'T', 'T': 'T', 'G': 'G', 'OG': 'G', 'C': 'C', 'DE': 'edge', 'DT': 'dt', 'NT': 'dt', 'CB': 'cb', 'S': 's', 'SS': 's', 'FS': 's', 'SAF': 's',
           'OLB': 'olb', 'ILB': 'ilb', 'MLB': 'mlb', 'FB': 'fb', 'HB': 'hb'}
STATUS_RANK = {'ACT': 0, 'RES': 1, 'PUP': 1, 'SUS': 1, 'NWT': 2, 'RSN': 2, 'TRD': 3, 'TRT': 3, 'TRC': 3, 'TRL': 3, 'RET': 4, 'CUT': 4, 'DEV': 6, '': 5}


class P:
    __slots__ = ('i', 'name', 'nn', 'bdate', 'by', 'ht', 'wt', 'col', 'gsis', 'pfr', 'kg', 'sea', 'st', 'hon', 'hof', 'draft', 'first', 'last', 'dp', 'kgpos', 'num', 'x')
    def __init__(s, i):
        s.i = i; s.name = ''; s.nn = ''; s.bdate = ''; s.by = 0; s.ht = 0; s.wt = 0; s.col = ''; s.gsis = ''; s.pfr = ''; s.kg = ''
        s.sea = {}; s.st = {}; s.hon = {}; s.hof = 0; s.draft = None; s.first = 0; s.last = 0; s.dp = None; s.kgpos = ''; s.num = -1; s.x = {}
    def stat(s, y): return s.st.setdefault(y, collections.defaultdict(float))
    def honor(s, y): return s.hon.setdefault(y, {'pb': 0, 'pbs': 0, 'ap1': 0.0, 'ap2': 0.0})


class UF:
    def __init__(s): s.p = {}
    def find(s, a):
        s.p.setdefault(a, a)
        while s.p[a] != a:
            s.p[a] = s.p[s.p[a]]; a = s.p[a]
        return a
    def union(s, a, b):
        a, b = s.find(a), s.find(b)
        if a != b: s.p[b] = a


def _start(p):
    c = [x for x in (p.x.get('kg_first'), p.first, min(p.sea) if p.sea else None) if x]
    return min(c) if c else 0


def iso(mdy):
    try:
        m, d, y = mdy.split('/'); return '%04d-%02d-%02d' % (int(y), int(m), int(d))
    except Exception:
        return ''


def strip_wiki(s):
    s = re.sub(r'<!--.*?-->', '', s, flags=re.S)
    s = re.sub(r'<ref[^>]*?/>', '', s); s = re.sub(r'<ref.*?</ref>', '', s, flags=re.S)
    return s

def link_names(cell):
    """display names of [[links]] in a wikitext fragment"""
    out = []
    for m in re.finditer(r'\[\[([^\]|]+)(?:\|([^\]]+))?\]\]', cell):
        out.append(((m.group(2) or m.group(1)).strip(), m.group(1).strip()))
    return out

def clean_title(t):
    return re.sub(r'\s*\(.*?\)\s*$', '', t).strip()


class DB:
    def __init__(s, raw, log=print):
        s.raw = raw; s.log = log; s.people = []; s.by_nn = collections.defaultdict(list); s.by_gsis = {}; s.by_pfr = {}; s.by_kg = {}
        s.games = collections.defaultdict(list); s.notes = []
        s._rosters(); s._zy(); s._kaggle(); s._nflverse_stats(); s._fdp(); s._depth(); s._last_team(); s._drafts(); s._career_start(); s._honors(); s._awards(); s._scores()

    # ── people and roster seasons ────────────────────────────────────────────
    def _rosters(s):
        uf = UF(); recs = []
        pl = rows(os.path.join(s.raw, 'nfl_players.csv'))
        pl_by_g = {r['gsis_id']: r for r in pl if r['gsis_id']}
        for r in pl:
            if r['gsis_id'] and r['birth_date']:
                uf.union('g:' + r['gsis_id'], 'n:' + norm(r['display_name']) + '|' + r['birth_date'])
        missing = []
        for y in range(Y0, Y1 + 1):
            rr = rows(os.path.join(s.raw, f'nfl_roster_{y}.csv'))
            if not rr: missing.append(y)
            for k, r in enumerate(rr):
                dcp = (r.get('depth_chart_position') or '').upper().strip(); pos = (r.get('position') or '').upper().strip()
                code = dcp if dcp in GROUP else pos if pos in GROUP else None
                punter = pos == 'P' or dcp == 'P'
                if pos == 'LS' or dcp == 'LS': continue
                if punter: code = 'K'          # punters are out, unless he was also the club's place-kicker that season (assemble.py)
                if not code: continue
                g = r.get('gsis_id') or ''; b = r.get('birth_date') or ''
                if not b and g in pl_by_g: b = pl_by_g[g]['birth_date']
                keys = []
                if g: keys.append('g:' + g)
                if b: keys.append('n:' + norm(r['full_name']) + '|' + b)
                if not keys: continue
                for kk in keys[1:]: uf.union(keys[0], kk)
                recs.append((keys[0], y, k, r, code, pos, dcp, b, g, punter))
        if missing: s.notes.append('roster files missing: %s' % missing)
        comp = {}
        for key, y, k, r, code, pos, dcp, b, g, punter in recs:
            root = uf.find(key)
            p = comp.get(root)
            if p is None:
                p = comp[root] = P(len(s.people)); s.people.append(p)
            p.name = r['full_name'].strip() or p.name
            if b: p.bdate = b
            if g: p.gsis = g
            if r.get('pfr_id'): p.pfr = r['pfr_id']
            if r.get('college') and not p.col: p.col = r['college']
            fr = LG.fr_of_roster(r['team'], y)
            if not LG.ident(fr, y): continue
            ht = int(num(r.get('height'))); wt = int(num(r.get('weight')))
            row = {'fr': fr, 'g': GROUP[code], 'hint': SUBHINT.get(code, ''), 'pos': pos, 'dcp': dcp, 'jersey': int(num(r.get('jersey_number'))) or -1,
                   'status': r.get('status') or '', 'ht': ht, 'wt': wt, 'k': k, 'punter': punter}
            p.x.setdefault('alt', {}).setdefault(y, []).append(row)
            old = p.sea.get(y)
            # traded mid-season: the club the file lists him on last, an active line before a traded/cut one
            if old is None or (STATUS_RANK.get(row['status'], 5), -k) <= (STATUS_RANK.get(old['status'], 5), -old['k']):
                if old: row.setdefault('also', []).append(old['fr'])
                p.sea[y] = row
        s._uf = uf; s._comp = comp
        for p in s.people:
            p.nn = norm(p.name); p.by = int(p.bdate[:4]) if p.bdate else 0
            hs = [v['ht'] for v in p.sea.values() if v['ht']]; ws = [v['wt'] for v in p.sea.values() if v['wt']]
            p.ht = collections.Counter(hs).most_common(1)[0][0] if hs else 0
            p.wt = sorted(ws)[len(ws) // 2] if ws else 0
            ys = sorted(p.sea); p.first = ys[0] if ys else 0; p.last = ys[-1] if ys else 0
            s.by_nn[p.nn].append(p)
            if p.gsis: s.by_gsis[p.gsis] = p
        # players table: ids, college, draft, true career span
        for r in pl:
            p = s.by_gsis.get(r['gsis_id'])
            if p is None and r['birth_date']:
                root = uf.find('n:' + norm(r['display_name']) + '|' + r['birth_date']); p = comp.get(root)
            if p is None: continue
            if r['pfr_id']: p.pfr = p.pfr or r['pfr_id']
            if r['college_name']: p.col = p.col or r['college_name'].split(';')[0].strip()
            rs, ls = int(num(r['rookie_season'])), int(num(r['last_season']))
            if rs > 1974 and (not p.first or rs < p.first): p.first = rs
            if ls > p.last: p.last = ls
            if r['draft_year'] and r['draft_pick']:
                p.draft = [int(num(r['draft_year'])), int(num(r['draft_pick'])), LG.fr_of_roster(r['draft_team'], int(num(r['draft_year']))), int(num(r['draft_round']))]
        for p in s.people:
            if p.pfr: s.by_pfr[p.pfr] = p
        s.log('rosters: %d people, %d player-seasons' % (len(s.people), sum(len(p.sea) for p in s.people)))

    def find(s, name, year=None, fr=None, group=None, span=None, _second=False):
        """the person a printed name means: on a roster that season (or with a career covering it), same club / position if several"""
        nn = norm(clean_title(name)); nn = ALIAS.get(nn, nn); c = s.by_nn.get(nn, [])
        if not c:
            parts = nn.split()
            if len(parts) >= 2:   # nicknames / short first names: same last name, first names that are one a prefix of the other (or a known pair)
                def same_first(a, b): return (len(a) >= 2 and len(b) >= 2 and (a.startswith(b) or b.startswith(a))) or NICKS.get(a) == b or NICKS.get(b) == a
                c = [p for p in s.by_last.get(parts[-1], []) if same_first(p.nn.split()[0], parts[0]) and (year is None or p.first - 1 <= year <= p.last + 1) and (span is None or (_start(p) <= span[1] and p.last >= span[0]))]
        if year is not None:
            c2 = [p for p in c if year in p.sea] or [p for p in c if p.first - 1 <= year <= p.last + 1] or ([p for p in c if p.first and year < p.first and p.x.get('kg_first', 9999) <= year])
            c = c2
        if span is not None:
            c2 = [p for p in c if _start(p) <= span[1] and p.last >= span[0]]; c = c2 or c
        if not c and nn in ALIAS_IF_NONE and not _second:      # the printed name belongs to another man of another time ('Ed Jones')
            return s.find(ALIAS_IF_NONE[nn], year=year, fr=fr, group=group, span=span, _second=True)
        if len(c) > 1 and fr:
            ys = [year] if year is not None else (range(span[0], span[1] + 1) if span else [])
            frs = fr if isinstance(fr, (list, tuple, set)) else [fr]
            c2 = [p for p in c if any(y in p.sea and p.sea[y]['fr'] in frs for y in ys)]; c = c2 or c
        if len(c) > 1 and group:
            gs = group if isinstance(group, (set, list, tuple)) else (group,)
            c2 = [p for p in c if (year is not None and year in p.sea and p.sea[year]['g'] in gs)] or [p for p in c if any(v['g'] in gs for v in p.sea.values())]; c = c2 or c
        if len(c) > 1 and span is not None:
            c = sorted(c, key=lambda p: -sum(1 for y in p.sea if span[0] <= y <= span[1]))
        elif len(c) > 1:
            c = sorted(c, key=lambda p: -len(p.sea))
        return c[0] if c else None

    # ── per-game lines boiled down to seasons + bios/draft for all eras (Kaggle zynicide, 2017 snapshot) ──
    def _zy(s):
        s.by_last = collections.defaultdict(list)
        for p in s.people: s.by_last[last_of(p.nn)].append(p)
        by_key = {}; by_lb = collections.defaultdict(list)
        for p in s.people:
            if p.bdate: by_key[(p.nn, p.bdate)] = p; by_lb[(last_of(p.nn), p.bdate)].append(p)
        path = os.path.join(s.raw, 'zy', 'profiles.json')
        if not os.path.exists(path): s.notes.append('zy/profiles.json missing'); return
        ids = {}; n = 0
        for r in json.load(open(path)):
            nn = norm(r.get('name') or ''); b = r.get('birth_date') or ''
            p = by_key.get((nn, b))
            if p is None:
                c = by_lb.get((last_of(nn), b), [])
                if len(c) == 1: p = c[0]
            if p is None and b:      # the sources disagree on a birthday now and then: same full name, born within a year, only one such man
                c = [q for q in s.by_nn.get(nn, []) if q.by and abs(q.by - int(b[:4])) <= 1 and 'zpos' not in q.x]
                if len(c) == 1 and (b[5:] == c[0].bdate[5:] or b[:4] == c[0].bdate[:4]): p = c[0]
            if p is None or 'zpos' in p.x: continue
            ids[r['player_id']] = p; n += 1; p.x['zpos'] = r.get('position') or ''
            if r.get('college') and not p.col: p.col = r['college']
            if r.get('hof_induction_year'): p.hof = 1
            if r.get('draft_year') and r.get('draft_position'):
                dy = int(num(r['draft_year'])); tm = r.get('draft_team') or ''
                fr = 'KC' if tm == 'Dallas Texans' else 'NYJ' if tm == 'New York Titans' else LG.fr_of_name(tm)
                if fr: p.x.setdefault('dcand', []).append([dy, int(num(r['draft_position'])), fr, int(num(r.get('draft_round'))), 'UNK'])
        m = 0
        for r in rows(os.path.join(s.raw, 'zy', 'seasons.csv')):
            p = ids.get(int(r['player_id']))
            if p is None: continue
            y = int(r['year'])
            if y < (p.x.get('kg_first') or 9999): p.x['kg_first'] = y
            if y < (p.first or 9999): p.first = y
            if y > 2016: continue          # the snapshot stops part-way through 2017: nflverse has 2017 on
            st = p.stat(y); m += 1; st['src'] = 2; st['g'] = num(r['games']); st['tm'] = LG.fr_of_pfr(r['team'], y)
            c1, c2 = num(r['passing_attempts']), num(r['passing_completions'])
            for k, col in (('pa', 'passing_completions'), ('pc', 'passing_attempts'),   # (the snapshot has these two columns swapped)
                           ('py', 'passing_yards'), ('ptd', 'passing_touchdowns'), ('pint', 'passing_interceptions'), ('sk', 'passing_sacks'),
                           ('ra', 'rushing_attempts'), ('ry', 'rushing_yards'), ('rtd', 'rushing_touchdowns'), ('rec', 'receiving_receptions'), ('recy', 'receiving_yards'), ('rectd', 'receiving_touchdowns'),
                           ('sacks', 'defense_sacks'), ('dint', 'defense_interceptions'), ('fga', 'field_goal_attempts'), ('fgm', 'field_goal_makes'), ('xpa', 'point_after_attemps'), ('xpm', 'point_after_makes')):
                st[k] = num(r[col])
            st['tkl'] = num(r['defense_tackles']) + num(r['defense_tackle_assists'])
        s.log('game-log bios linked: %d of %d people; season lines: %d' % (n, len(s.people), m))

    # ── NFL.com career tables (Kaggle): bio + every season line back to the 1950s ──
    def _kaggle(s):
        kd = os.path.join(s.raw, 'kg')
        by_key = {}
        for p in s.people:
            if p.bdate: by_key[(p.nn, p.bdate)] = p
        by_lb = collections.defaultdict(list)
        for p in s.people:
            if p.bdate: by_lb[(last_of(p.nn), p.bdate)].append(p)
        n = 0
        for r in rows(os.path.join(kd, 'Basic_Stats.csv')):
            nm = r['Name'].split(',', 1); full = (nm[1].strip() + ' ' + nm[0].strip()) if len(nm) == 2 else r['Name']
            b = iso(r['Birthday']); nn = norm(full)
            p = by_key.get((nn, b))
            if p is None:
                c = by_lb.get((last_of(nn), b), [])
                if len(c) == 1: p = c[0]
            if p is None: continue
            n += 1; p.kg = r['Player Id']; s.by_kg[p.kg] = p
            if r['College'] and not p.col: p.col = r['College'].strip()
            m = re.findall(r'\d{4}', r['Years Played'] or '')
            if m:
                p.x['kg_last'] = int(m[-1])
                if int(m[0]) < (p.first or 9999): p.first = int(m[0])
                if int(m[0]) < (p.x.get('kg_first') or 9999): p.x['kg_first'] = int(m[0])
            p.kgpos = r['Position']
            if r['Number'] and p.num < 0: p.num = int(num(r['Number'], -1))
        s.log('NFL.com bios linked: %d of %d people' % (n, len(s.people)))
        tmp = {}
        def feed(fn, fields):
            for r in rows(os.path.join(kd, fn)):
                p = s.by_kg.get(r['Player Id'])
                if p is None: continue
                y = int(num(r['Year']))
                if not y: continue
                st = tmp.setdefault((p.i, y), collections.defaultdict(float))
                st['g'] = max(st['g'], num(r['Games Played']))
                for k, col in fields.items():
                    if col == 'Longest FG Made': st[k] = max(st[k], num(r[col]))
                    else: st[k] += num(r[col])
        feed('Career_Stats_Passing.csv', {'pa': 'Passes Attempted', 'pc': 'Passes Completed', 'py': 'Passing Yards', 'ptd': 'TD Passes', 'pint': 'Ints', 'sk': 'Sacks'})
        feed('Career_Stats_Rushing.csv', {'ra': 'Rushing Attempts', 'ry': 'Rushing Yards', 'rtd': 'Rushing TDs'})
        feed('Career_Stats_Receiving.csv', {'rec': 'Receptions', 'recy': 'Receiving Yards', 'rectd': 'Receiving TDs'})
        feed('Career_Stats_Defensive.csv', {'tkl': 'Total Tackles', 'sacks': 'Sacks', 'dint': 'Ints'})
        feed('Career_Stats_Offensive_Line.csv', {'olgs': 'Games Started'})
        feed('Career_Stats_Field_Goal_Kickers.csv', {'fgm': 'FGs Made', 'fga': 'FGs Attempted', 'fgl': 'Longest FG Made', 'fg40m': 'FGs Made 40-49 Yards', 'fg40a': 'FGs Attempted 40-49 Yards',
                                                     'fg50m': 'FGs Made 50+ Yards', 'fg50a': 'FGs Attempted 50+ Yards', 'xpm': 'Extra Points Made', 'xpa': 'Extra Points Attempted'})
        EXTRA = ('fgl', 'fg40m', 'fg40a', 'fg50m', 'fg50a', 'olgs')
        for (i, y), t in tmp.items():
            p = s.people[i]; st = p.stat(y)
            if st.get('src') == 2:     # the game logs already have the season: NFL.com only adds what they lack
                for k in EXTRA:
                    if t.get(k): st[k] = t[k]
                for k in ('sk', 'tkl', 'sacks'):
                    if t.get(k, 0) > st.get(k, 0): st[k] = t[k]
                if not st.get('fga') and t.get('fga'):
                    for k in ('fga', 'fgm', 'xpa', 'xpm'): st[k] = t.get(k, 0)
            else:
                for k, v in t.items(): st[k] = v
                st['src'] = 1
            if st.get('olgs', 0) > 0: st['gs'] = st['olgs']

    # ── nflverse season stats 1999+ ──────────────────────────────────────────
    def _nflverse_stats(s):
        n = 0
        for y in range(1999, Y1 + 1):
            for r in rows(os.path.join(s.raw, f'nfl_stats_{y}.csv')):
                p = s.by_gsis.get(r['player_id'])
                if p is None: continue
                st = p.stat(y); n += 1
                kgoff = st.get('src') in (1, 2) and y <= 2016
                g = num(r.get('games')); st['g'] = max(st.get('g', 0), g)
                if y >= 2017 and r.get('recent_team'): st['tm'] = LG.fr_of_roster(r['recent_team'], y)
                if not kgoff or (st.get('pa', 0) + st.get('ra', 0) + st.get('rec', 0) == 0):
                    for k, col in (('pa', 'attempts'), ('pc', 'completions'), ('py', 'passing_yards'), ('ptd', 'passing_tds'), ('pint', 'passing_interceptions'), ('sk', 'sacks_suffered'),
                                   ('ra', 'carries'), ('ry', 'rushing_yards'), ('rtd', 'rushing_tds'), ('rec', 'receptions'), ('recy', 'receiving_yards'), ('rectd', 'receiving_tds')):
                        st[k] = num(r.get(col))
                st['tkl'] = max(st.get('tkl', 0), num(r.get('def_tackles_solo')) + num(r.get('def_tackle_assists')))
                st['sacks'] = max(st.get('sacks', 0), num(r.get('def_sacks'))); st['dint'] = max(st.get('dint', 0), num(r.get('def_interceptions')))
                if num(r.get('fg_att')) > 0 and not st.get('fga'):
                    st['fgm'] = num(r['fg_made']); st['fga'] = num(r['fg_att']); st['fgl'] = num(r['fg_long'])
                    st['fg40m'] = num(r['fg_made_40_49']); st['fg40a'] = st['fg40m'] + num(r['fg_missed_40_49'])
                    st['fg50m'] = num(r['fg_made_50_59']) + num(r['fg_made_60_']); st['fg50a'] = st['fg50m'] + num(r['fg_missed_50_59']) + num(r['fg_missed_60_'])
                    st['xpm'] = num(r['pat_made']); st['xpa'] = num(r['pat_att'])
        s.log('nflverse season stat rows linked: %d' % n)

    # ── games started for QB/RB/WR/TE, 1970+ ─────────────────────────────────
    def _fdp(s):
        n = miss = 0
        for y in range(1970, Y1 + 1):
            for r in rows(os.path.join(s.raw, f'fdp_{y}.csv')):
                nm = re.sub(r'[*+]', '', r.get('Player') or '').strip()
                p = s.find(nm, year=y)
                if p is None or y not in p.sea: miss += 1; continue
                st = p.stat(y); n += 1
                st['gs'] = max(st.get('gs', 0), num(r.get('GS'))); st['g'] = max(st.get('g', 0), num(r.get('G')))
                if not st.get('src'):   # no line from the other sources (2017-19 are covered by nflverse): take the fdp line
                    if st.get('pa', 0) + st.get('ra', 0) + st.get('rec', 0) == 0:
                        st['py'] = num(r.get('PassingYds')); st['ptd'] = num(r.get('PassingTD')); st['pa'] = num(r.get('PassingAtt')); st['pint'] = num(r.get('Int'))
                        st['pc'] = num(r.get('Cmp')); st['src'] = 3
                        st['ry'] = num(r.get('RushingYds')); st['rtd'] = num(r.get('RushingTD')); st['ra'] = num(r.get('RushingAtt'))
                        st['rec'] = num(r.get('Rec')); st['recy'] = num(r.get('ReceivingYds')); st['rectd'] = num(r.get('ReceivingTD'))
        s.log('fdp lines linked: %d (unlinked %d)' % (n, miss))

    # ── weekly depth charts 2001+: starts and the exact slot ─────────────────
    def _depth(s):
        n = 0
        for y in range(2001, Y1 + 1):
            cnt = collections.defaultdict(collections.Counter); weeks = set()
            for r in rows(os.path.join(s.raw, f'nfl_depth_{y}.csv')):
                if r.get('game_type', 'REG') != 'REG' or r.get('depth_team') != '1' or r.get('formation') not in ('Offense', 'Defense'): continue
                cnt[r['gsis_id']][(r.get('depth_position') or '').strip().upper()] += 1; weeks.add(r['week'])
            nw = max(len(weeks), 1)
            for g, c in cnt.items():
                p = s.by_gsis.get(g)
                if p is None: continue
                st = p.stat(y); st['dcs'] = min(1.0, sum(c.values()) / nw); st['dcpos'] = c.most_common(1)[0][0]; n += 1
        s.log('depth-chart starter lines: %d' % n)

    # ── a man traded in mid-season belongs to the club he finished with ──────
    def _last_team(s):
        n = 0
        for p in s.people:
            for y, alts in p.x.get('alt', {}).items():
                if len(alts) < 2: continue
                tm = (p.st.get(y) or {}).get('tm')
                if not tm or p.sea[y]['fr'] == tm: continue
                c = [r for r in alts if r['fr'] == tm]
                if c: c[0]['also'] = [r['fr'] for r in alts if r['fr'] != tm]; p.sea[y] = c[0]; n += 1
        s.log('traded men moved to the club of their last game that season: %d' % n)

    # ── drafts ───────────────────────────────────────────────────────────────
    def _drafts(s):
        s.draft = collections.defaultdict(list)   # year -> [pick, round, fr, P|None, name, pos, college, league]
        dp = rows(os.path.join(s.raw, 'nfl_draft_picks.csv')); s.dp_rows = dp
        for r in dp:
            y = int(r['season']); p = s.by_gsis.get(r['gsis_id']) if r['gsis_id'] else None
            if p is None and r['pfr_player_id']: p = s.by_pfr.get(r['pfr_player_id'])
            if p is None:
                c = [q for q in s.by_nn.get(norm(r['pfr_player_name']), []) if y <= (q.first or 0) <= y + 3]
                if len(c) == 1: p = c[0]
            if p is None:      # 'Jimbo Covert' is Jim Covert in the roster files
                gg = GROUP.get(r['position'].upper().replace('OLB', 'LB').replace('ILB', 'LB'))
                for yy in (y, y + 1, y + 2):
                    q = s.find(r['pfr_player_name'], year=yy, group=gg)
                    if q is not None and yy in q.sea and y <= min(q.sea) <= y + 3 and not q.dp: p = q; break
            fr = LG.fr_of_pfr(r['team'], y)
            if p is not None:
                p.dp = r
                if r['pfr_player_id']: p.pfr = p.pfr or r['pfr_player_id']
                if not p.draft: p.draft = [y, int(r['pick']), fr, int(r['round'])]
                if r['hof'] == 'TRUE': p.hof = 1
                if not p.col: p.col = r['college']
            if y <= Y1: s.draft[y].append([int(r['pick']), int(r['round']), fr, p, r['pfr_player_name'], r['position'], r['college'], 'NFL'])
        def wiki_draft(name, y, league):
            t = strip_wiki(wikitext(s.raw, name)); out = []
            if not t: return out
            rnd = 0; red = False; last_team = None
            for line in t.split('\n'):
                if re.match(r'\s*==\s*Red\s*shirt', line, flags=re.I): red = True
                m = re.match(r'\s*=+\s*(?:Red Shirt )?Round\s+(\w+)\s*=+', line)
                if m:
                    w = m.group(1); words = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty']
                    rnd = int(w) if w.isdigit() else (words.index(w.lower()) + 1 if w.lower() in words else rnd); continue
                if 'NFLDraft-row' in line or 'AFLDraft-row' in line or re.search(r'\{\{[A-Za-z ]*[Dd]raft-row', line):
                    kv = dict((a.strip().lower(), b.strip()) for a, b in re.findall(r'\|\s*([A-Za-z_ ]+?)\s*=\s*([^|}]*)', line))
                    if kv.get('undrafted') == 'yes' or not kv.get('picknum'): continue
                    nm = (kv.get('first', '') + ' ' + kv.get('last', '')).strip()
                    out.append([int(num(kv['picknum'])), int(num(kv.get('round'))) or rnd, LG.fr_of_name(kv.get('team', '')), nm, kv.get('position', ''), kv.get('college', ''), red])
                    continue
                if line.startswith('|') and '||' in line and rnd:
                    cells = [c.strip() for c in line.lstrip('|').split('||')]
                    m = re.search(r'(\d+)\s*$', re.sub(r"['\[\]]", '', cells[0]))
                    if not m or len(cells) < 3: continue
                    def txt(c):
                        c = re.sub(r'^\s*(rowspan|colspan|bgcolor|style|align)\s*=\s*"?[^|"]*"?\s*\|', '', c)
                        ln = link_names(c)
                        return clean_title(ln[0][0]) if ln else re.sub(r"\{\{.*?\}\}|<[^>]*>|'{2,3}|[†‡*^]", '', c).strip()
                    fr = 'KC' if 'Dallas Texans' in cells[1] else 'NYJ' if 'New York Titans' in cells[1] else LG.fr_of_name(cells[1])
                    if fr: last_team = fr if 'rowspan' in cells[1] else None; rest = cells[2:]
                    elif last_team: fr = last_team; rest = cells[1:]        # the club cell spans this row too
                    else: continue
                    nm = txt(rest[0]) if rest else ''
                    if not nm or not fr: continue
                    out.append([int(m.group(1)), rnd, fr, nm, txt(rest[1]) if len(rest) > 1 else '', txt(rest[2]) if len(rest) > 2 else '', red])
            res = []
            for pick, r_, fr, nm, pos, col, red_ in out:
                c = [q for q in s.by_nn.get(norm(nm), []) if (q.x.get('kg_first') or q.first or 0) and y - 1 <= (q.x.get('kg_first') or q.first) <= y + 4]
                if not c: c = [q for q in s.by_nn.get(norm(nm), []) if q.by and 20 <= y - q.by <= 25]
                if len(c) >= 1 and fr and not any(q.sea and q.sea[min(q.sea)]['fr'] == fr for q in c): c = []      # same name, another man: try the nickname route
                if not c:      # printed with a nickname ('Ed "Too Tall" Jones', 'Jimbo Covert')
                    for yy in (y, y + 1, y + 2):
                        q = s.find(re.sub(r'"[^"]*"', ' ', nm), year=yy, fr=fr) or s.find(ALIAS_IF_NONE.get(norm(nm), nm), year=yy, fr=fr)
                        if q is not None and yy in q.sea and min(q.sea) >= y and q.sea[min(q.sea)]['fr'] == fr: c = [q]; break
                    if not c: c = [q for q in s.by_nn.get(norm(nm), []) if (q.x.get('kg_first') or q.first or 0) and y - 1 <= (q.x.get('kg_first') or q.first) <= y + 4] or [q for q in s.by_nn.get(norm(nm), []) if q.by and 20 <= y - q.by <= 25]
                p = c[0] if len(c) >= 1 else None
                res.append([pick, r_, fr, p, nm, pos, col, league + ('-RS' if red_ else '')])
            return res
        got = {}
        for y in range(1950, 1980):
            d = wiki_draft(f'nfldraft_{y}', y, 'NFL'); got[y] = len(d)
            for row in d:
                p = row[3]
                if p is not None: p.x.setdefault('dcand', []).append([y, row[0], row[2], row[1], 'NFL'])
            if y >= Y0: s.draft[y] = d
        s.afl_draft = {}
        for y in range(1960, 1967):
            d = wiki_draft(f'afldraft_{y}', y, 'AFL'); got['AFL%d' % y] = len(d)
            for row in d:
                p = row[3]
                if p is not None: p.x.setdefault('dcand', []).append([y, row[0], row[2], row[1], 'AFL'])
            # the page's own pick numbers are unreliable: number the regular draft in page order, the redshirt (futures) draft apart
            for sub in ('AFL', 'AFL-RS'):
                k = 0
                for row in d:
                    if row[7] == sub: k += 1; row[0] = k
            s.afl_draft[y] = d
        # two leagues drafted the same men through 1966: his draft line is the club he signed with, else the NFL's
        for p in s.people:
            c = p.x.get('dcand')
            if not c or (p.draft and p.draft[0] >= 1980): continue
            f0 = min(p.sea) if p.sea else 0; fr0 = p.sea[f0]['fr'] if p.sea else None
            def key(d):
                return (0 if (d[2] == fr0 and 0 <= f0 - d[0] <= 6) else 1, {'NFL': 0, 'UNK': 1, 'AFL': 2}[d[4]], d[1])
            best = sorted(c, key=key)[0]
            p.draft = best[:4] + (['AFL'] if best[4] == 'AFL' else [])
        s.log('draft rows by year: %s' % ' '.join('%s:%s' % (k, v) for k, v in got.items()))
        s.log('nflverse draft rows 1980-2019: %d' % sum(len(s.draft[y]) for y in range(1980, Y1 + 1)))

    # ── career start for men whose early years are before the roster files (1966) ──
    def _career_start(s):
        n = 0
        for p in s.people:
            if not p.sea: continue
            f0 = min(p.sea)
            if f0 > 1966 and p.first >= f0: continue
            est = None
            if p.draft and 1945 <= p.draft[0] <= f0: est = p.draft[0]
            elif f0 == 1966 and p.by: est = max(p.by + 22, 1946)        # no draft line: a rookie at 22 (assumption)
            if est and est < p.first and f0 - est <= 20: p.first = est; p.x['first_est'] = 1; n += 1
        s.log('career start moved back before the first roster file for %d men (draft year, or age 22 when there is no draft line)' % n)

    # ── honours ──────────────────────────────────────────────────────────────
    def _honors(s):
        # Pro Bowl / AFL All-Star, every year since 1950
        n = miss = 0; s.pb_pos = {}; s.pb_rows = []; s.ap_raw = collections.defaultdict(list)
        for part in ('A', 'B', 'CF', 'GH', 'IK', 'LM', 'NR', 'SV', 'WZ'):
            t = wikitext(s.raw, 'probowl_' + part)
            if not t: s.notes.append('Pro Bowl list missing: ' + part)
            for row in t.split('\n|-'):
                row = row.strip()
                if not row.startswith('|') or '||' not in row: continue
                cells = strip_wiki(row).lstrip('|').split('||')
                if len(cells) < 4: continue
                ln = link_names(cells[0]); nm = clean_title(ln[0][1]) if ln else re.sub(r"\{\{.*?\}\}|'''?", '', cells[0]).strip()
                nm2 = ln[0][0] if ln else nm
                m = re.search(r'sortname\|([^|}]+)\|([^|}]+)', cells[0])
                if m: nm = nm2 = m.group(1).strip() + ' ' + m.group(2).strip()
                pos = [a for a, b in link_names(cells[1])] or [cells[1].strip()]
                yrs = []
                afl = set()
                yc = re.sub(r'\[\[[^\]|]*\|([^\]]*)\]\]', r'\1', cells[2]); yc = re.sub(r'\[\[(\d{4})[^\]]*\]\]', r'\1', yc)     # '[[2001 Pro Bowl|2000]]' is the 2000 season; some pages print bare years
                for m in re.finditer(r'(?<!\d)(\d{4})(?!\d)\s*(?:\(([A-Z]+)\))?\s*(\{\{dagger\}\}|†)?', yc):
                    yy = int(m.group(1))
                    if not (1950 <= yy <= 2026): continue
                    yrs.append((yy, 1 if m.group(3) else 0))
                    if m.group(2) == 'AFL': afl.add(yy)
                if not yrs: continue
                if any(q.upper() in ('LS', 'P', 'KR', 'PR', 'ST', 'RS') for q in pos) and not any(q.upper() in GROUP for q in pos): continue      # long snappers, punters, returners: not in the files
                frs = [LG.fr_of_name(a) for a, b in link_names(cells[3])]
                grp = None
                for q in pos:
                    q = q.upper().replace('OT', 'T')
                    grp = grp or GROUP.get(q) or {'HB': 'rb', 'FB': 'rb', 'E': 'wr', 'FL': 'wr', 'SE': 'wr', 'PK': 'k', 'NT': 'dl', 'MG': 'dl', 'OG': 'ol', 'T': 'ol'}.get(q)
                span = (min(y for y, _ in yrs), max(y for y, _ in yrs))
                s.pb_rows.append((norm(nm2), [y for y, _ in yrs], grp))
                frl = [f for f in frs if f]
                p = s.find(nm, span=span, group=grp, fr=frl) or s.find(nm2, span=span, group=grp, fr=frl)
                if p is None:
                    if span[1] >= Y0: miss += 1
                    continue
                for y, st in yrs:
                    h = p.honor(y); h['pb'] = 1; h['pbs'] = max(h['pbs'], st); n += 1; h['pb_frs'] = frl; h['pb_g'] = grp; h['pb_nm'] = nm2
                    if y in afl: h['afl'] = 1
                s.pb_pos[p.i] = [q.upper() for q in pos]
        s.log('Pro Bowl / AFL All-Star selections linked: %d (rows not matched to a roster player, 1966+: %d)' % (n, miss))
        # All-Pro and All-AFL teams
        s.ap_side = {}; n = miss = 0; nopage = []; s.ap_miss = []
        for y in range(1960, 2026):
            for kind in ('allpro', 'allafl'):
                if kind == 'allafl' and y > 1969: continue
                t = strip_wiki(wikitext(s.raw, f'{kind}_{y}'))
                if not t:
                    if 1960 <= y <= Y1 and kind == 'allpro': nopage.append(y)
                    continue
                for a, b, c in s._allpro_entries(t):
                    nm, first, sel, posname, side, efr = a, b, c[0], c[1], c[2], c[3]
                    s.ap_raw[y].append((norm(nm), first))
                    if y > Y1: continue
                    grp = None
                    for key, gg in (('quarterback', 'qb'), ('running', 'rb'), ('halfback', 'rb'), ('fullback', 'rb'), ('receiver', 'wr'), ('flanker', 'wr'), ('split end', 'wr'), ('tight end', 'te'), ('offensive tackle', 'ol'), ('guard', 'ol'), ('center', 'ol'),
                                    ('defensive end', 'dl'), ('defensive tackle', 'dl'), ('nose', 'dl'), ('edge', 'dl'), ('interior', 'dl'), ('defensive line', 'dl'), ('linebacker', 'lb'), ('cornerback', 'db'), ('safet', 'db'), ('defensive back', 'db'), ('kicker', 'k'), ('back', 'rb'), ('end', 'wr')):
                        if key in posname: grp = gg; break
                    if grp is None and 'tackle' in posname: grp = 'ol' if 'ffens' in posname or 'defens' not in t[:t.find(nm)].lower()[-3000:] else None
                    if 'punter' in posname or 'return' in posname or 'special' in posname or 'flex' in posname or 'long snapper' in posname: continue
                    if grp is None: continue          # not a position row (the club-by-club summary tables)
                    p = s.find(nm, year=y, fr=efr, group=grp)
                    if p is None:
                        if y >= Y0: miss += 1; s.ap_miss.append('%d %s' % (y, nm))
                        continue
                    h = p.honor(y); n += 1
                    if kind == 'allafl': h['afl'] = 1
                    if first: h['ap_fr'] = efr; h['ap_g'] = grp; h['ap_nm'] = nm
                    strength = 1.0 if (not sel or 'AP' in sel or len(sel) >= 3) else 0.75
                    if first: h['ap1'] = max(h['ap1'], strength)
                    else: h['ap2'] = max(h['ap2'], 0.75 if (not sel or 'AP' in sel) else 0.6)
                    if first and ('AP' in sel or not sel) and not ('fullback' in posname and y >= 1985): h['ap1ap'] = 1     # the AP's first team (All-AFL pages carry the AP's AFL team too)
                    if side: s.ap_side.setdefault(p.i, {})[y] = side
                    if posname: h['pos'] = posname
        if nopage: s.notes.append('All-Pro pages missing: %s' % nopage)
        s.log('All-Pro / All-AFL selections linked: %d (not matched, 1966+: %d)' % (n, miss))
        # Hall of Fame
        t = wikitext(s.raw, 'hof')
        for chunk in t.split('{{sortname|')[1:]:
            m = re.match(r'([^|}]+)\|([^|}]+)', chunk)
            if not m: continue
            nm = m.group(1).strip() + ' ' + m.group(2).strip(); tail = chunk[:700].split('\n|-style')[0]
            ys = re.findall(r'(\d{4})(?:&ndash;|–|-)(\d{4})', tail)
            if not ys: continue
            span = (int(ys[0][0]), max(int(b) for a, b in ys))
            p = s.find(nm, span=span)
            if p is not None and (_start(p) <= span[1] and p.last >= span[0]) and abs((p.x.get('kg_first') or p.first) - span[0]) <= 12: p.hof = 1
        s.log('Hall of Famers linked: %d' % sum(p.hof for p in s.people))

    def _allpro_entries(s, t):
        """yields (name, first_team?, (selectors, position label, side hint)) from an All-Pro / All-AFL page"""
        out = []
        page_cols = bool(re.search(r'!\s*First[ -]team', t, flags=re.I))
        for tbl in re.split(r'\{\|\s*class="wikitable"?', t)[1:]:
            tbl = tbl.split('\n|}')[0]
            has_cols = page_cols
            for row in tbl.split('\n|-')[1:]:
                cells = [c for c in re.split(r'\n\s*\|(?!\|)', '\n' + row.strip()) if c.strip()]
                cells = [re.sub(r'^\s*(align|style|rowspan|colspan)=[^|]*\|', '', c).strip() for c in cells]
                if len(cells) < 2: continue
                posname = re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]+)\]\]', r'\1', cells[0]).strip().lower()
                if len(posname) > 40: continue
                for ci, cell in enumerate(cells[1:3] if has_cols else cells[1:2]):
                    for ent in re.split(r'<\s*br\s*/?\s*>', cell, flags=re.I):
                        ent = ent.strip()
                        if not ent: continue
                        bold = ent.startswith("'''")
                        ln = link_names(ent)
                        e2 = re.sub(r"'''?", '', ent)
                        if ln and e2.lstrip().startswith('[['): nm = clean_title(ln[0][1]) if '(' in ln[0][1] else ln[0][0]
                        else: nm = e2.split(',')[0].strip()
                        nm = re.sub(r'\s*\(.*$', '', nm).strip()
                        if not nm or len(nm) > 40 or nm.lower() in ('none', 'tie'): continue
                        sm = re.search(r'\(([^()]*)\)\s*$', re.sub(r'\[\[[^\]]*\]\]', '', e2))
                        sel = [re.sub(r'-t$', '', x.strip()) for x in sm.group(1).split(',')] if sm else []
                        if sel and not all(re.match(r'^[A-Za-z&]{2,6}(-[12])?$', x) for x in sel): sel = []
                        firsts = [x for x in sel if not x.endswith('-2')]
                        if has_cols:
                            first = (ci == 0) and not (sel and not firsts)     # (the first column is the first team; a stray '-2' tag there is a second team)
                            if ci == 0 and not firsts and not sel: first = True
                        else:
                            first = bold
                        side = ''
                        mm = re.search(r'(Left|Right)\s+(Tackle|Guard|Cornerback|corner|Safety|End|Linebacker|Halfback)', e2 + ' ' + posname, flags=re.I)
                        if mm: side = mm.group(1)[0].upper() + ':' + mm.group(2).lower()
                        if re.search(r'safet', e2 + ' ' + posname, flags=re.I): side = side or 'S'
                        if re.search(r'cornerback|corner back', e2 + ' ' + posname, flags=re.I): side = side or 'CB'
                        out.append((nm, first, ([x.replace('-1', '') for x in (firsts or sel)] if first else sel, posname, side, LG.fr_of_name(e2.split(',', 1)[1] if ',' in e2 else ''))))
        return out

    # ── awards ───────────────────────────────────────────────────────────────
    def _awards(s):
        s.awards = collections.defaultdict(dict)
        OFF = ('qb', 'rb', 'wr', 'te', 'ol'); DEF = ('dl', 'lb', 'db')
        def table(name, key, section=None, side=None):
            t = strip_wiki(wikitext(s.raw, name))
            if not t: s.notes.append('award page missing: ' + name); return
            if section:          # one page, an Offensive and a Defensive list
                m = re.search(r'\n=+\s*%s\s*=+\n' % section, t)
                if m:
                    t = t[m.end():]; m2 = re.search(r'\n==[^=]', t) or re.search(r'\n=+\s*(Offensive|Defensive|See also)\s*=+\n', t)
                    m3 = re.search(r'\n=+\s*(Offensive|Defensive|See also|References)\s*=+\n', t)
                    if m3: t = t[:m3.start()]
            year = None
            for row in t.split('\n|-'):
                m = re.search(r'\[\[(\d{4}) (?:NFL|AFL|American Football League) season\|', row) or re.search(r'^\s*[|!][^\n]*?\b(19[5-9]\d|20[0-2]\d)\b', row.strip()[:60])
                if m: year = int(m.group(1)); new = True
                else: new = False
                if year is None or not (Y0 <= year <= Y1): continue
                m = re.search(r'sortname\|([^|}]+)\|([^|}]+)', row)
                nm = (m.group(1).strip() + ' ' + m.group(2).strip()) if m else None
                if nm is None:
                    for disp, target in link_names(row):
                        if re.search(r'season|Super Bowl|quarterback|back$|receiver|end$|tackle|linebacker|safety|cornerback|kicker|\d{4}', target, flags=re.I): continue
                        if LG.fr_of_name(target): continue
                        nm = clean_title(target); break
                if not nm: continue
                frs = [f for f in (LG.fr_of_name(tg) for d_, tg in link_names(row)) if f]
                p = s.find(nm, year=year, fr=frs or None, group=side)
                if p is not None and side and year in p.sea and p.sea[year]['g'] not in side:      # a namesake on the other side of the ball
                    q = [x for x in s.by_nn.get(p.nn, []) if year in x.sea and x.sea[year]['g'] in side]
                    if q: p = q[0]
                if p is None: continue
                if new or key not in s.awards[year]: s.awards[year].setdefault(key, p.i) if not new else s.awards[year].__setitem__(key, s.awards[year].get(key, p.i) if key in s.awards[year] and not new else p.i)
        for name, key, sec, side in (('aw_mvp', 'mvp', None, None), ('aw_opoy', 'opoy', None, OFF), ('aw_dpoy', 'dpoy', None, DEF), ('aw_oroy', 'oroy', 'Offensive', OFF), ('aw_droy', 'droy', 'Defensive', DEF)):
            table(name, key, sec, side)
        for year, d_ in LG.AFL_AWARDS.items():
            for key, (nm, fr) in d_.items():
                p = s.find(nm, year=year, fr=fr)
                if p is not None: s.awards[year][key] = p.i
        # Super Bowl MVP: by game number (Super Bowl I = the 1966 season)
        t = strip_wiki(wikitext(s.raw, 'aw_sbmvp'))
        ROM = {}
        def roman(sx):
            v = {'I': 1, 'V': 5, 'X': 10, 'L': 50}; tot = 0
            for a, b in zip(sx, sx[1:] + ' '):
                tot += -v[a] if b in v and v[b] > v[a] else v[a]
            return tot
        for row in t.split('\n|-'):
            m = re.search(r'\[\[Super Bowl (50|[IVXL]+)[\]|]', row)
            if not m: continue
            year = 2015 if m.group(1) == '50' else Y0 + roman(m.group(1)) - 1
            if not (Y0 <= year <= Y1) or 'sbMvp' in s.awards[year]: continue
            m = re.search(r'sortname\|([^|}]+)\|([^|}]+)', row)
            cands = [(m.group(1).strip() + ' ' + m.group(2).strip())] if m else [clean_title(tg) for d, tg in link_names(row) if not re.search(r'Super Bowl|season|\d{4}', tg) and not LG.fr_of_name(tg)]
            for nm in cands:
                p = s.find(nm, year=year)
                if p is not None: s.awards[year]['sbMvp'] = p.i; break

    # ── every game score since 1966 ──────────────────────────────────────────
    def _scores(s):
        s.rec = collections.defaultdict(lambda: collections.defaultdict(lambda: [0, 0, 0, 0, 0, 0]))   # year -> fr -> w l t pf pa games-in-file
        s.champ = {}; s.playoff_games = collections.defaultdict(list)
        for r in rows(os.path.join(s.raw, 'ss', 'spreadspoke_scores.csv')):
            y = int(num(r['schedule_season']))
            if not (Y0 <= y <= Y1) or r['score_home'] == '': continue
            h, a = LG.fr_of_name(r['team_home']), LG.fr_of_name(r['team_away']); sh, sa = int(num(r['score_home'])), int(num(r['score_away']))
            if r['schedule_playoff'] == 'TRUE':
                s.playoff_games[y].append((r['schedule_week'], h, sh, a, sa))
                if r['schedule_week'] == 'Superbowl': s.champ[y] = h if sh > sa else a
                continue
            for t, pf, pa in ((h, sh, sa), (a, sa, sh)):
                rec = s.rec[y][t]; rec[3] += pf; rec[4] += pa; rec[5] += 1
                rec[0 if pf > pa else 1 if pf < pa else 2] += 1
        for fr, (w, l, t) in LG.REC_1987.items():      # the replacement-player weeks are not in the scores file
            s.rec[1987][fr][0:3] = [w, l, t]

ALIAS_IF_NONE = {'ed jones': 'too tall jones', 'jim butler': 'jim butler'}
# printed names that are not the roster files' names
ALIAS = {'ed too tall jones': 'too tall jones', 'jumbo elliott': 'john elliott', 'jeremiah ratliff': 'jay ratliff', 'george sarnes': 'george saimes', 'rockne freitas': 'rocky freitas',
         'charlie cowan': 'charley cowan', 'walter suggs': 'walt suggs', 'willie lanier kansas city chiefs': 'willie lanier', 'jim butler': 'james butler',
         'cadillac williams': 'carnell williams', 'shaquille leonard': 'darius leonard', 'mean joe greene': 'joe greene', 'chad ochocinco': 'chad johnson', 'domanick davis': 'domanick williams',
         'bubba baker': 'al baker', 'ernest givens': 'ernest givins', 'herb adderly': 'herb adderley', 'bob kuechenburg': 'bob kuechenberg', 'timothy brown': 'timmy brown'}
NICKS = {'bob': 'robert', 'bill': 'william', 'jim': 'james', 'mike': 'michael', 'tom': 'thomas', 'dick': 'richard', 'dave': 'david', 'joe': 'joseph', 'dan': 'daniel',
         'ken': 'kenneth', 'ron': 'ronald', 'don': 'donald', 'steve': 'steven', 'chris': 'christopher', 'matt': 'matthew', 'tony': 'anthony', 'ed': 'edward', 'charlie': 'charles', 'chuck': 'charles',
         'pat': 'patrick', 'rich': 'richard', 'jerry': 'gerald', 'larry': 'lawrence', 'bobby': 'robert', 'billy': 'william', 'johnny': 'john', 'jack': 'john', 'gene': 'eugene', 'fred': 'frederick', 'ben': 'benjamin', 'sam': 'samuel', 'andy': 'andrew', 'greg': 'gregory', 'jeff': 'jeffrey', 'ray': 'raymond', 'walt': 'walter', 'tim': 'timothy', 'rob': 'robert', 'will': 'william', 'willie': 'william', 'josh': 'joshua', 'nate': 'nathan', 'zach': 'zachary', 'alex': 'alexander', 'nick': 'nicholas'}
