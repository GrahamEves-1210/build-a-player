// 2min Drill: each man's ratings for the live snap, from the game's own rosters (src/data). The drives carry the
// men who really played that day by short name ("N. Chubb"); a man the rosters still have plays to his card, one
// they don't (retired, a backup, a lineman nobody listed) plays as an ordinary starter with a small lean of his own,
// fixed by his name so he's the same man every snap.
// Every number comes back centred: 0 an average starter, about -1 a poor one, +1 the best in the league.
import { WRS } from '../../data/wrs'
import { TES } from '../../data/tes'
import { RBS } from '../../data/rbs'
import { OLS } from '../../data/ols'
import { DLS } from '../../data/dls'
import { LBS } from '../../data/lbs'
import { DBS } from '../../data/dbs'
import { hashStr } from './engine'

const key = n => String(n || '').toLowerCase().replace(/[^a-z. ]/g, '').replace(/\s+(jr|sr|ii|iii|iv)\.?$/, '').trim()
const shortOf = full => { const p = String(full || '').trim().split(/\s+/); if (p.length < 2) return key(full); return key(`${p[0][0]}. ${p.slice(1).join(' ')}`) }
let IDX = null
function index() {
  if (IDX) return IDX
  IDX = { wr: new Map(), te: new Map(), rb: new Map(), ol: new Map(), dl: new Map(), lb: new Map(), db: new Map() }
  const put = (g, list) => { for (const p of list || []) { if (!p?.attrs) continue; for (const k of [shortOf(p.name), key(p.name)]) { const had = IDX[g].get(k); if (!had || (p.starter && !had.starter)) IDX[g].set(k, p) } } }
  put('wr', WRS); put('te', TES); put('rb', RBS); put('ol', OLS); put('dl', DLS); put('lb', LBS); put('db', DBS)
  return IDX
}
const GROUP = { wr: 'wr', te: 'te', rb: 'rb', ol: 'ol', dl: 'dl', lb: 'lb', cb: 'db', nb: 'db', s: 'db' }
// a card's 0-11 grade, centred (the rosters' starters average about 6.5)
const c = v => Math.max(-1.2, Math.min(1.2, ((typeof v === 'number' ? v : 6.5) - 6.5) / 4.5))
const avg = (...v) => v.reduce((a, b) => a + b, 0) / v.length

// the live snap's traits for a man: { spd, acc, agi, str, and his position's own }, all centred; real: from a card
export function ratingsFor(name, role, salt = '') {
  const h = hashStr(`${name ?? ''}|${role}|${salt}`)
  const u = k => (((h >>> (k * 5)) & 31) / 31 - 0.5) * 0.7          // a nameless man's lean: within a third of a grade or so
  const g = GROUP[role]
  const p = name && g ? index()[g].get(key(name)) : null
  const a = p?.attrs
  if (!a) {
    const b = u(0)
    return { real: false, spd: b * 0.6 + u(1) * 0.4, acc: u(2), agi: u(3), str: u(4), skill: b, hands: u(5) * 0.6, block: b * 0.5 + u(1) * 0.5, rush: b, shed: u(2), cover: b, zone: u(3), tackle: u(4), read: u(5), press: u(1), elus: u(3), vision: u(2), yac: u(4), release: u(5) }
  }
  const R = { real: true }
  if (g === 'wr') Object.assign(R, { spd: c(a.speed), acc: c(avg(a.speed, a.release)), agi: c(avg(a.routeRunning, a.bodyControl)), str: c(a.size), skill: c(a.routeRunning), hands: c(a.hands), block: c(a.size) * 0.5, release: c(a.release), elus: c(avg(a.afterCatch, a.bodyControl)), yac: c(a.afterCatch), vision: c(a.awareness), jump: c(avg(a.vertical, a.bodyControl, a.size)) })
  else if (g === 'te') Object.assign(R, { spd: c(a.speed), acc: c(a.speed), agi: c(a.routeRunning), str: c(avg(a.strength, a.size)), skill: c(a.routeRunning), hands: c(a.hands), block: c(a.blocking), release: c(a.strength), elus: c(a.afterCatch) * 0.7, yac: c(a.afterCatch), vision: c(a.awareness), jump: c(avg(a.vertical, a.size)) })
  else if (g === 'rb') Object.assign(R, { spd: c(a.speed), acc: c(a.burst), agi: c(a.elusiveness), str: c(avg(a.strength, a.balance)), skill: c(a.vision), hands: c(a.hands), block: c(avg(a.strength, a.size)), release: 0, elus: c(a.elusiveness), yac: c(avg(a.balance, a.strength)), vision: c(a.vision), carry: c(a.carrying), jump: 0 })
  else if (g === 'ol') Object.assign(R, { spd: c(a.mobility), acc: c(a.mobility), agi: c(a.mobility), str: c(avg(a.anchor, a.size)), block: c(a.passPro), runBlock: c(a.runBlock), anchor: c(a.anchor), pickup: c(a.blitzPickup) })
  else if (g === 'dl') Object.assign(R, { spd: c(a.speed), acc: c(a.getOff), agi: c(a.bend), str: c(a.strength), rush: c(avg(a.powerMoves, a.finesseMoves, a.getOff)), shed: c(a.blockShed), tackle: c(avg(a.strength, a.playRecognition)), read: c(a.playRecognition), bend: c(a.bend) })
  else if (g === 'lb') Object.assign(R, { spd: c(a.range), acc: c(a.range), agi: c(a.range), str: c(a.power), rush: c(a.passRush), shed: c(a.blockShed), tackle: c(a.tackling), read: c(a.playRecognition), cover: c(avg(a.zoneInstincts, a.range)) - 0.25, zone: c(a.zoneInstincts), press: 0 })
  else Object.assign(R, { spd: c(a.speed), acc: c(avg(a.speed, a.fluidity)), agi: c(a.fluidity), str: c(a.size), rush: -0.3, shed: c(a.runSupport) - 0.3, tackle: c(a.runSupport), read: c(a.playRecognition), cover: c(a.manCoverage), zone: c(a.zoneIQ), press: c(a.press), hands: c(a.hands) })
  for (const k of ['spd', 'acc', 'agi', 'str', 'skill', 'hands', 'block', 'rush', 'shed', 'cover', 'zone', 'tackle', 'read', 'press', 'elus', 'vision', 'yac', 'release']) if (R[k] == null) R[k] = 0
  return R
}
