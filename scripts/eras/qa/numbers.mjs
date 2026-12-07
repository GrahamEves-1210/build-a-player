// QA: many careers per position: era stat levels by period, invariants (no NaN / negative / undefined, W+L = games,
// season lengths, ages), playoff logic, money by year. (Saves: scripts/eras/qa/reload.mjs. Two runs of one career are NOT expected to match:
// the sims draw on Math.random, so only the state at a reload can be compared, not the games played after it.)
//   node scripts/eras/qa/numbers.mjs <sport> <era> [seeds=6] [pos]
import fs from 'node:fs'
import { boot, play, POS } from './drive.mjs'
const [sport, era, seedsArg = '6', posArg] = process.argv.slice(2)
const SEEDS = Number(seedsArg)
const B = await boot(), { C, E } = B
await C.ensureEra(sport, era)
const D = E.eraData(sport, era)
const probs = new Map(), prob = (k, ex) => { const p = probs.get(k) ?? { n: 0, ex: [] }; p.n++; if (p.ex.length < 4) p.ex.push(ex); probs.set(k, p) }
const rowsOut = []
const badNum = (v, path, tag) => { if (v == null || typeof v !== 'object') return; for (const [k, x] of Object.entries(v)) { if (typeof x === 'number') { if (!Number.isFinite(x)) prob(`non-finite number at ${path}.${k.replace(/\d+/g, '#')}`, tag) } else if (x && typeof x === 'object' && path.length < 60) badNum(x, `${path}.${Array.isArray(v) ? '[]' : k}`, tag) } }
const NEG_OK = /diff|delta|pct|plus|margin|net|mod|swing|off$|def$|luck|bias|trend|adj|change|d$|^x$|^y$|lean|tilt|z$|rep|wear/i
function seasonChecks(c, s, D0, tag, pos) {
  const S = C.sportOf({ ...c, season: s.season, phase: 'season' }), G = E.eraGames(S)
  if (D0.total !== G) prob(`season length ${D0.total} != format ${G}`, `${tag} ${s.season}`)
  if (s.wins + s.losses !== G && !(sport === 'nfl' && s.wins + s.losses + (s.ties ?? 0) === G)) prob(`team W+L ${s.wins}+${s.losses} != ${G}`, `${tag} ${s.season}`)
  for (const [k, v] of Object.entries(s.stats ?? {})) { if (typeof v === 'number' && v < 0 && !NEG_OK.test(k) && !/rush|yds|ypc/i.test(k)) prob(`negative stat ${k}`, `${tag} ${s.season} ${v}`) }
  badNum(s, 's', `${tag} ${s.season}`)
  if (s.age !== c.seasons[0].age + (s.season - c.seasons[0].season)) prob('age does not follow the calendar', `${tag} ${s.season} age ${s.age}`)
  if (s.season !== c.seasons[0].season + c.seasons.indexOf(s)) prob('season year skips', `${tag} ${s.season}`)
  if (!S.teams.some(t => t.short === s.team)) prob('season booked with a club that is not in that season', `${tag} ${s.season} ${s.team}`)
  if (s.champion && !s.playoffs) prob('champion without playoffs', `${tag} ${s.season}`)
  const names = (s.rounds ?? []).map(x => x.round)
  rowsOut.push({ tag, pos, y: s.season, team: s.team, age: s.age, ovr: s.ovr, role: s.role, w: s.wins, l: s.losses, G, po: !!s.playoffs, champ: !!s.champion, rounds: names, stats: s.stats, adv: s.adv, missed: s.missed ?? 0, pay: s.pay, payText: C.moneyText(c, s.pay ?? 0, s.season), records: s.records ?? [], award: s.award, awardName: s.award ? s.awardName : null, mvp: s.mvp, pb: s.proBowl, ap: s.allPro, allNbaTier: s.allNbaTier, gp: s.stats?.gp })
}
const flat = c => JSON.stringify({ ...c, updatedAt: 0 })
for (const pos of POS[sport]) {
  if (posArg && posArg !== pos) continue
  for (let i = 0; i < SEEDS; i++) {
    // (three builds: strong, every trait an A or better; good, B+ or better; ordinary, nothing over a B-: a starter, not a star)
    const tag = `${pos}#${i}`, floor = i % 3 === 0 ? 9 : i % 3 === 1 ? 7 : 3, cap = i % 3 === 2 ? 6 : 11
    const a = play(B, sport, era, pos, i, { floor, cap, wild: i % 4 === 3 }, { season: (c, s, D0) => seasonChecks(c, s, D0, tag, pos), crash: (e, c, w) => prob(`CRASH ${e.message}`, `${tag} ${c?.season} ${w} ${e.stack.split('\n')[1]?.trim()}`) })
    if (!a.c) continue
    if (a.c.seasons.length < 3) prob('career shorter than 3 seasons', `${tag} ${a.ended}`)
  }
}
fs.mkdirSync('scripts/eras/qa/out', { recursive: true })
fs.writeFileSync(`scripts/eras/qa/out/numbers-${sport}-${era}${posArg ? '-' + posArg : ''}.json`, JSON.stringify(rowsOut))
console.log(`${sport} ${era}: ${rowsOut.length} seasons played`)
for (const [k, p] of [...probs].sort((a, b) => b[1].n - a[1].n)) console.log(`PROBLEM x${p.n}: ${k}\n     e.g. ${p.ex.join(' | ')}`)
if (!probs.size) console.log('no invariant problems')
await B.server.close(); process.exit(0)
