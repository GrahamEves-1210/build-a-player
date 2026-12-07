// QA: a save reloaded at any stop is the same career: at every week, every playoff round and every offseason stop the
// career goes through JSON, the season director is rebuilt (resumeSeason), and the rebuilt season must be the season
// that was being played (same games so far, same games to come, same length). Baseline: the same test on a TODAY career.
//   node scripts/eras/qa/reload.mjs <sport> <era|now> [seeds=2] [pos]
import { boot, buildFor, POS, ME } from './drive.mjs'
const [sport, era, seedsArg = '2', posArg] = process.argv.slice(2)
const B = await boot(), { C, E, AS, seeded } = B
if (era !== 'now') await C.ensureEra(sport, era)
const view = D => JSON.stringify({ total: D.total, games: D.games, sat: D.sat ?? null })
let stops = 0, diffs = new Map()
const diff = (k, ex) => { const d = diffs.get(k) ?? { n: 0, ex: [] }; d.n++; if (d.ex.length < 3) d.ex.push(ex); diffs.set(k, d) }
for (const pos of POS[sport]) {
  if (posArg && posArg !== pos) continue
  for (let i = 0; i < Number(seedsArg); i++) {
    const tag = `${sport}/${era}/${pos}#${i}`, r = seeded(`rl-${tag}`), real = Math.random; Math.random = seeded(`rlr-${tag}`)
    try {
      let c = C.newCareer({ sport, pos, build: buildFor(C.SPORT[sport], pos, r, 7), name: ME, owner: 'Guest', games: 'off', era: era === 'now' ? null : era, start: 'draft' })
      c = C.runDraft(C.setupInterviews(C.skipCombine(c)))
      for (let y = 0; y < 30; y++) {
        let D; [c, D] = C.startSeason(c)
        let steps = 0
        while (c.active.k < D.total && steps++ < 4000) {
          // the reload
          const back = JSON.parse(JSON.stringify(c)), D2 = C.resumeSeason(back); stops++
          if (!D2) diff('resumeSeason returns nothing', `${tag} ${c.season} k${c.active.k}`)
          else {
            if (view(D2) !== view(D)) { const a = JSON.parse(view(D)), b = JSON.parse(view(D2)); const gi = a.games.findIndex((g, j) => JSON.stringify(g) !== JSON.stringify(b.games[j])); diff(gi >= 0 && gi < c.active.k ? 'reload changes a game ALREADY PLAYED' : gi >= 0 ? 'reload changes the games still to come' : 'reload changes the season (length / sat)', `${tag} ${c.season} at game ${c.active.k}: game ${gi} ${JSON.stringify(a.games[gi] ?? null).slice(0, 110)} -> ${JSON.stringify(b.games[gi] ?? null).slice(0, 110)}`) }
            if (JSON.stringify(back) !== JSON.stringify(c)) diff('resumeSeason changes the saved career', `${tag} ${c.season} k${c.active.k}`)
          }
          if (C.byeNow?.(c)) { c = C.byeRest(c, D); continue }
          if (C.breakNow?.(c)) { c = C.breakRest(c, D); continue }
          if (c.active.asw && !c.active.asw.done) { c = AS.allStarSkip(c); continue }
          if (c.active.injury) { c = C.resolveInjury(c, D, false, false)[0]; continue }
          if (c.active.moment) { c = C.chooseMoment(c, D, c.active.moment.options[0])[0]; continue }
          c = C.advanceWeek(c, D)[0]
        }
        c = C.finishRegular(c, D)
        let g = 0
        while (c.phase === 'season' && c.active?.po && c.active.po.stage !== 'done' && g++ < 14) {
          const back = JSON.parse(JSON.stringify(c)); stops++
          const a = C.playoffGame(c, c.active.po), b = C.playoffGame(back, back.active.po)
          if (JSON.stringify(a) !== JSON.stringify(b)) diff('reload changes the playoff game offered', `${tag} ${c.season}`)
          const p1 = C.playoffPlan(c, c.active.po), p2 = C.playoffPlan(back, back.active.po)
          if (JSON.stringify(p1) !== JSON.stringify(p2)) diff('reload changes the playoff plan', `${tag} ${c.season}`)
          c = C.playoffRound(back, 0.7, b, g % 2 === 1, null)
        }
        if (c.phase === 'season') c = C.bookSeason(c)
        if (C.mustRetire(c)) break
        if (c.offers?.length) c = C.signOffer(c, c.offers[0])
        if (c.contract.left <= 0) break
        const n1 = C.nextSeason(c), n2 = C.nextSeason(JSON.parse(JSON.stringify(c))); stops++
        if (JSON.stringify(n1) !== JSON.stringify(n2)) { const k = Object.keys(n1).filter(key => JSON.stringify(n1[key]) !== JSON.stringify(n2[key])); diff('the offseason after a reload is a different offseason', `${tag} ${c.season}: ${k.join(',')}`) }
        c = n1
      }
    } catch (e) { diff(`CRASH ${e.message}`, `${tag} ${e.stack.split('\n')[1]}`) }
    Math.random = real
  }
}
console.log(`${sport} ${era}: ${stops} reloads`)
for (const [k, d] of diffs) console.log(`  DIFF x${d.n}: ${k}\n     e.g. ${d.ex.join('\n          ')}`)
if (!diffs.size) console.log('  every reload was the same career')
await B.server.close(); process.exit(0)
