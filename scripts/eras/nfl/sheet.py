#!/usr/bin/env python3
"""Prints one club's season from an era file, to read it like a depth chart. Usage: sheet.py <60s|90s> <season> <team id> [work dir]"""
import sys, os, json
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from model import ovr_of
era, y, tid = sys.argv[1], sys.argv[2], sys.argv[3]
d = json.load(open(os.path.join(HERE, '..', '..', '..', 'src', 'data', 'eras', 'nfl-%s.json' % era)))
t = [t for t in d['teams'][y] if t['id'] == tid][0]
print('%s %s %s (%s, %s) %d-%d-%d  %s %s' % (y, t['city'], t['name'], t['conf'], t['div'], t['w'], t['l'], t['t'], t['color'], t['color2']))
for r in d['seasons'][y]:
    if r[1] != tid: continue
    p = d['players'][r[0]]; g = r[2]; a = dict(zip(d['attrs'][g], r[7:]))
    ln = d['lines'][y].get(str(r[0]))
    print('%s %-5s %s #%-3d %-24s age %2d %3d lb  OVR %2d  %s%s' % ('*' if r[4] else ' ', (g + '/' + r[3]) if r[3] else g, 'HOF' if p['hof'] else '   ', r[5], p['n'], r[6], p['wt'], ovr_of(g, a), ' '.join('%s %d' % (k[:4], v) for k, v in a.items()), ('   line ' + str(ln)) if ln else ''))
