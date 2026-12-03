// Season in-game moments (lib/gameMoments.js, rolled by lib/seasonDirector.js D.choose): is the "Win X%" an option shows
// the chance that option wins the game? Every position and state is dealt over random builds and teams; for each option
// the shown number is read off its fine print and put next to the chance the director's roll gives the winning outcomes
// (the roll walks the list, so a list that doesn't add up to 1 hands the rest to its last outcome).
// Run from the repo root:  node scripts/moments/season-moment-odds.mjs [deals]
import { gameMoment } from '../../src/lib/gameMoments.js'
import '../../src/lib/soccerSeason.js'
import { seeded } from '../../src/lib/rng.js'

const N = Number(process.argv[2] ?? 4000)
const SETS = [
  ...['qb', 'rb', 'wr', 'te', 'ol', 'db', 'dl', 'lb', 'k'].map(pos => ({ sport: 'nfl', pos, isBucket: false })),
  ...['guard', 'big'].map(pos => ({ sport: 'bucket', pos, isBucket: true })),
  { sport: 'soccer', pos: 'st', isBucket: false },
]
// the director's roll: the chance each outcome is the one picked
const massOf = outs => { let cum = 0; const m = outs.map(x => { const a = Math.min(cum, 1); cum += x.p; return Math.max(0, Math.min(cum, 1) - a) }); m[m.length - 1] += Math.max(0, 1 - cum); return m }
const shownOf = sub => { const s = String(sub ?? ''); const m = s.match(/Win (\d+)%/) ?? s.match(/^(\d+)% to win/) ?? s.match(/^(\d+)%[ :(]/); return m ? Number(m[1]) / 100 : null }
let n = 0, bad = 0, worst = 0
const bands = {}, seen = new Map()
for (const S of SETS) for (let i = 0; i < N; i++) {
  const r = seeded(`smo-${S.pos}-${i}`), vals = {}
  const c = { sport: S.sport, pos: S.pos, isBucket: S.isBucket, isOL: S.pos === 'ol', spot: 'edge', nick: 'Team', name: 'Guest', r,
    T: { has: () => true }, val: t => (vals[t] ??= 1 + Math.floor(r() * 11)), L: t => t, teamDef: 2 + r() * 7, teamOff: 2 + r() * 7 }
  const m = Math.round((r() - 0.5) * 50)
  const base = S.isBucket ? 100 + Math.floor(r() * 15) : 17 + Math.floor(r() * 10)
  const g = { wk: 5, g: 20, md: 5, home: r() < 0.5, opponent: S.isBucket ? 'BOS' : 'Dallas Cowboys', oppName: 'Arsenal', mySc: base + Math.max(0, m), oppSc: base + Math.max(0, -m), pts: 20, ast: 4, kicks: [], cond: null }
  if (S.sport === 'soccer') { g.mySc = Math.floor(r() * 3); g.oppSc = Math.floor(r() * 3); g.minute = 80 }
  let card
  try { card = gameMoment(c, g) } catch { continue }
  if (!card) continue
  for (const o of card.options) {
    const list = o.effect?.outcomes
    if (!list?.length || !list.some(x => x.game?.won != null)) continue
    const shown = shownOf(o.sub)
    if (shown == null) continue
    const mass = massOf(list), real = list.reduce((s, x, j) => s + (x.game?.won ? mass[j] : 0), 0)
    const gap = Math.abs(real - shown)
    n++
    const b = Math.min(90, Math.floor(shown * 10) * 10); const x = (bands[b] ??= { n: 0, s: 0, w: 0 }); x.n++; x.s += shown; x.w += real
    if (gap > 0.015) { bad++; const k = `${S.pos} ${card.id} ${o.id}`; const y = seen.get(k) ?? { n: 0, gap: 0, ex: null }; y.n++; if (gap > y.gap) { y.gap = gap; y.ex = { shown, real, sub: o.sub } } seen.set(k, y) }
    worst = Math.max(worst, gap)
  }
}
const pc = x => `${(x * 100).toFixed(1)}%`.padStart(6)
console.log('  band    options  shown   wins (the roll)')
for (const b of Object.keys(bands).map(Number).sort((a, b) => a - b)) { const x = bands[b]; console.log(`  ${String(b).padStart(2)}-${String(b + 10).padStart(3)}%  ${String(x.n).padStart(6)}  ${pc(x.s / x.n)} ${pc(x.w / x.n)}`) }
console.log(`\n${n} options read, ${bad} off by more than 1.5 points, largest gap ${(worst * 100).toFixed(1)} points`)
for (const [k, y] of seen) console.log(`  ${k}: ${y.n}x, up to ${(y.gap * 100).toFixed(1)} (shown ${pc(y.ex.shown)}, real ${pc(y.ex.real)}) ${y.ex.sub}`)
process.exit(bad ? 1 : 0)
