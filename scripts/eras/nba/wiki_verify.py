#!/usr/bin/env python3
"""Checks the hand-kept history in the era files against saved Wikipedia pages (see wiki_fetch.sh).
usage: python3 scripts/eras/nba/wiki_verify.py <folder of season_/finals_/playoffs_ json>
Compares, season by season: number of clubs, division membership, champion, MVP, Finals MVP, playoff field and
series lengths per round. Writes work/wiki_verify.txt. A season whose pages are missing is reported as not verified."""
import json, os, re, sys, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '../../..'))
WIKI = sys.argv[1]
out = []


def p(*a):
    s = ' '.join(str(x) for x in a)
    print(s)
    out.append(s)


def norm(s):
    s = ''.join(ch for ch in unicodedata.normalize('NFKD', s) if not unicodedata.combining(ch)).lower()
    return re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9 ]', '', s.replace('-', ' ').replace('\u2013', ' ').replace('/', ' '))).strip()


def load(kind, s):
    f = os.path.join(WIKI, '%s_%d.json' % (kind, s))
    if not os.path.exists(f):
        return None
    try:
        return json.load(open(f, encoding='utf-8'))['parse']
    except Exception:
        return None


def link_text(v):
    """the visible name of the first wiki link (or the plain text)"""
    v = re.sub(r'<!--.*?-->', '', v)
    m = re.search(r'\[\[([^\]|]+)(?:\|([^\]]+))?\]\]', v)
    return (m.group(2) or m.group(1)).strip() if m else v.strip()


def link_target(v):
    m = re.search(r'\[\[([^\]|]+)', v)
    return m.group(1).strip() if m else v.strip()


ERA = {e: json.load(open(os.path.join(ROOT, 'src/data/eras/nba-%s.json' % e), encoding='utf-8')) for e in ('60s', '90s')}
tot = {'clubs': [0, 0], 'divisions': [0, 0], 'champion': [0, 0], 'MVP': [0, 0], 'Finals MVP': [0, 0], 'playoff field': [0, 0], 'series lengths': [0, 0]}
diffs, missing = [], []


def mark(k, ok, s, msg):
    tot[k][0 if ok else 1] += 1
    if not ok:
        diffs.append('%d %s: %s' % (s, k, msg))


for D in ERA.values():
    for s in range(D['first'], D['last'] + 1):
        S = str(s)
        teams = D['teams'][S]
        by_full = {norm(t['city'] + ' ' + t['name']): t for t in teams}
        by_full.update({norm('LA ' + t['name']): t for t in teams if t['city'] == 'Los Angeles'})
        se, fi, pl = load('season', s), load('finals', s), load('playoffs', s)
        if not se:
            missing.append('%d season page' % s)
        else:
            w, h = se['wikitext']['*'], se['text']['*']
            info = dict((k, v) for k, v in re.findall(r'\|\s*(no_of_teams|MVP|finals_champ|finals_MVP)\s*=\s*(.*)', w))
            if 'no_of_teams' in info:
                n = re.search(r'\d+', info['no_of_teams'])
                mark('clubs', n and int(n.group()) == len(teams), s, 'file %d, Wikipedia %s' % (len(teams), info['no_of_teams']))
            if 'finals_champ' in info:
                t = by_full.get(norm(link_text(info['finals_champ'])))
                mark('champion', t is not None and t['id'] == D['honors'][S]['champ'], s, 'file %s, Wikipedia %s' % (D['honors'][S]['champ'], link_text(info['finals_champ'])))
            if 'MVP' in info:
                mine = D['players'][D['honors'][S]['mvp']]['n']
                wk = link_text(info['MVP'])
                ok = norm(mine) == norm(wk) or (norm(wk) == 'lew alcindor' and mine == 'Kareem Abdul-Jabbar')
                mark('MVP', ok, s, 'file %s, Wikipedia %s' % (mine, wk))
            # divisions: the standings tables, in page order (a header, then that division's clubs)
            toks = re.findall(r'>((?:Eastern|Western|Atlantic|Central|Midwest|Pacific|Southeast|Northwest|Southwest) (?:Division|Conference))<|title="%d–(?:%02d|%d) ([^"<>]+?) season"' % (s - 1, s % 100, s), h)
            groups, cur = [], None
            for head, team in toks:
                if head:
                    cur = [head, []]
                    groups.append(cur)
                elif cur is not None and team not in cur[1]:
                    cur[1].append(team)
            wiki_div, placed = {}, set()
            for head, lst in groups:
                name = head.replace(' Division', '')
                if not head.endswith('Division') or name in wiki_div:
                    continue
                if any(by_full.get(norm(full)) is None for full in lst[:3]):
                    continue   # (a mention in the prose, with links that are not that season's NBA clubs)
                mine_n = []
                for full in lst:   # (the table ends where a club already placed in another division turns up again)
                    if full in placed:
                        break
                    mine_n.append(full)
                if 3 <= len(mine_n) <= 8:
                    wiki_div[name] = mine_n
                    placed.update(mine_n)
            mine_div = {}
            for t in teams:
                mine_div.setdefault(t['div'], set()).add(t['id'])
            got = {}
            unknown = []
            for name, lst in wiki_div.items():
                for full in lst:
                    t = by_full.get(norm(full))
                    if t is None:
                        unknown.append(full)
                    else:
                        got.setdefault(name, set()).add(t['id'])
            if not got:
                missing.append('%d divisions (no standings tables found on the page)' % s)
            else:
                ok = got == mine_div and not unknown
                bad = ['%s: file %s, Wikipedia %s' % (k, ' '.join(sorted(mine_div.get(k, []))), ' '.join(sorted(got.get(k, [])))) for k in sorted(set(mine_div) | set(got)) if mine_div.get(k) != got.get(k)]
                mark('divisions', ok, s, '; '.join(bad) + (' (names not matched: %s)' % unknown if unknown else ''))
        fm_wiki = None
        if se and re.search(r'\|\s*finals_MVP\s*=\s*(.*)', se['wikitext']['*']):
            fm_wiki = link_text(re.search(r'\|\s*finals_MVP\s*=\s*(.*)', se['wikitext']['*']).group(1))
        if fi:
            m = re.search(r'\|\s*MVP\s*=\s*(.*)', fi['wikitext']['*'])
            if m and '[[' in m.group(1):
                fm_wiki = link_text(m.group(1))
            c = re.search(r'\|\s*champion\s*=\s*(.*)', fi['wikitext']['*'])
            if c and not se:
                t = by_full.get(norm(link_text(c.group(1))))
                mark('champion', t is not None and t['id'] == D['honors'][S]['champ'], s, 'file %s, Wikipedia %s' % (D['honors'][S]['champ'], link_text(c.group(1))))
        mine_fm = D['honors'][S]['finalsMvp']
        if s >= 1969:
            if fm_wiki:
                nm = D['players'][mine_fm]['n'] if mine_fm is not None else None
                ok = nm is not None and (norm(nm) == norm(fm_wiki) or (norm(fm_wiki) in ('lew alcindor', 'kareem abduljabbar') and nm == 'Kareem Abdul-Jabbar'))
                mark('Finals MVP', ok, s, 'file %s, Wikipedia %s' % (nm, fm_wiki))
            else:
                missing.append('%d Finals MVP' % s)
        if not pl:
            missing.append('%d playoffs page' % s)
        else:
            w = pl['wikitext']['*']
            F = D['format'][S]
            n = re.search(r'\|\s*num_teams\s*=\s*(\d+)', w)
            if n:
                want = F['playoffTeams'] * 2
                mark('playoff field', int(n.group(1)) == want, s, 'file %d (%d a %s), Wikipedia %s' % (want, F['playoffTeams'], F['by'], n.group(1)))
            # bracket: the most wins in a round is what it took to win a series there
            b = w[w.find('Bracket'):]
            b = b[:b.find('\n}}') if b.find('\n}}') > 0 else len(b)]
            rounds = {}
            for rd, sc in re.findall(r"RD(\d)-score\d+\s*=\s*'*\s*(\d)", b):
                rounds[int(rd)] = max(rounds.get(int(rd), 0), int(sc))
            if rounds:
                wk = [2 * rounds[k] - 1 for k in sorted(rounds)]
                mine = [r['bestOf'] for r in F['rounds']]
                mark('series lengths', wk == mine, s, 'file %s, Wikipedia bracket %s' % (mine, wk))
            else:
                missing.append('%d series lengths (no bracket scores on the page)' % s)

p('WIKIPEDIA VERIFICATION  (era files against saved Wikipedia pages; seasons 1966-1990 and 1996-2020, 50 in all)')
for k, (ok, bad) in tot.items():
    p('  %-15s verified in %2d seasons, differs in %d' % (k, ok, bad))
p('  differences: ' + ('none' if not diffs else ''))
for d in diffs:
    p('    ' + d)
p('  not verified (page missing or not parseable; still from memory): ' + (', '.join(missing) or 'nothing'))
p('  never checked against Wikipedia: regular-season length (it equals the W+L in the dataset), round names, era colors.')
with open(os.path.join(HERE, 'work/wiki_verify.txt'), 'w', encoding='utf-8') as f:
    f.write('\n'.join(out) + '\n')
