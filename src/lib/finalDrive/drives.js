// Final Drive's drives: the real spots (src/data/final-drives.js), today's for everyone, Survivor's at random.
import { DRIVES, NAMES } from '../../data/final-drives'
import { hashStr, rngOf } from './engine'

// a team on the field that day: its QB, back, receivers and the defense (4 line, 3 backers, 3 corners, 2 safeties)
const nm = i => (i >= 0 ? NAMES[i] : null), nu = n => (n >= 0 ? n : null)
const DEF_G = ['dl', 'dl', 'dl', 'dl', 'lb', 'lb', 'lb', 'cb', 'cb', 'cb', 's', 's']
function kitOf(k) {
  if (!k) return null
  const [qb, qbn, rb, rbn, rec, def] = k
  return {
    qb: { name: nm(qb), num: nu(qbn) }, rb: { name: nm(rb), num: nu(rbn) },
    rec: rec.map(([n, te, u]) => ({ name: nm(n), pos: te ? 'TE' : 'WR', num: nu(u) })),
    def: def.map((d, i) => ({ name: d ? nm(d[0]) : null, num: d ? nu(d[1]) : null, g: DEF_G[i] })),
  }
}
export function driveOf(row) {
  const [id, season, week, round, date, home, away, pos, myScore, oppScore, clock, yl, toMine, toOpp, coach, oppCoach, result, finalHome, finalAway, spread, indoor, firstCall, rb, rec, kits] = row
  const opp = pos === home ? away : home
  const homeSide = pos === home
  const realFinal = homeSide ? [finalHome, finalAway] : [finalAway, finalHome]
  return {
    id, season, week, round, date, home, away, me: pos, opp, homeSide, myScore, oppScore, clock, yl, toMine, toOpp, coach, oppCoach,
    result, realFinal, spread, indoor: !!indoor, firstCall, rb, rec: rec.map(([name, p]) => ({ name, pos: p })),
    kits: kits ? kits.map(kitOf) : [null, null],
    kind: myScore < oppScore ? 'drill' : myScore === oppScore ? 'tied' : 'protect',
  }
}
export const ALL = DRIVES.map(driveOf)

// the Daily: the same drive for everyone on a day (New York's), mostly two-minute drills, now and then a lead to
// protect or a tie. A fixed shuffle, walked a day at a time, so no drive comes back for a long while.
const LAUNCH = '2026-11-30'
const dayNum = key => Math.round((Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10)) - Date.UTC(+LAUNCH.slice(0, 4), +LAUNCH.slice(5, 7) - 1, +LAUNCH.slice(8, 10))) / 86400000)
const ORDER = (() => {
  // (a drive with a real chance: the yards it needs against the time and timeouts it has)
  const room = d => d.clock + 12 * d.toMine
  const playable = d => d.clock >= 60 && (d.oppScore - d.myScore <= 3 ? Math.max(0, d.yl - 35) <= room(d) * 0.6 : d.yl <= room(d) * 0.75)
  const drill = ALL.filter(d => d.kind === 'drill' && d.clock <= 180 && playable(d)), tied = ALL.filter(d => d.kind === 'tied'), prot = ALL.filter(d => d.kind === 'protect' && d.clock >= 120)
  const shuffle = (a, seed) => { const r = rngOf(seed), b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }
  const A = shuffle(drill, 11), B = shuffle(tied, 12), C = shuffle(prot, 13)
  const out = []
  let a = 0, b = 0, c = 0
  // seven days: five drills, a tie, a lead
  for (let i = 0; i < 2000; i++) {
    const k = i % 7
    out.push(k === 3 ? B[b++ % B.length] : k === 6 ? C[c++ % C.length] : A[a++ % A.length])
  }
  return out
})()
export function dailyDrive(key) {
  const n = dayNum(key)
  return { drive: ORDER[((n % ORDER.length) + ORDER.length) % ORDER.length], no: n + 1 }
}
// Survivor: random real fourth quarters, none twice until the pool runs out
export function survivorDrive(played = [], seed = Date.now()) {
  const pool = ALL.filter(d => d.kind !== 'protect' || d.clock >= 150)
  const left = pool.filter(d => !played.includes(d.id))
  const from = left.length ? left : pool
  const r = rngOf(hashStr(String(seed)))
  return from[Math.floor(r() * from.length)]
}
