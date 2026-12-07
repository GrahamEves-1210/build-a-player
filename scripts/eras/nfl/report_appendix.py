#!/usr/bin/env python3
"""Refreshes the appendices of REPORT.md (validation output, build log, lists) from the last build.
Usage: python3 scripts/eras/nfl/report_appendix.py <work dir>     (the text above 'Appendix A' is written by hand)"""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); W = sys.argv[1]
r = json.load(open(os.path.join(W, 'build_report.json'))); v = open(os.path.join(W, 'validation.txt')).read()
path = os.path.join(HERE, 'REPORT.md'); head = open(path).read()
if '## Appendix A' in head: head = head[:head.index('## Appendix A')]
inera = lambda y: 1966 <= y <= 1990 or 1995 <= y <= 2019
out = [head.rstrip() + '\n']
out.append('## Appendix A: validation output (`validate.py`)\n\n```\n' + v.rstrip() + '\n```\n')
out.append('## Appendix B: build log (`build.py`)\n\n```\n' + '\n'.join(l for l in r['log'] if not l.startswith('draft rows by year') and not l.startswith('done')) .replace(os.path.abspath(os.path.join(HERE, '..', '..', '..')) + '/', '') + '\n```\n')
c = ['## Appendix C: lists\n']
c.append('**Legend stints whose best season in the files is not the legend rating** (name, position, franchise, legend OVR: best season in file → OVR that season):\n')
c.append('; '.join('%s %s %s %d: %d → %d' % (a['name'], a['pos'].upper(), a['fr'], a['legend_ovr'], a['best_season'], a['ovr']) for a in r['anchors_off']) + '\n')
c.append('**Groups filled from another position** (season, franchise, group←listed position, player):\n')
c.append('; '.join('%d %s %s←%s %s' % (f[0], f[1], f[2], f[4], f[3]) for f in r['fills'] if inera(f[0])) + '\n')
c.append('**Kicker was a position player, moved to K** (season, franchise, player, listed position):\n')
c.append('; '.join('%d %s %s (%s)' % (k[0], k[1], k[2], k[3]) for k in r['kmoves'] if inera(k[0])) + '\n')
c.append('**Listed twice (position and kicker)**: ' + '; '.join('%d %s %s (%s)' % (k[0], k[1], k[2], k[3]) for k in r['duals']) + '\n')
c.append('**All-Pro lines not matched to a roster player**: ' + '; '.join(r['ap_miss']) + '\n')
c.append('**How each spot was decided** (row-seasons by decade): ' + '; '.join('%s: %s' % (k, ', '.join('%s %d' % kv for kv in v_.items())) for k, v_ in r['sub_evidence'].items()) + '\n')
c.append('**Peak-OVR model coefficients** (intercept, q, sqrt q, PB in window, AP1 in window, AP2 in window, other PB, HOF, era): ' + '; '.join('%s %s' % (g.upper(), m['coef']) for g, m in r['model']['ovr_fit'].items()) + '\n')
c.append("The franchise codes in these lists are today's (`fr`): LV = Raiders, LAC = Chargers, LAR = Rams, IND = Colts, ARI = Cardinals, TEN = Oilers/Titans, NE = Patriots.\n")
out.append('\n'.join(c))
open(path, 'w').write('\n'.join(out))
print('REPORT.md appendices refreshed')
