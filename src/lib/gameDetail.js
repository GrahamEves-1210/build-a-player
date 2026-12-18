// A regular-season game opened from the season's game log (sim/SimKit.jsx SeasonLog): the score by quarter, the
// scoring plays and his line. The engine keeps a game as its final and his numbers, so the plays are drawn here,
// seeded by the game (the same game opens the same way every time), and they agree with his line: every one of
// his touchdowns is a touchdown on the board, a kicker's field goals and extra points are exactly his, a pass
// rusher's safety is there. Basketball gets its quarters only (the game keeps no plays).
import { toPlays, playLabel } from './scoreTimeline'

// a small seeded generator (mulberry32 over a string's hash)
export function seeded(key) {
  let h = 1779033703 ^ key.length
  for (let i = 0; i < key.length; i++) { h = Math.imul(h ^ key.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19) }
  let a = h >>> 0
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const shuffle = (arr, rand) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]] } return arr }

// One side's scoring plays adding to `total`: at least minTd touchdowns and minSf safeties, exactly `fg` field goals
// and `xp` kicked extra points when they're known (a kicker's game). The likeliest football mix wins: about a
// touchdown a 9 points, the extra point good, a safety only when it has to be.
function sidePlays(total, { minTd = 0, fg = null, xp = null, minSf = 0 } = {}, rand = Math.random) {
  const cands = []
  for (let s = minSf; s <= minSf + 2; s++) {
    for (let f = fg ?? 0; f <= (fg ?? Math.floor(total / 3)); f++) {
      const rem = total - 3 * f - 2 * s
      if (rem < 0) break
      for (let t = Math.max(minTd, xp ?? 0); 6 * t <= rem; t++) {
        let tds = null
        if (xp != null) {
          const left = rem - 7 * xp - 6 * (t - xp)
          if (left < 0 || left % 2 || left / 2 > t - xp) continue
          tds = [...Array(xp).fill(7), ...Array(left / 2).fill(8), ...Array(t - xp - left / 2).fill(6)]
        } else {
          if (rem > 8 * t) continue
          const d = rem - 7 * t
          tds = Array.from({ length: t }, (_, i) => (d > 0 && i < d ? 8 : d < 0 && i < -d ? 6 : 7))
        }
        const odd = tds.filter(v => v !== 7).length
        const cost = Math.abs(t - total / 9) + (s - minSf) * 4 + odd * 1.5 + (fg == null ? Math.max(0, f - 3) : 0)
        cands.push({ cost, plays: [...tds, ...Array(f).fill(3), ...Array(s).fill(2)] })
      }
    }
  }
  if (!cands.length) return toPlays(total, rand)
  const best = Math.min(...cands.map(c => c.cost))
  const near = cands.filter(c => c.cost <= best + 0.75)
  return near[Math.floor(rand() * near.length)].plays
}

// what he put on the board in a game, by position: the touchdowns that are his (in words), a kicker's kicks
function hisScores(kind, g, name) {
  const n = k => Math.max(0, g[k] | 0)
  const td = []
  if (kind === 'qb') { for (let i = 0; i < n('tds'); i++) td.push(`TD pass, ${name}`); for (let i = 0; i < n('rushTDs'); i++) td.push(`TD run, ${name}`) }
  if (kind === 'rb') { for (let i = 0; i < n('rushTDs'); i++) td.push(`TD run, ${name}`); for (let i = 0; i < n('recTDs'); i++) td.push(`TD catch, ${name}`) }
  if (kind === 'wr' || kind === 'te') for (let i = 0; i < n('recTDs'); i++) td.push(`TD catch, ${name}`)
  if (kind === 'db' || kind === 'lb') for (let i = 0; i < n('pickSixes'); i++) td.push(`Interception return TD, ${name}`)
  const sf = kind === 'dl' ? Array.from({ length: n('safeties') }, () => `Safety, ${name}`) : []
  const fgs = kind === 'k' && g.fgm != null ? (g.kicks ?? []).filter(x => x.good && x.d).map(x => `${x.d}-yd field goal, ${name}`) : null
  return { td, sf, fgs }
}

const TEAM_WORD = { 8: 'Touchdown, two-point try good', 7: 'Touchdown', 6: 'Touchdown, extra point no good', 3: 'Field goal', 2: 'Safety' }
const clock = sec => { const left = 900 - (sec % 900); return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` }

// A football game's quarters and scoring plays. g: the season's game · kind: his position · name: the player's label
// key: anything that makes the game's draw its own (the season's seed)
// → { q: [mine[], theirs[]], ot, plays: [{ when, mine, text, my, op }] }
export function footballDetail(g, kind, name, key = '') {
  const rand = seeded(`${key}|${g.wk}|${g.opponent}|${g.mySc}-${g.oppSc}`)
  const his = hisScores(kind, g, name)
  const mine = sidePlays(g.mySc, {
    minTd: his.td.length, minSf: his.sf.length,
    ...(kind === 'k' && g.fgm != null ? { fg: g.fgm, xp: g.xpm ?? null } : {}),
  }, rand).map(pts => ({ team: 'me', pts }))
  const theirs = toPlays(g.oppSc, rand).map(pts => ({ team: 'opp', pts }))
  // his plays get his words (in a random order among the team's)
  const tdIdx = shuffle(mine.map((p, i) => (p.pts >= 6 ? i : -1)).filter(i => i >= 0), rand)
  his.td.forEach((t, j) => { if (tdIdx[j] != null) mine[tdIdx[j]].text = t })
  const sfIdx = mine.map((p, i) => (p.pts === 2 ? i : -1)).filter(i => i >= 0)
  his.sf.forEach((t, j) => { if (sfIdx[j] != null) mine[sfIdx[j]].text = t })
  if (his.fgs) { let j = 0; for (const p of mine) if (p.pts === 3 && his.fgs[j]) p.text = his.fgs[j++] }

  const all = shuffle([...mine, ...theirs], rand)
  const won = g.mySc > g.oppSc, margin = Math.abs(g.mySc - g.oppSc)
  // overtime: the game ends on the winner's play worth the margin (the score was tied before it)
  let ot = null
  if (g.overtime && margin > 0) {
    const i = all.findIndex(p => p.team === (won ? 'me' : 'opp') && p.pts === margin)
    if (i >= 0) ot = all.splice(i, 1)[0]
  }
  const gap = all.length ? 3400 / all.length : 900
  all.forEach((p, i) => { p.sec = Math.min(3590, Math.round(gap * i + rand() * gap * 0.7 + 25)) })
  // a close game: sometimes the winning score comes in the last two minutes (and it has to be the one that wins it)
  if (!ot && margin > 0 && margin <= 8 && rand() < 0.5) {
    const w = won ? 'me' : 'opp'
    const idx = all.map((p, i) => (p.team === w && p.pts > margin ? i : -1)).filter(i => i >= 0)
    if (idx.length) { const p = all.splice(idx[idx.length - 1], 1)[0]; p.sec = 3480 + Math.floor(rand() * 110); all.push(p) }
  }
  all.sort((a, b) => a.sec - b.sec)
  if (ot) { ot.sec = 3600 + 120 + Math.floor(rand() * 420); all.push(ot) }

  const q = [[0, 0, 0, 0], [0, 0, 0, 0]]
  if (ot) { q[0].push(0); q[1].push(0) }
  let my = 0, op = 0
  const plays = all.map(p => {
    const qi = p.sec >= 3600 ? 4 : Math.min(3, Math.floor(p.sec / 900))
    q[p.team === 'me' ? 0 : 1][qi] += p.pts
    if (p.team === 'me') my += p.pts; else op += p.pts
    return { when: qi === 4 ? `OT ${clock(p.sec - 3600)}` : `Q${qi + 1} ${clock(p.sec)}`, mine: p.team === 'me', text: p.text ?? TEAM_WORD[p.pts] ?? playLabel(p.pts), my, op }
  })
  return { q, ot: !!ot, plays }
}

// A basketball game's quarters: the final shared out the way NBA quarters go (each 20 to 36), seeded by the game
export function hoopsQuarters(g, key = '') {
  const rand = seeded(`${key}|${g.g}|${g.opponent}|${g.mySc}-${g.oppSc}`)
  const split = total => {
    const w = [0, 1, 2, 3].map(() => 0.8 + rand() * 0.4)
    const sum = w.reduce((a, b) => a + b, 0)
    const out = w.map(x => Math.round((x / sum) * total))
    out[3] += total - out.reduce((a, b) => a + b, 0)
    return out
  }
  return [split(g.mySc), split(g.oppSc)]
}

// The NBA calendar a season's games fall in (82 games, mid-October to mid-April; February's All-Star break is the
// short month). A season of another length is spread the same way. → [{ key, label, from, to }] (to exclusive)
const NBA_MONTHS = [['oct', 'October', 4], ['nov', 'November', 15], ['dec', 'December', 14], ['jan', 'January', 15], ['feb', 'February', 11], ['mar', 'March', 16], ['apr', 'April', 7]]
export function nbaMonths(total = 82) {
  let at = 0, acc = 0
  return NBA_MONTHS.map(([key, label, n], i) => {
    acc += n
    const to = i === NBA_MONTHS.length - 1 ? total : Math.round((acc / 82) * total)
    const m = { key, label, from: at, to }
    at = to
    return m
  }).filter(m => m.to > m.from)
}
