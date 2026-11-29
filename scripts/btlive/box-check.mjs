// BLACKTOP LIVE: the box score (BtLive.jsx BtBox, the referee's s.stats). Over whole CPU games in every mode:
//   - every side's points in the box add up to its score, at the final and after every possession
//   - each man's line holds together: points = makes + twos made (ones and twos), made <= tried, twos <= makes,
//     assists only in 2v2 and never more than his side's makes, offensive boards inside his boards
//   - steals, blocks and turnovers turn up over the run (the columns aren't dead)
//   - online: a device that only reads the referee's snapshots (wire 2, proto.js snapOf2 / snapIn / applySnap, a
//     round trip behind, a whole one now and then) has the referee's box score during the game, not only at the final
// Bundle and run from scripts/btlive:
//   ../../node_modules/.bin/esbuild box-check.mjs --bundle --platform=node --format=esm --outfile=/tmp/bx.mjs \
//     --define:import.meta.env='{"DEV":false,"PROD":true}' && node /tmp/bx.mjs [--games=40]
import { createGame, step, cpuInput, flatBuild, LEVELS, HZ } from '../../src/lib/btlive/index.js'
import * as P from '../../src/lib/btlive/proto.js'

const args = process.argv.slice(2)
const GAMES = Number(args.find(a => a.startsWith('--games='))?.slice(8)) || 40
let fails = 0
const ok = (cond, what) => { console.log(`${cond ? 'ok  ' : 'FAIL'}  ${what}`); if (!cond) fails++ }
const man = (id, pos, g = 7) => ({ id, name: id, pos, build: flatBuild(pos, g) })
const teamsFor = mode => mode === '1v1' ? [[man('a', 'guard')], [man('b', 'big')]]
  : mode === '2v2' ? [[man('a', 'guard'), man('c', 'big', 6)], [man('b', 'guard', 8), man('d', 'big')]]
  : [[man('a', 'guard')], [man('b', 'guard', 6)], [man('c', 'big', 8)]]
const levels = Object.keys(LEVELS)
const sumBy = s => { const by = s.score.map(() => 0); s.stats.forEach((x, i) => { by[s.players[i].team] += x.pts }); return by }
const lineOk = (s, x, i) => x.pts === x.fgm + x.tpm && x.fgm <= x.fga && x.tpm <= x.tpa && x.tpm <= x.fgm && x.oreb <= x.reb &&
  (s.size > 1 && s.mode !== 'koth' ? true : x.ast === 0) && Object.values(x).every(v => Number.isInteger(v) && v >= 0)

for (const mode of ['1v1', '2v2', 'koth']) {
  let finals = 0, totalOk = 0, runOk = 0, runN = 0, linesOk = 0, lines = 0, astOk = 0
  const tot = { stl: 0, blk: 0, tov: 0, ast: 0, reb: 0, oreb: 0 }
  for (let g = 0; g < GAMES; g++) {
    const s = createGame({ teams: teamsFor(mode), seed: `box-${mode}-${g}`, mode })
    const lv = levels[g % levels.length]
    while (s.phase !== 'over' && s.tick < HZ * 900) {
      step(s, s.players.map((_, i) => cpuInput(s, i, lv)))
      if (s.events.some(e => e.e === 'poss')) { runN++; if (JSON.stringify(sumBy(s)) === JSON.stringify(s.score)) runOk++ }
    }
    if (s.phase !== 'over') continue
    finals++
    if (JSON.stringify(sumBy(s)) === JSON.stringify(s.score)) totalOk++
    s.stats.forEach((x, i) => { lines++; if (lineOk(s, x, i)) linesOk++; for (const k in tot) tot[k] += x[k] })
    const sides = s.score.map((_, t) => s.stats.filter((_, i) => s.players[i].team === t))
    if (sides.every(l => l.reduce((a, x) => a + x.ast, 0) <= l.reduce((a, x) => a + x.fgm, 0))) astOk++
  }
  console.log(`\n── ${mode.toUpperCase()}: ${finals} games to the final (${GAMES} played); over the run ${JSON.stringify(tot)}`)
  ok(finals === GAMES, `${mode}: every game reached a final`)
  ok(totalOk === finals, `${mode}: the box score's points add up to the final score (${totalOk}/${finals})`)
  ok(runOk === runN, `${mode}: ...and after every possession along the way (${runOk}/${runN})`)
  ok(linesOk === lines, `${mode}: every man's line holds together (${linesOk}/${lines})`)
  ok(astOk === finals, `${mode}: a side's assists never more than its makes`)
  ok(tot.reb > 0 && tot.stl + tot.blk + tot.tov > 0, `${mode}: boards, steals, blocks and turnovers are counted`)
  if (mode === '2v2') ok(tot.ast > 0, '2v2: assists are counted')
}

// ── online: the device's box score is the referee's, during the game ─────────────────────────────────
console.log('\n── online (wire 2): the device reads the referee\'s box score from the snapshots')
for (const mode of ['1v1', '2v2', 'koth']) {
  let same = 0, seen = 0, lagMax = 0, finalSame = 0, games = 0
  for (let g = 0; g < 6; g++) {
    const ref = createGame({ teams: teamsFor(mode), seed: `boxnet-${mode}-${g}`, mode })
    const dev = createGame({ teams: teamsFor(mode), seed: `boxnet-${mode}-${g}`, mode })
    const log = [], hist = new Map(), dh = new Map()
    let sq = 0, behind = 0
    const has = []
    while (ref.phase !== 'over' && ref.tick < HZ * 900) {
      step(ref, ref.players.map((_, i) => cpuInput(ref, i, 'pro')))
      for (const e of ref.events) log.push({ ...e, sq: ++sq, k: ref.tick })
      while (log.length && log[0].k < ref.tick - P.EVENT_KEEP) log.shift()
      const cur = P.snapRows(ref, sq); hist.set(ref.tick, cur)
      for (const k of hist.keys()) if (k < ref.tick - P.SNAP_KEEP) hist.delete(k)
      // the referee writes against the newest one the device has said it has (its word comes 4 ticks late); a whole
      // one every so often; one in 9 is lost on the way
      while (has.length > 1 && has[1] <= ref.tick - 4) has.shift()
      const ack = has[0] != null && has[0] <= ref.tick - 4 ? has[0] : -1
      const base = ref.tick % 97 === 0 || ack < 0 ? null : hist.get(ack) ?? null
      const m = JSON.parse(JSON.stringify(P.snapOf2(ref, cur, base, log, [0, 0, 0, 0])))
      if (ref.tick % 9 === 5 && ref.phase !== 'over') continue
      const got = P.snapIn(m, dh)
      if (!got) { has.length = 0; continue }
      P.applySnap(dev, got, -1); has.push(m.k)
      seen++
      if (JSON.stringify(dev.stats) === JSON.stringify(ref.stats)) { same++; behind = 0 } else lagMax = Math.max(lagMax, ++behind)
    }
    games++
    if (JSON.stringify(dev.stats) === JSON.stringify(ref.stats) && JSON.stringify(dev.score) === JSON.stringify(ref.score)) finalSame++
  }
  ok(finalSame === games, `${mode}: the device's final box score is the referee's (${finalSame}/${games})`)
  ok(lagMax <= 2, `${mode}: during the game it's the referee's on ${same} of ${seen} snapshots it read, never more than ${lagMax} behind (a lost one)`)
}

console.log(fails ? `\n${fails} FAILED` : '\nall ok')
process.exitCode = fails ? 1 : 0
